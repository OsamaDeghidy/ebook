import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import os from "os";
import sharp from "sharp";
import {
  cropImageByBox,
  fetchFreeVectorSvg,
  detectVisualElementsOnPage,
  extractBookletCrops,
  extractAndPersistChapterVisualCrops,
  injectVisualAssetsIntoScenes,
  prepareChapterVisualAssets,
  normalizeIconKeyword,
  generateSvgPlaceholder,
  CropMetadata,
  VectorSvgResult,
  ChapterVisualCrop
} from "../../server/services/visualAssetExtractor";

describe("Visual Assets Pipeline (Worker 3)", () => {
  let tmpDir: string;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "visual_assets_test_"));
  });

  after(() => {
    try {
      if (fs.existsSync(tmpDir)) {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    } catch {}
  });

  it("1. Sharp image cropping extracts normalized box [ymin, xmin, ymax, xmax] correctly", async () => {
    // Generate a 1000x1000 test image with distinct color pattern
    const testImgPath = path.join(tmpDir, "source_page.png");
    await sharp({
      create: {
        width: 1000,
        height: 1000,
        channels: 4,
        background: { r: 240, g: 240, b: 240, alpha: 1 }
      }
    })
      .composite([
        {
          input: Buffer.from(
            `<svg width="400" height="300"><rect width="400" height="300" fill="#2563EB"/></svg>`
          ),
          top: 100,
          left: 100
        }
      ])
      .png()
      .toFile(testImgPath);

    assert.ok(fs.existsSync(testImgPath), "Source test image must exist");

    // Crop box [100, 100, 400, 500] in 0-1000 normalized space
    const cropDest = path.join(tmpDir, "assets", "crop_1.png");
    const cropResult = await cropImageByBox(testImgPath, [100, 100, 400, 500], cropDest);

    assert.ok(fs.existsSync(cropDest), "Cropped image file must be written to disk");
    assert.strictEqual(cropResult.width, 400);
    assert.strictEqual(cropResult.height, 300);

    const croppedMeta = await sharp(cropDest).metadata();
    assert.strictEqual(croppedMeta.width, 400);
    assert.strictEqual(croppedMeta.height, 300);
  });

  it("2. Icon keyword normalization maps Arabic STEM keywords to English icons", () => {
    assert.strictEqual(normalizeIconKeyword("ذرة"), "atom");
    assert.strictEqual(normalizeIconKeyword("الخلية الحية"), "cell");
    assert.strictEqual(normalizeIconKeyword("طاقة"), "bolt");
    assert.strictEqual(normalizeIconKeyword("كتاب"), "book");
    assert.strictEqual(normalizeIconKeyword("Microscope Lab!"), "microscope-lab");
    assert.strictEqual(normalizeIconKeyword(""), "star");
  });

  it("3. Free Vector SVG Downloader fetches from Iconify (with tabler and placeholder fallbacks)", async () => {
    const iconDest = path.join(tmpDir, "assets", "icon_atom.svg");
    const res = await fetchFreeVectorSvg("atom", iconDest);

    assert.ok(res.success, "Fetch must succeed");
    assert.ok(fs.existsSync(iconDest), "Icon file must be saved");
    assert.ok(["noto", "tabler", "placeholder"].includes(res.source), "Source must be valid tier");

    const content = fs.readFileSync(iconDest, "utf8");
    assert.ok(content.trim().startsWith("<svg"), "File must contain valid SVG");

    // Fallback to placeholder for non-existent icon
    const nonExistentDest = path.join(tmpDir, "assets", "icon_xyz_unknown.svg");
    const fallbackRes = await fetchFreeVectorSvg("xyznonexistentkeyword12345", nonExistentDest);
    assert.ok(fallbackRes.success);
    assert.strictEqual(fallbackRes.source, "placeholder");
    assert.ok(fs.existsSync(nonExistentDest));
    const fallbackContent = fs.readFileSync(nonExistentDest, "utf8");
    assert.ok(fallbackContent.includes("<svg"));
  });

  it("4. Booklet Crops Engine detects elements and saves crop_<index>.png with metadata", async () => {
    const projDir = path.join(tmpDir, "project_ch1");
    fs.mkdirSync(projDir, { recursive: true });

    // Mock page in page-cache
    const cacheDir = path.join(tmpDir, "page-cache", "book_test", "ch_test");
    fs.mkdirSync(cacheDir, { recursive: true });
    const pageImgPath = path.join(cacheDir, "p_1.png");

    await sharp({
      create: {
        width: 800,
        height: 1000,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      }
    })
      .png()
      .toFile(pageImgPath);

    // Mock aiRouterFn simulating heavy detection of 2 diagrams
    const mockAiRouter = async () => ({
      text: JSON.stringify({
        elements: [
          {
            description: "رسم توضيحي لبنية الذرة",
            type: "diagram",
            box_2d: [150, 100, 450, 700]
          },
          {
            description: "جدول مستويات الطاقة",
            type: "table",
            box_2d: [550, 100, 850, 900]
          }
        ]
      }),
      data: {
        elements: [
          {
            description: "رسم توضيحي لبنية الذرة",
            type: "diagram",
            box_2d: [150, 100, 450, 700]
          },
          {
            description: "جدول مستويات الطاقة",
            type: "table",
            box_2d: [550, 100, 850, 900]
          }
        ]
      }
    });

    const crops = await extractBookletCrops({
      projDir,
      bookId: "book_test",
      chapterId: "ch_test",
      pageCacheDir: path.join(tmpDir, "page-cache"),
      maxCropsTotal: 4,
      aiRouterFn: mockAiRouter
    });

    assert.strictEqual(crops.length, 2, "Should have extracted exactly 2 crops");
    assert.strictEqual(crops[0].filename, "crop_1.png");
    assert.strictEqual(crops[1].filename, "crop_2.png");
    assert.ok(fs.existsSync(path.join(projDir, "assets", "crop_1.png")));
    assert.ok(fs.existsSync(path.join(projDir, "assets", "crop_2.png")));
    assert.strictEqual(crops[0].description, "رسم توضيحي لبنية الذرة");
  });

  it("5. injectVisualAssetsIntoScenes assigns crops and vector SVGs to video scenes", () => {
    const scenes = [
      { id: "s1", heading: "المقدمة", layoutType: "concept_hero" },
      { id: "s2", heading: "مفهوم الذرة", layoutType: "split_comparison" },
      { id: "s3", heading: "التطبيق", layoutType: "animated_list" }
    ];

    const crops: CropMetadata[] = [
      {
        id: "crop_1",
        path: "assets/crop_1.png",
        filename: "crop_1.png",
        description: "مخطط الذرة",
        pageNumber: 1,
        box_2d: [100, 100, 400, 400]
      }
    ];

    const svgs: VectorSvgResult[] = [
      {
        success: true,
        keyword: "atom",
        destPath: "assets/icon_atom.svg",
        filename: "icon_atom.svg",
        source: "noto",
        svgContent: "<svg></svg>"
      }
    ];

    const enriched = injectVisualAssetsIntoScenes(scenes, { crops, svgs });
    assert.strictEqual(enriched[0].hybridImageAsset, "assets/crop_1.png");
    assert.strictEqual(enriched[0].visualDescription, "مخطط الذرة");
    assert.strictEqual(enriched[0].vectorSvgAsset, "assets/icon_atom.svg");
  });

  it("6. prepareChapterVisualAssets orchestrates full assets manifest", async () => {
    const projDir = path.join(tmpDir, "manifest_proj");
    fs.mkdirSync(projDir, { recursive: true });

    const manifest = await prepareChapterVisualAssets({
      projDir,
      bookId: "b1",
      chapterId: "c1",
      keywords: ["atom", "flask"]
    });

    assert.ok(Array.isArray(manifest.crops));
    assert.ok(Array.isArray(manifest.svgs));
    assert.ok(manifest.svgs.length >= 1, "Should have fetched vector SVGs");
    assert.ok(manifest.stagedPaths.length >= 1, "Should have staged paths recorded");
  });

  it("7. extractAndPersistChapterVisualCrops extracts diagrams and returns ChapterVisualCrop[]", async () => {
    const testPagePath = path.join(tmpDir, "page_diagram.png");
    await sharp({
      create: {
        width: 1000,
        height: 1000,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      }
    })
      .composite([
        {
          input: Buffer.from(`<svg width="300" height="200"><circle cx="150" cy="100" r="80" fill="#4F46E5"/></svg>`),
          top: 100,
          left: 100
        }
      ])
      .png()
      .toFile(testPagePath);

    const mockAiRouter = async () => ({
      success: true,
      data: {
        elements: [
          {
            description: "رسم توضيحي لتركيب الخلية",
            type: "diagram",
            box_2d: [100, 100, 300, 400]
          }
        ]
      }
    });

    const pageCacheDir = path.join(tmpDir, "page_cache");
    const crops = await extractAndPersistChapterVisualCrops({
      bookId: "book_test",
      chapterId: "ch_test",
      pages: [{ pageNumber: 1, dataUrl: `data:image/png;base64,${fs.readFileSync(testPagePath).toString("base64")}` }],
      pageCacheDir,
      aiRouterFn: mockAiRouter
    });

    assert.strictEqual(crops.length, 1);
    assert.strictEqual(crops[0].description, "رسم توضيحي لتركيب الخلية");
    assert.ok(crops[0].url.includes("crop_1.png"));
    assert.ok(fs.existsSync(path.join(pageCacheDir, "book_test", "ch_test", "crop_1.png")));
  });

  it("8. extractAndPersistChapterVisualCrops returns empty array when no drawings exist", async () => {
    const mockAiRouterNoDrawings = async () => ({
      success: true,
      data: {
        elements: []
      }
    });

    const pageCacheDir = path.join(tmpDir, "page_cache_empty");
    const crops = await extractAndPersistChapterVisualCrops({
      bookId: "book_empty",
      chapterId: "ch_empty",
      pages: [{ pageNumber: 1, dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAA=" }],
      pageCacheDir,
      aiRouterFn: mockAiRouterNoDrawings
    });

    assert.strictEqual(crops.length, 0, "Must return empty array when no illustrations are detected");
  });
});
