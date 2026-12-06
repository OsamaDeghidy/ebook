import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutText } from '../engine/text.js';
import { kmapGrid, matrixGrid, truthTable, logicGate } from '../engine/widgets.js';
import { THEMES } from '../engine/themes.js';

// Minimal mock canvas context for layout testing
function createMockCtx() {
  return {
    save() {},
    restore() {},
    beginPath() {},
    rect() {},
    fillRect() {},
    roundRect() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    stroke() {},
    fill() {},
    clip() {},
    setLineDash() {},
    translate() {},
    rotate() {},
    measureText(str) {
      // Return proportional width based on character count
      return {
        width: String(str).length * 10,
        actualBoundingBoxAscent: 15,
        actualBoundingBoxDescent: 5
      };
    },
    fillText() {},
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    direction: 'ltr'
  };
}

function createMockStage() {
  const ctx = createMockCtx();
  const theme = THEMES.paper;
  return {
    ctx,
    theme,
    pen: {
      draw() {}
    },
    cx: 960,
    cy: 540,
    W: 1920,
    H: 1080,
    portrait: false,
    safe: { x: 134, y: 75, w: 1652, h: 930 },
    t: 1.0,
    pace: 1.0,
    time(v) { return typeof v === 'number' ? v : 0.5; },
    _life(o, kind, extra) {
      return { p: 1.0, q: 0, dur: 0.6, enter: 'fade' };
    },
    _seed() { return 12345; },
    _register() {}
  };
}

test('BiDi layoutText preserves LTR order for embedded numbers and variable names in RTL line', () => {
  const ctx = createMockCtx();
  // Arabic text containing math expression "3 x 4"
  const lay = layoutText(ctx, {
    str: 'المصفوفة A أبعادها 3 x 4 ونظامها B',
    font: '24px Inter',
    size: 24,
    maxWidth: 2000
  });

  assert.equal(lay.lines.length, 1);
  const line = lay.lines[0];
  assert.equal(line.isRtl, true);

  // Find the words '3', 'x', '4'
  const w3 = line.words.find(w => w.text === '3');
  const wx = line.words.find(w => w.text === 'x');
  const w4 = line.words.find(w => w.text === '4');

  assert.ok(w3, 'Word 3 exists');
  assert.ok(wx, 'Word x exists');
  assert.ok(w4, 'Word 4 exists');

  // Crucial check: in LTR order, 3 must be to the left of x, and x to the left of 4!
  assert.ok(w3.x < wx.x, `Word '3' (x=${w3.x}) must be to the left of 'x' (x=${wx.x})`);
  assert.ok(wx.x < w4.x, `Word 'x' (x=${wx.x}) must be to the left of '4' (x=${w4.x})`);
});

test('s.kmapGrid generates correct 2x2 and 2x4 Karnaugh map geometries', () => {
  const s = createMockStage();
  const kmap2x2 = kmapGrid(s, {
    type: '2x2',
    cells: [[0, 1], [1, 1]],
    groups: [{ cells: [[0, 1], [1, 1]], color: 'teal', label: "B" }]
  });

  assert.ok(kmap2x2.w > 0);
  assert.ok(kmap2x2.h > 0);
  assert.equal(kmap2x2.x, 960);

  const kmap2x4 = kmapGrid(s, {
    type: '2x4',
    cells: [[1, 1, 0, 0], [0, 1, 1, 0]],
    groups: [{ cells: [[0, 1], [1, 1]], color: 'orange', label: "BC" }]
  });

  assert.ok(kmap2x4.w > kmap2x2.w, '2x4 map must be wider than 2x2 map');
});

test('s.matrixGrid generates correct matrix brackets and elements', () => {
  const s = createMockStage();
  const mat = matrixGrid(s, {
    label: 'A =',
    bracket: 'square',
    values: [
      [1, 0, 2],
      [0, 1, 3],
      [4, -1, 0]
    ],
    highlights: [
      { row: 0, color: 'teal', at: 0.2 },
      { col: 1, color: 'orange', at: 0.4 }
    ]
  });

  assert.ok(mat.w > 200);
  assert.ok(mat.h > 150);
});

test('s.truthTable generates logic truth table with input/output divider', () => {
  const s = createMockStage();
  const tt = truthTable(s, {
    title: 'AND Gate',
    headers: ['A', 'B', 'Y'],
    splitCol: 1,
    rows: [
      [0, 0, 0],
      [0, 1, 0],
      [1, 0, 0],
      [1, 1, 1]
    ],
    highlights: [
      { row: 3, color: 'teal', label: 'True condition', at: 0.5 }
    ]
  });

  assert.ok(tt.w > 200);
  assert.ok(tt.h > 150);
});

test('s.logicGate generates correct engineering symbols for all gate types (AND, OR, NOT, NAND, NOR)', () => {
  const s = createMockStage();

  // Test AND gate with inputs [1, 1] => output 1
  const andGate = logicGate(s, {
    type: 'AND',
    inputs: [{ label: 'A', value: 1 }, { label: 'B', value: 1 }],
    title: 'AND Gate',
    expression: 'Y = A · B'
  });
  assert.ok(andGate.w > 200, 'AND gate width must be substantial');
  assert.ok(andGate.h > 100, 'AND gate height must accommodate body and labels');
  assert.equal(andGate.x, 960);
  assert.equal(andGate.y, 520);

  // Test OR gate with inputs [0, 1] => output 1
  const orGate = logicGate(s, {
    type: 'OR',
    inputs: [{ label: 'A', value: 0 }, { label: 'B', value: 1 }],
    title: 'OR Gate',
    expression: 'Y = A + B'
  });
  assert.ok(orGate.w > 200);
  assert.ok(orGate.h > 100);

  // Test NOT gate with single input [1] => output 0
  const notGate = logicGate(s, {
    type: 'NOT',
    inputs: [{ label: 'A', value: 1 }],
    title: 'NOT Gate (Inverter)',
    expression: "Y = A'"
  });
  assert.ok(notGate.w > 180);
  assert.ok(notGate.h > 100);

  // Test NAND and NOR
  const nandGate = logicGate(s, {
    type: 'NAND',
    inputs: [{ label: 'A', value: 1 }, { label: 'B', value: 1 }],
    expression: "(A · B)'"
  });
  assert.ok(nandGate.w > 200);

  const norGate = logicGate(s, {
    type: 'NOR',
    inputs: [{ label: 'A', value: 0 }, { label: 'B', value: 0 }],
    expression: "(A + B)'"
  });
  assert.ok(norGate.w > 200);
});
