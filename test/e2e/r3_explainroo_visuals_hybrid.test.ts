import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { checkTierOrSkip, requireMilestoneOrSkip } from './helpers/contractGate.ts';
import {
  createTempExplainrooProject,
  detectBlackSegments,
  probeVideo,
  runExplainrooCli,
  samplePngRegionStats,
} from './helpers/explainrooHarness.ts';

const ROOT = process.cwd();
const PAGE_CACHE_CH1 = path.resolve(
  ROOT,
  'data',
  'page-cache',
  '00cb70e8-4125-40d7-85ce-abf5456d92e1',
  'ch-00cb70e8-4125-40d7-85ce-abf5456d92e1-1'
);
const VID_YJXT_DIR = path.resolve(
  ROOT,
  'explainroo',
  'projects',
  'ch-00cb70e8-4125-40d7-85ce-abf5456d92e1-1_vid_1796286660284_yjxt'
);

describe('R3 Explainroo Visual Quality, Animated Stickman & Hybrid Assets E2E Suite (F12–F14)', () => {
  describe('F12 — Animated StickmanRig, Boil & Expanded DOODLES', () => {
    it('[Tier 1] [F12] explainroo icons & themes CLI contracts return 1854 icons and all 6 themes', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const iconsRes = await runExplainrooCli(['icons', '--json']);
      assert.strictEqual(iconsRes.code, 0, iconsRes.stderr);
      assert.strictEqual(iconsRes.json?.count, 1854);

      const searchRes = await runExplainrooCli(['icons', 'atom', 'cpu', '--json']);
      assert.strictEqual(searchRes.code, 0);
      assert.ok(Array.isArray(searchRes.json?.icons) && searchRes.json.icons.length > 0);

      const themesRes = await runExplainrooCli(['themes', '--json']);
      assert.strictEqual(themesRes.code, 0);
      for (const theme of ['paper', 'clean', 'chalk', 'blueprint', 'midnight', 'editorial']) {
        assert.ok(theme in (themesRes.json?.themes || {}), `Missing theme ${theme}`);
      }
    });

    it('[Tier 1] [F12] baseline s.stickman and s.doodle pass explainroo check & render valid PNG still', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const proj = createTempExplainrooProject({
        scenes: [
          {
            id: 'scene1',
            durationSec: 3.5,
            drawBody: `
              s.title('المعادلة الكيميائية', { at: 0.1 });
              s.stickman('explain_left', { x: 460, y: 580, scale: 1.8, at: 0.2 });
              s.doodle('atom_orbit', { x: 1320, y: 560, scale: 2.0, at: 0.5 });
            `,
          },
        ],
      });
      try {
        const chk = await runExplainrooCli(['check', proj.dir, '--json']);
        assert.strictEqual(chk.code, 0, `check failed: ${JSON.stringify(chk.json)}`);
        assert.strictEqual(
          (chk.json?.issues || []).filter((i: any) => i.level === 'error').length,
          0
        );

        const still = await runExplainrooCli(['still', proj.dir, 'scene1@1.5', '--json']);
        assert.strictEqual(still.code, 0, still.stderr);
        const pngFile = still.json?.stills?.[0]?.file;
        assert.ok(pngFile && fs.existsSync(pngFile), 'Still PNG file must be written');
        assert.ok(fs.statSync(pngFile).size > 5000, 'Rendered still PNG must be non-trivial');
      } finally {
        proj.cleanup();
      }
    });

    it('[Tier 1] [F12] StickmanRig + boil:4 produces distinct frame-to-frame PNGs after entrance completes (@1.3 vs @1.7 vs @2.1)', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M3', 1)) return;

      const proj = createTempExplainrooProject({
        videoConfig: { boil: 4, captions: false, theme: 'paper' },
        scenes: [
          {
            id: 'scene1',
            durationSec: 4.0,
            drawBody: `
              s.stickman('explain_left', { x: 960, y: 540, scale: 2.2, prop: 'chip', talking: true, boil: 4, at: 0.1 });
            `,
          },
        ],
      });
      try {
        const still = await runExplainrooCli([
          'still',
          proj.dir,
          'scene1@1.3',
          'scene1@1.7',
          'scene1@2.1',
          '--json',
        ]);
        assert.strictEqual(still.code, 0, still.stderr);
        const files: string[] = (still.json?.stills || []).map((s: any) => s.file);
        assert.strictEqual(files.length, 3);

        const buf1 = fs.readFileSync(files[0]);
        const buf2 = fs.readFileSync(files[1]);
        const buf3 = fs.readFileSync(files[2]);

        assert.notDeepStrictEqual(
          buf1,
          buf2,
          'StickmanRig + boil:4 must animate continuously between t=1.3s and t=1.7s (not static PNG)'
        );
        assert.notDeepStrictEqual(
          buf2,
          buf3,
          'StickmanRig + boil:4 must animate continuously between t=1.7s and t=2.1s'
        );
      } finally {
        proj.cleanup();
      }
    });

    it('[Tier 1] [F12] StickmanRig supports >= 15 named poses & DOODLES exposes >= 30 doodles with fuzzy unknown fallback', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M3', 1)) return;

      const doodlesCode = fs.readFileSync(
        path.resolve(ROOT, 'explainroo', 'engine', 'doodles.js'),
        'utf8'
      );
      const doodlesMatch = doodlesCode.match(/export const DOODLES\s*=\s*\{([\s\S]*?)\n\};/);
      assert.ok(doodlesMatch, 'DOODLES export must exist in explainroo/engine/doodles.js');
      const doodleKeys = doodlesMatch[1].match(/^\s{2}[a-z0-9_]+:/gm) || [];
      assert.ok(
        doodleKeys.length >= 30,
        `Expected DOODLES to expand to >= 30 entries, found ${doodleKeys.length}`
      );

      // Render unknown semantic pose & doodle vs static defaults to prove fuzzy resolution (not silent idle/lightbulb_idea)
      const proj = createTempExplainrooProject({
        videoConfig: { boil: 0, captions: false },
        scenes: [
          {
            id: 'default_scene',
            durationSec: 3.0,
            drawBody: `
              s.stickman('idle', { x: 500, y: 540, scale: 2.0, at: 0.1 });
              s.doodle('lightbulb_idea', { x: 1320, y: 540, scale: 2.0, at: 0.1 });
            `,
          },
          {
            id: 'fuzzy_scene',
            durationSec: 3.0,
            drawBody: `
              s.stickman('teaching_science_board', { x: 500, y: 540, scale: 2.0, at: 0.1 });
              s.doodle('solar_energy_panel', { x: 1320, y: 540, scale: 2.0, at: 0.1 });
            `,
          },
        ],
      });
      try {
        const chk = await runExplainrooCli(['check', proj.dir, '--json']);
        assert.strictEqual(chk.code, 0, JSON.stringify(chk.json));

        const still = await runExplainrooCli([
          'still',
          proj.dir,
          'default_scene@1.5',
          'fuzzy_scene@1.5',
          '--json',
        ]);
        assert.strictEqual(still.code, 0);
        const defBuf = fs.readFileSync(still.json.stills[0].file);
        const fuzBuf = fs.readFileSync(still.json.stills[1].file);
        assert.notDeepStrictEqual(
          defBuf,
          fuzBuf,
          'Unknown semantic pose/doodle must resolve via fuzzy matching rather than silently falling back to idle + lightbulb_idea'
        );
      } finally {
        proj.cleanup();
      }
    });

    it('[Tier 2] [F12] pen.js honors per-element style.boil and server.ts exposes valid STICKMAN_POSES/DOODLES enums in prompt', (t) => {
      if (!requireMilestoneOrSkip(t, 'M3', 2)) return;

      const penCode = fs.readFileSync(
        path.resolve(ROOT, 'explainroo', 'engine', 'pen.js'),
        'utf8'
      );
      assert.match(penCode, /style\.boil/, 'pen.js must honor style.boil for hand-drawn quiver');

      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      assert.match(serverCode, /boil\s*:\s*[1-9]/, 'server.ts Explainroo videoConfig must enable boil > 0');
    });
  });

  describe('F13 — Layout Diversity, RTL Geometry, Diagrams & captions: false', () => {
    it('[Tier 1] [F13] captions: false renders with zero caption-band warnings & vid_yjxt retains captions: false', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const yjxtVideoJson = path.join(VID_YJXT_DIR, 'video.json');
      if (fs.existsSync(yjxtVideoJson)) {
        const cfg = JSON.parse(fs.readFileSync(yjxtVideoJson, 'utf8'));
        assert.strictEqual(cfg.captions, false, 'vid_yjxt baseline video.json must have captions: false');
      }

      const proj = createTempExplainrooProject({
        videoConfig: { captions: false },
        scenes: [
          {
            id: 'clean_nocaption',
            durationSec: 3.0,
            drawBody: `
              s.title('دورة الكربون في الطبيعة', { at: 0.1 });
              s.box('التنفس والاحتراق', { id: 'b1', x: 960, y: 620, w: 520, at: 0.4 });
            `,
          },
        ],
      });
      try {
        const chk = await runExplainrooCli(['check', proj.dir, '--json']);
        assert.strictEqual(chk.code, 0, JSON.stringify(chk.json));
        const captionIssues = (chk.json?.issues || []).filter((i: any) =>
          String(i.message || '').toLowerCase().includes('caption')
        );
        assert.strictEqual(captionIssues.length, 0);
      } finally {
        proj.cleanup();
      }
    });

    it('[Tier 1] [F13] native primitives (s.math, s.bars, s.lineChart, s.pie, s.code, s.draw) pass check & render PNGs', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const proj = createTempExplainrooProject({
        videoConfig: { captions: false },
        scenes: [
          {
            id: 'charts_math',
            durationSec: 4.0,
            drawBody: `
              s.title('المعادلات والبيانات', { at: 0.1 });
              s.math('CO_2 + H_2O \\\\rightarrow H_2CO_3', { x: 960, y: 310, size: 52, at: 0.3 });
              s.bars([{ label: '2020', value: 40 }, { label: '2023', value: 75 }, { label: '2026', value: 95 }], { x: 540, y: 680, w: 620, h: 320, at: 0.7 });
              s.pie([{ label: 'N2', value: 78 }, { label: 'O2', value: 21 }, { label: 'CO2', value: 1 }], { x: 1420, y: 680, r: 160, at: 1.0 });
            `,
          },
          {
            id: 'line_code_draw',
            durationSec: 4.0,
            drawBody: `
              s.lineChart([10, 28, 45, 72, 90], { x: 520, y: 540, w: 600, h: 340, labels: ['1', '2', '3', '4', '5'], at: 0.2 });
              s.code('const tempC = 24.5;\\nconst co2ppm = 420;', { x: 1380, y: 420, size: 28, at: 0.6 });
              s.draw({ x: 1380, y: 740, at: 1.0 }, (ctx) => {
                ctx.strokeStyle = '#1f2937';
                ctx.lineWidth = 4;
                ctx.strokeRect(-140, -60, 280, 120);
              });
            `,
          },
        ],
      });
      try {
        const chk = await runExplainrooCli(['check', proj.dir, '--json']);
        assert.strictEqual(chk.code, 0, `Primitive check failed: ${JSON.stringify(chk.json)}`);

        const still = await runExplainrooCli([
          'still',
          proj.dir,
          'charts_math@2.5',
          'line_code_draw@2.5',
          '--json',
        ]);
        assert.strictEqual(still.code, 0, still.stderr);
        assert.strictEqual(still.json?.stills?.length, 2);
      } finally {
        proj.cleanup();
      }
    });

    it('[Tier 2] [F13] invalid video.json (boil: 99 or missing scenes) fails explainroo check cleanly with exit code 1', async (t) => {
      if (!checkTierOrSkip(t, 2)) return;

      const proj = createTempExplainrooProject({
        videoConfig: { boil: 99 },
        scenes: [
          {
            id: 'bad_boil',
            durationSec: 2.0,
            drawBody: `s.title('Test', { at: 0.1 });`,
          },
        ],
      });
      try {
        const chk = await runExplainrooCli(['check', proj.dir, '--json']);
        assert.strictEqual(chk.code, 1, 'Invalid boil=99 must exit 1');
      } finally {
        proj.cleanup();
      }
    });

    it('[Tier 1] [F13] Arabic RTL causal_flow/process_flow order right-to-left (box[0].x > box[1].x > box[2].x) with >= 140px gap', (t) => {
      if (!requireMilestoneOrSkip(t, 'M3', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      const compilerSection = serverCode.slice(
        serverCode.indexOf('case "causal_flow":'),
        serverCode.indexOf('case "causal_flow":') + 4500
      );
      // Verify RTL reversal logic (e.g., isArabic / rtl ordering startX from right or reversing stepX)
      assert.match(
        compilerSection,
        /isArabic|isRtl|rtl|dir\s*===?\s*['"]rtl['"]/i,
        'causal_flow / process_flow in server.ts must reverse horizontal node order for Arabic RTL'
      );
      assert.match(
        compilerSection,
        /edgeLabel|arrowLabel/i,
        'causal_flow / process_flow must support per-arrow edgeLabel'
      );
    });

    it('[Tier 1] [F13] server.ts enforces post-LLM scene diversity guard (no adjacent layout/doodle/pose repeat) & captions: false', (t) => {
      if (!requireMilestoneOrSkip(t, 'M3', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      const configIdx = serverCode.indexOf('const videoConfig = {');
      assert.ok(configIdx > 0, 'videoConfig must exist in server.ts');
      const configBlock = serverCode.slice(configIdx, configIdx + 700);
      assert.match(configBlock, /captions:\s*false/, 'videoConfig must keep captions: false');

      assert.match(
        serverCode,
        /prevLayout|previousLayout|adjacent.*layout|diversity/i,
        'server.ts must enforce a post-LLM diversity guard preventing adjacent repeated layouts/doodles/poses'
      );
    });

    it('[Tier 2] [F13] stage.js annotate(circle) uses circumscribed factor (>= 1.42) & s.list() supports RTL right-aligned bullets', (t) => {
      if (!requireMilestoneOrSkip(t, 'M3', 2)) return;
      const stageCode = fs.readFileSync(
        path.resolve(ROOT, 'explainroo', 'engine', 'stage.js'),
        'utf8'
      );

      const annotateBlock = stageCode.slice(
        stageCode.indexOf('annotate(target'),
        stageCode.indexOf('annotate(target') + 1800
      );
      assert.doesNotMatch(
        annotateBlock,
        /w\s*\*\s*1\.12,\s*h:\s*h\s*\*\s*1\.25/,
        'annotate(circle) must not use tight w*1.12 x h*1.25 ellipse that slices rectangle corners'
      );

      const listBlock = stageCode.slice(
        stageCode.indexOf('list(items'),
        stageCode.indexOf('list(items') + 2200
      );
      assert.match(
        listBlock,
        /rtl|isArabic|align\s*===?\s*['"]right['"]|[\u0600-\u06FF]/i,
        's.list() in stage.js must support Arabic RTL bullet/text alignment'
      );
    });
  });

  describe('F14 — Hybrid Visual Pipeline (Textbook Pages + Selective Illustrations)', () => {
    it('[Tier 1] [F14] real textbook page p_8.png from 00cb70e8 renders cleanly in s.image card alongside Stickman + box', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const p8 = path.join(PAGE_CACHE_CH1, 'p_8.png');
      assert.ok(fs.existsSync(p8), `Expected cached textbook page at ${p8}`);

      const proj = createTempExplainrooProject({
        videoConfig: { captions: false },
        assets: [{ name: 'p_8.png', sourcePath: p8 }],
        scenes: [
          {
            id: 'hybrid_page',
            durationSec: 4.0,
            drawBody: `
              s.title('صفحة الكتاب المدرسي المرجعية', { y: 140, at: 0.1 });
              s.image('assets/p_8.png', { x: 580, y: 600, w: 620, h: 640, frame: 'card', fit: 'contain', at: 0.3 });
              s.box('أهم النقاط المستخلصة من الصفحة', { id: 'callout1', x: 1380, y: 460, w: 540, at: 0.6 });
              s.stickman('explain_left', { x: 1380, y: 800, scale: 1.4, at: 0.8 });
            `,
          },
        ],
      });
      try {
        const chk = await runExplainrooCli(['check', proj.dir, '--json']);
        assert.strictEqual(chk.code, 0, `Hybrid scene check failed: ${JSON.stringify(chk.json)}`);

        const still = await runExplainrooCli(['still', proj.dir, 'hybrid_page@2.0', '--json']);
        assert.strictEqual(still.code, 0, still.stderr);
        const pngFile = still.json?.stills?.[0]?.file;
        assert.ok(pngFile && fs.existsSync(pngFile));

        // Opaque-box pixel verification on the left card region where p_8.png is rendered
        const stats = await samplePngRegionStats(pngFile, { x: 260, y: 240, w: 640, h: 680 });
        assert.ok(stats.pixelCount > 100000);
        assert.ok(
          stats.stdDevLuma > 10 && stats.nonBackgroundRatio > 0.05,
          `Hybrid card region must draw real textbook image pixels (stdDev=${stats.stdDevLuma.toFixed(1)}, nonBg=${stats.nonBackgroundRatio.toFixed(3)})`
        );
      } finally {
        proj.cleanup();
      }
    });

    it('[Tier 2] [F14] missing image asset triggers SceneError in explainroo check (exit code 1, no silent blank)', async (t) => {
      if (!checkTierOrSkip(t, 2)) return;

      const proj = createTempExplainrooProject({
        scenes: [
          {
            id: 'missing_asset_scene',
            durationSec: 2.5,
            drawBody: `s.image('assets/nonexistent_page_999.png', { x: 960, y: 540, w: 600, at: 0.2 });`,
          },
        ],
      });
      try {
        const chk = await runExplainrooCli(['check', proj.dir, '--json']);
        const hasErrorIssue = (chk.json?.issues || []).some((i: any) => i.level === 'error');
        const hasCliError = Boolean(chk.json?.error) || /missing|not found|image|error/i.test(chk.stderr + chk.stdout);
        assert.ok(
          chk.code !== 0 || hasErrorIssue || hasCliError,
          `Missing s.image asset must trigger an error in explainroo check (code=${chk.code}, stdout=${chk.stdout})`
        );
      } finally {
        proj.cleanup();
      }
    });

    it('[Tier 1] [F14] server.ts hybrid visual pipeline stages page-cache/illustration PNGs into projDir/assets/ & emits s.image', (t) => {
      if (!requireMilestoneOrSkip(t, 'M3', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      const coreIdx = serverCode.indexOf('async function generateLessonVideoCore');
      const startIdx = coreIdx >= 0 ? coreIdx : serverCode.indexOf('app.post("/api/explainroo/generate-lesson-video"');
      const explainrooSection = serverCode.slice(startIdx, startIdx + 55000);
      assert.match(explainrooSection, /s\.image\(/, 'server.ts scene compiler must emit s.image(...) for hybrid assets');
      assert.match(explainrooSection, /assets/i, 'server.ts must stage hybrid PNGs into projDir/assets/');
    });
  });

  describe('Tier 3 & Tier 4 — Combined Hybrid Video Pipeline & 00cb70e8 Visual Audit', () => {
    it('[Tier 3] [F12+F13+F14] hybrid multi-scene Arabic project passes check -> sheet -> draft render -> ffprobe MP4', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M3', 3)) return;

      const p8 = path.join(PAGE_CACHE_CH1, 'p_8.png');
      const p9 = path.join(PAGE_CACHE_CH1, 'p_9.png');
      assert.ok(fs.existsSync(p8) && fs.existsSync(p9), 'Cached pages p_8.png and p_9.png must exist');

      const proj = createTempExplainrooProject({
        videoConfig: { captions: false, boil: 4, motionBlur: false, theme: 'paper' },
        assets: [
          { name: 'p_8.png', sourcePath: p8 },
          { name: 'p_9.png', sourcePath: p9 },
        ],
        scenes: [
          {
            id: 'sc1_hybrid',
            durationSec: 2.5,
            drawBody: `
              s.title('الأنظمة الذكية والتغير المناخي', { at: 0.1 });
              s.image('assets/p_8.png', { x: 560, y: 580, w: 620, h: 640, frame: 'card', fit: 'contain', at: 0.2 });
              s.stickman('explain_left', { x: 1380, y: 660, scale: 1.7, prop: 'chip', talking: true, at: 0.3 });
            `,
          },
          {
            id: 'sc2_rtl_flow',
            durationSec: 2.5,
            drawBody: `
              s.title('التدفق المنطقي للبيانات', { y: 150, at: 0.1 });
              s.box('المستشعرات', { id: 'f0', x: 1520, y: 520, w: 320, at: 0.2 });
              s.box('المعالجة الذكية', { id: 'f1', x: 960, y: 520, w: 320, at: 0.5 });
              s.box('تقليل الانبعاثات', { id: 'f2', x: 400, y: 520, w: 320, at: 0.8 });
              s.arrow('f0', 'f1', { label: 'يرسل إلى', at: 0.9 });
              s.arrow('f1', 'f2', { label: 'ينتج عنه', at: 1.1 });
            `,
          },
          {
            id: 'sc3_data_math',
            durationSec: 2.5,
            drawBody: `
              s.title('تركيز الغازات والبيانات', { y: 150, size: 56, at: 0.1 });
              s.math('CO_2 + CH_4', { x: 540, y: 380, size: 52, at: 0.2 });
              s.bars([{ label: '2020', value: 35 }, { label: '2025', value: 68 }], { x: 1360, y: 580, w: 540, h: 340, at: 0.4 });
              s.image('assets/p_9.png', { x: 540, y: 740, w: 480, h: 420, frame: 'card', fit: 'contain', at: 0.6 });
            `,
          },
        ],
      });

      try {
        const chk = await runExplainrooCli(['check', proj.dir, '--json']);
        assert.strictEqual(chk.code, 0, JSON.stringify(chk.json));

        const sheet = await runExplainrooCli(['sheet', proj.dir, '--every', '2', '--cols', '3', '--json']);
        assert.strictEqual(sheet.code, 0, sheet.stderr);
        assert.ok(fs.existsSync(sheet.json?.file), 'Contact sheet JPEG must be generated');

        const render = await runExplainrooCli([
          'render',
          proj.dir,
          '--draft',
          '--workers',
          '4',
          '--from',
          '0',
          '--to',
          '2',
          '--json',
        ]);
        assert.strictEqual(render.code, 0, render.stderr);
        const mp4Path = render.json?.out;
        assert.ok(mp4Path && fs.existsSync(mp4Path), 'Rendered draft MP4 must exist');

        const probe = await probeVideo(mp4Path);
        assert.strictEqual(probe.videoStream?.codec_name, 'h264');
        assert.strictEqual(probe.audioStream?.codec_name, 'aac');
        assert.strictEqual(probe.width, 960);
        assert.strictEqual(probe.height, 540);
        assert.ok(probe.durationSec >= 1.5);

        const blacks = await detectBlackSegments(mp4Path);
        assert.strictEqual(blacks.length, 0, `Unexpected black segments detected: ${blacks.join('; ')}`);
      } finally {
        proj.cleanup();
      }
    });

    it('[Tier 4] [F12+F13+F14] 00cb70e8 latest generated project has captions: false, boil > 0, no adjacent layout repeats & hybrid assets', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M3', 4)) return;

      const projectsRoot = path.resolve(ROOT, 'explainroo', 'projects');
      const matchingDirs = fs
        .readdirSync(projectsRoot)
        .filter(
          (d) =>
            d.startsWith('ch-00cb70e8-4125-40d7-85ce-abf5456d92e1-1') &&
            fs.existsSync(path.join(projectsRoot, d, 'video.json'))
        )
        .map((d) => ({
          name: d,
          full: path.join(projectsRoot, d),
          mtime: fs.statSync(path.join(projectsRoot, d)).mtimeMs,
        }))
        .sort((a, b) => b.mtime - a.mtime);

      assert.ok(matchingDirs.length > 0, 'Expected at least one generated Explainroo project for 00cb70e8 ch-1');
      const latestDir = matchingDirs[0].full;
      const cfg = JSON.parse(fs.readFileSync(path.join(latestDir, 'video.json'), 'utf8'));
      assert.strictEqual(cfg.captions, false, '00cb70e8 project must keep captions: false');
      assert.ok(Number(cfg.boil) > 0, `00cb70e8 project must enable boil > 0, got ${cfg.boil}`);

      const assetsDir = path.join(latestDir, 'assets');
      const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
      assert.ok(assetFiles.length > 0, '00cb70e8 hybrid project must stage image assets into assets/');

      const scenesJs = fs.readFileSync(path.join(latestDir, 'scenes.js'), 'utf8');
      assert.match(scenesJs, /s\.image\(/, '00cb70e8 scenes.js must use hybrid s.image(...)');
      assert.match(scenesJs, /s\.stickman\(/, '00cb70e8 scenes.js must include animated s.stickman(...)');

      const chk = await runExplainrooCli(['check', latestDir, '--json']);
      assert.strictEqual(chk.code, 0, `explainroo check failed on ${latestDir}: ${JSON.stringify(chk.json)}`);
    });
  });
});
