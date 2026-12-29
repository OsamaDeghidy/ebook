// Chế độ "api": gọi thẳng Anthropic Messages API (SDK @anthropic-ai/sdk, anthropic-version 2026-10-21 là mặc định của SDK).
//  1) GEN_MODEL (mặc định claude-haiku-5-5) viết brief.json + scene/index.html từ PROMPT.md + ảnh lưới mẫu gốc.
//  2) Engine preview → REVIEW_MODEL (mặc định claude-opus-5-5) nhìn preview.jpg cạnh ref-sheet.jpg, đối chiếu §12 Tự kiểm,
//     trả "OK" hoặc bản HTML sửa. Tối đa 2 vòng.
// Khoá lấy từ ANTHROPIC_API_KEY (khoá nhập trong app > biến môi trường > .env, xem config.mjs). Không bao giờ ghi khoá ra log/file.
// Khoá bị từ chối (401/403) → trả { authError: true } để jobs.mjs chuyển sang Claude Code nếu máy có (giống rewrite.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.mjs';
import { createLLM, llmReady, isAuthError, errText, textOf } from './llm.mjs';
import { preview } from '../engine/preview.mjs';
import { lintScene, syncLib } from '../engine/lib.mjs';
import { screenLang, screenTextCheck } from './prompt.mjs';

const API_NOTE = `

---
# Chế độ API (đọc kỹ, thay cho bước 4–7 ở trên)
Mày không chạy được lệnh. Hệ thống sẽ tự chạy preview và gửi lại ảnh cho vòng duyệt.
Trả lời ĐÚNG 2 khối code, không gì khác:
1. \`\`\`json … \`\`\` = nội dung brief.json
2. \`\`\`html … \`\`\` = TOÀN BỘ file scene/index.html (tự chứa, theo AUTHORING).
Ảnh đính kèm là lưới 4×4 khung của video mẫu gốc (đọc trái→phải, trên→dưới, cách nhau duration/16 giây) để mày bám phong cách.`;

function img(file) {
  return { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: fs.readFileSync(file).toString('base64') } };
}

async function generateDirectorStoryboard(job, sceneDir, call, rewriteModel, log) {
  try {
    const lang = screenLang(job);
    const D = Number(job.durationS) || 15;
    const audioPath = path.join(sceneDir, 'audio.json');
    let lockedLines = null;
    if (fs.existsSync(audioPath)) {
      try {
        const spec = JSON.parse(fs.readFileSync(audioPath, 'utf8'));
        if (Array.isArray(spec?.voice?.lines) && spec.voice.lines.length > 0) {
          lockedLines = spec.voice.lines;
        }
      } catch {}
    }

    const beatCount = lockedLines ? lockedLines.length : Math.max(3, Math.min(8, Math.round(D / 3.5)));
    const langLabel = lang === 'ar' ? 'ARABIC (clear, concise, RTL-friendly)' : lang === 'en' ? 'ENGLISH' : 'VIETNAMESE';
    const beatsSpec = lockedLines
      ? `LOCKED VOICEOVER BEATS (you MUST keep these exact timestamps and texts as "onScreenText" — do NOT invent different text or timestamps):\n${lockedLines.map((l, i) => {
          const to = i + 1 < lockedLines.length ? lockedLines[i + 1].t : D;
          return `- Beat ${i + 1} (${l.t}s -> ${to}s): "${l.text}"`;
        }).join('\n')}`
      : `Break this lesson content into ${beatCount} fast-paced visual beats (3-4 seconds each) covering 0s to ${D}s. First 3 seconds MUST be a strong curiosity Hook. ALL "onScreenText" MUST be in ${langLabel} (short 3-8 words).`;

    const directorPrompt = `You are a viral short-form educational video Visual Director.
Design a rich visual storyboard for this ${D}s video.

Template Style: ${job.templateTitle || job.templateId}
Lesson Content:
"""
${String(job.content || '').slice(0, 2500)}
"""

${beatsSpec}

Return ONLY valid JSON:
{
  "hook": "short 0-3s visual hook concept",
  "visualTheme": "palette/mood & focal motif",
  "imagePrompt": "short English prompt for a clean, text-free atmospheric background illustration matching this lesson (no text, no letters, high contrast, modern educational art)",
  "beats": [
    { "from": 0, "to": 3, "onScreenText": "...", "visualAction": "specific center-stage diagram/card/counter animation", "svgIdea": "concrete inline SVG illustration to draw", "gsapMotion": "e.g. stagger scale + back.out", "sfxCue": "whoosh/pop/chime" }
  ]
}`;
    const raw = await call(rewriteModel, 'director storyboard', [{ type: 'text', text: directorPrompt }], 3500);
    const jsonText = block(raw, 'json') || raw.trim();
    const parsed = JSON.parse(jsonText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim());
    if (parsed && Array.isArray(parsed.beats) && parsed.beats.length > 0) {
      return parsed;
    }
  } catch (e) {
    log(`api: director storyboard skipped (${e?.message || 'parse'})`);
  }
  return null;
}

async function generateHeroAsset(imagePrompt, sceneDir, log) {
  const endpoint = process.env.PLATFORM_IMAGE_URL;
  if (!endpoint || !imagePrompt) return false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 14000);
  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: `${imagePrompt}. Clean modern editorial illustration, vertical 9:16 composition, rich dark/atmospheric contrast, NO text, NO words, NO letters, NO watermarks.`,
      }),
      signal: ctrl.signal,
    });
    if (!resp.ok) return false;
    const data = await resp.json();
    if (!data?.ok || !data?.data) return false;
    const assetsDir = path.join(sceneDir, 'assets');
    fs.mkdirSync(assetsDir, { recursive: true });
    fs.writeFileSync(path.join(assetsDir, 'hero.png'), Buffer.from(data.data, 'base64'));
    log('api: generated AI visual asset ./assets/hero.png');
    return true;
  } catch (e) {
    log(`api: AI visual asset skipped (${e?.name === 'AbortError' ? 'timeout' : e?.message || 'err'})`);
    return false;
  } finally {
    clearTimeout(timer);
  }
}
function block(text, lang) {
  const re = new RegExp('```' + lang + '\\s*\\n([\\s\\S]*?)\\n```', 'i');
  const m = text.match(re);
  if (m) return m[1];
  if (lang === 'html') { // khối cuối bị cắt / không đóng
    const i = text.search(/```html\s*\n/i);
    if (i >= 0) return text.slice(text.indexOf('\n', i) + 1).replace(/```\s*$/, '');
    const d = text.indexOf('<!doctype html');
    if (d >= 0) return text.slice(d);
  }
  return null;
}

/** Câu báo lỗi khoá dễ hiểu (không chứa khoá). */
export function authMessage(status, { claudeAvailable = false, provider = 'Anthropic' } = {}) {
  const what = status === 403
    ? `Khoá ${provider} không có quyền dùng model này (lỗi 403).`
    : `Khoá ${provider} không hợp lệ hoặc đã bị thu hồi (lỗi 401).`;
  const where = provider === 'Anthropic' ? ' (lấy ở console.anthropic.com)' : '';
  const fix = claudeAvailable
    ? ' Máy có Claude Code: chọn "Ai dựng cảnh: Claude Code" rồi dựng lại, hoặc mở "Kiểm tra máy" để dán khoá mới.'
    : ` Mở "Kiểm tra máy" để dán khoá mới${where}, hoặc cài Claude Code để dựng không cần khoá.`;
  return what + fix;
}

export async function runApi(job, dir, prompt, log, saveUsage = () => {}) {
  if (!llmReady()) return { ok: false, error: 'Chưa cấu hình AI qua API (khoá / nhà cung cấp). Mở "Kiểm tra máy" để dán khoá, hoặc chọn Ai dựng cảnh: Claude Code.' };
  const llm = createLLM({ maxRetries: 2 }); // giữ client + khoá của lượt này (đổi khoá giữa job không đánh dấu nhầm khoá mới)
  // chi phí: Anthropic chính thức theo bảng giá; nhà khác chỉ khi người dùng nhập giá, không thì null = "không rõ"
  const usage = { calls: [], inputTokens: 0, outputTokens: 0, costUSD: 0, ...(llm.official ? {} : { provider: llm.label }) };
  const record = (model, purpose, u) => {
    const c = llm.cost(model, u);
    usage.calls.push({ model, purpose, input_tokens: u.input_tokens, output_tokens: u.output_tokens,
      cache_read_input_tokens: u.cache_read_input_tokens || 0, cache_creation_input_tokens: u.cache_creation_input_tokens || 0, costUSD: c === null ? null : +c.toFixed(5) });
    usage.inputTokens += (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
    usage.outputTokens += u.output_tokens || 0;
    usage.costUSD = c === null || usage.costUSD === null ? null : +(usage.costUSD + c).toFixed(5);
    saveUsage(usage);
    const money = c === null ? 'chi phí không rõ' : `≈ $${c.toFixed(4)} (tổng $${usage.costUSD.toFixed(4)})`;
    log(`api ${purpose}: ${llm.official ? '' : llm.label + ' · '}${model} in ${u.input_tokens}+${u.cache_read_input_tokens || 0}c out ${u.output_tokens} ${money}`);
  };
  const call = async (model, purpose, content, maxTokens = 64000) => {
    const msg = await llm.message({ model, maxTokens, content, stream: true });
    record(model, purpose, msg.usage);
    if (msg.stop_reason === 'refusal') throw new Error(`${model} từ chối (${msg.stop_details?.category || 'không rõ'})`);
    if (msg.stop_reason === 'max_tokens') log(`api ${purpose}: chạm max_tokens, đầu ra có thể bị cắt`);
    return textOf(msg);
  };

  const refSheet = path.join(dir, 'ref-sheet.jpg');
  const hasRef = fs.existsSync(refSheet);
  const sceneDir = path.join(dir, 'scene');
  const writeScene = (html) => {
    fs.mkdirSync(sceneDir, { recursive: true });
    let outHtml = html;
    const isAr = job.videoLang === 'ar' || /[\u0600-\u06FF]/.test(outHtml);
    if (!outHtml.includes('lib/fonts/fonts.css')) {
      const fLink = `<link rel="stylesheet" href="./lib/fonts/fonts.css">`;
      outHtml = outHtml.includes('</head>') ? outHtml.replace('</head>', `${fLink}\n</head>`) : `${fLink}${outHtml}`;
    }
    if (!outHtml.includes('lib/runtime/motion-kit.js')) {
      const mkScript = `<script src="./lib/runtime/motion-kit.js"></script>`;
      if (outHtml.includes('lib/runtime/scene.js')) {
        outHtml = outHtml.replace(/(<script[^>]*lib\/runtime\/scene\.js[^>]*><\/script>)/i, `$1\n${mkScript}`);
      } else if (outHtml.includes('</head>')) {
        outHtml = outHtml.replace('</head>', `${mkScript}\n</head>`);
      }
    }
    if (isAr) {
      outHtml = outHtml.replace(/font-family\s*:\s*system-ui\s*(?:,\s*sans-serif)?/gi, "font-family: 'Cairo', 'Tajawal', sans-serif");
      const arCss = `<style id="ar-ligature-fix">body,#root,h1,h2,h3,p,span,div{font-family:'Cairo','Tajawal',sans-serif;}*{letter-spacing:0!important;word-spacing:normal!important;writing-mode:horizontal-tb!important;text-orientation:mixed!important;}</style>`;
      if (!outHtml.includes('ar-ligature-fix')) {
        outHtml = outHtml.includes('</head>') ? outHtml.replace('</head>', `${arCss}</head>`) : `${arCss}${outHtml}`;
      }
    }
    fs.writeFileSync(path.join(sceneDir, 'index.html'), outHtml);
    syncLib(sceneDir);
    return lintScene(sceneDir, { restricted: !!job.restricted });
  };

  try {
    // ---- 0. Creative Director Storyboard + AI Visual Asset (parallel, Flash + Image) ----
    const rewriteModel = llm.official ? config.rewriteModel() : llm.models.rewrite;
    const genModel = llm.official ? job.model?.id || config.genModel() : llm.models.gen;
    const storyboard = await generateDirectorStoryboard(job, sceneDir, call, rewriteModel, log);
    let hasHeroAsset = false;
    if (storyboard) {
      fs.writeFileSync(path.join(dir, 'storyboard.json'), JSON.stringify(storyboard, null, 2));
      hasHeroAsset = await generateHeroAsset(storyboard.imagePrompt, sceneDir, log);
    }

    // Read locked voiceover lines (if any) so MotionKit.renderKaraoke matches exact spoken ms
    let lockedVoiceLines = [];
    try {
      const ap = path.join(sceneDir, 'audio.json');
      if (fs.existsSync(ap)) {
        const sp = JSON.parse(fs.readFileSync(ap, 'utf8'));
        if (Array.isArray(sp?.voice?.lines)) lockedVoiceLines = sp.voice.lines;
      }
    } catch {}

    const directorNote = storyboard ? `

---
# PRO STUDIO MODE (HEYGEN / VOX / KURZGESAGT QUALITY — MANDATORY)
Use the selected template ONLY for its **color palette** (accent/background hex colors). **DO NOT** freeze one static drawing (like a single bottle/character) for the whole video!
You MUST include and use \`<script src="./lib/runtime/motion-kit.js"></script>\` and bundled Arabic font **'Cairo', 'Tajawal'** (from \`./lib/fonts/fonts.css\` — NEVER \`system-ui\`).

## Required Architecture (using \`window.MotionKit\`):
1. **In \`setup()\`** (once, outside \`render(t)\`):
   - Call \`MotionKit.mountChrome(root, { title: '2-3 words max', accent: '#22D3EE', accent2: '#8B5CF6', totalActs: 5, rtl: ${job.videoLang === 'ar' ? 'true' : 'false'} })\` (pick accent colors matching the template palette!).
   - Build a \`.mk-stage\` container holding **5 visually distinct acts** (\`.act-0\` to \`.act-4\`), all \`position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 26px;\`:
     - **Act 0 (Hook)**: Giant \`.mk-hero-title\` + glowing animated SVG emblem/ring + bold hook badge.
     - **Act 1 (Concept)**: \`.mk-split\` 2-column glassmorphic comparison cards (\`.mk-card\`) with custom inline SVG icons.
     - **Act 2 (Data / Physics / Mechanism)**: Animated live counter (\`.mk-stat-num\` via \`MotionKit.countTo\`) + custom animated SVG gauge/diagram moving smoothly with \`t\`.
     - **Act 3 (Steps / Real-world Example)**: \`.mk-steps\` staggered numbered flow cards (\`.mk-step\` + \`.mk-step-num\`) with animated reveal.
     - **Act 4 (Takeaway / Punchline)**: Highlighted \`.mk-card.mk-card-accent\` summary card + glowing checkmark/star SVG.
2. **In \`render(t)\`**:
   - Call \`MotionKit.updateChrome(t, D, currentActIdx, 5)\`.
   - Call \`MotionKit.applyAct(actEl, MotionKit.actState(t, from, to))\` for every act so transitions are silky-smooth and the center stage is **NEVER empty** (even at \`t = D\`).
   - Call \`MotionKit.renderKaraoke(document.getElementById('mk-caption'), t, BEATS, D)\` using the **exact** locked \`BEATS\` array below so every spoken word lights up in sync!
3. **SAFE ZONE RULE**: Keep all visuals inside \`.mk-stage\` (\`top: 170px\` to \`bottom: 360px\`). NEVER put any card/badge below \`bottom: 360px\`.
4. **Richness**: Use high-contrast colors, frosted glass cards, crisp custom inline \`<svg>\` illustrations (minimum 220px wide, clean paths, animated \`stroke-dashoffset\`/\`transform\`), bold \`font-weight: 800/900\` headlines (\`font-size >= 38px\`, body \`>= 30px\`).

Hook: ${storyboard.hook || ''}
Visual Theme: ${storyboard.visualTheme || ''}
${lockedVoiceLines.length ? `Exact Locked BEATS for \`MotionKit.renderKaraoke\`:\n\`\`\`json\n${JSON.stringify(lockedVoiceLines)}\n\`\`\`` : ''}
Storyboard Beats (change center-stage layout, SVG diagram, and animation at every beat):
\`\`\`json
${JSON.stringify(storyboard.beats, null, 2)}
\`\`\`
${hasHeroAsset ? '- **Local AI Visual Asset**: `./assets/hero.png` is saved inside `scene/assets/hero.png`. Layer `<img src="./assets/hero.png" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.28;z-index:1;">` behind `.mk-stage` (with a dark gradient scrim) so text stays 100% crisp!' : ''}` : '';

    // ---- 1. sinh cảnh ----
    log(`api: sinh cảnh bằng ${genModel}`);
    const genContent = [...(hasRef ? [img(refSheet)] : []), { type: 'text', text: prompt + directorNote + API_NOTE }];
    let text = await call(genModel, 'sinh cảnh', genContent);
    const brief = block(text, 'json');
    if (brief) fs.writeFileSync(path.join(dir, 'brief.json'), brief);
    let html = block(text, 'html');
    if (!html) return { ok: false, error: 'GEN_MODEL không trả khối ```html' };
    let lint = writeScene(html);
    if (lint.errors.length) { // 1 lần sửa lỗi kiểm tĩnh
      log('api: kiểm tĩnh lỗi → nhờ sửa: ' + lint.errors.join('; '));
      text = await call(genModel, 'sửa lỗi kiểm tĩnh', [{ type: 'text', text: prompt + API_NOTE + '\n\n---\n# Bản mày vừa viết bị engine từ chối\nLỗi:\n- ' + lint.errors.join('\n- ') + '\n\nBản cũ:\n```html\n' + html + '\n```\nTrả lại brief (```json) và TOÀN BỘ html đã sửa (```html).' }]);
      html = block(text, 'html') || html;
      lint = writeScene(html);
      if (lint.errors.length) return { ok: false, error: 'cảnh vẫn lỗi kiểm tĩnh: ' + lint.errors.join('; ') };
    }

    // ---- 2. duyệt bằng ảnh preview, tối đa 2 vòng ----
    const reviewModel = llm.official ? config.reviewModel() : llm.models.review;
    const rounds = config.maxReviewRounds();
    for (let round = 1; round <= rounds; round++) {
      const pv = await preview(sceneDir, path.join(dir, 'preview.jpg'), log, { restricted: !!job.restricted });
      if (!pv.ok) {
        log(`api: preview lỗi vòng ${round}: ${pv.errors.join('; ')}`);
      }
      const content = [
        { type: 'text', text: 'ẢNH 1: preview.jpg — lưới 4×4 khung của cảnh vừa dựng.' },
        ...(pv.ok ? [img(path.join(dir, 'preview.jpg'))] : []),
        ...(hasRef ? [{ type: 'text', text: 'ẢNH 2: ref-sheet.jpg — lưới 4×4 của video mẫu gốc.' }, img(refSheet)] : []),
        { type: 'text', text: prompt + `

---
# Việc của mày bây giờ: DUYỆT (vòng ${round}/${rounds})
Cảnh hiện tại (scene/index.html):
\`\`\`html
${html}
\`\`\`
${pv.ok ? '' : 'Preview KHÔNG chạy được, lỗi: ' + pv.errors.join('; ') + '\n'}
So ẢNH 1 với ẢNH 2 và guidance. Trả lời từng câu §12 "Tự kiểm" (có/không) + soát: ${screenTextCheck(screenLang(job))}, không đè, số liệu đúng brief, không phần tử tràn khung, không phần tử nào nằm đè sau thanh phụ đề dưới cùng (bottom < 350px), các khung hình thay đổi bố cục sinh động qua từng cảnh (không đứng yên 1 hình suốt video).
- Nếu mọi câu đều "có" và không có lỗi rõ: viết danh sách kiểm rồi dòng cuối đúng chữ: KẾT LUẬN: OK
- Nếu có lỗi: viết danh sách kiểm ngắn, rồi trả TOÀN BỘ index.html đã sửa trong 1 khối \`\`\`html. Giữ nguyên contract AUTHORING (VideoScene.define, ./lib, không gọi mạng, tuyệt đối KHÔNG dùng Math.random() mà dùng VideoScene.rng(seed)).` },
      ];
      const r = await call(reviewModel, `duyệt vòng ${round}`, content);
      const fixed = block(r, 'html');
      const verdict = r.split('\n').filter((l) => /KẾT LUẬN/i.test(l)).pop() || '';
      log(`api: duyệt vòng ${round}: ${fixed ? 'có bản sửa' : verdict || 'không có bản sửa'}`);
      fs.writeFileSync(path.join(dir, `review-${round}.md`), r.replace(/```html[\s\S]*?```/i, '```html\n(… html đã ghi vào scene/index.html …)\n```'));
      if (!fixed || /KẾT LUẬN:\s*OK/i.test(r) && !fixed) break;
      const l2 = writeScene(fixed);
      if (l2.errors.length) {
        log('api: bản sửa lỗi kiểm tĩnh, giữ bản trước: ' + l2.errors.join('; '));
        writeScene(html);
        break;
      }
      html = fixed;
    }
    return { ok: true, usage };
  } catch (e) {
    if (isAuthError(e)) { // llm.mjs đã ghi nhận khoá bị từ chối (Kiểm tra máy báo đúng)
      return { ok: false, authError: true, status: e.status, provider: llm.label, error: authMessage(e.status, { provider: llm.label }), usage };
    }
    return { ok: false, error: errText(e), usage };
  }
}
