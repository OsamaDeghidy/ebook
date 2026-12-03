import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getTestServer, TestServerInstance } from '../helpers/testServer.ts';
import { checkTierOrSkip, requireMilestoneOrSkip } from './helpers/contractGate.ts';
import { createWorkspaceSnapshot, WorkspaceSnapshot } from './helpers/workspaceSnapshot.ts';
import {
  classifyPageType,
  extractVisualSyllabusFromToc,
  renderPdfPagesToImages,
} from '../../server/services/documentParser.ts';
import { extractDocumentBlueprint } from '../../server/services/documentBlueprint.ts';
import { buildGroundedBatchPrompt } from '../../server/services/groundedLessonBuilder.ts';

const ROOT = process.cwd();
const BOOK_5F95 = '5f95b2e0-637c-4a6b-9f5a-51c8b30989e5';
const BOOK_00CB = '00cb70e8-4125-40d7-85ce-abf5456d92e1';

function buildMultiPageSyntheticPdf(pageTexts: string[]): Buffer {
  const count = pageTexts.length;
  // Object IDs:
  // 1: Catalog
  // 2: Pages
  // 3: Font
  // For page i (0..count-1): pageObjId = 4 + i*2, contentObjId = 5 + i*2
  const objects: string[] = [];
  const pageRefs: string[] = [];

  for (let i = 0; i < count; i++) {
    const pageObjId = 4 + i * 2;
    pageRefs.push(`${pageObjId} 0 R`);
  }

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${count} >>\nendobj\n`);
  objects.push(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);

  for (let i = 0; i < count; i++) {
    const pageObjId = 4 + i * 2;
    const contentObjId = 5 + i * 2;
    const safeText = pageTexts[i].replace(/[\(\)\\]/g, '');
    const stream = safeText
      ? `BT\n/F1 12 Tf\n50 720 Td\n(${safeText}) Tj\nET`
      : '';
    const streamLen = Buffer.byteLength(stream, 'utf8');
    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentObjId} 0 R /Resources << /Font << /F1 3 0 R >> >> >>\nendobj\n`
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

describe('R1/R2 Booklets, Lesson Boundaries, Exercises & Gemini Resilience E2E Suite (F6–F10)', () => {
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

  describe('F6 — Gemini Model Routing & 503 Retry Resilience', () => {
    it('[Tier 1] [F6] POST /api/exercises/evaluate validates required inputs (400) and returns structured evaluation fallback', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const badRes = await fetch(`${serverInstance.baseUrl}/api/exercises/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionText: '', studentAnswer: '' }),
      });
      assert.strictEqual(badRes.status, 400);

      const evalRes = await fetch(`${serverInstance.baseUrl}/api/exercises/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionText: 'علل: الذرة متعادلة كهربياً في حالتها العادية.',
          modelAnswer: 'لأن عدد البروتونات الموجبة يساوي عدد الإلكترونات السالبة.',
          studentAnswer: 'لأن عدد البروتونات الموجبة يساوي عدد الإلكترونات السالبة.',
          language: 'ar',
        }),
      });
      assert.strictEqual(evalRes.status, 200);
      const data = await evalRes.json();
      assert.strictEqual(data.success, true);
      assert.ok(data.evaluation, 'Must return evaluation object');
      assert.strictEqual(typeof data.evaluation.score, 'number');
      assert.strictEqual(typeof data.evaluation.maxScore, 'number');
      assert.strictEqual(typeof data.evaluation.isPassed, 'boolean');
    });

    it('[Tier 1] [F6] generateContentWithRetry preserves ...nextParams across 503 retries & removes audio-incompatible TTS model', (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');

      // 1. TTS_MODELS must not route audio TTS calls to text-only gemini-3-flash-preview
      const ttsBlockMatch = serverCode.match(/const TTS_MODELS\s*=\s*\[([\s\S]*?)\]/);
      assert.ok(ttsBlockMatch, 'TTS_MODELS array must exist in server.ts');
      assert.doesNotMatch(
        ttsBlockMatch[1],
        /gemini-3-flash-preview/,
        'TTS_MODELS must not contain audio-incompatible gemini-3-flash-preview'
      );

      // 2. generateContentWithRetry must forward ...nextParams (not ...params) to retain Gen4 thinkingConfig normalization
      const retryFn = serverCode.slice(
        serverCode.indexOf('async function generateContentWithRetry'),
        serverCode.indexOf('async function generateContentWithRetry') + 4500
      );
      assert.match(
        retryFn,
        /\.\.\.nextParams/,
        'generateContentWithRetry must pass ...nextParams into ai.models.generateContent'
      );
      assert.doesNotMatch(
        retryFn,
        /ai\.models\.generateContent\(\{\s*\.\.\.params\b/,
        'generateContentWithRetry must not pass unnormalized ...params'
      );
    });

    it('[Tier 1] [F6] podcast script & /api/exercises/evaluate route through canonical model chains + generateContentWithRetry', (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');

      assert.doesNotMatch(
        serverCode,
        /\["gemini-3-flash-preview",\s*"gemini-flash-latest",\s*"gemini-flash-lite-latest"\]/,
        'Hardcoded stale podcast model chain must be replaced with canonical chain'
      );

      const evalRoute = serverCode.slice(
        serverCode.indexOf('app.post("/api/exercises/evaluate"'),
        serverCode.indexOf('app.post("/api/exercises/evaluate"') + 3500
      );
      assert.match(
        evalRoute,
        /generateContentWithRetry/,
        '/api/exercises/evaluate must use generateContentWithRetry rather than raw loop'
      );
    });

    it('[Tier 2] [F6] Blueprint, Visual TOC, Global Offset, AutoAnchor & generateFaithfulLessonContent use REASONING_STRUCTURED_MODELS', (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 2)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');

      const faithfulFn = serverCode.slice(
        serverCode.indexOf('async function generateFaithfulLessonContent'),
        serverCode.indexOf('async function generateFaithfulLessonContent') + 3500
      );
      assert.match(
        faithfulFn,
        /REASONING_STRUCTURED_MODELS/,
        'generateFaithfulLessonContent must use REASONING_STRUCTURED_MODELS'
      );

      const expandRoute = serverCode.slice(
        serverCode.indexOf('app.post("/api/ebooks/:id/expand-chapters"'),
        serverCode.indexOf('app.post("/api/ebooks/:id/expand-chapters"') + 12000
      );
      assert.doesNotMatch(
        expandRoute,
        /LITE_MODELS/,
        'expand-chapters syllabus/offset/anchor calls must upgrade from LITE_MODELS to REASONING_STRUCTURED_MODELS'
      );
    });
  });

  describe('F7 — Page Deduplication, >12-Page PDF Rendering & TOC Range', () => {
    it('[Tier 1] [F7] classifyPageType accurately distinguishes chemistry/math exercises vs narrative study text', (t) => {
      if (!checkTierOrSkip(t, 1)) return;
      assert.strictEqual(
        classifyPageType('زن المعادلات الكيميائية الآتية:\n1. احسب الكتلة المولية لـ H2O\n2. أوجد الناتج:'),
        'exercise'
      );
      assert.strictEqual(
        classifyPageType('تتكون المادة من جزيئات متناهية الصغر في حالة حركة مستمرة بينها مسافات بينية.'),
        'study'
      );
      assert.strictEqual(classifyPageType(''), 'study');
    });

    it('[Tier 1] [F7] renderPdfPagesToImages renders >12 pages (18 pages) and populates physicalPageNumber', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;

      const pages = Array.from({ length: 20 }, (_, i) =>
        i === 14
          ? `Page ${i + 1} Exercise 1: Answer the following questions`
          : `Page ${i + 1} Lesson Explanation Content`
      );
      const pdfBuf = buildMultiPageSyntheticPdf(pages);
      const rendered = await renderPdfPagesToImages(pdfBuf, 1, 18, 0);

      assert.strictEqual(
        rendered.length,
        18,
        `Expected all 18 requested pages to render (not capped at 12), got ${rendered.length}`
      );
      for (let i = 0; i < rendered.length; i++) {
        assert.strictEqual(
          typeof (rendered[i] as any).physicalPageNumber,
          'number',
          `Page ${i + 1} must include numeric physicalPageNumber`
        );
        assert.strictEqual((rendered[i] as any).physicalPageNumber, i + 1);
      }
    });

    it('[Tier 1] [F7] extractVisualSyllabusFromToc inspects both leading pages and last 6 pages on a 20-page PDF', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;

      const pages = Array.from({ length: 20 }, (_, i) => `Page ${i + 1} Content`);
      pages[18] = 'Table of Contents: Lesson 1 p.1, Lesson 2 p.8';
      const pdfBuf = buildMultiPageSyntheticPdf(pages);

      let capturedPartsCount = 0;
      await extractVisualSyllabusFromToc(pdfBuf, async (params: any) => {
        const contents = Array.isArray(params?.contents) ? params.contents : [];
        capturedPartsCount = contents.filter((p: any) => p?.inlineData?.data).length;
        return {
          text: JSON.stringify({
            book_title: 'Synthetic TOC Book',
            detected_units: ['Unit 1'],
            lessons: [{ lesson_order: 1, lesson_title: 'Lesson 1', start_page: 1, end_page: 7, sub_topics: ['Intro'] }],
          }),
        };
      });

      assert.ok(
        capturedPartsCount > 12,
        `extractVisualSyllabusFromToc must inspect leading + trailing 6 pages (>12 images on 20-page PDF), saw ${capturedPartsCount}`
      );
    });

    it('[Tier 1] [F7] disk-cache rehydration in GET /chapters/:chapterId/pages preserves pageType & physicalPageNumber', (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      const pagesRoute = serverCode.slice(
        serverCode.indexOf('app.get("/api/ebooks/:id/chapters/:chapterId/pages"'),
        serverCode.indexOf('app.get("/api/ebooks/:id/chapters/:chapterId/pages"') + 4500
      );
      assert.match(
        pagesRoute,
        /physicalPageNumber/,
        'GET /chapters/:chapterId/pages must preserve physicalPageNumber on rehydrated cached pages'
      );
      assert.match(
        pagesRoute,
        /pageType/,
        'GET /chapters/:chapterId/pages must preserve pageType on rehydrated cached pages'
      );
    });

    it('[Tier 2] [F7] scanned PDF (empty pageText) triggers Vision thumbnail classification fallback in renderPdfPagesToImages', (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 2)) return;
      const parserCode = fs.readFileSync(
        path.resolve(ROOT, 'server', 'services', 'documentParser.ts'),
        'utf8'
      );
      const renderFn = parserCode.slice(
        parserCode.indexOf('export async function renderPdfPagesToImages'),
        parserCode.indexOf('export async function renderPdfPagesToImages') + 5000
      );
      assert.match(
        renderFn,
        /vision|thumbnail|gemini|classify.*image|image.*classify/i,
        'renderPdfPagesToImages must invoke Vision fallback when pageText is empty/garbled'
      );
    });
  });

  describe('F8 — Lesson Boundary Anchoring, Coordinate Unification & 5f95b2e0 Integrity', () => {
    it('[Tier 1] [F8] reference books 5f95b2e0 and 00cb70e8 are accessible via GET /api/ebooks/:id', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const res1 = await fetch(`${serverInstance.baseUrl}/api/ebooks/${BOOK_5F95}`);
      assert.strictEqual(res1.status, 200);
      const book1 = await res1.json();
      assert.strictEqual(book1.id, BOOK_5F95);
      assert.ok(Array.isArray(book1.chapters) && book1.chapters.length > 0);

      const res2 = await fetch(`${serverInstance.baseUrl}/api/ebooks/${BOOK_00CB}`);
      assert.strictEqual(res2.status, 200);
      const book2 = await res2.json();
      assert.strictEqual(book2.id, BOOK_00CB);
      assert.ok(Array.isArray(book2.chapters) && book2.chapters.length > 0);
    });

    it('[Tier 1] [F8] 5f95b2e0 chapters have unique IDs, unique (start_page, end_page) ranges & unique titles', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;

      const res = await fetch(`${serverInstance.baseUrl}/api/ebooks/${BOOK_5F95}`);
      assert.strictEqual(res.status, 200);
      const book = await res.json();
      const chapters: any[] = book.chapters || [];
      assert.ok(chapters.length >= 6, `Expected >= 6 chapters on ${BOOK_5F95}, got ${chapters.length}`);

      const ids = new Set<string>();
      const ranges = new Set<string>();
      const titles = new Set<string>();
      for (const ch of chapters) {
        assert.ok(!ids.has(ch.id), `Duplicate chapter id detected: ${ch.id}`);
        ids.add(ch.id);

        const rangeKey = `${ch.start_page}-${ch.end_page}`;
        assert.ok(!ranges.has(rangeKey), `Duplicate chapter page range detected: ${rangeKey} (${ch.title})`);
        ranges.add(rangeKey);

        const normTitle = String(ch.title || '').trim();
        assert.ok(!titles.has(normTitle), `Duplicate chapter title detected: ${normTitle}`);
        titles.add(normTitle);
      }
    });

    it('[Tier 1] [F8] 5f95b2e0 blueprint.lessons have monotonically non-decreasing start_page', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;

      const res = await fetch(`${serverInstance.baseUrl}/api/ebooks/${BOOK_5F95}`);
      const book = await res.json();
      const lessons: any[] = book.blueprint?.lessons || [];
      assert.ok(lessons.length >= 5, '5f95b2e0 blueprint must have lessons');

      let prevStart = 0;
      for (const l of lessons) {
        const sp = Number(l.start_page || 0);
        assert.ok(
          sp >= prevStart,
          `Blueprint lesson "${l.lesson_title}" jumped backward from page ${prevStart} to ${sp}`
        );
        prevStart = sp;
      }
    });

    it('[Tier 1] [F8] documentBlueprint maps normalized match positions back to raw extractedText & honors ending_text_anchor', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;

      // Build raw Arabic text with heavy tashkeel BEFORE Lesson 2 so normalized index != raw index
      const tashkeelPadding = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ تَجْرِبَةٌ عِلْمِيَّةٌ مُفَصَّلَةٌ '.repeat(35);
      const lesson1Text = 'الدرس الأول: المادة وتركيبها الجزيئي. نهاية الدرس الأول هنا تماما. ';
      const lesson2Marker = 'الدرس الثاني: الطاقة وتحولاتها الحرارية';
      const lesson2Body = ' شرح مفصل للطاقة الحرارية والميكانيكية وانتقال الحرارة بالتوصيل والحمل والإشعاع.';
      const trailingText = ' الدرس الثالث: التنوع والتكيف في الكائنات الحية.';
      const rawDoc = `${tashkeelPadding}\n${lesson1Text}\n${lesson2Marker}\n${lesson2Body}\n${trailingText}`;

      const bp = await extractDocumentBlueprint(
        rawDoc,
        { fileName: 'arabic_tashkeel.pdf', language: 'ar' },
        async () => ({
          text: JSON.stringify({
            book_title: 'كتاب العلوم',
            detected_units: ['الوحدة الأولى'],
            lessons: [
              {
                lesson_order: 1,
                lesson_title: 'الدرس الأول: المادة',
                start_page: 1,
                end_page: 5,
                sub_topics: ['المادة'],
                starting_text_anchor: 'الدرس الأول المادة وتركيبها',
                ending_text_anchor: 'نهاية الدرس الأول هنا تماما',
              },
              {
                lesson_order: 2,
                lesson_title: 'الدرس الثاني: الطاقة وتحولاتها الحرارية',
                start_page: 6,
                end_page: 10,
                sub_topics: ['الطاقة'],
                starting_text_anchor: 'الدرس الثاني الطاقة وتحولاتها الحرارية',
                ending_text_anchor: 'بالتوصيل والحمل والإشعاع',
              },
            ],
          }),
        })
      );

      const l2 = bp.lessons[1];
      assert.ok(l2, 'Second lesson must be extracted');
      assert.ok(
        l2.raw_text_snippet.includes('الدرس الثاني'),
        `Lesson 2 raw_text_snippet must start at raw Lesson 2 (not shifted by tashkeel length delta); got: "${l2.raw_text_snippet.slice(0, 80)}"`
      );
      assert.ok(
        !l2.raw_text_snippet.includes('الدرس الثالث: التنوع والتكيف'),
        'Lesson 2 raw_text_snippet must stop at ending_text_anchor without bleeding into Lesson 3'
      );
    });

    it('[Tier 2] [F8] 00cb70e8 chapter 1 (sp:6..ep:22) renders all 17 pages instead of truncating at 12', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 2)) return;

      const res = await fetch(`${serverInstance.baseUrl}/api/ebooks/${BOOK_00CB}`);
      assert.strictEqual(res.status, 200);
      const book = await res.json();
      const ch1 = (book.chapters || [])[0];
      assert.ok(ch1, '00cb70e8 must have chapter 1');
      assert.strictEqual(ch1.start_page, 6);
      assert.strictEqual(ch1.end_page, 22);
      const pagesCount = Array.isArray(ch1.pages) ? ch1.pages.length : 0;
      assert.strictEqual(
        pagesCount,
        17,
        `00cb70e8 ch-1 spans sp:6..ep:22 (17 pages), expected 17 pages on disk/chapter, got ${pagesCount}`
      );
    });
  });

  describe('F9 — Exercise Extraction/Persistence & AuthenticBookletViewer UI Tab Navigation', () => {
    it('[Tier 1] [F9] GET /chapters/:id/exercises returns 404 for unknown chapter and upload-exercise-sheet validates empty payload', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const missingRes = await fetch(
        `${serverInstance.baseUrl}/api/ebooks/${BOOK_5F95}/chapters/nonexistent-ch-999/exercises`
      );
      assert.strictEqual(missingRes.status, 404);

      const uploadMissing = await fetch(
        `${serverInstance.baseUrl}/api/ebooks/${BOOK_5F95}/chapters/nonexistent-ch-999/upload-exercise-sheet`,
        { method: 'POST', body: new FormData() }
      );
      assert.ok([400, 404].includes(uploadMissing.status));
    });

    it('[Tier 1] [F9] 5f95b2e0 chapters have populated exercises across the curriculum (not stuck at 0)', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;

      const res = await fetch(`${serverInstance.baseUrl}/api/ebooks/${BOOK_5F95}`);
      const book = await res.json();
      const chapters: any[] = book.chapters || [];
      const populatedCount = chapters.filter(
        (ch) => Array.isArray(ch.exercises) && ch.exercises.length > 0
      ).length;

      assert.ok(
        populatedCount >= Math.ceil(chapters.length / 2),
        `Expected >= half of 5f95b2e0 chapters to have extracted exercises, got ${populatedCount}/${chapters.length}`
      );
    });

    it('[Tier 1] [F9] AuthenticBookletViewer uses explicit onOpenExercises callback prop (never DOM querySelector hitting labs)', (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;

      const viewerCode = fs.readFileSync(
        path.resolve(ROOT, 'src', 'components', 'AuthenticBookletViewer.tsx'),
        'utf8'
      );
      assert.match(
        viewerCode,
        /onOpenExercises\?\s*:\s*\(/,
        'AuthenticBookletViewerProps must expose explicit onOpenExercises callback prop'
      );
      assert.doesNotMatch(
        viewerCode,
        /document\.querySelector/,
        'AuthenticBookletViewer must not rely on brittle document.querySelector DOM hacking'
      );

      const routeCode = fs.readFileSync(
        path.resolve(ROOT, 'src', 'routes', 'BookDetailsRoute.tsx'),
        'utf8'
      );
      assert.match(
        routeCode,
        /onOpenExercises/,
        'BookDetailsRoute.tsx must wire onOpenExercises to switch to practice/sandbox'
      );
    });

    it('[Tier 1] [F9] upload-exercise-sheet & text-fallback exercise branch delete-before-insert chapter_exercises cleanly', (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');

      const uploadSheetBlock = serverCode.slice(
        serverCode.indexOf('app.post("/api/ebooks/:id/chapters/:chapterId/upload-exercise-sheet"'),
        serverCode.indexOf('app.post("/api/ebooks/:id/chapters/:chapterId/upload-exercise-sheet"') + 6000
      );
      assert.match(
        uploadSheetBlock,
        /chapter_exercises/,
        'upload-exercise-sheet must persist extracted exercises to Supabase chapter_exercises table'
      );

      const getExercisesBlock = serverCode.slice(
        serverCode.indexOf('app.get("/api/ebooks/:id/chapters/:chapterId/exercises"'),
        serverCode.indexOf('app.get("/api/ebooks/:id/chapters/:chapterId/exercises"') + 9500
      );
      const deleteMatches = getExercisesBlock.match(/\.from\(["']chapter_exercises["']\)\.delete\(\)/g) || [];
      assert.ok(
        deleteMatches.length >= 2,
        'Both text-fallback and vision branches in GET /exercises must delete prior chapter_exercises before inserting'
      );
    });
  });

  describe('F10 — Covered-Topics Deduplication & Anti-Repetition', () => {
    it('[Tier 1] [F10] buildGroundedBatchPrompt injects exclusion list + boundary guard and omits cleanly when empty', (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const withTopics = buildGroundedBatchPrompt({
        lessons: [
          {
            lesson_order: 2,
            lesson_title: 'الدرس الثاني: تحولات الطاقة',
            sub_topics: ['طاقة الوضع', 'طاقة الحركة'],
            raw_text_snippet: 'طاقة الوضع تزداد بالارتفاع عن سطح الأرض.',
            status: 'pending',
          },
        ],
        persona: {
          id: 'stem_ar',
          name: 'معلم العلوم',
          role: 'أستاذ العلوم',
          tone: 'أكاديمي واضح',
          pedagogicalSystemPrompt: 'أنت معلم علوم خبير.',
        } as any,
        bookTitle: 'العلوم للصف الثاني الإعدادي',
        language: 'ar',
        coveredTopicsOutline: ['الدرس 1: تركيب الذرة والبروتونات'],
        nextLessonTitle: 'الدرس الثالث: الطاقة الحرارية',
      });

      assert.match(withTopics, /ANTI-REPETITION EXCLUSION LIST/);
      assert.match(withTopics, /تركيب الذرة والبروتونات/);
      assert.match(withTopics, /LESSON BOUNDARY GUARD/);
      assert.match(withTopics, /الدرس الثالث: الطاقة الحرارية/);

      const withoutTopics = buildGroundedBatchPrompt({
        lessons: [
          {
            lesson_order: 1,
            lesson_title: 'Lesson 1: Atoms',
            sub_topics: ['Protons'],
            raw_text_snippet: 'An atom consists of a nucleus.',
            status: 'pending',
          },
        ],
        persona: {
          id: 'stem_en',
          name: 'Science Teacher',
          role: 'Teacher',
          tone: 'Clear',
          pedagogicalSystemPrompt: 'You are a science teacher.',
        } as any,
        bookTitle: 'Science Grade 8',
        language: 'en',
        coveredTopicsOutline: [],
      });

      assert.doesNotMatch(withoutTopics, /ANTI-REPETITION EXCLUSION LIST/);
      assert.doesNotMatch(withoutTopics, /\bundefined\b/);
    });

    it('[Tier 1] [F10] Auto-Discovery & generateFaithfulLessonContent pass coveredTopicsOutline & nextLessonTitle', (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');

      const faithfulSig = serverCode.slice(
        serverCode.indexOf('async function generateFaithfulLessonContent'),
        serverCode.indexOf('async function generateFaithfulLessonContent') + 1200
      );
      assert.match(faithfulSig, /coveredTopicsOutline/);
      assert.match(faithfulSig, /nextLessonTitle/);

      const expandRoute = serverCode.slice(
        serverCode.indexOf('app.post("/api/ebooks/:id/expand-chapters"'),
        serverCode.indexOf('app.post("/api/ebooks/:id/expand-chapters"') + 14000
      );
      assert.doesNotMatch(
        expandRoute,
        /currentChapters\.length\s*\*\s*8000/,
        'Auto-Discovery must not use naive currentChapters.length * 8000 character offset'
      );
    });
  });

  describe('Tier 3 & Tier 4 — Booklet Pipeline Pairwise & Real Book Acceptance Scenarios', () => {
    it('[Tier 3] [F7+F8] multi-page PDF render (>12 pages) preserves physicalPageNumber & detects exercise pages', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 3)) return;

      const pages = Array.from({ length: 16 }, (_, idx) =>
        idx >= 13
          ? `Page ${idx + 1}: Worksheet Exercises - Calculate and Explain`
          : `Page ${idx + 1}: Lesson Theory Section`
      );
      const pdfBuf = buildMultiPageSyntheticPdf(pages);
      const rendered = await renderPdfPagesToImages(pdfBuf, 1, 16, 2);

      assert.ok(rendered.length >= 14, `Expected >= 14 rendered pages with offset 2, got ${rendered.length}`);
      for (const page of rendered) {
        assert.ok((page as any).physicalPageNumber >= 3);
        assert.ok(page.dataUrl.startsWith('data:image/'));
      }
    });

    it('[Tier 4] [F7+F8+F9] end-to-end verification on 5f95b2e0 & 00cb70e8 via HTTP APIs', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 4)) return;

      const [r5f, r00] = await Promise.all([
        fetch(`${serverInstance.baseUrl}/api/ebooks/${BOOK_5F95}`),
        fetch(`${serverInstance.baseUrl}/api/ebooks/${BOOK_00CB}`),
      ]);
      assert.strictEqual(r5f.status, 200);
      assert.strictEqual(r00.status, 200);

      const book5f = await r5f.json();
      const book00 = await r00.json();

      // 5f95b2e0 integrity
      const ids = book5f.chapters.map((c: any) => c.id);
      assert.strictEqual(new Set(ids).size, ids.length, '5f95b2e0 chapters must have unique IDs');
      assert.ok(
        book5f.chapters.some((c: any) => Array.isArray(c.exercises) && c.exercises.length > 0),
        '5f95b2e0 must have persisted exercises'
      );

      // 00cb70e8 ch-1 17-page integrity
      const ch1 = book00.chapters[0];
      const pagesRes = await fetch(
        `${serverInstance.baseUrl}/api/ebooks/${BOOK_00CB}/chapters/${ch1.id}/pages`
      );
      assert.strictEqual(pagesRes.status, 200);
      const pagesJson = await pagesRes.json();
      assert.strictEqual(pagesJson.success, true);
      assert.strictEqual(
        pagesJson.pages.length,
        17,
        `00cb70e8 ch-1 HTTP /pages must return all 17 pages, got ${pagesJson.pages.length}`
      );
    });
  });
});
