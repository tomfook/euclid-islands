// 景色の画材。どの画面も同じ光・同じ質感にするための、共通の絵（雲・木・ヤシ・草・花・貝・木の札・ボタン・題字・星）。
//
// 決まり:
//   - 絵は、原点（木は根もと）と大きさだけを受け取る。置き場所は、呼ぶ側が決める
//   - 動かない絵は sheet で1まいに描きため、毎コマは stamp で写すだけにする（描いた直後の canvas を毎コマ写す形は、重かったことがある。それだけが原因かは、確かめていない）
//   - DOM に触れるのは sheet だけ（ほかは Node でも読める）
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./lang.js') : root.Euclid.lang);
  if (node) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.scenery = api;
  }
})(typeof self !== 'undefined' ? self : this, function (lang) {
  'use strict';
  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif';
  const LATIN = 'Georgia, "Times New Roman", "Liberation Serif", serif'; // 英語の題字

  // 毎回同じ並びになる乱数（0 以上 1 未満）
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 動かない絵を1まいに描きためる。w, h は画面の大きさ（px）
  function sheet(w, h, dpr, paint) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * dpr));
    c.height = Math.max(1, Math.ceil(h * dpr));
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    paint(g);
    return c;
  }
  // もう使わない canvas のメモリを、すぐ手ばなす（参照を捨てるだけでは、ブラウザが片づけるまで残ることがある）
  function free(c) { if (c && c.getContext) c.width = c.height = 0; }
  // 描きためた絵を写す（画面の点と、ずれない大きさで）
  function stamp(ctx, img, x, y, dpr) { ctx.drawImage(img, x, y, img.width / dpr, img.height / dpr); }

  // 色の移りかわり（lin: まっすぐ、rad: 丸く）。stops は、色の列（同じ間かく）か、[場所, 色] の列
  function lin(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(function (s, i) { if (Array.isArray(s)) g.addColorStop(s[0], s[1]); else g.addColorStop(i / (stops.length - 1), s); });
    return g;
  }
  function rad(ctx, x, y, r0, r1, stops) {
    const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
    stops.forEach(function (s, i) { if (Array.isArray(s)) g.addColorStop(s[0], s[1]); else g.addColorStop(i / (stops.length - 1), s); });
    return g;
  }
  function disc(ctx, x, y, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function oval(ctx, x, y, rx, ry, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }

  // もこもこの雲。下がわに、うすい青のかげ（はばは約 r * 5、下のはしが y）
  const PUFFS = [[-1.7, -0.42, 0.55], [-0.95, -0.78, 0.86], [0.1, -1.12, 1.14], [1.1, -0.72, 0.8], [1.8, -0.38, 0.5]];
  function cloud(ctx, x, y, r, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha *= alpha === undefined ? 1 : alpha;
    const shape = function () {
      ctx.beginPath();
      PUFFS.forEach(function (p) { ctx.moveTo(p[0] * r + p[2] * r, p[1] * r); ctx.arc(p[0] * r, p[1] * r, p[2] * r, 0, TAU); });
      ctx.rect(-1.8 * r, -0.6 * r, 3.7 * r, 0.6 * r);
    };
    ctx.save();
    ctx.beginPath(); ctx.rect(-3 * r, -3 * r, 6 * r, 3 * r); ctx.clip(); // 下は平ら
    shape();
    ctx.fillStyle = lin(ctx, 0, -2.2 * r, 0, 0, ['#ffffff', '#ffffff', '#d5ecf8']);
    ctx.fill();
    ctx.clip();
    PUFFS.forEach(function (p) { // ふくらみごとの、やわらかい明るさ
      disc(ctx, p[0] * r, p[1] * r, p[2] * r, rad(ctx, (p[0] - 0.12) * r, (p[1] - p[2] * 0.35) * r, 0, p[2] * r * 1.1, ['rgba(255,255,255,0.95)', 'rgba(255,255,255,0)']));
    });
    ctx.restore();
    ctx.restore();
  }

  // ヤシの葉1まい。根もと(0,0)から角 a へ len、先は下へたれる
  function frond(ctx, x, y, a, len, wide, droop, color, rib, teeth) {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len + droop * len;
    const mx = x + Math.cos(a) * len * 0.55, my = y + Math.sin(a) * len * 0.62 - droop * len * 0.12;
    const at = function (t) { const u = 1 - t; return [u * u * x + 2 * u * t * mx + t * t * ex, u * u * y + 2 * u * t * my + t * t * ey]; };
    const N = teeth || 9;
    const up = [], down = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = at(t), q = at(Math.min(1, t + 0.02)), o = at(Math.max(0, t - 0.02));
      let dx = q[0] - o[0], dy = q[1] - o[1];
      const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const w = wide * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.92)) * (1 - t * 0.25);
      const lean = w * 0.75; // 葉の先のほうへ流れる切れこみ
      [[up, 1], [down, -1]].forEach(function (s) {
        s[0].push([p[0] - dy * w * s[1] + dx * lean, p[1] + dx * w * s[1] + dy * lean]);
        if (i < N) { const n = at(t + 0.55 / N); s[0].push([n[0] - dy * w * 0.42 * s[1], n[1] + dx * w * 0.42 * s[1]]); }
      });
    }
    ctx.beginPath();
    ctx.moveTo(x, y);
    up.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    ctx.lineTo(ex, ey);
    down.reverse().forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = color;
    ctx.fill();
    if (rib) {
      ctx.strokeStyle = rib;
      ctx.lineWidth = Math.max(0.8, wide * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
    }
  }

  // ヤシの木（根もとが原点、高さは約 u）。sway: 葉のゆれ（ラジアン）
  function palm(ctx, u, lean, sway) {
    lean = lean === undefined ? 0.22 : lean;
    sway = sway || 0;
    const tx = u * lean, ty = -u;
    // 幹: 下が太い
    const wB = u * 0.075, wT = u * 0.045, cx = u * lean * 0.18;
    ctx.beginPath();
    ctx.moveTo(-wB, 0);
    ctx.quadraticCurveTo(cx - wT, -u * 0.55, tx - wT, ty);
    ctx.lineTo(tx + wT, ty);
    ctx.quadraticCurveTo(cx + wB * 1.1, -u * 0.5, wB, 0);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, -wB, 0, wB, 0, ['#c08a4e', '#8a5a2b']);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(80, 45, 15, 0.45)';
    ctx.lineWidth = Math.max(0.7, u * 0.014);
    for (let i = 1; i < 9; i++) {
      const y = -u * i / 9.5;
      ctx.beginPath(); ctx.moveTo(-u, y + u * 0.01); ctx.quadraticCurveTo(cx, y + u * 0.05, u, y + u * 0.01); ctx.stroke();
    }
    ctx.restore();
    // 葉: 奥の暗い葉、手前の明るい葉
    const L = u * 0.62;
    [[-2.75, 0.3], [-0.35, 0.3], [-1.95, 0.12], [-1.1, 0.12]].forEach(function (f) { frond(ctx, tx, ty, f[0] + sway * 0.7, L * 0.95, L * 0.13, f[1], '#1f7d4a'); });
    [[-3.05, 0.42], [-0.05, 0.42], [-2.4, 0.26], [-0.72, 0.26], [-1.5, 0.05]].forEach(function (f, i) {
      frond(ctx, tx, ty, f[0] + sway * (i % 2 ? 1 : -0.6), L * (i === 4 ? 0.62 : 1), L * 0.14, f[1], lin(ctx, tx, ty - L * 0.5, tx, ty + L * 0.6, ['#6cc566', '#2f9a54']), 'rgba(220, 250, 180, 0.55)');
    });
    [[-0.05, 0.05], [0.05, 0.07], [0, 0.02]].forEach(function (p) { disc(ctx, tx + p[0] * u, ty + p[1] * u, u * 0.042, '#8a5a2b'); disc(ctx, tx + (p[0] - 0.012) * u, ty + (p[1] - 0.014) * u, u * 0.016, 'rgba(255,230,180,0.6)'); });
  }

  // 丸い木（根もとが原点、高さは約 s）
  function roundTree(ctx, s, tone) {
    const c = [['#2f8a4e', '#4fae5b', '#8ed66f'], ['#3b9150', '#66b956', '#abdf72'], ['#25774f', '#3f9f61', '#79cb7c']][tone || 0];
    oval(ctx, s * 0.12, 0, s * 0.42, s * 0.12, 'rgba(30, 70, 40, 0.28)');
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-s * 0.055, -s * 0.3, s * 0.11, s * 0.31);
    disc(ctx, s * 0.05, -s * 0.52, s * 0.36, c[0]);
    disc(ctx, -s * 0.02, -s * 0.58, s * 0.33, c[1]);
    disc(ctx, -s * 0.1, -s * 0.68, s * 0.17, c[2]);
  }

  // とがった木
  function pointTree(ctx, s, tone) {
    const c = [['#2a7d5a', '#4aa574'], ['#3a8a4e', '#6abb5c'], ['#2b7280', '#4e9fa6']][tone || 0];
    oval(ctx, s * 0.1, 0, s * 0.34, s * 0.1, 'rgba(30, 70, 60, 0.28)');
    ctx.fillStyle = '#7d5128';
    ctx.fillRect(-s * 0.05, -s * 0.16, s * 0.1, s * 0.17);
    [[0.14, 0.32, 0.42], [0.36, 0.26, 0.38], [0.58, 0.19, 0.42]].forEach(function (t) {
      const y = -s * t[0], w = s * t[1], h = s * t[2];
      ctx.fillStyle = c[0];
      ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(0, y - h); ctx.lineTo(w, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c[1];
      ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(0, y - h); ctx.lineTo(w * 0.05, y); ctx.closePath(); ctx.fill();
    });
  }

  function rock(ctx, s) {
    oval(ctx, s * 0.08, s * 0.05, s * 0.62, s * 0.2, 'rgba(60, 50, 40, 0.25)');
    ctx.beginPath();
    [[-0.55, 0.05], [-0.42, -0.34], [-0.05, -0.52], [0.36, -0.36], [0.55, 0.05], [0.2, 0.14], [-0.3, 0.14]].forEach(function (p) { ctx.lineTo(p[0] * s, p[1] * s); });
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, -s * 0.5, 0, s * 0.15, ['#c3bfb8', '#8b867f']);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); [[-0.42, -0.34], [-0.05, -0.52], [0.05, -0.28], [-0.3, -0.12]].forEach(function (p) { ctx.lineTo(p[0] * s, p[1] * s); }); ctx.closePath(); ctx.fill();
  }

  function tuft(ctx, s, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, s * 0.16);
    ctx.lineCap = 'round';
    [-0.45, 0, 0.45].forEach(function (d) { ctx.beginPath(); ctx.moveTo(d * s * 0.35, 0); ctx.quadraticCurveTo(d * s * 0.5, -s * 0.4, d * s, -s * (0.85 - Math.abs(d) * 0.5)); ctx.stroke(); });
  }

  function flower(ctx, s, color) {
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - Math.PI / 2; disc(ctx, Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.42, color); }
    disc(ctx, 0, 0, s * 0.3, '#ffe27a');
  }

  // 大きい南の花（ハイビスカス）
  function hibiscus(ctx, s, a, color, deep) {
    ctx.save();
    ctx.rotate(a);
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate(i / 5 * TAU);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-s * 0.62, -s * 0.35, -s * 0.5, -s * 1.05, 0, -s * 0.95);
      ctx.bezierCurveTo(s * 0.5, -s * 1.05, s * 0.62, -s * 0.35, 0, 0);
      ctx.fillStyle = rad(ctx, 0, 0, s * 0.08, s, [deep, color, color]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(140, 20, 50, 0.22)';
      ctx.lineWidth = Math.max(0.8, s * 0.03);
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = s * 0.09;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.2, -s * 0.2, s * 0.34, -s * 0.48); ctx.stroke();
    [[0.34, -0.5], [0.26, -0.42], [0.4, -0.4]].forEach(function (p) { disc(ctx, p[0] * s, p[1] * s, s * 0.06, '#ffc928'); });
    ctx.restore();
  }

  function shell(ctx, s, color) {
    oval(ctx, s * 0.08, s * 0.42, s * 0.6, s * 0.16, 'rgba(120, 80, 30, 0.22)');
    ctx.beginPath();
    ctx.moveTo(0, s * 0.45);
    ctx.bezierCurveTo(-s * 0.9, s * 0.1, -s * 0.6, -s * 0.6, 0, -s * 0.6);
    ctx.bezierCurveTo(s * 0.6, -s * 0.6, s * 0.9, s * 0.1, 0, s * 0.45);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 80, 70, 0.4)';
    ctx.lineWidth = Math.max(0.8, s * 0.06);
    [-0.45, -0.15, 0.15, 0.45].forEach(function (d) { ctx.beginPath(); ctx.moveTo(0, s * 0.42); ctx.quadraticCurveTo(d * s * 0.9, 0, d * s, -s * 0.46); ctx.stroke(); });
  }

  function starfish(ctx, s, a) {
    ctx.save();
    ctx.rotate(a);
    const path = function (k) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.42 : 1) * s * k, t = i / 10 * TAU - Math.PI / 2; ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r); } ctx.closePath(); };
    ctx.lineJoin = 'round';
    ctx.save(); ctx.translate(s * 0.08, s * 0.14); path(1); ctx.fillStyle = 'rgba(120, 80, 30, 0.22)'; ctx.strokeStyle = ctx.fillStyle; ctx.fill(); ctx.restore();
    path(0.86); ctx.fillStyle = '#f58a5b'; ctx.strokeStyle = '#f58a5b'; ctx.lineWidth = s * 0.26; ctx.fill(); ctx.stroke();
    for (let i = 0; i < 5; i++) { const t = i / 5 * TAU - Math.PI / 2; disc(ctx, Math.cos(t) * s * 0.42, Math.sin(t) * s * 0.42, s * 0.07, '#ffd2b0'); }
    disc(ctx, 0, 0, s * 0.08, '#ffd2b0');
    ctx.restore();
  }

  // 画面のすみの、手前の葉（すみが原点。右下へ広がる向きに描くので、呼ぶ側で反転する）
  function cornerFronds(ctx, s, sway) {
    [[0.12, 1.02, 0.3, '#176a43'], [1.25, 0.86, 0.05, '#176a43'], [0.42, 1.12, 0.22, '#228552'], [0.98, 1.0, 0.1, '#228552'], [0.7, 1.16, 0.14, '#35a05c']].forEach(function (f, i) {
      frond(ctx, -s * 0.08, -s * 0.1, f[0] + sway * (i % 2 ? 1 : -0.7), s * f[1], s * 0.17, f[2] * 0.6, f[3], 'rgba(190, 240, 160, 0.4)', 17);
    });
  }

  // 木の札（まんなかが x, y）。dark: こい木、line・lineWidth: ふちの線
  function wood(ctx, x, y, w, h, o) {
    o = o || {};
    const r = Math.min(h * 0.22, 14);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(50, 30, 10, 0.28)';
    ctx.beginPath(); ctx.roundRect(-w / 2 + 1, -h / 2 + h * 0.1, w, h, r); ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2 + h * 0.05, w, h, r); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r);
    ctx.fillStyle = lin(ctx, 0, -h / 2, 0, h / 2, o.dark ? ['#c98f4f', '#a86f35'] : ['#fff6dd', '#f7e3b4']);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = o.dark ? 'rgba(90, 50, 15, 0.28)' : 'rgba(170, 120, 50, 0.2)';
    ctx.lineWidth = Math.max(1, h * 0.02);
    [-0.28, 0.02, 0.3].forEach(function (k, i) { ctx.beginPath(); ctx.moveTo(-w / 2, h * k); ctx.bezierCurveTo(-w * 0.2, h * (k + 0.07), w * 0.15, h * (k - 0.08 + i * 0.02), w / 2, h * (k + 0.03)); ctx.stroke(); });
    ctx.restore();
    ctx.strokeStyle = o.line || '#a9772f';
    ctx.lineWidth = o.lineWidth || Math.max(2, h * 0.05);
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.stroke();
    ctx.restore();
  }

  // 丸いボタンの台（まんなかが原点）。厚みと、つや（flat なら、つや無し）。down: 押しているとき。絵を置く高さを返す
  function button(ctx, r, o) {
    o = o || {};
    const d = o.down ? r * 0.03 : r * 0.12;
    oval(ctx, 0, r * 0.2 + d, r * 1.02, r * 0.98, 'rgba(20, 30, 50, 0.25)');
    disc(ctx, 0, d, r, o.edge || '#d97a00');
    const y = o.down ? r * 0.08 : 0;
    disc(ctx, 0, y, r, o.rim || '#ffffff');
    disc(ctx, 0, y, r * 0.88, lin(ctx, 0, y - r, 0, y + r, o.face || ['#ffd34d', '#ffb703', '#fb9a00']));
    if (!o.flat) oval(ctx, 0, y - r * 0.46, r * 0.56, r * 0.27, 'rgba(255, 255, 255, 0.32)');
    return y;
  }

  // 「はじめる」ボタン
  function playButton(ctx, r, down) {
    const y = button(ctx, r, { down: down });
    const tri = function (dy, fill) {
      ctx.beginPath(); ctx.moveTo(-r * 0.25, -r * 0.4 + y + dy); ctx.lineTo(r * 0.45, y + dy); ctx.lineTo(-r * 0.25, r * 0.4 + y + dy); ctx.closePath();
      ctx.lineJoin = 'round'; ctx.lineWidth = r * 0.12; ctx.strokeStyle = fill; ctx.fillStyle = fill; ctx.fill(); ctx.stroke();
    };
    tri(r * 0.07, 'rgba(170, 85, 0, 0.45)');
    tri(0, '#ffffff');
  }

  // 横長のボタンの台（左上が x, y）
  function pill(ctx, x, y, w, h, o) {
    o = o || {};
    const r = h / 2.3, box = function (dx, dy, dw, dh, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x + dx, y + dy, w + dw, h + dh, r); ctx.fill(); };
    box(-1, h * 0.17, 2, 0, 'rgba(60, 35, 5, 0.25)');
    box(0, h * 0.1, 0, 0, o.edge || '#d97a00');
    box(0, 0, 0, 0, '#ffffff');
    box(h * 0.07, h * 0.07, -h * 0.14, -h * 0.14, lin(ctx, 0, y, 0, y + h, o.face || ['#ffd95e', '#ffbd1a', '#ffa60a']));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath(); ctx.roundRect(x + h * 0.3, y + h * 0.14, w - h * 0.6, h * 0.26, h * 0.13); ctx.fill();
  }

  function serif(ch) { return ch < '\u0100' ? LATIN : MINCHO; } // 題字の書体（英語の字か、日本語の字か）

  // 題字の行の、字ごとの置き場所。rows: 行ごとの [文字, ふりがな] の列（null は あき）、F: 字の大きさ、step: 字の間（F を1として）
  // o.kana: ふりがなの無い字の大きさ（同じ）、o.gap: あきのはば（同じ）、o.text: 辞書の見出し（行を切ると、つないだ文と変わるときだけ）
  // 返す値: 行ごとの { ch, ruby, x: 行のまんなかからの横の場所, F, i } の列。
  // 英語では、字ごとにはばがちがうので測ってならべ、日本語の題名のはばに入る大きさにする（行の数は同じ）
  function titleRows(ctx, rows, F, step, o) {
    o = o || {};
    const widths = rows.map(function (row) { return row.map(function (c) { return (c ? step : o.gap || 0.45) * F; }); });
    const sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
    if (lang.now() === 'ja') return rows.map(function (row, r) {
      let x = -sum(widths[r]) / 2;
      return row.map(function (c, i) {
        x += widths[r][i];
        return c && { ch: c[0], ruby: c[1], x: x - widths[r][i] / 2, F: c[1] ? F : F * (o.kana || 1), i: i };
      }).filter(Boolean);
    });
    const room = Math.max.apply(null, widths.map(sum)), TRACK = 0.07; // 字のふちが、となりの字にかからないあき
    ctx.save();
    ctx.font = '900 100px ' + LATIN;
    const wide = function (s) { return ctx.measureText(s).width / 100 + TRACK * s.length; };
    const lines = cut(lang.say(o.text || rows.map(lang.join).join('')), rows.length, wide);
    const size = Math.min(F * 0.95, room / Math.max.apply(null, lines.map(wide)));
    const out = lines.map(function (line) {
      return Array.from(line).map(function (ch, i) {
        const x = wide(line.slice(0, i + 1)) - wide(ch) / 2 - wide(line) / 2;
        return ch === ' ' ? null : { ch: ch, ruby: '', x: x * size, F: size, i: i };
      }).filter(Boolean);
    });
    ctx.restore();
    return out;
  }
  // 英語の題名を、ことばの間で n 行（1か2）に切る。長いほうの行が、いちばん短くなる所で切る
  function cut(text, n, wide) {
    const words = text.split(' ');
    if (n < 2 || words.length < 2) return [text];
    return words.slice(1).map(function (_, i) { return [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]; })
      .reduce(function (a, b) { return Math.max(wide(b[0]), wide(b[1])) < Math.max(wide(a[0]), wide(a[1])) ? b : a; });
  }

  // 題字の1文字（まんなかが原点、大きさ F）。白いふち・こい色のふち・厚み・つや
  function letter(ctx, ch, F, o) {
    o = o || {};
    const dark = o.dark || '#0f4c7d', mid = o.mid || '#1f7fc0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.font = '900 ' + F + 'px ' + serif(ch);
    ctx.strokeStyle = 'rgba(10, 50, 90, 0.22)';
    ctx.lineWidth = F * 0.2; ctx.strokeText(ch, 0, F * 0.1);
    ctx.strokeStyle = dark;
    ctx.lineWidth = F * 0.17; ctx.strokeText(ch, 0, F * 0.055);
    ctx.strokeStyle = mid;
    ctx.lineWidth = F * 0.15; ctx.strokeText(ch, 0, 0);
    ctx.fillStyle = lin(ctx, 0, -F * 0.48, 0, F * 0.46, o.face || [[0, '#ffffff'], [0.5, '#fffbe6'], [0.56, '#ffe48f'], [1, '#ffc53d']]);
    ctx.fillText(ch, 0, 0);
  }

  // ---- 星（1問を、失敗なしで解いたしるし。数え方は star-run.js）----

  function starPath(ctx, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const k = i % 2 ? r * 0.45 : r, a = -Math.PI / 2 + i * TAU / 10; ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
    ctx.closePath();
    ctx.lineJoin = 'round';
  }

  // 金の星（まんなかが原点）
  function star(ctx, r) {
    starPath(ctx, r);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = r * 0.34; ctx.stroke();
    ctx.strokeStyle = '#b07800'; ctx.lineWidth = r * 0.16; ctx.stroke();
    ctx.fillStyle = lin(ctx, 0, -r, 0, r, ['#ffe98a', '#ffb81c']);
    ctx.fill();
  }

  // もらえなかった星のあと（まんなかが原点）
  function noStar(ctx, r) {
    starPath(ctx, r);
    ctx.fillStyle = 'rgba(40, 50, 70, 0.35)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)'; ctx.lineWidth = r * 0.12; ctx.stroke();
  }

  // 上のまんなかの、問題の数だけの丸。解いた問題は、星か、茶色の丸になる。n: 問題の数、at: いまの問題、got(i): 星（true / false。まだなら undefined）
  function starTray(ctx, x, y, n, at, got) {
    const gap = 26, w = (n - 1) * gap + 34;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - 13, w, 26, 13);
    ctx.fillStyle = 'rgba(255, 246, 220, 0.86)'; ctx.fill();
    ctx.strokeStyle = 'rgba(169, 119, 47, 0.85)'; ctx.lineWidth = 1.5; ctx.stroke();
    for (let i = 0; i < n; i++) {
      const px = x + (i - (n - 1) / 2) * gap, s = got(i);
      if (s) { ctx.save(); ctx.translate(px, y); star(ctx, 9.5); ctx.restore(); }
      else if (s === false) disc(ctx, px, y, 6, '#a5845a');
      else if (i === at) { disc(ctx, px, y, 7.5, '#a9772f'); disc(ctx, px, y, 4.8, '#ffc21f'); }
      else disc(ctx, px, y, 5.5, 'rgba(150, 110, 55, 0.35)');
    }
  }

  // 題名の画面の、星の合計（★ 5 / 6）。run: star-run.js の create。まだ1問も解いていなければ出さない。
  // x, y: まんなか（o.left なら、x は左のはし）、u: 大きさのもと（札の高さは u の 1.9 倍）
  function starTotal(ctx, x, y, run, u, o) {
    if (!run.played()) return;
    const text = run.total() + ' / ' + run.all, h = u * 1.9;
    ctx.save();
    ctx.font = '800 ' + Math.round(u * 1.15) + 'px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const w = u * 2.9 + ctx.measureText(text).width, x0 = o && o.left ? x : x - w / 2;
    ctx.beginPath(); ctx.roundRect(x0, y - h / 2, w, h, h / 2);
    ctx.fillStyle = 'rgba(255, 246, 220, 0.94)'; ctx.fill();
    ctx.strokeStyle = '#a9772f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#5a3d1c';
    ctx.fillText(text, x0 + u * 2.1, y + u * 0.07);
    ctx.translate(x0 + u * 1.15, y + u * 0.04);
    star(ctx, u * 0.72);
    ctx.restore();
  }

  // 星の合計を、はじめるボタン b { x, y, r } の下に出す。低い画面（h: 画面の高さ）で下に入らなければ、右に出す
  function starTotalUnder(ctx, b, run, h) {
    const y = b.y + b.r + 32;
    if (y > h - 19) starTotal(ctx, b.x + b.r + 16, b.y, run, 16, { left: true });
    else starTotal(ctx, b.x, y, run, 17);
  }

  // 水面のきらめき。area: [x0, y0, x1, y1]
  function glints(ctx, area, n, time, seed, size) {
    const q = rng(seed);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < n; i++) {
      const x = area[0] + q() * (area[2] - area[0]), y = area[1] + q() * (area[3] - area[1]), p = q() * TAU, v = 1.2 + q();
      const k = Math.pow(Math.max(0, Math.sin(time * v + p)), 6);
      if (k < 0.05) continue;
      const s = size * k * (0.6 + q() * 0.6);
      ctx.globalAlpha = 0.85 * k;
      ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x, y - s * 0.28); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s * 0.28); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.2, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.2, y); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return {
    rng: rng, sheet: sheet, free: free, stamp: stamp, lin: lin, rad: rad, disc: disc, oval: oval, cloud: cloud, frond: frond, palm: palm, roundTree: roundTree, pointTree: pointTree,
    rock: rock, tuft: tuft, flower: flower, hibiscus: hibiscus, shell: shell, starfish: starfish, cornerFronds: cornerFronds,
    wood: wood, button: button, pill: pill, playButton: playButton, letter: letter, titleRows: titleRows, serif: serif, glints: glints,
    star: star, noStar: noStar, starTray: starTray, starTotal: starTotal, starTotalUnder: starTotalUnder,
  };
});
