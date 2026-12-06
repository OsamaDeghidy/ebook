// The ambient motion layer. It keeps a scene alive: something studied happens
// at least every `interval` seconds, chosen from a small vocabulary of
// purposeful motions tied to the elements on screen. It is planned once, from
// the same layout the camera reads, so it works even when a scene draws set
// pieces that sit still for a long time.
//
// The plan is SEMANTIC, never random:
//   * Only content elements are ever emphasised: text and titles, content
//     boxes, lists, charts, code, media and existing arrows. Decorative icons,
//     lines, backgrounds and the scene's raw ink are ignored.
//   * Anchors are visited in DECLARATION ORDER, which is the order the scene
//     (and so the narration) mentions them.
//   * Each beat is tied to the element's role: an underline, marker or sweep
//     only lands on text being revealed; a glow or card-pop only lands on the
//     referenced box or node; an arrow beat draws the EXISTING arrow in
//     progressively, with a directional pulse along it. An arrow is never
//     invented over a text box, and a beat with no meaningful target is left
//     out of the vocabulary rather than faked.
//
// The layer never draws above `safeTop`, so headers and Arabic diacritics
// never clip.
import { clamp, ease, hashStr, withAlpha, mulberry32 } from './util.js';

// Default gap between two ambient beats, in seconds. The requirement is "no
// more than three seconds of dead air", so this is the cap; a beat may come a
// little sooner when it reads better.
export const DEFAULT_INTERVAL = 3000;

// Kinds the layer may rest a beat on: things the viewer is meant to read. Each
// one is a real piece of content, never decoration.
export const SEMANTIC_KINDS = new Set(['text', 'title', 'shape', 'list', 'code', 'chart', 'clip', 'image', 'arrow']);

// The role an element plays, which decides which motions read on it.
const ROLE_OF = {
  text: 'text',
  title: 'text',
  list: 'text',
  shape: 'box',
  code: 'box',
  chart: 'box',
  clip: 'box',
  image: 'box',
  arrow: 'arrow',
};

export function roleOf(kind) {
  return ROLE_OF[kind] || null;
}

// The vocabulary, by role. Each entry is one studied motion. `span` is its
// length in seconds; `phase` is where it sits in the show -> emphasize ->
// conclude cycle. Within a role the planner cycles the list, so neighbouring
// beats differ.
const VOCAB = {
  text: [
    { id: 'underline', span: 1.4, phase: 'emphasize' },
    { id: 'highlight-sweep', span: 1.3, phase: 'emphasize' },
    { id: 'marker-pulse', span: 1.5, phase: 'show' },
  ],
  box: [
    { id: 'glow', span: 1.4, phase: 'emphasize' },
    { id: 'card-pop', span: 1.1, phase: 'show' },
    { id: 'highlight-sweep', span: 1.3, phase: 'emphasize' },
  ],
  arrow: [{ id: 'arrow-draw', span: 1.2, phase: 'conclude' }],
};

// A multi-step scene (a list, or a run of text steps) reads as moving forward
// when its revealed steps drive a progress bar. The bar only exists while
// there are steps to count; it is never emitted on a timer.
const PROGRESS = { id: 'progress-bar', span: 1.6, phase: 'conclude' };

function anchorOf(e) {
  return e && e.box && SEMANTIC_KINDS.has(e.kind) && !e.bare && e.box.w > 24 && e.box.h > 16;
}

// A field of anchors that are on screen at a given scene time.
function liveAnchors(anchors, t) {
  return anchors.filter((a) => a.at <= t + 0.001 && a.out > t + 0.2);
}

// Picks the action for a beat from the element's role, cycling the role's
// vocabulary so two beats in a row never repeat. `n` counts the beats already
// placed on this role. Falls back to a second vocabulary so a one-entry role
// (an arrow) still differs from the beat before it.
function chooseAction(role, n, lastAction) {
  const pool = VOCAB[role] || VOCAB.box;
  let choice = pool[n % pool.length];
  if (choice.id === lastAction && pool.length > 1) choice = pool[(n + 1) % pool.length];
  if (choice.id === lastAction) {
    const alt = VOCAB[role === 'arrow' ? 'box' : 'box'];
    choice = alt[0];
  }
  return choice;
}

// Plans the beats for one scene. `elements` are the layout entries the camera
// planner already collects: { kind, at, out, box, arrow? }. Returns an array of
// beats: { at, dur, action, phase, anchor, index } in scene coordinates. The
// anchors follow declaration order, which is the order the narration names
// them.
export function planAmbient(elements, { dur, interval = DEFAULT_INTERVAL, smallest = 0 } = {}) {
  const gap = Math.max(0.8, interval / 1000);
  const anchors = (elements || [])
    .map((e, decl) => (anchorOf(e) ? { kind: e.kind, role: roleOf(e.kind), at: Math.max(0, e.at), out: e.out ?? Infinity, box: e.box, arrow: e.kind === 'arrow' ? e.arrow : null, decl } : null))
    .filter(Boolean)
    .filter((a) => a.out > a.at)
    // Declaration order first (the order the scene names them), then top to
    // bottom when two share a moment.
    .sort((a, b) => a.at - b.at || a.decl - b.decl || a.box.y - b.box.y)
    .map((a, order) => ({ ...a, order }));
  const beats = [];
  if (!anchors.length || dur <= gap) return beats;
  // A scene is multi-step when it lists steps or builds a run of labels: that
  // is what earns a progress bar, aligned to the narrated step.
  const multiStep = anchors.some((a) => a.kind === 'list') || anchors.filter((a) => a.role === 'text').length >= 3;
  const totalSteps = anchors.length;
  const start = Math.max(smallest, 0.4);
  const seed = hashStr(anchors.map((a) => `${a.kind}@${Math.round(a.at * 10)}`).join('|'));
  const rand = mulberry32(seed);
  const roleSeq = { text: 0, box: 0, arrow: 0 };
  let ptr = 0;
  let lastAt = -Infinity;
  let lastAction = null;
  for (let at = start; at <= dur - 0.35; at += gap) {
    // Nudge the beat a moment earlier or later so the rhythm feels human, but
    // never later than the gap: dead air is not allowed.
    const jitter = (rand() - 0.5) * gap * 0.24;
    const beatAt = clamp(at + jitter, start, dur - 0.3);
    if (beatAt - lastAt < gap * 0.55 && beats.length) continue;
    const live = liveAnchors(anchors, beatAt);
    if (!live.length) break;
    // The next element the narration has reached, in declaration order. When
    // the list runs out, the pass starts again from the first live element.
    let anchor = live.find((a) => a.order >= ptr);
    if (!anchor) anchor = live[0];
    ptr = anchor.order + 1;
    let vocab;
    if (multiStep && anchor.kind === 'list') {
      // A progress bar belongs to the steps themselves; it shows how far the
      // narration has come, in step terms.
      const revealed = anchors.filter((a) => a.at <= beatAt + 0.001).length;
      vocab = { ...PROGRESS, frac: clamp(revealed / Math.max(1, totalSteps)) };
    } else {
      vocab = chooseAction(anchor.role, roleSeq[anchor.role]++, lastAction);
    }
    lastAction = vocab.id;
    beats.push({ at: beatAt, dur: vocab.span, action: vocab.id, phase: vocab.phase, frac: vocab.frac, anchor, index: beats.length });
    lastAt = beatAt;
  }
  beats.sort((a, b) => a.at - b.at);
  return beats;
}

// The beats active at time `t`. Accepts a plan object or a bare beat array.
export function activeBeats(plan, t) {
  const beats = Array.isArray(plan) ? plan : plan && plan.beats;
  if (!beats) return [];
  return beats.filter((b) => t >= b.at && t <= b.at + b.dur);
}

// The longest stretch of a plan with no beat active, in seconds. This is the
// dead-air measure the requirement is written in: if it is at most `interval`,
// the viewer never watches a still frame for longer than that.
export function maxGap(plan, dur) {
  const beats = Array.isArray(plan) ? plan : plan && plan.beats;
  if (!beats || !beats.length) return dur;
  const spans = beats.map((b) => [b.at, b.at + b.dur]).sort((a, b) => a[0] - b[0]);
  let worst = 0;
  let covered = 0;
  for (const [s0, s1] of spans) {
    if (s0 > covered) worst = Math.max(worst, s0 - covered);
    covered = Math.max(covered, s1);
  }
  worst = Math.max(worst, dur - covered);
  return worst;
}

// ---- drawing ---------------------------------------------------------------

function ring(ctx, x, y, r, color, width, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function dot(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// A point along an arrow: straight between `a` and `b`, or along the quadratic
// `a` -> `c` -> `b` when the arrow is bent.
function arrowPoint(a, b, c, t) {
  if (!c) return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

// Draws an existing arrow progressively, with an arrowhead at the growing tip
// and a pulse travelling along it from tail to head. The target is the real
// arrow the scene drew, so the motion is always meaningful.
function drawArrowGrow(ctx, arrow, p, minX, maxX, minY, maxY, accent, bell) {
  const a = { x: clamp(arrow.from.x, minX, maxX), y: clamp(arrow.from.y, minY, maxY) };
  const b = { x: clamp(arrow.to.x, minX, maxX), y: clamp(arrow.to.y, minY, maxY) };
  const c = arrow.control ? { x: clamp(arrow.control.x, minX, maxX), y: clamp(arrow.control.y, minY, maxY) } : null;
  const grow = ease.out(clamp(p));
  const steps = Math.max(2, Math.round(24 * grow));
  ctx.save();
  ctx.globalAlpha *= 0.5 + bell * 0.5;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const head = arrowPoint(a, b, c, grow);
  ctx.moveTo(a.x, a.y);
  for (let i = 1; i <= steps; i++) {
    const pt = arrowPoint(a, b, c, (grow * i) / steps);
    ctx.lineTo(clamp(pt.x, minX, maxX), clamp(pt.y, minY, maxY));
  }
  ctx.stroke();
  // The head sits on the growing tip and points the way the arrow runs.
  const before = arrowPoint(a, b, c, Math.max(0, grow - 0.08));
  const ang = Math.atan2(head.y - before.y, head.x - before.x);
  const hs = 13;
  ctx.beginPath();
  ctx.moveTo(head.x - hs * Math.cos(ang - 0.5), head.y - hs * Math.sin(ang - 0.5));
  ctx.lineTo(head.x, head.y);
  ctx.lineTo(head.x - hs * Math.cos(ang + 0.5), head.y - hs * Math.sin(ang + 0.5));
  ctx.stroke();
  // A pulse runs the length of the arrow, showing the direction of the flow.
  const pulse = arrowPoint(a, b, c, ease.inOut(clamp((p - 0.35) / 0.65)));
  dot(ctx, pulse.x, pulse.y, 4 + bell * 3, accent, 0.7 + bell * 0.3);
  ctx.restore();
}

// Draws the active ambient beats on `ctx`, which already carries the camera
// transform (scene coordinates). `safeTop` clamps every mark below the header
// zone. Returns the number of beats drawn.
export function drawAmbient(ctx, plan, t, { theme, W, H, safeTop = 0, pen = null }) {
  const beats = Array.isArray(plan) ? plan : plan && plan.beats;
  if (!beats || !beats.length) return 0;
  const active = beats.filter((b) => t >= b.at && t <= b.at + b.dur);
  if (!active.length) return 0;
  const accent = theme.colors[theme.accent];
  const minX = 8;
  const maxX = W - 8;
  const minY = Math.max(8, safeTop);
  const maxY = H - 8;
  let drawn = 0;
  for (const b of active) {
    const p = clamp((t - b.at) / b.dur);
    const box = b.anchor.box;
    const x0 = clamp(box.x - box.w / 2, minX, maxX);
    const x1 = clamp(box.x + box.w / 2, minX, maxX);
    const y0 = clamp(box.y - box.h / 2, minY, maxY);
    const y1 = clamp(box.y + box.h / 2, minY, maxY);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    // A beat reaches its strongest at its middle, then eases back.
    const bell = Math.sin(Math.PI * clamp(p));
    switch (b.action) {
      case 'marker-pulse': {
        const r = Math.max(10, Math.min(box.w, box.h) * 0.5);
        ring(ctx, cx, Math.max(cy, minY + r), r + 6 + bell * 10, accent, 3, 0.25 + bell * 0.5);
        dot(ctx, cx, Math.max(y1 - 6, minY + 4), 4 + bell * 3, accent, 0.6 + bell * 0.4);
        drawn++;
        break;
      }
      case 'underline': {
        const len = (x1 - x0) * ease.out(clamp(p * 1.1));
        const yy = clamp(y1 + 8, minY + 6, maxY);
        ctx.save();
        ctx.globalAlpha *= 0.85;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, yy);
        ctx.quadraticCurveTo(x0 + len / 2, Math.max(yy + 6, minY), x0 + len, Math.max(yy - 2, minY));
        ctx.stroke();
        ctx.restore();
        drawn++;
        break;
      }
      case 'highlight-sweep': {
        const w = (x1 - x0) * ease.inOut(clamp(p));
        const ty = Math.max(y0 - 4, minY);
        const h = y1 - ty;
        ctx.save();
        ctx.globalAlpha *= theme.dark ? 0.32 : 0.34;
        ctx.globalCompositeOperation = theme.dark ? 'screen' : 'multiply';
        ctx.fillStyle = withAlpha(accent, 0.6);
        ctx.beginPath();
        ctx.roundRect(x0 - 6, ty, w + 12, h + 8, 8);
        ctx.fill();
        ctx.restore();
        drawn++;
        break;
      }
      case 'card-pop': {
        const grow = 1 + Math.sin(Math.PI * clamp(p)) * 0.02;
        ctx.save();
        ctx.globalAlpha *= 0.55 + bell * 0.45;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        const w = (x1 - x0) * grow;
        const h = (y1 - y0) * grow;
        const py = Math.max(cy - h / 2 - 4, minY);
        ctx.beginPath();
        ctx.roundRect(cx - w / 2 - 4, py, w + 8, h + 8, 14);
        ctx.stroke();
        ctx.restore();
        drawn++;
        break;
      }
      case 'glow': {
        const gy = Math.max(y0 - 3, minY);
        ctx.save();
        ctx.globalAlpha *= 0.3 + bell * 0.6;
        ctx.shadowColor = withAlpha(accent, 0.7);
        ctx.shadowBlur = 12 + bell * 22;
        ctx.strokeStyle = withAlpha(accent, 0.85);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(x0 - 3, gy, x1 - x0 + 6, y1 - gy + 6, 12);
        ctx.stroke();
        ctx.restore();
        drawn++;
        break;
      }
      case 'arrow-draw': {
        // Never invent an arrow: only draw one the scene already drew.
        if (!b.anchor.arrow) break;
        drawArrowGrow(ctx, b.anchor.arrow, p, minX, maxX, minY, maxY, accent, bell);
        drawn++;
        break;
      }
      case PROGRESS.id: {
        // A progress bar for a multi-step scene, along the bottom edge, below
        // the safe line, aligned to the step the narration has reached.
        const barW = Math.min(220, W * 0.16);
        const barX = minX + 16;
        const barY = Math.max(minY, maxY - 18);
        const frac = clamp(b.frac !== undefined ? b.frac : b.at / Math.max(1, plan.dur - 0.3));
        ctx.save();
        ctx.globalAlpha *= 0.85;
        ctx.strokeStyle = withAlpha(accent, 0.25);
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(barX, barY);
        ctx.lineTo(barX + barW, barY);
        ctx.stroke();
        ctx.strokeStyle = accent;
        ctx.beginPath();
        ctx.moveTo(barX, barY);
        ctx.lineTo(barX + barW * frac, barY);
        ctx.stroke();
        ctx.restore();
        drawn++;
        break;
      }
      default:
        break;
    }
  }
  return drawn;
}

// Builds the whole-video ambient plan from the camera layout map. Returns
// { plans: Map(index -> plan), injected, maxGap } for logging.
export function planVideoAmbient(layouts, scenes, { interval = DEFAULT_INTERVAL } = {}) {
  const plans = new Map();
  const stats = { injected: 0, maxGap: 0, perScene: [] };
  scenes.forEach((sc, i) => {
    const els = layouts[i];
    if (!els) return;
    const beats = planAmbient(els, { dur: sc.dur, interval });
    if (beats.length) {
      const plan = { beats, dur: sc.dur };
      plans.set(i, plan);
      const gap = maxGap(beats, sc.dur);
      stats.injected += beats.length;
      stats.maxGap = Math.max(stats.maxGap, gap);
      stats.perScene.push({ scene: sc.id, beats: beats.length, maxGap: Math.round(gap * 100) / 100 });
    }
  });
  return { plans, stats };
}
