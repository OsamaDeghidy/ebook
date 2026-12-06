import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import sharp from 'sharp';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cropImageByBox, fetchFreeVectorSvg } from '../../server/services/visualAssetExtractor';
import { createTempExplainrooProject, runExplainrooCli } from './helpers/explainrooHarness';

describe('Phase 4: Rendering Pipeline & Visual Asset Extraction E2E Test', () => {
  it('Verifies image crop with sharp, Iconify vector SVG fetch, and Explainroo 3-scene draft render with zero clipping', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pipeline_test_'));
    const testImg = path.join(tmpDir, 'source.png');
    const cropDest = path.join(tmpDir, 'crop_1.png');
    const svgDest = path.join(tmpDir, 'atom.svg');

    // 1. Sharp crop verification
    await sharp({
      create: {
        width: 1000,
        height: 1000,
        channels: 4,
        background: { r: 230, g: 240, b: 255, alpha: 1 },
      },
    })
      .composite([
        {
          input: Buffer.from('<svg width="400" height="300"><rect width="400" height="300" fill="#10B981"/></svg>'),
          top: 100,
          left: 100,
        },
      ])
      .png()
      .toFile(testImg);

    const cropRes = await cropImageByBox(testImg, [100, 100, 400, 500], cropDest);
    assert.ok(fs.existsSync(cropDest), 'crop_1.png must be saved on disk');
    assert.strictEqual(cropRes.width, 400);
    assert.strictEqual(cropRes.height, 300);

    // 2. Iconify SVG fetch verification
    const svgRes = await fetchFreeVectorSvg('atom', svgDest);
    assert.ok(svgRes.success, 'fetchFreeVectorSvg must succeed');
    assert.ok(fs.existsSync(svgDest), 'atom.svg must be saved on disk');
    const svgContent = fs.readFileSync(svgDest, 'utf8');
    assert.ok(svgContent.includes('<svg'), 'atom.svg must contain valid SVG elements');

    // 3. 3-scene Explainroo project setup
    const proj = createTempExplainrooProject({
      videoConfig: {
        title: 'Phase 4 Pipeline Verification',
        captions: false,
        theme: 'paper',
        camera: 'auto',
      },
      assets: [
        { name: 'crop_1.png', sourcePath: cropDest },
        { name: 'atom.svg', sourcePath: svgDest },
      ],
      scenes: [
        {
          id: 'scene1_crop',
          durationSec: 3.5,
          narration: 'المشهد الأول يوضح الصورة المستخرجة والمقصوصة بدقة من الكتاب المدرسي',
          drawBody: `
            s.title('المخطط التعليمي المستخرج', { y: 120, at: 0.1 });
            s.image('assets/crop_1.png', { x: 600, y: 550, w: 420, h: 320, frame: 'card', at: 0.2 });
            s.box('البيانات المستخلصة', { id: 'info1', x: 1350, y: 480, w: 400, at: 0.4 });
            s.stickman('explain_left', { x: 1350, y: 780, scale: 1.5, at: 0.6 });
          `,
        },
        {
          id: 'scene2_vector',
          durationSec: 3.5,
          narration: 'المشهد الثاني يحتوي على أيقونة المتجهات ومعادلة الطاقة الشهيرة',
          drawBody: `
            s.title('النموذج الذري والمعادلة', { y: 120, at: 0.1 });
            s.image('assets/atom.svg', { x: 600, y: 550, w: 320, h: 320, frame: 'none', at: 0.2 });
            s.math('E = mc^2', { id: 'eq1', x: 1350, y: 480, size: 70, color: 'accent', at: 0.4 });
            s.box('طاقة الكتلة المكافئة', { id: 'eqbox', x: 1350, y: 680, w: 400, at: 0.6 });
            s.arrow('eq1', 'eqbox', { at: 0.8 });
          `,
        },
        {
          id: 'scene3_widget',
          durationSec: 3.5,
          narration: 'المشهد الثالث يستعرض الذكاء البصري والرسوم البيانية المتقدمة',
          drawBody: `
            s.title('تحليل البيانات الإحصائية', { y: 120, at: 0.1 });
            s.bars([
              { label: 'الربع الأول', value: 35, color: 'blue' },
              { label: 'الربع الثاني', value: 75, color: 'accent' },
              { label: 'الربع الثالث', value: 90, color: 'green' }
            ], { x: 960, y: 600, w: 700, h: 380, at: 0.3 });
            s.stickman('idle', { x: 260, y: 720, scale: 1.4, at: 0.5 });
          `,
        },
      ],
    });

    try {
      // 4. Verification of Explainroo check (no clipping or errors)
      const checkRes = await runExplainrooCli(['check', proj.dir, '--json']);
      assert.strictEqual(checkRes.code, 0, `Check failed with code ${checkRes.code}`);
      const errors = (checkRes.json?.issues || []).filter((i: any) => i.level === 'error');
      const warnings = (checkRes.json?.issues || []).filter((i: any) => i.level === 'warn');
      assert.strictEqual(errors.length, 0, `Expected 0 check errors, got: ${JSON.stringify(errors)}`);
      assert.strictEqual(warnings.length, 0, `Expected 0 check warnings, got: ${JSON.stringify(warnings)}`);

      // 5. Render draft execution
      const renderRes = await runExplainrooCli(['render', proj.dir, '--draft', '--workers', '2']);
      assert.strictEqual(renderRes.code, 0, `Render failed with code ${renderRes.code}`);

      const draftVideoPath = path.join(proj.dir, 'out', 'draft.mp4');
      assert.ok(fs.existsSync(draftVideoPath), 'draft.mp4 must exist in project out/');
      const stat = fs.statSync(draftVideoPath);
      assert.ok(stat.size > 50000, `draft.mp4 size (${stat.size} bytes) must be > 50KB`);
    } finally {
      proj.cleanup();
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {}
    }
  });
});
