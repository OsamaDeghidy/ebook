// Dry run: proves the ambient scheduler injects a studied beat at least every
// three seconds, for a 60 second scene that draws one card and then sits still.
// Run with: node explainroo/dev/ambient-dryrun.mjs
import { planAmbient, activeBeats, maxGap, DEFAULT_INTERVAL } from '../engine/ambient.js';

function staticScene(dur) {
  return [
    { kind: 'text', at: 0, out: Infinity, box: { x: 960, y: 105, w: 900, h: 120 } },
    { kind: 'shape', at: 0.4, out: Infinity, box: { x: 960, y: 560, w: 620, h: 260 } },
    { kind: 'shape', at: 0.4, out: Infinity, box: { x: 1480, y: 560, w: 300, h: 180 } },
  ];
}

const dur = Number(process.argv[2]) || 60;
const interval = Number(process.argv[3]) || DEFAULT_INTERVAL;
const beats = planAmbient(staticScene(dur), { dur, interval });

console.log(`scene duration: ${dur}s, interval: ${interval}ms`);
console.log(`beats injected: ${beats.length}`);
console.log(`longest dead air: ${maxGap(beats, dur).toFixed(2)}s  (cap ${interval / 1000}s)`);
console.log('schedule:');
for (const b of beats) {
  console.log(`  t=${b.at.toFixed(2).padStart(6)}s  ${b.action.padEnd(16)} ${b.phase.padEnd(10)} on ${b.anchor.kind}@(${Math.round(b.anchor.box.x)},${Math.round(b.anchor.box.y)})`);
}

// Sample every 0.5s and confirm something is always on screen.
let still = 0;
let worst = 0;
for (let t = 0; t <= dur; t += 0.5) {
  if (activeBeats(beats, t).length) still = 0;
  else worst = Math.max(worst, still += 0.5);
}
console.log(`longest sampled still stretch: ${worst.toFixed(1)}s`);
const ok = maxGap(beats, dur) <= interval / 1000 + 1e-9;
console.log(ok ? 'PASS: no more than ' + interval / 1000 + 's of dead air' : 'FAIL: dead air exceeds the cap');
process.exit(ok ? 0 : 1);
