// Text layout: *accent* runs, word wrapping, and per-word positions so text
// can be revealed by line, by character or word by word.

// "Every site has an *address*" -> words with an accent flag.
export function parseRich(str) {
  const words = [];
  let accent = false;
  const paragraphs = String(str).split('\n');
  paragraphs.forEach((para, pi) => {
    const tokens = para.split(/(\s+)/).filter((t) => t.length && !/^\s+$/.test(t));
    for (let tok of tokens) {
      let startAccent = accent;
      let endToggle = false;
      if (tok.startsWith('*') && tok.length > 1) {
        startAccent = !accent;
        tok = tok.slice(1);
      }
      if (tok.endsWith('*') && tok.length > 0) {
        tok = tok.slice(0, -1);
        endToggle = true;
      } else {
        const m = /^(.*?)\*([.,;:!?)"'’]*)$/.exec(tok);
        if (m) {
          tok = m[1] + m[2];
          endToggle = true;
        }
      }
      accent = startAccent;
      if (tok) words.push({ text: tok, accent });
      if (endToggle) accent = !accent;
    }
    if (pi < paragraphs.length - 1) words.push({ text: '\n', br: true });
  });
  return words;
}

// Returns { lines: [{ words: [{ text, accent, x, w, index }], width, y }], width, height, lineHeight, ascent }
// with x relative to the line start and y the baseline relative to the block top.
export function layoutText(ctx, { str, font, size, maxWidth = Infinity, lineHeight = 1.22 }) {
  ctx.save();
  ctx.font = font;
  const words = parseRich(str);
  const space = ctx.measureText(' ').width;
  const lines = [];
  let cur = { words: [], width: 0 };
  let index = 0;
  for (const w of words) {
    if (w.br) {
      lines.push(cur);
      cur = { words: [], width: 0 };
      continue;
    }
    const ww = ctx.measureText(w.text).width;
    const next = cur.words.length ? cur.width + space + ww : ww;
    if (cur.words.length && next > maxWidth) {
      lines.push(cur);
      cur = { words: [], width: 0 };
    }
    const x = cur.words.length ? cur.width + space : 0;
    cur.words.push({ text: w.text, accent: w.accent, x, w: ww, index: index++ });
    cur.width = x + ww;
  }
  lines.push(cur);

  const arabicRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  lines.forEach((l) => {
    l.text = l.words.map((w) => w.text).join(' ');
    l.isRtl = arabicRegex.test(l.text);
    if (l.isRtl && l.words.length > 0) {
      // BiDi run-aware layout:
      // Group contiguous words into directional runs.
      // Progression of runs goes from Right to Left (overall line is RTL).
      // But inside an embedded LTR run (e.g. "3 x 4", "A, B, C", "(x + 1)"), words flow Left to Right!
      const runs = [];
      let currentRun = null;

      for (let i = 0; i < l.words.length; i++) {
        const w = l.words[i];
        const hasArabic = arabicRegex.test(w.text);
        const hasAlphanum = /[A-Za-z0-9]/.test(w.text);

        let isRtl;
        if (hasArabic) {
          isRtl = true;
        } else if (hasAlphanum) {
          isRtl = false;
        } else {
          // Neutral token (operators, math symbols, brackets)
          if (currentRun && !currentRun.isRtl) {
            isRtl = false;
          } else {
            const nextWord = l.words[i + 1];
            if (nextWord && !arabicRegex.test(nextWord.text) && /[A-Za-z0-9]/.test(nextWord.text)) {
              isRtl = false;
            } else {
              isRtl = true;
            }
          }
        }

        if (!currentRun || currentRun.isRtl !== isRtl) {
          currentRun = { isRtl, words: [] };
          runs.push(currentRun);
        }
        currentRun.words.push(w);
      }

      let curRight = l.width;
      for (const run of runs) {
        const runLen = run.words.length;
        const wordsWidth = run.words.reduce((sum, w) => sum + w.w, 0);
        const runTotalWidth = wordsWidth + (runLen - 1) * space;

        if (run.isRtl) {
          let wx = curRight;
          for (const w of run.words) {
            w.x = wx - w.w;
            wx -= (w.w + space);
          }
        } else {
          const runLeft = curRight - runTotalWidth;
          let wx = runLeft;
          for (const w of run.words) {
            w.x = wx;
            wx += (w.w + space);
          }
        }
        curRight -= (runTotalWidth + space);
      }
    }
  });

  // The block's ascent must cover the tallest glyph, including the stacked
  // diacritics of Arabic, Devanagari and similar scripts (fatha, shadda,
  // kasra below, dhamma), which rise far above the Latin caps and were being
  // clipped at the top of a heading. Measure the real text first; fall back to
  // a script-aware sample when the string is plain Latin.
  const sample = String(str || '').replace(/\*/g, '');
  const hasTallMarks = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0900-\u097F\u0E00-\u0E7F]/.test(sample);
  let m = ctx.measureText(hasTallMarks ? sample : 'Hxgy');
  // Some browsers under-report the ascent of combining marks; keep the taller
  // of the measured ascent and a script-aware floor.
  let ascent = m.actualBoundingBoxAscent || size * 0.75;
  if (hasTallMarks) {
    m = ctx.measureText('\u0644\u0623\u0651\u064E\u0650\u064B\u064C\u0652');
    ascent = Math.max(ascent, m.actualBoundingBoxAscent || 0, size * 0.9);
  }
  ctx.restore();
  const descent = m.actualBoundingBoxDescent || size * 0.22;
  const lh = size * lineHeight;
  lines.forEach((l, i) => {
    l.y = ascent + i * lh;
  });
  const width = Math.max(0, ...lines.map((l) => l.width));
  const height = ascent + descent + (lines.length - 1) * lh;
  return { lines, width, height, lineHeight: lh, ascent, descent, count: index, space };
}

export function lineStartX(line, blockWidth, align) {
  if (align === 'left') return 0;
  if (align === 'right') return blockWidth - line.width;
  return (blockWidth - line.width) / 2;
}
