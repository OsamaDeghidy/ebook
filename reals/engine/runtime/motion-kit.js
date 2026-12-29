/* Ebook Osera Pro Motion & Karaoke Kit — ./lib/runtime/motion-kit.js
 * 100% deterministic (pure function of t), zero network, Arabic RTL-safe (Cairo/Tajawal).
 */
(function () {
  'use strict';

  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function outCubic(k) { return 1 - Math.pow(1 - k, 3); }
  function outBack(k) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); }
  function inOutCubic(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }

  function injectCSS(opts) {
    if (document.getElementById('mk-studio-css')) return;
    opts = opts || {};
    var accent = opts.accent || '#22D3EE';
    var accent2 = opts.accent2 || '#8B5CF6';
    var textCol = opts.text || '#F8FAFC';
    var css = ''
      + '*{box-sizing:border-box;letter-spacing:0!important;writing-mode:horizontal-tb!important;}'
      + 'body,#root{font-family:"Cairo","Tajawal",sans-serif;overflow:hidden;margin:0;padding:0;}'
      + '.mk-bg-layer{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;}'
      + '.mk-orb{position:absolute;border-radius:50%;filter:blur(90px);opacity:0.42;}'
      + '.mk-grid-overlay{position:absolute;inset:-40px;opacity:0.08;background-image:radial-gradient(rgba(255,255,255,0.9) 1.5px,transparent 1.5px);background-size:48px 48px;}'
      + '.mk-topbar{position:absolute;top:0;left:0;right:0;height:10px;background:rgba(255,255,255,0.12);z-index:1000;}'
      + '.mk-topbar-fill{height:100%;width:0%;background:linear-gradient(90deg,' + accent2 + ',' + accent + ');box-shadow:0 0 18px ' + accent + ';}'
      + '.mk-chrome-head{position:absolute;top:48px;left:48px;right:48px;display:flex;align-items:center;justify-content:space-between;z-index:900;gap:16px;}'
      + '.mk-badge{display:inline-flex;align-items:center;gap:10px;padding:12px 24px;border-radius:999px;background:rgba(15,23,42,0.72);border:1.5px solid rgba(255,255,255,0.2);backdrop-filter:blur(16px);color:' + textCol + ';font-size:28px;font-weight:800;}'
      + '.mk-badge-dot{width:14px;height:14px;border-radius:50%;background:' + accent + ';box-shadow:0 0 14px ' + accent + ';}'
      + '.mk-act-pill{padding:10px 22px;border-radius:999px;background:rgba(15,23,42,0.65);border:1.5px solid ' + accent + '55;color:' + accent + ';font-size:26px;font-weight:800;font-variant-numeric:tabular-nums;}'
      + '.mk-stage{position:absolute;top:170px;bottom:360px;left:48px;right:48px;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;}'
      + '.mk-card{width:100%;padding:38px 36px;border-radius:36px;background:rgba(15,23,42,0.74);border:1.5px solid rgba(255,255,255,0.16);box-shadow:0 28px 80px rgba(0,0,0,0.38);backdrop-filter:blur(22px);color:' + textCol + ';}'
      + '.mk-card-accent{border-color:' + accent + '66;box-shadow:0 24px 70px rgba(0,0,0,0.35),0 0 40px ' + accent + '24;}'
      + '.mk-hero-title{font-family:"Cairo",sans-serif;font-weight:900;font-size:74px;line-height:1.25;text-align:center;color:' + textCol + ';text-shadow:0 12px 36px rgba(0,0,0,0.45);}'
      + '.mk-sub-title{font-family:"Tajawal","Cairo",sans-serif;font-weight:700;font-size:38px;line-height:1.4;text-align:center;color:rgba(248,250,252,0.88);}'
      + '.mk-split{display:grid;grid-template-columns:1fr 1fr;gap:24px;width:100%;}'
      + '.mk-stat-num{font-family:"Cairo",sans-serif;font-weight:900;font-size:112px;line-height:1.05;background:linear-gradient(135deg,#fff,' + accent + ');-webkit-background-clip:text;color:transparent;font-variant-numeric:tabular-nums;}'
      + '.mk-steps{display:flex;flex-direction:column;gap:20px;width:100%;}'
      + '.mk-step{display:flex;align-items:center;gap:22px;padding:24px 28px;border-radius:26px;background:rgba(255,255,255,0.08);border:1.5px solid rgba(255,255,255,0.14);}'
      + '.mk-step-num{width:64px;height:64px;flex-shrink:0;border-radius:20px;display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:900;color:#0F172A;background:linear-gradient(135deg,' + accent + ',' + accent2 + ');}'
      + '.mk-caption-wrap{position:absolute;bottom:225px;left:48px;right:48px;z-index:999;display:flex;justify-content:center;pointer-events:none;}'
      + '.mk-caption-pill{max-width:100%;padding:20px 30px;border-radius:26px;background:rgba(9,13,24,0.86);border:1.5px solid rgba(255,255,255,0.18);box-shadow:0 18px 46px rgba(0,0,0,0.45);backdrop-filter:blur(16px);text-align:center;font-family:"Cairo","Tajawal",sans-serif;font-size:38px;font-weight:800;line-height:1.5;color:rgba(255,255,255,0.86);}'
      + '.mk-word{display:inline-block;margin:0 5px;padding:2px 6px;border-radius:12px;transition:none;}'
      + '.mk-word-active{color:#0F172A;background:' + accent + ';box-shadow:0 0 22px ' + accent + '99;transform:scale(1.07);}'
      + '.mk-word-past{color:#FFFFFF;}'
      + '.mk-word-future{color:rgba(255,255,255,0.52);}';
    var style = document.createElement('style');
    style.id = 'mk-studio-css';
    style.textContent = css;
    document.head.appendChild(style);
  }

  function actState(t, from, to, fade) {
    fade = fade == null ? 0.42 : fade;
    if (t < from - 0.01 || t > to + fade) return { opacity: 0, y: 40, scale: 0.94, visible: false };
    var pIn = clamp((t - from) / fade, 0, 1);
    var pOut = to === Infinity ? 1 : clamp((to - t) / fade, 0, 1);
    var eIn = outBack(pIn);
    var eOut = outCubic(pOut);
    var opacity = Math.min(clamp(pIn * 1.4, 0, 1), clamp(pOut * 1.25, 0, 1));
    var y = (1 - eIn) * 44 - (1 - eOut) * 28;
    var scale = 0.93 + 0.07 * eIn - (1 - eOut) * 0.04;
    return { opacity: clamp(opacity, 0, 1), y: y, scale: scale, visible: opacity > 0.005 };
  }

  function enter(t, start, dur) {
    dur = dur || 0.45;
    return outBack(clamp((t - start) / dur, 0, 1));
  }

  function countTo(t, start, dur, target, from) {
    from = from || 0;
    var k = outCubic(clamp((t - start) / (dur || 1.2), 0, 1));
    return Math.round(from + (target - from) * k);
  }

  function applyAct(el, state) {
    if (!el) return;
    if (!state.visible) {
      el.style.opacity = '0';
      el.style.visibility = 'hidden';
      el.style.pointerEvents = 'none';
      return;
    }
    el.style.visibility = 'visible';
    el.style.opacity = String(state.opacity.toFixed(3));
    el.style.transform = 'translate3d(0,' + state.y.toFixed(1) + 'px,0) scale(' + state.scale.toFixed(3) + ')';
  }

  function renderKaraoke(container, t, beats, duration, opts) {
    if (!container || !Array.isArray(beats) || !beats.length) return;
    opts = opts || {};
    var activeIdx = 0;
    for (var i = beats.length - 1; i >= 0; i--) {
      if (t >= (Number(beats[i].t) || 0) - 0.05) { activeIdx = i; break; }
    }
    var beat = beats[activeIdx];
    var startT = Number(beat.t) || 0;
    var endT = activeIdx + 1 < beats.length ? (Number(beats[activeIdx + 1].t) || duration) : duration;
    var span = Math.max(0.4, endT - startT);
    var p = clamp((t - startT) / span, 0, 1);
    var words = String(beat.text || '').trim().split(/\s+/).filter(Boolean);
    var wordIdx = Math.min(words.length - 1, Math.floor(p * words.length * 1.08));

    var cacheKey = activeIdx + '|' + wordIdx;
    if (container.dataset.mkKey === cacheKey) return;
    container.dataset.mkKey = cacheKey;

    var dir = /[\u0600-\u06FF]/.test(beat.text) ? 'rtl' : 'ltr';
    var html = '<div class="mk-caption-pill" dir="' + dir + '">';
    for (var w = 0; w < words.length; w++) {
      var cls = w === wordIdx ? 'mk-word mk-word-active' : (w < wordIdx ? 'mk-word mk-word-past' : 'mk-word mk-word-future');
      html += '<span class="' + cls + '">' + words[w].replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>';
    }
    html += '</div>';
    container.innerHTML = html;
  }

  function mountChrome(root, opts) {
    opts = opts || {};
    injectCSS(opts);
    var accent = opts.accent || '#22D3EE';
    var accent2 = opts.accent2 || '#8B5CF6';
    var bg = document.createElement('div');
    bg.className = 'mk-bg-layer';
    bg.innerHTML = ''
      + '<div class="mk-grid-overlay" id="mk-grid"></div>'
      + '<div class="mk-orb" id="mk-orb-1" style="width:620px;height:620px;top:-120px;right:-160px;background:' + accent2 + ';"></div>'
      + '<div class="mk-orb" id="mk-orb-2" style="width:540px;height:540px;bottom:140px;left:-180px;background:' + accent + ';"></div>';
    root.insertBefore(bg, root.firstChild);

    var bar = document.createElement('div');
    bar.className = 'mk-topbar';
    bar.innerHTML = '<div class="mk-topbar-fill" id="mk-progress"></div>';
    root.appendChild(bar);

    var head = document.createElement('div');
    head.className = 'mk-chrome-head';
    head.setAttribute('dir', opts.rtl !== false ? 'rtl' : 'ltr');
    head.innerHTML = ''
      + '<div class="mk-badge"><span class="mk-badge-dot"></span><span>' + String(opts.title || 'درس تفاعلي').replace(/</g, '&lt;') + '</span></div>'
      + '<div class="mk-act-pill" id="mk-act-pill">1 / ' + (opts.totalActs || 5) + '</div>';
    root.appendChild(head);

    var cap = document.createElement('div');
    cap.className = 'mk-caption-wrap';
    cap.id = 'mk-caption';
    root.appendChild(cap);
  }

  function updateChrome(t, duration, actIndex, totalActs) {
    var prog = document.getElementById('mk-progress');
    if (prog) prog.style.width = (clamp(t / Math.max(1, duration), 0, 1) * 100).toFixed(2) + '%';
    var pill = document.getElementById('mk-act-pill');
    if (pill) pill.textContent = (actIndex + 1) + ' / ' + (totalActs || 5);
    var o1 = document.getElementById('mk-orb-1');
    if (o1) o1.style.transform = 'translate3d(' + (Math.sin(t * 0.45) * 55).toFixed(1) + 'px,' + (Math.cos(t * 0.38) * 70).toFixed(1) + 'px,0)';
    var o2 = document.getElementById('mk-orb-2');
    if (o2) o2.style.transform = 'translate3d(' + (Math.cos(t * 0.4) * 65).toFixed(1) + 'px,' + (Math.sin(t * 0.5) * 50).toFixed(1) + 'px,0)';
    var g = document.getElementById('mk-grid');
    if (g) g.style.transform = 'translate3d(' + ((t * 8) % 48).toFixed(1) + 'px,' + ((t * 14) % 48).toFixed(1) + 'px,0)';
  }

  window.MotionKit = {
    injectCSS: injectCSS,
    mountChrome: mountChrome,
    updateChrome: updateChrome,
    renderKaraoke: renderKaraoke,
    actState: actState,
    applyAct: applyAct,
    enter: enter,
    countTo: countTo,
    clamp: clamp,
    ease: { outCubic: outCubic, outBack: outBack, inOutCubic: inOutCubic },
  };
})();
