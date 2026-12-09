import fs from "fs";
import path from "path";
import sharp from "sharp";
import { generateWithRouter, RouterResponse } from "../../lib/ai-router";

export type AiRouterResponse = RouterResponse & { data?: any };
export const aiRouter = generateWithRouter;

export interface DetectedVisualElement {
  description: string;
  type?: "diagram" | "chart" | "formula" | "table" | "illustration" | "other";
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] 0 to 1000
  confidence?: number;
}

export interface ChapterVisualCrop {
  id: string;
  url: string;
  filename: string;
  description: string;
  pageNumber: number;
  box_2d: [number, number, number, number];
  type?: string;
  width?: number;
  height?: number;
}

export interface CropMetadata {
  id: string;
  path: string; // Relative asset path, e.g. "assets/crop_1.png"
  filename: string; // "crop_1.png"
  description: string;
  pageNumber: number;
  box_2d: [number, number, number, number];
  type?: string;
  width?: number;
  height?: number;
  absolutePath?: string;
}

export interface VectorSvgResult {
  success: boolean;
  keyword: string;
  destPath: string;
  filename: string;
  source: "noto" | "tabler" | "placeholder";
  svgContent: string;
}

export interface VisualAssetsManifest {
  crops: CropMetadata[];
  svgs: VectorSvgResult[];
  stagedPaths: string[];
}

/**
 * Common Arabic to English STEM & Educational keyword mapping
 */
const ARABIC_STEM_ICON_MAP: Record<string, string> = {
  "ذرة": "atom",
  "الذرة": "atom",
  "خلية": "cell",
  "الخلية": "cell",
  "حمض": "flask",
  "كيمياء": "flask",
  "مجهر": "microscope",
  "ميكروسكوب": "microscope",
  "طاقة": "bolt",
  "الطاقة": "bolt",
  "كهرباء": "zap",
  "شمس": "sun",
  "قمر": "moon",
  "أرض": "world",
  "كوكب": "planet",
  "مغناطيس": "magnet",
  "ميزان": "scale",
  "حاسوب": "cpu",
  "كمبيوتر": "cpu",
  "معالج": "cpu",
  "كتاب": "book",
  "دفتر": "book-2",
  "قلم": "pencil",
  "قلب": "heart",
  "عين": "eye",
  "مخ": "brain",
  "دماغ": "brain",
  "صاروخ": "rocket",
  "نواة": "atom-2",
  "ماء": "droplet",
  "ضوء": "bulb",
  "مصباح": "bulb",
  "حرارة": "flame",
  "نار": "flame",
  "بوصلة": "compass",
  "عدسة": "search"
};

/**
 * Sanitize and translate keyword for Iconify
 */
export function normalizeIconKeyword(rawKeyword: string): string {
  const trimmed = (rawKeyword || "").trim();
  if (!trimmed) return "star";

  if (ARABIC_STEM_ICON_MAP[trimmed]) {
    return ARABIC_STEM_ICON_MAP[trimmed];
  }

  // Check partial Arabic match
  for (const [arKey, enVal] of Object.entries(ARABIC_STEM_ICON_MAP)) {
    if (trimmed.includes(arKey)) {
      return enVal;
    }
  }

  return trimmed
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/^-+|-+$/g, "") || "star";
}

/**
 * Generates an SVG placeholder when remote icons are not found or network is unavailable
 */
export function generateSvgPlaceholder(keyword: string): string {
  const label = (keyword || "icon").slice(0, 16);
  const badge = label.slice(0, 3).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <rect width="124" height="124" x="2" y="2" rx="16" fill="#F8FAFC" stroke="#6366F1" stroke-width="2.5"/>
  <circle cx="64" cy="52" r="26" fill="#EEF2FF" stroke="#4F46E5" stroke-width="1.5"/>
  <text x="64" y="58" font-family="system-ui, sans-serif" font-size="18" font-weight="700" fill="#4F46E5" text-anchor="middle">${badge}</text>
  <text x="64" y="102" font-family="system-ui, sans-serif" font-size="11" font-weight="500" fill="#334155" text-anchor="middle">${label}</text>
</svg>`;
}

/**
 * Requirement 3: Free Vector SVG Asset Downloader
 * - Attempts https://api.iconify.design/noto/<keyword>.svg
 * - Fallback to https://api.iconify.design/tabler/<keyword>.svg
 * - Fallback to simple SVG placeholder
 * - Saves to destPath (e.g. projDir/assets/icon_<keyword>.svg)
 */
export async function fetchFreeVectorSvg(
  keyword: string,
  destPath: string,
  timeoutMs = 5000
): Promise<VectorSvgResult> {
  const cleanKw = normalizeIconKeyword(keyword);
  const filename = path.basename(destPath);
  const destDir = path.dirname(destPath);
  fs.mkdirSync(destDir, { recursive: true });

  const fetchWithTimeout = async (url: string): Promise<string | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (res.ok) {
        const text = await res.text();
        if (text && text.trim().startsWith("<svg")) {
          return text;
        }
      }
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  // 1. Try Noto icons
  const notoUrl = `https://api.iconify.design/noto/${cleanKw}.svg`;
  const notoContent = await fetchWithTimeout(notoUrl);
  if (notoContent) {
    fs.writeFileSync(destPath, notoContent, "utf8");
    return {
      success: true,
      keyword: cleanKw,
      destPath,
      filename,
      source: "noto",
      svgContent: notoContent
    };
  }

  // 2. Fallback to Tabler icons
  const tablerUrl = `https://api.iconify.design/tabler/${cleanKw}.svg`;
  const tablerContent = await fetchWithTimeout(tablerUrl);
  if (tablerContent) {
    fs.writeFileSync(destPath, tablerContent, "utf8");
    return {
      success: true,
      keyword: cleanKw,
      destPath,
      filename,
      source: "tabler",
      svgContent: tablerContent
    };
  }

  // 3. Fallback to SVG placeholder
  const placeholderContent = generateSvgPlaceholder(cleanKw);
  fs.writeFileSync(destPath, placeholderContent, "utf8");
  return {
    success: true,
    keyword: cleanKw,
    destPath,
    filename,
    source: "placeholder",
    svgContent: placeholderContent
  };
}

/**
 * Requirement 2: Crop box from image using sharp
 * Normalized box coordinates [ymin, xmin, ymax, xmax] strictly from 0 to 1000
 */
export async function cropImageByBox(
  inputImage: string | Buffer,
  box_2d: [number, number, number, number],
  destPath: string
): Promise<{ destPath: string; width: number; height: number }> {
  const metadata = await sharp(inputImage).metadata();
  const imgW = metadata.width || 1000;
  const imgH = metadata.height || 1000;

  const [ymin, xmin, ymax, xmax] = box_2d;

  const top = Math.max(0, Math.min(imgH - 20, Math.floor((Math.max(0, ymin) / 1000) * imgH)));
  const left = Math.max(0, Math.min(imgW - 20, Math.floor((Math.max(0, xmin) / 1000) * imgW)));
  const bottom = Math.max(top + 20, Math.min(imgH, Math.ceil((Math.min(1000, ymax) / 1000) * imgH)));
  const right = Math.max(left + 20, Math.min(imgW, Math.ceil((Math.min(1000, xmax) / 1000) * imgW)));

  const width = Math.max(20, right - left);
  const height = Math.max(20, bottom - top);

  fs.mkdirSync(path.dirname(destPath), { recursive: true });

  await sharp(inputImage)
    .extract({ left, top, width, height })
    .png()
    .toFile(destPath);

  return { destPath, width, height };
}

/**
 * AI-assisted visual element detection on high-res page image
 * Uses aiRouter with taskType: 'heavy'
 */
export async function detectVisualElementsOnPage(
  imageInput: { buffer?: Buffer; base64?: string; filePath?: string; mimeType?: string },
  opts?: {
    aiRouterFn?: (params: any) => Promise<AiRouterResponse>;
    customPrompt?: string;
  }
): Promise<DetectedVisualElement[]> {
  let b64Data = imageInput.base64;
  let mimeType = imageInput.mimeType || "image/png";

  if (!b64Data && imageInput.buffer) {
    b64Data = imageInput.buffer.toString("base64");
  } else if (!b64Data && imageInput.filePath && fs.existsSync(imageInput.filePath)) {
    const ext = path.extname(imageInput.filePath).toLowerCase();
    mimeType = ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "image/png";
    b64Data = fs.readFileSync(imageInput.filePath).toString("base64");
  }

  if (!b64Data) {
    return [];
  }

  const prompt = opts?.customPrompt || `
Inspect this curriculum textbook page carefully.
Detect key pedagogical visual elements:
1. Diagrams, charts, scientific illustrations or biological/chemical drawings.
2. Mathematical or physics formulas and equations with step annotations.
3. Structured summary or comparison tables.

For each detected element, output:
- "description": Concise English or Arabic label of what this diagram/chart depicts.
- "type": "diagram", "chart", "formula", "table", or "illustration".
- "box_2d": [ymin, xmin, ymax, xmax] normalized coordinates strictly from 0 to 1000.

Do not include plain paragraphs of running body text or page borders.
`;

  const contents = [
    {
      parts: [
        {
          inlineData: {
            mimeType,
            data: b64Data
          }
        },
        { text: prompt }
      ]
    }
  ];

  try {
    const routerFn = opts?.aiRouterFn || aiRouter;
    const aiRes = await routerFn({
      taskType: "heavy",
      contents,
      config: {
        responseMimeType: "application/json"
      }
    });

    let elements: DetectedVisualElement[] = [];

    if (aiRes.data) {
      if (Array.isArray(aiRes.data.elements)) {
        elements = aiRes.data.elements;
      } else if (Array.isArray(aiRes.data)) {
        elements = aiRes.data;
      }
    } else if (aiRes.text) {
      try {
        const clean = aiRes.text.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/, "").trim();
        const parsed = JSON.parse(clean);
        if (Array.isArray(parsed.elements)) elements = parsed.elements;
        else if (Array.isArray(parsed)) elements = parsed;
      } catch {
        // Fallback: search for regex box_2d patterns
        const boxMatches = [...aiRes.text.matchAll(/\[\s*(\d{1,4})\s*,\s*(\d{1,4})\s*,\s*(\d{1,4})\s*,\s*(\d{1,4})\s*\]/g)];
        for (const m of boxMatches) {
          const coords = [parseInt(m[1]), parseInt(m[2]), parseInt(m[3]), parseInt(m[4])] as [number, number, number, number];
          elements.push({
            description: "Extracted visual element",
            type: "diagram",
            box_2d: coords
          });
        }
      }
    }

    // Validate and clean box coordinates
    return elements
      .filter(el => Array.isArray(el?.box_2d) && el.box_2d.length === 4)
      .map(el => ({
        description: String(el.description || "Visual Diagram"),
        type: el.type || "diagram",
        box_2d: [
          Math.max(0, Math.min(1000, Number(el.box_2d[0]) || 0)),
          Math.max(0, Math.min(1000, Number(el.box_2d[1]) || 0)),
          Math.max(0, Math.min(1000, Number(el.box_2d[2]) || 1000)),
          Math.max(0, Math.min(1000, Number(el.box_2d[3]) || 1000))
        ] as [number, number, number, number]
      }))
      .filter(el => el.box_2d[2] > el.box_2d[0] && el.box_2d[3] > el.box_2d[1]);
  } catch (err) {
    console.warn("[detectVisualElementsOnPage] AI Detection failed, proceeding without AI crops:", err);
    return [];
  }
}

/**
 * Requirement 2: Booklet Crops Engine
 * Inspects chapter page images in data/page-cache/, detects diagrams with aiRouter heavy,
 * crops them with sharp and saves to projDir/assets/crop_<index>.png
 */
export async function extractBookletCrops(opts: {
  projDir: string;
  bookId?: string;
  chapterId?: string;
  chapter?: any;
  pageCacheDir?: string;
  maxPagesToScan?: number;
  maxCropsTotal?: number;
  aiRouterFn?: (params: any) => Promise<AiRouterResponse>;
}): Promise<CropMetadata[]> {
  const {
    projDir,
    bookId,
    chapterId,
    chapter,
    maxPagesToScan = 3,
    maxCropsTotal = 6,
    aiRouterFn
  } = opts;

  const assetsDir = path.join(projDir, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  const cleanBookId = String(bookId || "book").replace(/[^a-zA-Z0-9_-]/g, "_");
  const cleanChapterId = String(chapterId || "ch").replace(/[^a-zA-Z0-9_-]/g, "_");

  // Resolve candidate page image files
  interface PageSource {
    pageNumber: number;
    filePath?: string;
    buffer?: Buffer;
  }
  const pageSources: PageSource[] = [];

  const defaultCacheDir = opts.pageCacheDir || path.join(process.cwd(), "data", "page-cache");
  const chapterCacheDir = path.join(defaultCacheDir, cleanBookId, cleanChapterId);

  if (fs.existsSync(chapterCacheDir)) {
    const files = fs.readdirSync(chapterCacheDir)
      .filter(f => /\.(png|jpg|jpeg)$/i.test(f))
      .sort((a, b) => {
        const numA = parseInt(a.replace(/\D/g, "")) || 0;
        const numB = parseInt(b.replace(/\D/g, "")) || 0;
        return numA - numB;
      });

    for (const f of files) {
      const pageNum = parseInt(f.replace(/\D/g, "")) || (pageSources.length + 1);
      pageSources.push({
        pageNumber: pageNum,
        filePath: path.join(chapterCacheDir, f)
      });
    }
  }

  // Check chapter.pages if pageSources is empty
  if (pageSources.length === 0 && Array.isArray(chapter?.pages)) {
    for (let i = 0; i < chapter.pages.length; i++) {
      const pg = chapter.pages[i];
      if (pg?.dataUrl && typeof pg.dataUrl === "string") {
        if (pg.dataUrl.startsWith("data:image/")) {
          const b64 = pg.dataUrl.replace(/^data:image\/\w+;base64,/, "");
          pageSources.push({
            pageNumber: pg.pageNumber || (i + 1),
            buffer: Buffer.from(b64, "base64")
          });
        }
      }
    }
  }

  const crops: CropMetadata[] = [];
  const pagesToScan = pageSources.slice(0, maxPagesToScan);
  let cropIndex = 1;

  for (const pageSrc of pagesToScan) {
    if (crops.length >= maxCropsTotal) break;

    const detectedElements = await detectVisualElementsOnPage(
      pageSrc.filePath ? { filePath: pageSrc.filePath } : { buffer: pageSrc.buffer },
      { aiRouterFn }
    );

    const inputData = pageSrc.filePath || pageSrc.buffer;
    if (!inputData) continue;

    for (const element of detectedElements) {
      if (crops.length >= maxCropsTotal) break;

      const cropFilename = `crop_${cropIndex}.png`;
      const cropDestPath = path.join(assetsDir, cropFilename);
      const relativePath = `assets/${cropFilename}`;

      try {
        const cropRes = await cropImageByBox(inputData, element.box_2d, cropDestPath);
        crops.push({
          id: `crop_${cropIndex}`,
          path: relativePath,
          filename: cropFilename,
          description: element.description,
          pageNumber: pageSrc.pageNumber,
          box_2d: element.box_2d,
          type: element.type,
          width: cropRes.width,
          height: cropRes.height,
          absolutePath: cropDestPath
        });
        cropIndex++;
      } catch (cropErr) {
        console.warn(`[extractBookletCrops] Failed to crop box ${JSON.stringify(element.box_2d)}:`, cropErr);
      }
    }
  }

  return crops;
}

/**
 * Extracts and persists visual diagrams from chapter booklet pages.
 * Saves cropped images to data/page-cache and optionally uploads to Supabase Storage 'book-pages'.
 * If the page has NO drawings or diagrams (only explanation/text), returns an empty array.
 */
export async function extractAndPersistChapterVisualCrops(opts: {
  bookId: string;
  chapterId: string;
  pages?: Array<{ pageNumber?: number; dataUrl?: string; pageType?: string }>;
  pageCacheDir?: string;
  maxPagesToScan?: number;
  maxCropsTotal?: number;
  aiRouterFn?: (params: any) => Promise<any>;
  uploadBufferFn?: (bucket: 'booklets' | 'book-pages' | 'book-audios' | 'book-covers', storagePath: string, buffer: Buffer, contentType: string) => Promise<string | null>;
}): Promise<ChapterVisualCrop[]> {
  const {
    bookId,
    chapterId,
    pages,
    pageCacheDir = path.join(process.cwd(), "data", "page-cache"),
    maxPagesToScan = 2,
    maxCropsTotal = 4,
    aiRouterFn,
    uploadBufferFn
  } = opts;

  const cleanBookId = String(bookId || "book").replace(/[^a-zA-Z0-9_-]/g, "_");
  const cleanChapterId = String(chapterId || "ch").replace(/[^a-zA-Z0-9_-]/g, "_");
  const targetDir = path.join(pageCacheDir, cleanBookId, cleanChapterId);
  try {
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
  } catch (dirErr) {
    console.warn("[extractAndPersistChapterVisualCrops] Directory creation notice:", dirErr);
  }

  interface PageSource {
    pageNumber: number;
    filePath?: string;
    buffer?: Buffer;
  }
  const pageSources: PageSource[] = [];

  // 1. Check disk targetDir for rendered p_*.png
  if (fs.existsSync(targetDir)) {
    const files = fs.readdirSync(targetDir)
      .filter(f => /^p_\d+\.(png|jpg|jpeg)$/i.test(f))
      .sort((a, b) => {
        const numA = parseInt(a.replace(/\D/g, "")) || 0;
        const numB = parseInt(b.replace(/\D/g, "")) || 0;
        return numA - numB;
      });

    for (const f of files) {
      const pageNum = parseInt(f.replace(/\D/g, "")) || (pageSources.length + 1);
      pageSources.push({
        pageNumber: pageNum,
        filePath: path.join(targetDir, f)
      });
    }
  }

  // 2. Check chapter pages if pageSources is empty or insufficient
  if (pageSources.length === 0 && Array.isArray(pages)) {
    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      if (pg?.pageType === 'exercise') continue;
      if (pg?.dataUrl && typeof pg.dataUrl === 'string') {
        if (pg.dataUrl.startsWith('data:image/')) {
          const b64 = pg.dataUrl.replace(/^data:image\/\w+;base64,/, '');
          pageSources.push({
            pageNumber: pg.pageNumber || (i + 1),
            buffer: Buffer.from(b64, 'base64')
          });
        } else if (pg.dataUrl.startsWith('/api/page-cache/')) {
          const rel = pg.dataUrl.replace(/^\/api\/page-cache\//, '');
          const localPath = path.join(pageCacheDir, rel);
          if (fs.existsSync(localPath)) {
            pageSources.push({
              pageNumber: pg.pageNumber || (i + 1),
              filePath: localPath
            });
          }
        } else if (pg.dataUrl.startsWith('http://') || pg.dataUrl.startsWith('https://')) {
          try {
            const urlBase = path.basename(pg.dataUrl.split('?')[0]);
            const localCandidate = path.join(targetDir, urlBase);
            if (fs.existsSync(localCandidate)) {
              pageSources.push({
                pageNumber: pg.pageNumber || (i + 1),
                filePath: localCandidate
              });
            } else {
              const fetchRes = await fetch(pg.dataUrl);
              if (fetchRes.ok) {
                const arrayBuf = await fetchRes.arrayBuffer();
                pageSources.push({
                  pageNumber: pg.pageNumber || (i + 1),
                  buffer: Buffer.from(arrayBuf)
                });
              }
            }
          } catch (fetchErr) {
            console.warn(`[Visual Assets] Cloud page fetch notice for p${pg.pageNumber}:`, fetchErr);
          }
        }
      }
    }
  }

  if (pageSources.length === 0) {
    return [];
  }

  const crops: ChapterVisualCrop[] = [];
  const candidatePages = pageSources.slice(0, maxPagesToScan);
  let cropIndex = 1;

  for (const pageSrc of candidatePages) {
    if (crops.length >= maxCropsTotal) break;

    const inputData = pageSrc.filePath ? { filePath: pageSrc.filePath } : { buffer: pageSrc.buffer };
    if (!inputData) continue;

    const detectedElements = await detectVisualElementsOnPage(inputData, {
      aiRouterFn,
      customPrompt: `
Inspect this textbook page carefully.
Your task is to detect authentic educational drawings, diagrams, charts, scientific setups, or illustrations.
CRITICAL RULES:
1. Detect ONLY actual graphic illustrations, scientific diagrams, apparatus setups, chemical structures, biological drawings, geometric figures, or data charts.
2. 🚫 STRICTLY EXCLUDE running text paragraphs, headings, page borders, banners, table of contents lines, or plain exercise questions.
3. 🚫 If this page contains ONLY explanation text, paragraphs, questions, or formulas WITHOUT diagrams or illustrations, output {"elements": []}.
For each valid visual element, output:
- "description": Concise Arabic description of the diagram (e.g. "رسم توضيحي لتركيب الخلية النباتية", "مخطط سريان الطاقة", "شكل يوضح مسار الضوء في المنشور").
- "type": "diagram" | "chart" | "formula" | "illustration".
- "box_2d": [ymin, xmin, ymax, xmax] coordinates normalized from 0 to 1000.
`
    });

    if (!Array.isArray(detectedElements) || detectedElements.length === 0) continue;

    const rawInput = pageSrc.filePath || pageSrc.buffer;
    if (!rawInput) continue;

    for (const el of detectedElements) {
      if (crops.length >= maxCropsTotal) break;
      const cropFilename = `crop_${cropIndex}.png`;
      const cropDestPath = path.join(targetDir, cropFilename);
      let cropUrl = `/api/page-cache/${cleanBookId}/${cleanChapterId}/${cropFilename}`;

      try {
        const cropRes = await cropImageByBox(rawInput, el.box_2d, cropDestPath);

        // Upload to Supabase Storage if uploadBufferFn provided
        if (uploadBufferFn && fs.existsSync(cropDestPath)) {
          try {
            const cropBuf = fs.readFileSync(cropDestPath);
            const storagePath = `${cleanBookId}/${cleanChapterId}/${cropFilename}`;
            const cloudUrl = await uploadBufferFn('book-pages', storagePath, cropBuf, 'image/png');
            if (cloudUrl) {
              cropUrl = cloudUrl;
            }
          } catch (upErr) {
            console.warn("[extractAndPersistChapterVisualCrops] Cloud upload notice:", upErr);
          }
        }

        crops.push({
          id: `crop_${cleanChapterId}_${cropIndex}`,
          url: cropUrl,
          filename: cropFilename,
          description: el.description || "رسم توضيحي من المذكرة",
          pageNumber: pageSrc.pageNumber,
          box_2d: el.box_2d,
          type: el.type || "diagram",
          width: cropRes.width,
          height: cropRes.height
        });
        cropIndex++;
      } catch (cropErr) {
        console.warn(`[extractAndPersistChapterVisualCrops] Failed to crop box ${JSON.stringify(el.box_2d)}:`, cropErr);
      }
    }
  }

  return crops;
}

/**
 * Requirement 4: Helper for video scene generator to inject visual assets into scenes
 */
export function injectVisualAssetsIntoScenes(
  scenes: any[],
  assets: {
    crops?: CropMetadata[];
    svgs?: VectorSvgResult[];
  }
): any[] {
  if (!Array.isArray(scenes) || scenes.length === 0) return scenes;

  const crops = assets.crops || [];
  const svgs = assets.svgs || [];

  let cropCursor = 0;
  let svgCursor = 0;

  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];

    // Priority 1: Inject crops into scenes that match diagrams or on hybrid intervals (e.g. scenes 1, 3, 5)
    if (crops.length > 0 && cropCursor < crops.length) {
      const isDiagramScene = sc.layoutType === "concept_hero" ||
        sc.layoutType === "split_comparison" ||
        sc.layoutType === "annotated_formula" ||
        sc.layoutType === "process_flow" ||
        i === 1 || i === 3;

      if (isDiagramScene && !sc.hybridImageAsset) {
        const crop = crops[cropCursor++];
        sc.hybridImageAsset = crop.path;
        sc.cropAsset = crop;
        sc.visualDescription = crop.description;
      }
    }

    // Priority 2: Inject vector SVG into scenes
    if (svgs.length > 0 && svgCursor < svgs.length) {
      if (!sc.vectorSvgAsset && (i % 2 === 0 || sc.icon)) {
        const svg = svgs[svgCursor++];
        sc.vectorSvgAsset = `assets/${svg.filename}`;
      }
    }
  }

  return scenes;
}

/**
 * Unified Orchestrator: Prepares all visual assets (crops + vector SVGs) for a chapter
 */
export async function prepareChapterVisualAssets(opts: {
  projDir: string;
  bookId?: string;
  chapterId?: string;
  chapter?: any;
  keywords?: string[];
  maxCrops?: number;
  aiRouterFn?: (params: any) => Promise<AiRouterResponse>;
}): Promise<VisualAssetsManifest> {
  const { projDir, bookId, chapterId, chapter, keywords = [], maxCrops = 6, aiRouterFn } = opts;
  const assetsDir = path.join(projDir, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  // 1. Extract Booklet Crops
  let crops: CropMetadata[] = [];
  try {
    crops = await extractBookletCrops({
      projDir,
      bookId,
      chapterId,
      chapter,
      maxCropsTotal: maxCrops,
      aiRouterFn
    });
  } catch (err) {
    console.warn("[prepareChapterVisualAssets] Booklet crops extraction notice:", err);
  }

  // 2. Fetch Vector SVGs for chapter keywords
  const svgs: VectorSvgResult[] = [];
  const targetKeywords = new Set<string>();

  // Add explicit keywords
  keywords.forEach(k => targetKeywords.add(k));

  // Extract keywords from chapter title and subtopics
  if (chapter?.title) {
    const titleWords = String(chapter.title).split(/\s+/).filter(w => w.length > 2);
    titleWords.slice(0, 3).forEach(w => targetKeywords.add(w));
  }
  if (Array.isArray(chapter?.sub_topics)) {
    chapter.sub_topics.slice(0, 2).forEach((s: any) => {
      if (typeof s === "string") targetKeywords.add(s);
    });
  }

  // Default fallback keywords if none provided
  if (targetKeywords.size === 0) {
    targetKeywords.add("atom");
    targetKeywords.add("book");
  }

  for (const kw of Array.from(targetKeywords).slice(0, 4)) {
    const cleanKw = normalizeIconKeyword(kw);
    const destPath = path.join(assetsDir, `icon_${cleanKw}.svg`);
    try {
      const res = await fetchFreeVectorSvg(cleanKw, destPath);
      svgs.push(res);
    } catch (err) {
      console.warn(`[prepareChapterVisualAssets] Vector SVG fetch failed for ${kw}:`, err);
    }
  }

  const stagedPaths = [
    ...crops.map(c => c.path),
    ...svgs.map(s => `assets/${s.filename}`)
  ];

  return { crops, svgs, stagedPaths };
}
