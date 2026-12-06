// The ambient motion layer must guarantee a studied beat at least every three
// seconds, for any scene, even one that draws nothing after its first second.
// Every beat must be semantic and follow the order the scene declares things
// in, and an arrow beat must draw a real arrow, never one invented over a box.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planAmbient, activeBeats, maxGap, drawAmbient, DEFAULT_INTERVAL, SEMANTIC_KINDS, roleOf } from '../engine/ambient.js';

// One card that sits still for the whole scene, exactly the sparse case.
function staticScene(dur) {
  return [
    { kind: 'text', at: 0, out: Infinity, box: { x: 960, y: 105, w: 900, h: 120 } },
    { kind: 'shape', at: 0.4, out: Infinity, box: { x: 960, y: 560, w: 620, h: 260 } },
    { kind: 'shape', at: 0.4, out: Infinity, box: { x: 1480, y: 560, w: 300, h: 180 } },
  ];
}

// Splits the beat list into passes of the declaration-ordered anchor list. A
// pass is a run whose anchor order only ever goes up; a new pass starts when
// the order drops (the planner wrapped back to the first live element).
function passes(plan) {
  const out = [];
  let cur = [];
  for (const b of plan) {
    if (cur.length && b.anchor.order < cur[cur.length - 1]) {
      out.push(cur);
      cur = [];
    }
    cur.push(b.anchor.order);
  }
  if (cur.length) out.push(cur);
  return out;
}

test('a 60s static scene gets a beat at least every 3 seconds', () => {
  const dur = 60;
  const plan = planAmbient(staticScene(dur), { dur, interval: DEFAULT_INTERVAL });
  plan.dur = dur;
  assert.ok(plan.length >= Math.floor(dur / 3), `expected at least ${Math.floor(dur / 3)} beats, got ${plan.length}`);
  const gap = maxGap(plan, dur);
  assert.ok(gap <= 3 + 1e-9, `longest dead air was ${gap}s, which is more than 3s`);
  // Every beat lands on an element that is on screen at that moment.
  for (const b of plan) {
    assert.ok(b.anchor && b.anchor.box);
    assert.ok(b.at >= 0 && b.at < dur);
    assert.ok(b.anchor.at <= b.at + 1e-6 && b.anchor.out > b.at);
  }
});

test('every beat is semantic and never lands on decoration', () => {
  for (const dur of [12, 40, 90]) {
    const plan = planAmbient(staticScene(dur), { dur });
    for (const b of plan) {
      assert.ok(SEMANTIC_KINDS.has(b.anchor.kind), `beat on non-semantic kind ${b.anchor.kind}`);
      assert.equal(b.anchor.role, roleOf(b.anchor.kind));
      // a marker/underline/sweep belongs to text; a glow/card-pop to a box.
      if (b.action === 'underline' || b.action === 'marker-pulse') assert.equal(b.anchor.role, 'text');
      if (b.action === 'glow' || b.action === 'card-pop') assert.equal(b.anchor.role, 'box');
    }
  }
});

test('anchors are visited in declaration order', () => {
  const plan = planAmbient(staticScene(40), { dur: 40 });
  for (const pass of passes(plan)) {
    for (let i = 1; i < pass.length; i++) {
      assert.ok(pass[i] > pass[i - 1], `anchor order went ${pass[i - 1]} -> ${pass[i]} inside one pass`);
    }
  }
});

test('an arrow beat draws a real arrow, never one with no target', () => {
  const withArrow = [
    { kind: 'shape', at: 0, out: Infinity, box: { x: 400, y: 540, w: 260, h: 140 } },
    { kind: 'arrow', at: 0.5, out: Infinity, box: { x: 960, y: 540, w: 600, h: 20 }, arrow: { from: { x: 660, y: 540 }, to: { x: 1260, y: 540 }, control: null } },
    { kind: 'shape', at: 1, out: Infinity, box: { x: 1520, y: 540, w: 260, h: 140 } },
  ];
  const plan = planAmbient(withArrow, { dur: 40 });
  for (const b of plan) if (b.action === 'arrow-draw') assert.ok(b.anchor.arrow && b.anchor.arrow.from && b.anchor.arrow.to, 'arrow beat without a real arrow target');
  // Text-only scenes never invent an arrow.
  const textOnly = [{ kind: 'text', at: 0, out: Infinity, box: { x: 960, y: 500, w: 700, h: 120 } }];
  for (const b of planAmbient(textOnly, { dur: 30 })) assert.notEqual(b.action, 'arrow-draw');
});

test('a progress bar only appears for a multi-step scene, aligned to the step', () => {
  const steps = [
    { kind: 'list', at: 0.4, out: Infinity, box: { x: 700, y: 300, w: 700, h: 90 } },
    { kind: 'list', at: 2.0, out: Infinity, box: { x: 700, y: 420, w: 700, h: 90 } },
    { kind: 'list', at: 3.6, out: Infinity, box: { x: 700, y: 540, w: 700, h: 90 } },
  ];
  const bars = planAmbient(steps, { dur: 30 }).filter((b) => b.action === 'progress-bar');
  assert.ok(bars.length > 0, 'a multi-step list should drive a progress bar');
  for (const b of bars) assert.ok(b.frac > 0 && b.frac <= 1);
  // A plain scene with no steps never gets one.
  const plain = planAmbient(staticScene(30), { dur: 30 });
  assert.equal(plain.filter((b) => b.action === 'progress-bar').length, 0);
});

test('any scene length stays under the dead-air cap', () => {
  for (const dur of [4, 8, 13.7, 25, 41.2, 90, 600]) {
    const plan = planAmbient(staticScene(dur), { dur, interval: DEFAULT_INTERVAL });
    plan.dur = dur;
    assert.ok(maxGap(plan, dur) <= 3 + 1e-9, `scene of ${dur}s had dead air of ${maxGap(plan, dur)}s`);
  }
});

test('neighbouring beats differ so the motion never repeats twice in a row', () => {
  const plan = planAmbient(staticScene(40), { dur: 40 });
  for (let i = 1; i < plan.length; i++) {
    assert.notEqual(plan[i].action, plan[i - 1].action, `beat ${i} repeats ${plan[i].action}`);
  }
});

test('the interval is configurable', () => {
  const fast = planAmbient(staticScene(60), { dur: 60, interval: 1500 });
  const slow = planAmbient(staticScene(60), { dur: 60, interval: 3000 });
  assert.ok(fast.length > slow.length);
  assert.ok(maxGap(fast, 60) <= 1.5 + 1e-9);
});

test('a scene with no anchors gets no beats and plans cleanly', () => {
  assert.deepEqual(planAmbient([], { dur: 30 }), []);
  assert.deepEqual(planAmbient([{ kind: 'ink', at: 0, out: Infinity, box: { x: 0, y: 0, w: 1920, h: 1080 } }], { dur: 30 }), []);
  // Decoration alone is not enough to rest a beat on.
  assert.deepEqual(planAmbient([
    { kind: 'icon', at: 0, out: Infinity, box: { x: 200, y: 200, w: 120, h: 120 } },
    { kind: 'line', at: 0, out: Infinity, box: { x: 900, y: 900, w: 200, h: 20 } },
  ], { dur: 30 }), []);
});

test('active beats are a window in time and drawing them touches the canvas', () => {
  const plan = planAmbient(staticScene(30), { dur: 30 });
  plan.dur = 30;
  const first = plan[0];
  assert.equal(activeBeats(plan, first.at).length >= 1, true);
  const last = plan[plan.length - 1];
  assert.equal(activeBeats(plan, last.at + last.dur + 0.01).length, 0);
  assert.equal(activeBeats([], 1).length, 0);

  const calls = [];
  const ctx = new Proxy({}, {
    get: (t, prop) => {
      if (prop === 'canvas') return { width: 1920, height: 1080 };
      return (...args) => {
        calls.push([String(prop), args.length]);
        if (prop === 'measureText') return { width: 10 };
        return undefined;
      };
    },
    set: () => true,
  });
  const theme = { dark: false, accent: 'red', colors: { red: '#df5a3f' } };
  const drawn = drawAmbient(ctx, plan, first.at + 0.1, { theme, W: 1920, H: 1080, safeTop: 0 });
  assert.ok(drawn >= 1);
  assert.ok(calls.length > 0);
});

test('drawing an arrow beat grows a real arrow and touches the canvas', () => {
  const plan = planAmbient([
    { kind: 'shape', at: 0, out: Infinity, box: { x: 400, y: 540, w: 200, h: 120 } },
    { kind: 'arrow', at: 0.5, out: Infinity, box: { x: 960, y: 540, w: 700, h: 20 }, arrow: { from: { x: 520, y: 540 }, to: { x: 1400, y: 540 }, control: null } },
  ], { dur: 40 });
  const arrowBeat = plan.find((b) => b.action === 'arrow-draw');
  assert.ok(arrowBeat, 'expected at least one arrow beat');
  const calls = [];
  const ctx = new Proxy({}, { get: (t, prop) => (...args) => { calls.push(String(prop)); return undefined; }, set: () => true });
  const theme = { dark: false, accent: 'red', colors: { red: '#df5a3f' } };
  const drawn = drawAmbient(ctx, { dur: 40, beats: [arrowBeat] }, arrowBeat.at + arrowBeat.dur / 2, { theme, W: 1920, H: 1080, safeTop: 0 });
  assert.equal(drawn, 1);
  assert.ok(calls.includes('lineTo'));
});

test('the drawer never puts ink above the safe top', () => {
  const plan = planAmbient(staticScene(30), { dur: 30 });
  plan.dur = 30;
  // Record every y a shape is drawn at, when the safe top is far below the
  // card so the clamp has to bite.
  const ys = [];
  const note = (args) => { if (typeof args[1] === 'number') ys.push(args[1]); };
  const ctx = new Proxy({}, {
    get: (t, prop) => {
      if (prop === 'measureText') return () => ({ width: 10 });
      if (['moveTo', 'lineTo', 'arc', 'roundRect', 'quadraticCurveTo', 'translate'].includes(prop)) return (x, y) => note([x, y]);
      return () => undefined;
    },
    set: () => true,
  });
  const theme = { dark: false, accent: 'red', colors: { red: '#df5a3f' } };
  for (const b of plan) drawAmbient(ctx, { dur: 30, beats: [b] }, b.at + b.dur / 2, { theme, W: 1920, H: 1080, safeTop: 200 });
  assert.ok(ys.length > 0, 'nothing was drawn');
  for (const y of ys) assert.ok(y >= 200 - 1e-6, `a mark was drawn at y=${y}, above the safe top 200`);
});
