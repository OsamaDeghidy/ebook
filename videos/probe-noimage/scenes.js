// PROOF PROBE: NO staged assets. Mirrors the NEW server.ts booklet_crop_focus
// concept-only branch (no s.image emitted) -> explainroo check must pass.
const H = 1080;
const bottomClamp = H - 210;

function estTextWidth(str, size) {
  const s = String(str || '');
  let w = 0;
  for (const ch of s) {
    if (/[\u0600-\u06FF]/.test(ch)) w += size * 0.56;
    else if (/[A-Za-z0-9]/.test(ch)) w += size * 0.52;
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
function card(s, label, o) {
  const base = o.base || 32;
  const badge = Math.round(base * 1.15);
  const size = fitSize(label, o.w, base, 24, badge + base * 0.5);
  s.box(label, { id: o.id, x: o.x, y: o.y, w: o.w, size, iconSize: badge, iconInline: true, icon: o.icon, color: o.color, at: o.at });
}

// Concept-only mind-map: hero diagram anchor instead of a page image.
function conceptMindmap(s, sc, boxes) {
  const cx = s.W / 2;
  s.text(sc.heading, { id: 'scene_head_' + sc.id, x: cx, y: s.headerY(44), size: 44, font: 'display', color: 'ink', maxWidth: 1600 });
  const titleBottom = () => { const b = s.get('scene_head_' + sc.id); return Math.round(b.y + b.h / 2); };

  const formulaId = 'math_badge_' + sc.id;
  s.math('P_1 V_1 = P_2 V_2', {
    id: formulaId, x: cx,
    y: s.reserveTop(Math.max(270, Math.round(s.headerY(44) + 85), titleBottom() + 90), 73),
    size: 52, color: '#1e3a8a', at: 0.2,
  });
  const formulaBottom = () => { const b = s.get(formulaId); return b ? Math.round(b.y + b.h / 2) : 0; };

  // Concept-only anchor: a drawn diagram hero card (NO s.image).
  const anchorId = 'crop_hero_' + sc.id;
  card(s, sc.heading, { id: anchorId, x: cx - 480, y: s.reserveTop(Math.max(420, formulaBottom() + 80), 140), w: 820, base: 34, icon: 'compass', color: 'indigo', at: 0.2 });
  s.annotate(anchorId, { type: 'circle', color: 'indigo', padding: 20, at: '#m1' });

  const nodeX = cx + 480;
  const nodeW = 680;
  const nodeY0 = 400;
  const nodeGap = 280;
  const n0 = 'crop_box_0_' + sc.id;
  const n1 = 'crop_box_1_' + sc.id;
  const n2 = 'crop_takeaway_' + sc.id;

  card(s, boxes[0], { id: n0, x: nodeX, y: s.reserveTop(Math.max(Math.min(nodeY0, bottomClamp), formulaBottom() + 80), 120), w: nodeW, icon: 'search', color: 'teal', at: '#m2' });
  s.arrow(anchorId, n0, { color: 'teal', label: '\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0634\u0643\u0644', labelSize: 26, bend: 0.42, at: '#m2' });
  s.annotate(n0, { type: 'highlight', color: 'yellow', at: '#m3' });

  card(s, boxes[1], { id: n1, x: nodeX, y: Math.min(Math.max(s.reserveTop(Math.min(nodeY0 + nodeGap, bottomClamp), 120), Math.round(s.get(n0).y + s.get(n0).h + 90)), bottomClamp), w: nodeW, base: 32, icon: 'check', color: 'orange', at: '#m4' });
  s.arrow(anchorId, n1, { color: 'orange', label: '\u062a\u062d\u0644\u064a\u0644', labelSize: 26, bend: -0.1, at: '#m4' });
  s.arrow(n0, n1, { color: 'muted', label: '\u064a\u0631\u0628\u0637', labelSize: 24, bend: 0.14, at: '#m5' });
  s.annotate(n1, { type: 'highlight', color: 'orange', at: '#m5' });

  card(s, boxes[2], { id: n2, x: cx, y: Math.min(Math.max(s.reserveTop(Math.min(880, bottomClamp), 120), Math.round(s.get(n1).y + s.get(n1).h + 90)), bottomClamp), w: 1060, icon: 'award', color: 'purple', at: '#m6' });
  s.arrow(n1, n2, { color: 'purple', bend: 0.16, label: '\u0627\u0644\u0646\u062a\u064a\u062c\u0629', labelSize: 26, at: '#m6' });
  s.annotate(n2, { type: 'circle', color: 'teal', padding: 18, at: '#m7' });
  s.focus(n2, { at: '#m8' });
}

export default {
  scene1(s) {
    conceptMindmap(s, { id: 'scene1', heading: '\u0645\u0641\u0647\u0648\u0645 \u0628\u062f\u0648\u0646 \u0635\u0648\u0631\u0629' }, [
      '\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0645\u0639\u0637\u064a\u0627\u062a \u0648\u0627\u0644\u0631\u0633\u0645 \u0627\u0644\u062a\u062e\u0637\u064a\u0637\u064a',
      '\u0627\u0633\u062a\u062e\u0631\u0627\u062c \u0627\u0644\u0639\u0644\u0627\u0642\u0629 \u0648\u0627\u0644\u0642\u0627\u0646\u0648\u0646',
      '\u0627\u0644\u062e\u0644\u0627\u0635\u0629 \u0627\u0644\u0646\u0647\u0627\u0626\u064a\u0629 \u062f\u0648\u0646 \u062d\u0627\u062c\u0629 \u0644\u0635\u0648\u0631\u0629',
    ]);
  },
};
