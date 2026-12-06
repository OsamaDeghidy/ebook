// Probe mirroring the NEW server.ts booklet_crop_focus mind-map emitter (landscape 1920x1080).
// Scene 1 uses page_1.png, scene 2 uses page_2.png (page progression).
// Arrows use s.arrow(id, id) -> endpoints computed from real element boxes.
// Mirrors: LARGER page + focus, icon-beside-label cards (inline icon+text), >=24px arrow labels.
const H = 1080;
const bottomClamp = H - 210;

// Mirror of server.ts fitLabelSize: shrink a base size only when the label would overflow.
function estTextWidth(str, size) {
  const s = String(str || '');
  let w = 0;
  for (const ch of s) {
    if (/[\u0600-\u06FF]/.test(ch)) w += size * 0.56;
    else if (/[A-Za-z0-9]/.test(ch)) w += size * 0.52;
    else if (/[()\[\]<>\/\\]/.test(ch)) w += size * 0.48;
    else if (/\s/.test(ch)) w += size * 0.3;
    else w += size * 0.5;
  }
  return w;
}
function fitSize(label, boxW, base, min = 24, reserve = 0) {
  const str = String(label || '');
  if (!str.trim()) return base;
  const usable = Math.max(120, boxW - base * 1.24 - reserve);
  const est = estTextWidth(str, base);
  if (est <= usable) return base;
  return Math.max(min, Math.min(base, Math.floor(base * (usable / est))));
}
// Icon sits on the SAME row as the label (inline), vertically centered, small gap.
function card(s, label, o) {
  const base = o.base || 32;
  const badge = Math.round(base * 1.15);
  const size = fitSize(label, o.w, base, 24, badge + base * 0.5);
  s.box(label, { id: o.id, x: o.x, y: o.y, w: o.w, size, iconSize: badge, iconInline: true, icon: o.icon, color: o.color, at: o.at });
}

function mindmap(s, sc, cropAsset, boxes) {
  const cx = s.W / 2;
  s.text(sc.heading, { id: 'scene_head_' + sc.id, x: cx, y: s.headerY(44), size: 44, font: 'display', color: 'ink', maxWidth: 1600 });
  const titleBottom = () => { const b = s.get('scene_head_' + sc.id); return Math.round(b.y + b.h / 2); };

  // NEW emitter: formula in its OWN band below the title's REAL bottom + reserveTop.
  const formulaId = 'math_badge_' + sc.id;
  s.math('P_1 V_1 = P_2 V_2', {
    id: formulaId, x: cx,
    y: s.reserveTop(Math.max(270, Math.round(s.headerY(44) + 85), titleBottom() + 90), 73),
    size: 52, color: '#1e3a8a', at: 0.2,
  });
  const formulaBottom = () => { const b = s.get(formulaId); return b ? Math.round(b.y + b.h / 2) : 0; };
  const anchorBottom = () => { const b = s.get('crop_' + sc.id); return b ? Math.round(b.y + b.h / 2) : 0; };

  // Booklet page pushed BELOW the formula band; never overlaps it.
  const imgW = 860;
  const imgH = 500;
  const cardPad = Math.round(Math.min(imgW, imgH) * 0.035) + 8;
  s.image(cropAsset, { id: 'crop_' + sc.id, x: cx - 500, y: s.reserveTop(Math.max(565, formulaBottom() + cardPad + 60 + Math.round(imgH / 2)), Math.round(imgH * 0.5) + cardPad), w: imgW, h: imgH, frame: 'card', kenburns: true, at: 0.2 });
  s.focus('crop_' + sc.id, { at: '#m1' });

  const nodeX = cx + 480;
  const nodeW = 680;
  const nodeY0 = 400;
  const nodeGap = 280;

  const n0 = 'crop_box_0_' + sc.id;
  const n1 = 'crop_box_1_' + sc.id;
  const n2 = 'crop_takeaway_' + sc.id;

  card(s, boxes[0], { id: n0, x: nodeX, y: s.reserveTop(Math.max(Math.min(nodeY0, bottomClamp), s.portrait ? anchorBottom() + 90 : formulaBottom() + 80), 120), w: nodeW, icon: 'search', color: 'teal', at: '#m2' });
  s.arrow('crop_' + sc.id, n0, { color: 'teal', label: '\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0634\u0643\u0644', labelSize: 26, bend: 0.42, at: '#m2' });
  s.annotate(n0, { type: 'highlight', color: 'yellow', at: '#m3' });

  card(s, boxes[1], { id: n1, x: nodeX, y: Math.min(Math.max(s.reserveTop(Math.min(nodeY0 + nodeGap, bottomClamp), 120), Math.round(s.get(n0).y + s.get(n0).h + 90)), bottomClamp), w: nodeW, base: 32, icon: 'check', color: 'orange', at: '#m4' });
  s.arrow('crop_' + sc.id, n1, { color: 'orange', label: '\u062a\u062d\u0644\u064a\u0644', labelSize: 26, bend: -0.1, at: '#m4' });
  s.arrow(n0, n1, { color: 'muted', label: '\u064a\u0631\u0628\u0637', labelSize: 24, bend: 0.14, at: '#m5' });
  s.annotate(n1, { type: 'highlight', color: 'orange', at: '#m5' });

  card(s, boxes[2], { id: n2, x: cx, y: Math.min(Math.max(s.reserveTop(Math.min(880, bottomClamp), 120), Math.round(s.get(n1).y + s.get(n1).h + 90)), bottomClamp), w: 1060, icon: 'award', color: 'purple', at: '#m6' });
  s.arrow(n1, n2, { color: 'purple', bend: 0.16, label: '\u0627\u0644\u0646\u062a\u064a\u062c\u0629', labelSize: 26, at: '#m6' });
  s.annotate(n2, { type: 'circle', color: 'teal', padding: 18, at: '#m7' });
  s.focus(n2, { at: '#m8' });
}

export default {
  scene1(s) {
    mindmap(s, { id: 'scene1', heading: '\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0631\u0633\u0645 \u0645\u0646 \u0635\u0641\u062d\u0629 \u0627\u0644\u0645\u0630\u0643\u0631\u0629' }, 'assets/page_1.png', [
      '\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0634\u0643\u0644: \u062a\u062d\u062f\u064a\u062f \u0627\u0644\u0645\u0639\u0637\u064a\u0627\u062a \u0627\u0644\u0623\u0633\u0627\u0633\u064a\u0629',
      '\u0627\u0633\u062a\u062e\u0631\u0627\u062c \u0627\u0644\u0639\u0644\u0627\u0642\u0629 \u0627\u0644\u0631\u064a\u0627\u0636\u064a\u0629 \u0648\u0627\u0644\u0642\u0627\u0646\u0648\u0646',
      '\u0627\u0644\u062e\u0644\u0627\u0635\u0629: \u0627\u0644\u0631\u0628\u0637 \u0628\u064a\u0646 \u0627\u0644\u0634\u0643\u0644 \u0648\u0642\u0627\u0646\u0648\u0646 \u0627\u0644\u062d\u0644',
    ]);
  },
  scene2(s) {
    mindmap(s, { id: 'scene2', heading: '\u0635\u0641\u062d\u0629 \u062c\u062f\u064a\u062f\u0629: \u0641\u0643\u0631\u0629 \u062c\u062f\u064a\u062f\u0629' }, 'assets/page_2.png', [
      '\u0635\u0641\u062d\u0629 \u0623\u062e\u0631\u0649: \u0645\u0639\u0637\u064a\u0627\u062a \u0645\u062e\u062a\u0644\u0641\u0629',
      '\u062a\u062d\u0644\u064a\u0644 \u062c\u062f\u064a\u062f \u0644\u0644\u0639\u0644\u0627\u0642\u0629',
      '\u062e\u0644\u0627\u0635\u0629 \u0627\u0644\u0635\u0641\u062d\u0629 \u0627\u0644\u062b\u0627\u0646\u064a\u0629',
    ]);
  },

  // Mirror of server.ts golden_alert: icon+label live INSIDE the alert card (icon on its
  // own line above the label). No floating badge overlapping the title.
  scene3(s) {
    const cx = s.W / 2;
    s.text(
      '\u062a\u0646\u0628\u064a\u0647 \u0647\u0627\u0645: \u062a\u062c\u0646\u0628 \u0627\u0644\u0648\u0642\u0648\u0639 \u0641\u064a \u0623\u062e\u0637\u0627\u0621 \u0627\u0644\u0627\u0645\u062a\u062d\u0627\u0646\u0627\u062a \u0627\u0644\u0634\u0627\u0626\u0639\u0629 \u0648\u0627\u0644\u062e\u0637\u064a\u0631\u0629 \u062c\u062f\u0627\u064b \u0627\u0644\u062a\u064a \u064a\u0642\u0639 \u0641\u064a\u0647\u0627 \u0627\u0644\u0637\u0644\u0627\u0628 \u062f\u0627\u0626\u0645\u0627\u064b',
      { id: 'scene_head_scene3', x: cx, y: s.headerY(44), size: 44, font: 'display', color: 'ink', maxWidth: 1600 },
    );
    const titleBottom = () => { const b = s.get('scene_head_scene3'); return Math.round(b.y + b.h / 2); };

    const stackBelow = (id, floorY) => { const b = s.get(id); return Math.min(Math.max(floorY, Math.round(b.y + b.h + 120)), bottomClamp); };

    const alertY = Math.max(540, titleBottom() + 170);
    card(s, '\u062a\u0646\u0628\u064a\u0647 \u0647\u0627\u0645: \u062a\u062c\u0646\u0628 \u0627\u0644\u0648\u0642\u0648\u0639 \u0641\u064a \u0623\u062e\u0637\u0627\u0621 \u0627\u0644\u0627\u0645\u062a\u062d\u0627\u0646\u0627\u062a \u0627\u0644\u0634\u0627\u0626\u0639\u0629!', { id: 'alert_box_scene3', x: cx, y: alertY, w: 900, base: 34, icon: 'check', color: 'orange', at: '#m1' });
    s.annotate('alert_box_scene3', { type: 'highlight', color: 'yellow', at: '#m2' });

    const trapY = stackBelow('alert_box_scene3', alertY + 120);
    card(s, '\u0627\u062d\u0630\u0631 \u0627\u0644\u0641\u062e \u0627\u0644\u0645\u062a\u0643\u0631\u0631: \u0631\u0627\u062c\u0639 \u0627\u0644\u0648\u062d\u062f\u0627\u062a \u0648\u0627\u0644\u0625\u0634\u0627\u0631\u0627\u062a \u0628\u062f\u0642\u0629', { id: 'alert_trap_scene3', x: cx, y: trapY, w: 880, base: 30, icon: 'alert-triangle', color: 'orange', at: '#m3' });
    s.arrow('alert_box_scene3', 'alert_trap_scene3', { color: 'orange', label: '\u062a\u0648\u0636\u064a\u062d', labelSize: 26, at: '#m3' });

    const takeawayY = stackBelow('alert_trap_scene3', alertY + 230);
    card(s, '\u0642\u0627\u0639\u062f\u0629 \u0627\u0644\u0627\u0645\u062a\u062d\u0627\u0646 \u0627\u0644\u0630\u0647\u0628\u064a\u0629: \u0631\u0643\u0632 \u0641\u064a \u0627\u0644\u0645\u0639\u0637\u064a\u0627\u062a \u0648\u0644\u0627 \u062a\u062a\u0633\u0631\u0639 \u0623\u0628\u062f\u0627\u064b \u0641\u064a \u0627\u0644\u062d\u0644', { id: 'alert_takeaway_scene3', x: cx, y: takeawayY, w: 860, base: 30, icon: 'award', color: 'teal', at: '#m4' });
    s.annotate('alert_takeaway_scene3', { type: 'circle', color: 'teal', padding: 16, at: '#m4' });
  },
};
