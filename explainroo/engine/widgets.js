// Smart Educational Widgets for Explainroo:
// - Karnaugh Maps (s.kmapGrid)
// - Mathematical / CS Matrices (s.matrixGrid)
// - Logic Truth Tables (s.truthTable)
// - Engineering Logic Gates (s.logicGate)

import { clamp, lerp, ease, withAlpha } from './util.js';
import { colorOf, fontString } from './themes.js';

function geom(x, y, w, h, shape = 'rect') {
  return { x, y, w, h, left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2, shape };
}

// -------------------------------------------------------------
// 1. Karnaugh Map (K-Map) Smart Widget
// -------------------------------------------------------------
export function kmapGrid(s, o = {}) {
  const th = s.theme;
  const ctx = s.ctx;
  const isPort = s.portrait;

  // Determine grid dimensions
  let type = o.type;
  if (!type) {
    if (o.cells && Array.isArray(o.cells) && o.cells.length === 2 && Array.isArray(o.cells[0]) && o.cells[0].length === 4) {
      type = '2x4';
    } else if (o.cells && Array.isArray(o.cells) && o.cells.length === 4) {
      type = '4x4';
    } else {
      type = '2x2';
    }
  }

  const numRows = type === '4x4' ? 4 : 2;
  const numCols = type === '2x2' ? 2 : 4;

  const defaultVars = type === '2x2' ? ['A', 'B'] : (type === '2x4' ? ['A', 'BC'] : ['AB', 'CD']);
  const vars = o.vars || defaultVars;
  const rowVar = vars[0] || 'A';
  const colVar = vars[1] || (type === '2x2' ? 'B' : 'BC');

  const rowHeaders = numRows === 2 ? ['0', '1'] : ['00', '01', '11', '10'];
  const colHeaders = numCols === 2 ? ['0', '1'] : ['00', '01', '11', '10'];

  // Gray code minterm mappings:
  // 2x2:
  //   [0, 1]
  //   [2, 3]
  // 2x4 (A rows [0, 1], BC cols [00, 01, 11, 10]):
  //   [0, 1, 3, 2]
  //   [4, 5, 7, 6]
  // 4x4 (AB rows, CD cols):
  //   [0,  1,  3,  2]
  //   [4,  5,  7,  6]
  //   [12, 13, 15, 14]
  //   [8,  9,  11, 10]
  const mintermMap2x2 = [[0, 1], [2, 3]];
  const mintermMap2x4 = [[0, 1, 3, 2], [4, 5, 7, 6]];
  const mintermMap4x4 = [
    [0, 1, 3, 2],
    [4, 5, 7, 6],
    [12, 13, 15, 14],
    [8, 9, 11, 10]
  ];
  const mintermMap = type === '4x4' ? mintermMap4x4 : (type === '2x4' ? mintermMap2x4 : mintermMap2x2);

  // Normalize cell values
  const cellVals = [];
  for (let r = 0; r < numRows; r++) {
    cellVals[r] = [];
    for (let c = 0; c < numCols; c++) {
      let val = 0;
      if (Array.isArray(o.cells)) {
        if (Array.isArray(o.cells[r])) {
          val = o.cells[r][c] !== undefined ? o.cells[r][c] : 0;
        } else {
          // 1D array fallback
          val = o.cells[r * numCols + c] !== undefined ? o.cells[r * numCols + c] : 0;
        }
      }
      cellVals[r][c] = val;
    }
  }

  const cellSize = o.cellSize || (isPort ? (numCols === 4 ? 80 : 96) : (numCols === 4 ? 96 : 112));
  const cornerW = cellSize * 0.9;
  const cornerH = cellSize * 0.9;
  const totalW = cornerW + numCols * cellSize;
  const totalH = cornerH + numRows * cellSize;

  const cx = o.x ?? s.cx;
  const cy = o.y ?? (isPort ? 650 : 520);
  const left = cx - totalW / 2;
  const top = cy - totalH / 2;

  const g = geom(cx, cy, totalW, totalH);
  s._register(o.id, g.x, g.y, g.w, g.h);

  const at = s.time(o.at ?? 0);
  const life = s._life(o, 'shape', { enter: o.enter ?? 'draw', dur: 0.7 });
  if (!life) return g;

  const p = life.p;
  const inkColor = colorOf(th, o.color || 'ink');
  const accentColor = colorOf(th, 'accent');
  const mutedColor = colorOf(th, 'muted');
  const surfaceColor = colorOf(th, 'surface');

  ctx.save();
  ctx.globalAlpha *= (life.q > 0 ? 1 - ease.in(life.q) : 1);

  // Title if provided
  if (o.title) {
    ctx.save();
    ctx.font = fontString(th, 'display', isPort ? 32 : 36);
    ctx.fillStyle = inkColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(o.title, cx, top - 24);
    ctx.restore();
  }

  // Draw Header Corner Box with diagonal slash
  const cornerX = left + cornerW / 2;
  const cornerY = top + cornerH / 2;
  s.pen.draw(ctx, { kind: 'rect', w: cornerW, h: cornerH, r: 8 }, {
    stroke: inkColor,
    width: th.stroke.width || 3,
    fill: surfaceColor,
    seed: s._seed('kmap_corner', o)
  }, { stroke: ease.inOut(p), fill: 1 });

  // Diagonal dividing line in corner
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left + 2, top + 2);
  ctx.lineTo(left + cornerW - 2, top + cornerH - 2);
  ctx.strokeStyle = withAlpha(inkColor, 0.6);
  ctx.lineWidth = 2;
  ctx.stroke();

  // Corner variable labels: rowVar at bottom-left, colVar at top-right
  ctx.font = fontString(th, 'display', Math.round(cellSize * 0.28));
  ctx.fillStyle = inkColor;
  // Row variable (bottom-left)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(rowVar, left + 8, top + cornerH - 6);
  // Col variable (top-right)
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(colVar, left + cornerW - 8, top + 6);
  ctx.restore();

  // Column Headers (Top)
  for (let c = 0; c < numCols; c++) {
    const colX = left + cornerW + c * cellSize + cellSize / 2;
    const colY = top + cornerH / 2;
    ctx.save();
    ctx.font = fontString(th, 'mono', Math.round(cellSize * 0.32));
    ctx.fillStyle = inkColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(colHeaders[c], colX, colY);
    ctx.restore();
  }

  // Row Headers (Left)
  for (let r = 0; r < numRows; r++) {
    const rX = left + cornerW / 2;
    const rY = top + cornerH + r * cellSize + cellSize / 2;
    ctx.save();
    ctx.font = fontString(th, 'mono', Math.round(cellSize * 0.32));
    ctx.fillStyle = inkColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rowHeaders[r], rX, rY);
    ctx.restore();
  }

  // Grid Cells
  const gridStartX = left + cornerW;
  const gridStartY = top + cornerH;

  for (let r = 0; r < numRows; r++) {
    for (let c = 0; c < numCols; c++) {
      const cellCenterX = gridStartX + c * cellSize + cellSize / 2;
      const cellCenterY = gridStartY + r * cellSize + cellSize / 2;
      const val = cellVals[r][c];

      // Draw cell rect
      s.pen.draw(ctx, { kind: 'rect', w: cellSize, h: cellSize, r: 4 }, {
        stroke: withAlpha(inkColor, 0.75),
        width: 2,
        fill: surfaceColor,
        seed: s._seed('kmap_cell', o, `${r}_${c}`)
      }, { stroke: ease.inOut(p), fill: 1 });

      // Draw minterm index (small subscript at bottom right)
      if (o.minterms !== false) {
        const mIdx = mintermMap[r]?.[c] ?? (r * numCols + c);
        ctx.save();
        ctx.font = fontString(th, 'mono', Math.round(cellSize * 0.17));
        ctx.fillStyle = withAlpha(mutedColor, 0.7);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`m${mIdx}`, cellCenterX + cellSize / 2 - 5, cellCenterY + cellSize / 2 - 4);
        ctx.restore();
      }

      // Draw cell value (0 or 1 or X)
      if (p > 0.4) {
        ctx.save();
        const valAlpha = clamp((p - 0.4) / 0.4);
        ctx.globalAlpha *= valAlpha;
        ctx.font = fontString(th, 'display', Math.round(cellSize * 0.44));
        ctx.fillStyle = val === 1 || val === '1' ? colorOf(th, 'accent') : inkColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(val), cellCenterX, cellCenterY);
        ctx.restore();
      }
    }
  }

  // Animated Loop / Group Encirclements (K-Map prime implicants)
  if (Array.isArray(o.groups) && o.groups.length > 0) {
    o.groups.forEach((grp, gIdx) => {
      const grpAt = s.time(grp.at ?? at + 0.5 + gIdx * 0.4);
      if (s.t < grpAt) return;

      const grpLifeP = ease.out(clamp((s.t - grpAt) / 0.5));
      if (grpLifeP <= 0) return;

      const grpColor = colorOf(th, grp.color || (gIdx === 0 ? 'teal' : (gIdx === 1 ? 'orange' : 'purple')));

      let cells = grp.cells || [];
      if (!cells.length && grp.r !== undefined && grp.c !== undefined) {
        const w = grp.w || 1;
        const h = grp.h || 1;
        cells = [];
        for (let dr = 0; dr < h; dr++) {
          for (let dc = 0; dc < w; dc++) {
            cells.push([grp.r + dr, grp.c + dc]);
          }
        }
      }

      if (!cells.length) return;

      // Check if wrap-around group (e.g. col 0 and col 3 in 4-col map)
      const colIndices = cells.map((cell) => cell[1]);
      const isWrapCols = numCols === 4 && colIndices.includes(0) && colIndices.includes(3) && !colIndices.includes(1) && !colIndices.includes(2);

      if (isWrapCols) {
        // Draw dual open brackets on left and right edge
        const rowIndices = [...new Set(cells.map((cell) => cell[0]))].sort();
        const minR = Math.min(...rowIndices);
        const maxR = Math.max(...rowIndices);
        const topY = gridStartY + minR * cellSize + 8;
        const h = (maxR - minR + 1) * cellSize - 16;

        ctx.save();
        ctx.globalAlpha *= grpLifeP;
        ctx.strokeStyle = grpColor;
        ctx.fillStyle = withAlpha(grpColor, 0.16);
        ctx.lineWidth = 3.5;
        ctx.setLineDash([8, 4]);

        // Left side loop
        ctx.beginPath();
        ctx.roundRect(gridStartX - 4, topY, cellSize + 4, h, [0, 16, 16, 0]);
        ctx.stroke();
        ctx.fill();

        // Right side loop
        ctx.beginPath();
        ctx.roundRect(gridStartX + 3 * cellSize - 4, topY, cellSize + 8, h, [16, 0, 0, 16]);
        ctx.stroke();
        ctx.fill();
        ctx.restore();
      } else {
        // Standard contiguous bounding box loop
        const rMin = Math.min(...cells.map((c) => c[0]));
        const rMax = Math.max(...cells.map((c) => c[0]));
        const cMin = Math.min(...cells.map((c) => c[1]));
        const cMax = Math.max(...cells.map((c) => c[1]));

        const pad = 8;
        const boxLeft = gridStartX + cMin * cellSize + pad;
        const boxTop = gridStartY + rMin * cellSize + pad;
        const boxW = (cMax - cMin + 1) * cellSize - pad * 2;
        const boxH = (rMax - rMin + 1) * cellSize - pad * 2;
        const radius = Math.min(22, boxW / 3, boxH / 3);

        ctx.save();
        ctx.globalAlpha *= grpLifeP;
        ctx.strokeStyle = grpColor;
        ctx.fillStyle = withAlpha(grpColor, 0.18);
        ctx.lineWidth = 3.5;
        ctx.shadowColor = withAlpha(grpColor, 0.4);
        ctx.shadowBlur = 10;

        ctx.beginPath();
        ctx.roundRect(boxLeft, boxTop, boxW, boxH, radius);
        ctx.stroke();
        ctx.fill();
        ctx.shadowBlur = 0;

        // Group simplification label tag (e.g. "A'B" or "X")
        if (grp.label) {
          const tagX = boxLeft + boxW;
          const tagY = boxTop;
          ctx.save();
          ctx.font = fontString(th, 'display', 22);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const tagW = ctx.measureText(grp.label).width + 18;
          const tagH = 28;

          ctx.fillStyle = grpColor;
          ctx.beginPath();
          ctx.roundRect(tagX - tagW / 2, tagY - tagH / 2, tagW, tagH, 8);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.fillText(grp.label, tagX, tagY);
          ctx.restore();
        }

        ctx.restore();
      }
    });
  }

  ctx.restore();
  return g;
}

// -------------------------------------------------------------
// 2. Mathematical & CS Matrix Smart Widget
// -------------------------------------------------------------
export function matrixGrid(s, o = {}) {
  const th = s.theme;
  const ctx = s.ctx;
  const isPort = s.portrait;

  const rawValues = o.values || [[1, 0], [0, 1]];
  const R = rawValues.length;
  const C = Math.max(...rawValues.map((row) => (Array.isArray(row) ? row.length : 1)));

  const cellW = o.cellW || (isPort ? 72 : 88);
  const cellH = o.cellH || (isPort ? 56 : 68);
  const gridW = C * cellW;
  const gridH = R * cellH;

  const bracketType = o.bracket || 'square'; // 'square' | 'round' | 'det'
  const bracketPad = 16;
  const totalW = gridW + bracketPad * 2 + (o.label ? 90 : 0);
  const totalH = gridH + 20;

  const cx = o.x ?? s.cx;
  const cy = o.y ?? (isPort ? 650 : 520);
  const left = cx - totalW / 2;
  const top = cy - totalH / 2;

  const g = geom(cx, cy, totalW, totalH);
  s._register(o.id, g.x, g.y, g.w, g.h);

  const at = s.time(o.at ?? 0);
  const life = s._life(o, 'shape', { enter: o.enter ?? 'fade', dur: 0.6 });
  if (!life) return g;

  const p = life.p;
  const inkColor = colorOf(th, o.color || 'ink');
  const accentColor = colorOf(th, 'accent');

  ctx.save();
  ctx.globalAlpha *= (life.q > 0 ? 1 - ease.in(life.q) : 1);

  let gridStartX = left;

  // Draw Matrix Label if present (e.g. "A = " or "det(A) = ")
  if (o.label) {
    ctx.save();
    ctx.font = fontString(th, 'display', isPort ? 38 : 46);
    ctx.fillStyle = inkColor;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(o.label, left + 80, cy);
    ctx.restore();
    gridStartX = left + 95;
  }

  const matLeft = gridStartX + bracketPad;
  const matTop = cy - gridH / 2;
  const matRight = matLeft + gridW;
  const matBottom = matTop + gridH;

  // Animated Highlights (Rows, Columns, Cells, Diagonal)
  if (Array.isArray(o.highlights)) {
    o.highlights.forEach((hl, hIdx) => {
      const hlAt = s.time(hl.at ?? at + 0.3 + hIdx * 0.3);
      if (s.t < hlAt) return;
      const hlP = ease.out(clamp((s.t - hlAt) / 0.45));
      if (hlP <= 0) return;

      const hlColor = colorOf(th, hl.color || 'accent');

      ctx.save();
      ctx.globalAlpha *= hlP;
      ctx.fillStyle = withAlpha(hlColor, 0.22);
      ctx.strokeStyle = hlColor;
      ctx.lineWidth = 2.5;

      if (hl.row !== undefined && hl.col !== undefined) {
        // Single Cell Highlight
        const cxCell = matLeft + hl.col * cellW + cellW / 2;
        const cyCell = matTop + hl.row * cellH + cellH / 2;
        ctx.beginPath();
        ctx.roundRect(cxCell - cellW / 2 + 4, cyCell - cellH / 2 + 4, cellW - 8, cellH - 8, 10);
        ctx.fill();
        ctx.stroke();
      } else if (hl.row !== undefined) {
        // Entire Row Vector Highlight
        const rY = matTop + hl.row * cellH;
        ctx.beginPath();
        ctx.roundRect(matLeft + 2, rY + 4, gridW - 4, cellH - 8, 12);
        ctx.fill();
        ctx.stroke();
      } else if (hl.col !== undefined) {
        // Entire Column Vector Highlight
        const cX = matLeft + hl.col * cellW;
        ctx.beginPath();
        ctx.roundRect(cX + 4, matTop + 2, cellW - 8, gridH - 4, 12);
        ctx.fill();
        ctx.stroke();
      } else if (hl.type === 'diagonal') {
        // Main diagonal cells
        for (let d = 0; d < Math.min(R, C); d++) {
          const cxCell = matLeft + d * cellW + cellW / 2;
          const cyCell = matTop + d * cellH + cellH / 2;
          ctx.beginPath();
          ctx.roundRect(cxCell - cellW / 2 + 4, cyCell - cellH / 2 + 4, cellW - 8, cellH - 8, 10);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    });
  }

  // Draw Matrix Brackets
  ctx.save();
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  const hookSize = 14;
  const bTop = matTop - 8;
  const bBottom = matBottom + 8;
  const bH = bBottom - bTop;

  if (bracketType === 'square') {
    // Left Square Bracket: [
    ctx.beginPath();
    ctx.moveTo(matLeft - 4 + hookSize, bTop);
    ctx.lineTo(matLeft - 4, bTop);
    ctx.lineTo(matLeft - 4, bBottom);
    ctx.lineTo(matLeft - 4 + hookSize, bBottom);
    ctx.stroke();

    // Right Square Bracket: ]
    ctx.beginPath();
    ctx.moveTo(matRight + 4 - hookSize, bTop);
    ctx.lineTo(matRight + 4, bTop);
    ctx.lineTo(matRight + 4, bBottom);
    ctx.lineTo(matRight + 4 - hookSize, bBottom);
    ctx.stroke();
  } else if (bracketType === 'det') {
    // Vertical Determinant Bars: | |
    ctx.beginPath();
    ctx.moveTo(matLeft - 4, bTop);
    ctx.lineTo(matLeft - 4, bBottom);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(matRight + 4, bTop);
    ctx.lineTo(matRight + 4, bBottom);
    ctx.stroke();
  } else {
    // Round Parentheses: ( )
    ctx.beginPath();
    ctx.arc(matLeft + 10, cy, bH / 2, Math.PI * 0.65, Math.PI * 1.35, false);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(matRight - 10, cy, bH / 2, -Math.PI * 0.35, Math.PI * 0.35, false);
    ctx.stroke();
  }
  ctx.restore();

  // Draw Matrix Elements
  const fontSize = o.fontSize || (isPort ? 30 : 36);
  ctx.save();
  ctx.font = fontString(th, 'mono', fontSize);
  ctx.fillStyle = inkColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const val = rawValues[r]?.[c] !== undefined ? rawValues[r][c] : '';
      const cellCenterX = matLeft + c * cellW + cellW / 2;
      const cellCenterY = matTop + r * cellH + cellH / 2;
      ctx.fillText(String(val), cellCenterX, cellCenterY);
    }
  }
  ctx.restore();

  ctx.restore();
  return g;
}

// -------------------------------------------------------------
// 3. Logic Truth Table Smart Widget
// -------------------------------------------------------------
export function truthTable(s, o = {}) {
  const th = s.theme;
  const ctx = s.ctx;
  const isPort = s.portrait;

  const headers = o.headers || ['A', 'B', 'Y'];
  const rows = o.rows || [[0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 1]];
  const numCols = headers.length;
  const numRows = rows.length;

  // Measure columns to fit content cleanly
  const minColW = isPort ? 75 : 95;
  const headerColW = headers.map((h) => {
    ctx.save();
    ctx.font = fontString(th, 'display', isPort ? 24 : 28);
    const m = ctx.measureText(String(h)).width + 36;
    ctx.restore();
    return Math.max(minColW, m);
  });

  const totalW = headerColW.reduce((a, b) => a + b, 0);
  const rowH = o.rowH || (isPort ? 48 : 54);
  const headerH = isPort ? 54 : 60;
  const totalH = headerH + numRows * rowH;

  const cx = o.x ?? s.cx;
  const cy = o.y ?? (isPort ? 660 : 530);
  const left = cx - totalW / 2;
  const top = cy - totalH / 2;

  const g = geom(cx, cy, totalW, totalH);
  s._register(o.id, g.x, g.y, g.w, g.h);

  const at = s.time(o.at ?? 0);
  const life = s._life(o, 'shape', { enter: o.enter ?? 'fade', dur: 0.65 });
  if (!life) return g;

  const p = life.p;
  const inkColor = colorOf(th, o.color || 'ink');
  const accentColor = colorOf(th, 'accent');
  const surfaceColor = colorOf(th, 'surface');
  const mutedColor = colorOf(th, 'muted');

  ctx.save();
  ctx.globalAlpha *= (life.q > 0 ? 1 - ease.in(life.q) : 1);

  // Optional Title
  if (o.title) {
    ctx.save();
    ctx.font = fontString(th, 'display', isPort ? 32 : 36);
    ctx.fillStyle = inkColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(o.title, cx, top - 20);
    ctx.restore();
  }

  // Table Outer Frame
  s.pen.draw(ctx, { kind: 'rect', w: totalW, h: totalH, r: 12 }, {
    stroke: inkColor,
    width: th.stroke.width || 3,
    fill: surfaceColor,
    seed: s._seed('table_box', o)
  }, { stroke: ease.inOut(p), fill: 1 });

  // Header Background Bar
  ctx.save();
  ctx.fillStyle = withAlpha(accentColor, 0.14);
  ctx.beginPath();
  ctx.roundRect(left, top, totalW, headerH, [12, 12, 0, 0]);
  ctx.fill();

  // Header bottom border
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(left, top + headerH);
  ctx.lineTo(left + totalW, top + headerH);
  ctx.stroke();
  ctx.restore();

  // Calculate X position of each column
  const colXs = [];
  let curX = left;
  for (let c = 0; c < numCols; c++) {
    colXs.push(curX + headerColW[c] / 2);
    curX += headerColW[c];
  }

  // Draw Header Labels
  ctx.save();
  ctx.font = fontString(th, 'display', isPort ? 24 : 28);
  ctx.fillStyle = inkColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  headers.forEach((h, c) => {
    ctx.fillText(String(h), colXs[c], top + headerH / 2);
  });
  ctx.restore();

  // Row Highlights (if specified)
  if (Array.isArray(o.highlights)) {
    o.highlights.forEach((hl, hIdx) => {
      const hlAt = s.time(hl.at ?? at + 0.4 + hIdx * 0.35);
      if (s.t < hlAt) return;
      const hlP = ease.out(clamp((s.t - hlAt) / 0.4));
      if (hlP <= 0) return;

      const hlColor = colorOf(th, hl.color || 'green');
      const rIdx = hl.row;
      if (rIdx >= 0 && rIdx < numRows) {
        const rowTop = top + headerH + rIdx * rowH;
        ctx.save();
        ctx.globalAlpha *= hlP;
        ctx.fillStyle = withAlpha(hlColor, 0.25);
        ctx.strokeStyle = hlColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(left + 2, rowTop + 2, totalW - 4, rowH - 4, 8);
        ctx.fill();
        ctx.stroke();

        // Optional callout label on the side
        if (hl.label) {
          ctx.font = fontString(th, 'body', isPort ? 20 : 22);
          ctx.fillStyle = hlColor;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`➔ ${hl.label}`, left + totalW + 16, rowTop + rowH / 2);
        }
        ctx.restore();
      }
    });
  }

  // Draw Row Horizontal Lines & Alternating Zebra Tint
  for (let r = 0; r < numRows; r++) {
    const rowTop = top + headerH + r * rowH;
    if (r % 2 === 1) {
      ctx.save();
      ctx.fillStyle = withAlpha(inkColor, 0.035);
      ctx.fillRect(left, rowTop, totalW, rowH);
      ctx.restore();
    }

    if (r > 0) {
      ctx.save();
      ctx.strokeStyle = withAlpha(inkColor, 0.2);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, rowTop);
      ctx.lineTo(left + totalW, rowTop);
      ctx.stroke();
      ctx.restore();
    }

    // Row Values
    ctx.save();
    ctx.font = fontString(th, 'mono', isPort ? 24 : 28);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const rowVals = rows[r] || [];
    for (let c = 0; c < numCols; c++) {
      const val = rowVals[c] !== undefined ? rowVals[c] : '';
      ctx.fillStyle = val === 1 || val === '1' || val === true ? accentColor : inkColor;
      ctx.fillText(String(val), colXs[c], rowTop + rowH / 2);
    }
    ctx.restore();
  }

  // Vertical Input/Output Split Divider
  const splitCol = o.splitCol !== undefined ? o.splitCol : numCols - 2;
  if (splitCol >= 0 && splitCol < numCols - 1) {
    let splitX = left;
    for (let c = 0; c <= splitCol; c++) {
      splitX += headerColW[c];
    }
    ctx.save();
    ctx.strokeStyle = colorOf(th, 'accent');
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(splitX, top);
    ctx.lineTo(splitX, top + totalH);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  return g;
}

// -------------------------------------------------------------
// 4. Engineering Logic Gates Smart Widget (s.logicGate)
// Supports: AND, OR, NOT, NAND, NOR
// Standard IEEE/ANSI engineering symbols with signal propagation
// -------------------------------------------------------------
export function logicGate(s, o = {}) {
  const th = s.theme;
  const ctx = s.ctx;
  const isPort = s.portrait;

  const rawType = String(o.type || 'AND').trim().toUpperCase();
  const type = ['AND', 'OR', 'NOT', 'NAND', 'NOR'].includes(rawType) ? rawType : 'AND';

  const cx = o.x ?? s.cx;
  const cy = o.y ?? (isPort ? 640 : 520);
  const bw = o.gateW || o.w || (isPort ? 160 : 200);
  const bh = o.gateH || o.h || (isPort ? 110 : 140);
  const leadLen = o.leadLen || (isPort ? 65 : 85);
  const bubbleR = o.bubbleRadius || (isPort ? 10 : 12);
  const isBubble = (type === 'NOT' || type === 'NAND' || type === 'NOR');
  const br = isBubble ? bubbleR : 0;

  // Normalized inputs
  let rawInputs = o.inputs;
  if (!rawInputs || !Array.isArray(rawInputs) || rawInputs.length === 0) {
    rawInputs = type === 'NOT' ? [{ label: 'A', value: 1 }] : [{ label: 'A', value: 1 }, { label: 'B', value: 0 }];
  }
  const normInputs = rawInputs.map((inp, idx) => {
    if (typeof inp === 'object' && inp !== null) {
      return {
        label: inp.label ?? (idx === 0 ? 'A' : (idx === 1 ? 'B' : `IN${idx + 1}`)),
        value: inp.value !== undefined ? (inp.value ? 1 : 0) : 0,
        color: inp.color
      };
    }
    const val = typeof inp === 'number' ? (inp ? 1 : 0) : (inp === true ? 1 : 0);
    const lbl = typeof inp === 'string' ? inp : (idx === 0 ? 'A' : 'B');
    return { label: lbl, value: val };
  });

  // Calculate default output value according to Boolean logic rule
  const inVals = normInputs.map(i => i.value);
  let computedOutVal = 0;
  if (type === 'AND') {
    computedOutVal = inVals.every(v => v === 1) ? 1 : 0;
  } else if (type === 'OR') {
    computedOutVal = inVals.some(v => v === 1) ? 1 : 0;
  } else if (type === 'NOT') {
    computedOutVal = (inVals[0] || 0) === 1 ? 0 : 1;
  } else if (type === 'NAND') {
    computedOutVal = inVals.every(v => v === 1) ? 0 : 1;
  } else if (type === 'NOR') {
    computedOutVal = inVals.some(v => v === 1) ? 0 : 1;
  }

  let normOutput = { label: 'Y', value: computedOutVal };
  if (o.output) {
    if (typeof o.output === 'object' && o.output !== null) {
      normOutput = {
        label: o.output.label ?? 'Y',
        value: o.output.value !== undefined ? (o.output.value ? 1 : 0) : computedOutVal,
        color: o.output.color
      };
    } else if (typeof o.output === 'number' || typeof o.output === 'boolean') {
      normOutput = { label: 'Y', value: o.output ? 1 : 0 };
    } else if (typeof o.output === 'string') {
      normOutput = { label: o.output, value: computedOutVal };
    }
  }

  const totalW = leadLen * 2 + bw + (isBubble ? br * 2 : 0) + 160;
  const totalH = Math.max(bh, 130) + (o.title ? 60 : 0) + (o.expression ? 50 : 0) + 40;

  const g = geom(cx, cy, totalW, totalH);
  s._register(o.id, g.x, g.y, g.w, g.h);

  const at = s.time(o.at ?? 0);
  const life = s._life(o, 'shape', { enter: o.enter ?? 'draw', dur: o.dur ?? 0.7 });
  if (!life) return g;

  const p = life.p;
  const inkColor = colorOf(th, o.color || 'ink');
  const surfaceColor = colorOf(th, o.fill || 'surface');
  const accentColor = colorOf(th, 'accent');
  const highColor = o.highColor ? colorOf(th, o.highColor) : (th.dark ? '#34d399' : '#10b981');
  const lowColor = o.lowColor ? colorOf(th, o.lowColor) : (th.dark ? '#64748b' : '#94a3b8');

  ctx.save();
  ctx.globalAlpha *= (life.q > 0 ? 1 - ease.in(life.q) : 1);

  // Optional Title
  if (o.title) {
    ctx.save();
    ctx.font = fontString(th, 'display', isPort ? 28 : 32);
    ctx.fillStyle = inkColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(o.title, cx, cy - bh / 2 - 28);
    ctx.restore();
  }

  // Calculate body bounds
  const gx0 = cx - bw / 2;
  const gx1 = cx + bw / 2;
  const gy0 = cy - bh / 2;
  const gy1 = cy + bh / 2;

  // Construct standard engineering gate body path
  let bodyD = '';
  if (type === 'AND' || type === 'NAND') {
    // AND: Flat vertical back, horizontal top/bottom segments, semicircular front arc
    const r = bh / 2;
    const xArch = Math.max(gx0 + 10, gx1 - r);
    const k = 0.55228475 * r;
    bodyD = `M ${gx0} ${gy0} ` +
      `L ${xArch} ${gy0} ` +
      `C ${xArch + k} ${gy0}, ${gx1} ${cy - k}, ${gx1} ${cy} ` +
      `C ${gx1} ${cy + k}, ${xArch + k} ${gy1}, ${xArch} ${gy1} ` +
      `L ${gx0} ${gy1} Z`;
  } else if (type === 'OR' || type === 'NOR') {
    // OR: Curved indented back, pointed curved front
    const indent = bw * 0.28;
    bodyD = `M ${gx0} ${gy0} ` +
      `C ${gx0 + bw * 0.45} ${gy0 + bh * 0.04}, ${gx0 + bw * 0.78} ${cy - bh * 0.12}, ${gx1} ${cy} ` +
      `C ${gx0 + bw * 0.78} ${cy + bh * 0.12}, ${gx0 + bw * 0.45} ${gy1 - bh * 0.04}, ${gx0} ${gy1} ` +
      `Q ${gx0 + indent} ${cy}, ${gx0} ${gy0} Z`;
  } else if (type === 'NOT') {
    // NOT: Equilateral/Isosceles triangle pointing right
    bodyD = `M ${gx0} ${gy0} L ${gx1} ${cy} L ${gx0} ${gy1} Z`;
  }

  // Draw Gate Body
  s.pen.draw(ctx, { kind: 'path', d: bodyD }, {
    stroke: inkColor,
    width: th.stroke.width || 3,
    fill: surfaceColor,
    seed: s._seed('gate_body', o)
  }, { stroke: ease.inOut(p), fill: 1 });

  // Inversion bubble (for NOT, NAND, NOR)
  if (isBubble) {
    const bx = gx1 + br;
    const bubbleD = `M ${bx - br} ${cy} a ${br} ${br} 0 1 0 ${br * 2} 0 a ${br} ${br} 0 1 0 ${-br * 2} 0 Z`;
    s.pen.draw(ctx, { kind: 'path', d: bubbleD }, {
      stroke: inkColor,
      width: th.stroke.width || 3,
      fill: surfaceColor,
      seed: s._seed('gate_bubble', o)
    }, { stroke: ease.inOut(p), fill: 1 });
  }

  // Draw Input Wires with Active Signal State
  const numInputs = normInputs.length;
  const inWireStartX = gx0 - leadLen;
  const inWires = [];
  if (numInputs === 1) {
    inWires.push({ y: cy, xEnd: gx0, inp: normInputs[0] });
  } else {
    const step = bh / (numInputs + 1);
    normInputs.forEach((inp, idx) => {
      const yIn = gy0 + step * (idx + 1);
      let xEnd = gx0;
      if (type === 'OR' || type === 'NOR') {
        const t = (yIn - gy0) / bh;
        const curveIndent = 4 * t * (1 - t) * (bw * 0.28);
        xEnd = gx0 + curveIndent;
      }
      inWires.push({ y: yIn, xEnd, inp });
    });
  }

  inWires.forEach(({ y, xEnd, inp }) => {
    const isHigh = inp.value === 1;
    const wireColor = isHigh ? highColor : lowColor;
    const wireWidth = isHigh ? 3.5 : 2.5;
    const curEnd = lerp(inWireStartX, xEnd, ease.out(clamp(p * 1.25)));

    s.pen.draw(ctx, { kind: 'path', d: `M ${inWireStartX} ${y} L ${curEnd} ${y}` }, {
      stroke: wireColor,
      width: wireWidth,
      seed: s._seed('in_wire_' + inp.label, o),
      single: true,
      glow: isHigh ? 6 : 0
    }, { stroke: 1, fill: 1 });

    if (p > 0.25) {
      const badgeP = ease.out(clamp((p - 0.25) / 0.5));
      ctx.save();
      ctx.globalAlpha = life.p * badgeP;

      // Label at left of wire
      ctx.font = fontString(th, 'display', isPort ? 22 : 26);
      ctx.fillStyle = inkColor;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(inp.label), inWireStartX - 14, y);

      // Signal value badge on wire
      if (o.showValues !== false) {
        const badgeX = (inWireStartX + xEnd) / 2;
        const badgeY = y - 18;
        const badgeW = 24;
        const badgeH = 20;

        ctx.fillStyle = isHigh ? highColor : withAlpha(lowColor, 0.22);
        ctx.strokeStyle = isHigh ? highColor : lowColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(badgeX - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 4);
        ctx.fill();
        ctx.stroke();

        ctx.font = fontString(th, 'mono', 14);
        ctx.fillStyle = isHigh ? '#ffffff' : inkColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(inp.value), badgeX, badgeY);
      }
      ctx.restore();
    }
  });

  // Draw Output Wire with Active Signal State
  const outStart = isBubble ? (gx1 + br * 2) : gx1;
  const outEnd = outStart + leadLen;
  const isOutHigh = normOutput.value === 1;
  const outColor = isOutHigh ? highColor : lowColor;
  const outWidth = isOutHigh ? 3.5 : 2.5;
  const outP = clamp((p - 0.2) / 0.8);
  const curOutEnd = lerp(outStart, outEnd, ease.out(outP));

  s.pen.draw(ctx, { kind: 'path', d: `M ${outStart} ${cy} L ${curOutEnd} ${cy}` }, {
    stroke: outColor,
    width: outWidth,
    seed: s._seed('out_wire', o),
    single: true,
    glow: isOutHigh ? 8 : 0
  }, { stroke: 1, fill: 1 });

  if (p > 0.35) {
    const badgeP = ease.out(clamp((p - 0.35) / 0.5));
    ctx.save();
    ctx.globalAlpha = life.p * badgeP;

    // Output Label at right
    ctx.font = fontString(th, 'display', isPort ? 22 : 26);
    ctx.fillStyle = inkColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(normOutput.label), outEnd + 14, cy);

    // Output Signal Badge on wire
    if (o.showValues !== false) {
      const badgeX = (outStart + outEnd) / 2;
      const badgeY = cy - 18;
      const badgeW = 24;
      const badgeH = 20;

      ctx.fillStyle = isOutHigh ? highColor : withAlpha(lowColor, 0.22);
      ctx.strokeStyle = isOutHigh ? highColor : lowColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(badgeX - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.font = fontString(th, 'mono', 14);
      ctx.fillStyle = isOutHigh ? '#ffffff' : inkColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(normOutput.value), badgeX, badgeY);
    }
    ctx.restore();
  }

  // Optional Boolean Expression
  if (o.expression) {
    ctx.save();
    const exprStr = String(o.expression);
    ctx.font = fontString(th, 'mono', isPort ? 22 : 26);
    const m = ctx.measureText(exprStr).width;
    const pillW = m + 32;
    const pillH = isPort ? 36 : 42;
    const pillY = gy1 + 32;

    ctx.fillStyle = withAlpha(accentColor, 0.12);
    ctx.strokeStyle = withAlpha(accentColor, 0.35);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - pillW / 2, pillY - pillH / 2, pillW, pillH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(exprStr, cx, pillY);
    ctx.restore();
  }

  ctx.restore();
  return g;
}
