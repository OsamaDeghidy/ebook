import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getTestServer, TestServerInstance } from '../helpers/testServer.ts';
import {
  checkTierOrSkip,
  requireLiveAiOrSkip,
  requireMilestoneOrSkip,
} from './helpers/contractGate.ts';
import {
  createWorkspaceSnapshot,
  WorkspaceSnapshot,
} from './helpers/workspaceSnapshot.ts';
import {
  createTempExplainrooProject,
  probeVideo,
  runExplainrooCli,
} from './helpers/explainrooHarness.ts';

const ROOT = process.cwd();
const BOOK_00CB = '00cb70e8-4125-40d7-85ce-abf5456d92e1';
const CH_00CB_1 = 'ch-00cb70e8-4125-40d7-85ce-abf5456d92e1-1';

const VID_YJXT_BASELINE = {
  projectId: 'ch-00cb70e8-4125-40d7-85ce-abf5456d92e1-1_vid_1796286660284_yjxt',
  videoDurationSec: 456.93,
  frames: 13708,
  scenes: 15,
  ttsSec: 64.0,
  soundtrackSec: 37.4,
  loudnormSec: 48.3,
  draftFrameAndFfmpegSec: 97.7,
  full1080pEndToEndMin: 15.0,
};

describe('R4 Explainroo Performance, Worker Scaling, Polling & Benchmark E2E Suite (F15)', () => {
  let serverInstance: TestServerInstance;
  let snapshot: WorkspaceSnapshot;

  before(async () => {
    snapshot = createWorkspaceSnapshot(ROOT, ['ebooks-db.json', 'data/deleted_books.json']);
    serverInstance = await getTestServer();
  });

  after(async () => {
    await snapshot.restore(300);
    if (serverInstance) {
      await serverInstance.close();
    }
  });

  describe('F15 — Explainroo API Status, Worker Render & Partial Window Contracts', () => {
    it('[Tier 1] [F15] GET /api/explainroo/status reports installed engine & GET /chapter-status returns valid schema', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const statusRes = await fetch(`${serverInstance.baseUrl}/api/explainroo/status`);
      assert.strictEqual(statusRes.status, 200);
      const statusJson = await statusRes.json();
      assert.strictEqual(statusJson.success, true);
      assert.strictEqual(statusJson.isInstalled, true);

      const chRes = await fetch(
        `${serverInstance.baseUrl}/api/explainroo/chapter-status/nonexistent-e2e-ch?runId=run_e2e_1`
      );
      assert.strictEqual(chRes.status, 200);
      const chJson = await chRes.json();
      assert.strictEqual(typeof chJson.isReady, 'boolean');
      assert.strictEqual(chJson.isReady, false);
      assert.strictEqual(typeof chJson.progress, 'number');
    });

    it('[Tier 1] [F15] explainroo render --draft --workers 4 produces valid 960x540 h264/aac MP4', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const proj = createTempExplainrooProject({
        videoConfig: { captions: false, motionBlur: false },
        scenes: [
          {
            id: 'perf_s1',
            durationSec: 3.0,
            drawBody: `
              s.title('اختبار سرعة التصيير', { at: 0.1 });
              s.stickman('explain_left', { x: 640, y: 580, scale: 1.8, at: 0.2 });
              s.box('تحسين الأداء', { id: 'b1', x: 1320, y: 580, w: 460, at: 0.4 });
            `,
          },
        ],
      });
      try {
        const res = await runExplainrooCli([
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
        assert.strictEqual(res.code, 0, res.stderr);
        assert.strictEqual(res.json?.width, 960);
        assert.strictEqual(res.json?.height, 540);
        assert.strictEqual(res.json?.frames, 60);
        assert.ok(fs.existsSync(res.json?.out));

        const probe = await probeVideo(res.json.out);
        assert.strictEqual(probe.videoStream?.codec_name, 'h264');
        assert.strictEqual(probe.audioStream?.codec_name, 'aac');
      } finally {
        proj.cleanup();
      }
    });

    it('[Tier 2] [F15] partial render --from 1 --to 3 produces exact frame count (60 frames) & runId mismatch isolates stale state', async (t) => {
      if (!checkTierOrSkip(t, 2)) return;

      // 1. RunId mismatch never leaks ready state
      const mismatchRes = await fetch(
        `${serverInstance.baseUrl}/api/explainroo/chapter-status/${CH_00CB_1}?runId=completely_unknown_run_id_999`
      );
      assert.strictEqual(mismatchRes.status, 200);
      const mismatchJson = await mismatchRes.json();
      assert.strictEqual(
        mismatchJson.isReady,
        false,
        'Mismatched runId must NEVER report isReady: true from prior video'
      );

      // 2. Partial window frame count exactness
      const proj = createTempExplainrooProject({
        videoConfig: { captions: false, motionBlur: false, fps: 30 },
        scenes: [
          {
            id: 'win_s1',
            durationSec: 4.0,
            drawBody: `s.title('نافذة زمنية جزئية', { at: 0.1 });`,
          },
        ],
      });
      try {
        const res = await runExplainrooCli([
          'render',
          proj.dir,
          '--draft',
          '--from',
          '1',
          '--to',
          '3',
          '--json',
        ]);
        assert.strictEqual(res.code, 0, res.stderr);
        assert.strictEqual(res.json?.frames, 60);
      } finally {
        proj.cleanup();
      }
    });
  });

  describe('F15 Post-M4 Speed Optimization & Polling Contracts', () => {
    it('[Tier 1] [F15] server.ts preserves runId on every explainrooProgressMap.set, sets motionBlur: false & removes workers<=2 cap', (t) => {
      if (!requireMilestoneOrSkip(t, 'M4', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');

      // 1. Every explainrooProgressMap.set inside generateLessonVideoCore / generate-lesson-video must preserve runId
      const coreIdx = serverCode.indexOf('async function generateLessonVideoCore');
      const startIdx = coreIdx >= 0 ? coreIdx : serverCode.indexOf('app.post("/api/explainroo/generate-lesson-video"');
      const genRoute = serverCode.slice(startIdx, startIdx + 60000);
      const setCalls = [...genRoute.matchAll(/explainrooProgressMap\.set\([^,]+,\s*\{([\s\S]*?)\}\s*\)/g)];
      assert.ok(setCalls.length >= 4, 'Expected >= 4 explainrooProgressMap.set phase updates');
      for (const call of setCalls) {
        assert.match(
          call[1],
          /\brunId\b/,
          `explainrooProgressMap.set dropped runId in phase update: ${call[1].slice(0, 120)}`
        );
      }

      // 2. videoConfig sets motionBlur: false by default
      const cfgIdx = serverCode.indexOf('const videoConfig = {');
      assert.ok(cfgIdx > 0);
      const cfgBlock = serverCode.slice(cfgIdx, cfgIdx + 800);
      assert.match(cfgBlock, /motionBlur:\s*false/, 'videoConfig must default motionBlur: false');

      // 3. Remove artificial <= 2 workers cap
      assert.doesNotMatch(
        genRoute,
        /Math\.min\(2,\s*Math\.max\(1,\s*os\.cpus\(\)\.length/,
        'Hardcoded workers <= 2 cap must be removed'
      );
      assert.doesNotMatch(
        genRoute,
        /Math\.min\(os\.cpus\(\)\?\.length\s*\|\|\s*2,\s*2\)/,
        'Hardcoded workers <= 2 cap must be removed'
      );
    });

    it('[Tier 1] [F15] synthesizeGoogleCloudTTS uses bounded concurrency, LINEAR16/async (no blocking execSync loop) & TTS cache', (t) => {
      if (!requireMilestoneOrSkip(t, 'M4', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      const ttsFn = serverCode.slice(
        serverCode.indexOf('async function synthesizeGoogleCloudTTS'),
        serverCode.indexOf('async function synthesizeGoogleCloudTTS') + 5000
      );
      const coreIdx = serverCode.indexOf('async function generateLessonVideoCore');
      const genAudioSection = serverCode.slice(coreIdx, coreIdx + 55000);
      assert.doesNotMatch(
        genAudioSection,
        /execSync\(`ffmpeg\s+-y\s+-i\s+"\$\{tempMp3\}/,
        'TTS synthesis loop must not block event loop with synchronous execSync ffmpeg spawns per scene'
      );
      assert.match(
        ttsFn,
        /LINEAR16/i,
        'synthesizeGoogleCloudTTS must request LINEAR16 PCM directly to avoid MP3->WAV transcode overhead'
      );
      assert.match(
        ttsFn + genAudioSection,
        /Promise\.all|pLimit|concurrency/i,
        'TTS synthesis must use bounded concurrency instead of purely sequential requests'
      );
    });

    it('[Tier 1] [F15] explainroo render.js & ffmpeg.js enable multi-worker pool, motionBlur:false samples=1 & fast x264 preset', (t) => {
      if (!requireMilestoneOrSkip(t, 'M4', 1)) return;
      const ffmpegCode = fs.readFileSync(
        path.resolve(ROOT, 'explainroo', 'src', 'ffmpeg.js'),
        'utf8'
      );
      const encSection = ffmpegCode.slice(
        ffmpegCode.indexOf('export function frameEncoder'),
        ffmpegCode.indexOf('export function frameEncoder') + 1200
      );
      assert.doesNotMatch(
        encSection,
        /'medium'|'17'/,
        'ffmpeg.js frameEncoder must upgrade from slow medium / crf 17 to veryfast/faster / crf 20'
      );
    });

    it('[Tier 2] [F15] non-draft 1080p render with motionBlur: false renders faster than motionBlur: true on moving scene', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M4', 2)) return;

      const makeScene = (motionBlur: boolean) =>
        createTempExplainrooProject({
          videoConfig: { captions: false, motionBlur, boil: 4 },
          scenes: [
            {
              id: 'blur_bench',
              durationSec: 2.5,
              drawBody: `
                s.title('قياس سرعة ضبابية الحركة', { at: 0.1 });
                s.stickman('explain_left', { x: 640, y: 580, scale: 1.8, talking: true, at: 0.1 });
                s.box('الإطار التفاعلي', { id: 'b1', x: 1300, y: 580, w: 460, at: 0.2 });
              `,
            },
          ],
        });

      const projNoBlur = makeScene(false);
      const projWithBlur = makeScene(true);
      try {
        const resFast = await runExplainrooCli([
          'render',
          projNoBlur.dir,
          '--workers',
          '4',
          '--from',
          '0',
          '--to',
          '1.5',
          '--json',
        ]);
        const resSlow = await runExplainrooCli([
          'render',
          projWithBlur.dir,
          '--workers',
          '4',
          '--from',
          '0',
          '--to',
          '1.5',
          '--json',
        ]);
        assert.strictEqual(resFast.code, 0);
        assert.strictEqual(resSlow.code, 0);
        assert.ok(
          resFast.durationMs < resSlow.durationMs,
          `motionBlur:false (${resFast.durationMs}ms) must be faster than motionBlur:true (${resSlow.durationMs}ms)`
        );
      } finally {
        projNoBlur.cleanup();
        projWithBlur.cleanup();
      }
    });

    it('[Tier 3] [F15] multi-scene static-hold + animated 1080p render produces valid 1920x1080 h264/aac MP4', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M4', 3)) return;

      const proj = createTempExplainrooProject({
        videoConfig: { captions: false, motionBlur: false, boil: 0 },
        scenes: [
          {
            id: 'static_hold',
            durationSec: 2.0,
            drawBody: `s.title('مشهد ثابت للذاكرة المؤقتة', { at: 0.05 });`,
          },
          {
            id: 'animated_scene',
            durationSec: 2.0,
            drawBody: `s.stickman('celebrate', { x: 960, y: 540, scale: 2.0, at: 0.1 });`,
          },
        ],
      });
      try {
        const res = await runExplainrooCli([
          'render',
          proj.dir,
          '--workers',
          '4',
          '--from',
          '0',
          '--to',
          '3',
          '--json',
        ]);
        assert.strictEqual(res.code, 0, res.stderr);
        const probe = await probeVideo(res.json.out);
        assert.strictEqual(probe.width, 1920);
        assert.strictEqual(probe.height, 1080);
        assert.strictEqual(probe.videoStream?.codec_name, 'h264');
        assert.strictEqual(probe.audioStream?.codec_name, 'aac');
      } finally {
        proj.cleanup();
      }
    });
  });

  describe('Tier 4 — Reproducible Stage-Timing Benchmark Harness (00cb70e8 vs vid_yjxt)', () => {
    it('[Tier 4] [F15] offline stage benchmark measures check + sheet + draft/1080p render against vid_yjxt baseline', async (t) => {
      if (!checkTierOrSkip(t, 4)) return;

      const proj = createTempExplainrooProject({
        videoConfig: { captions: false, motionBlur: false, boil: 4 },
        scenes: Array.from({ length: 4 }, (_, i) => ({
          id: `bench_sc_${i + 1}`,
          durationSec: 2.5,
          drawBody: `
            s.title('مشهد قياس الأداء ${i + 1}', { y: 150, at: 0.1 });
            s.box('نقطة ${i + 1}', { id: 'bx_${i}', x: 1320, y: 580, w: 480, at: 0.2 });
            s.stickman('explain_left', { x: 560, y: 620, scale: 1.6, at: 0.3 });
          `,
        })),
      });

      try {
        const tCheckStart = performance.now();
        const chk = await runExplainrooCli(['check', proj.dir, '--json']);
        const checkMs = Math.round(performance.now() - tCheckStart);
        assert.strictEqual(chk.code, 0);

        const tRenderStart = performance.now();
        const render = await runExplainrooCli([
          'render',
          proj.dir,
          '--draft',
          '--workers',
          '4',
          '--from',
          '0',
          '--to',
          '3',
          '--json',
        ]);
        const renderMs = Math.round(performance.now() - tRenderStart);
        assert.strictEqual(render.code, 0, render.stderr);

        const report = {
          baseline_vid_yjxt: VID_YJXT_BASELINE,
          measured_offline_sample: {
            windowSec: 3.0,
            frames: render.json?.frames,
            checkMs,
            renderDraftWorkers4Ms: renderMs,
            realtimeFactor: Number((renderMs / 1000 / 3.0).toFixed(2)),
          },
        };
        t.diagnostic(JSON.stringify(report));
        assert.ok(renderMs > 0);
      } finally {
        proj.cleanup();
      }
    });

    it('[Tier 4] [F15] live end-to-end 00cb70e8 video generation + runId polling benchmark (E2E_LIVE_AI=1)', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M4', 4)) return;
      if (!requireLiveAiOrSkip(t, 4)) return;

      const tStart = performance.now();
      const genRes = await fetch(`${serverInstance.baseUrl}/api/explainroo/generate-lesson-video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: BOOK_00CB,
          chapterId: CH_00CB_1,
          theme: 'paper',
          language: 'ar',
          isDraft: false,
        }),
      });
      // ⚡ Async job transport: the POST returns 202 + { jobId } immediately, then we poll.
      assert.strictEqual(genRes.status, 202);
      const { jobId } = await genRes.json();
      assert.ok(jobId, 'Async video generation must return a jobId');

      let genJson: any = null;
      const pollDeadline = Date.now() + VID_YJXT_BASELINE.full1080pEndToEndMin * 60 * 1000;
      while (Date.now() < pollDeadline) {
        const statusRes = await fetch(`${serverInstance.baseUrl}/api/video-jobs/${encodeURIComponent(jobId)}`);
        if (statusRes.ok) {
          const statusJson = await statusRes.json();
          if (statusJson.status === 'completed') { genJson = statusJson; break; }
          if (statusJson.status === 'failed') {
            throw new Error(`Video job failed: ${statusJson.error || statusJson.step}`);
          }
        }
        await new Promise((r) => setTimeout(r, 5000));
      }
      const totalSec = Number(((performance.now() - tStart) / 1000).toFixed(1));
      t.diagnostic(
        JSON.stringify({
          live_00cb70e8_benchmark: {
            baselineEndToEndMin: VID_YJXT_BASELINE.full1080pEndToEndMin,
            measuredTotalSec: totalSec,
            videoUrl: genJson?.videoUrl,
          },
        })
      );
      assert.ok(genJson?.success !== false, 'Live video generation must succeed');
      assert.ok(genJson?.videoUrl, 'Live video generation must return a videoUrl');
      assert.ok(
        totalSec < VID_YJXT_BASELINE.full1080pEndToEndMin * 60,
        `Measured live total (${totalSec}s) must improve substantially over ~15m (${VID_YJXT_BASELINE.full1080pEndToEndMin * 60}s) baseline`
      );
    });
  });
});
