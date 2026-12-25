// 「まつりの切り紙」の絵: 夕方とまつりの夜の浜、屋台とちょうちん、ひも、紙をのせる台、紙、ハサミ、ふだ、ボタン、花火、題名。
// 浜の景色とまつりの仲間は、「夕日のトーテム」の絵（js/shadow-art.js の beach・festival・drawFriend）を使う。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 紙の形は、受け取った多角形のまま塗る。絵の都合で、角を丸めたり、形を整えたりしない
//   - 見本の紙には、折り目に見える明るさの差をつけない（つけるのは、子どもが自分で開いた紙だけ）
//   - 紙の明るさ・せんい・台には、線対称の軸や、紙の点と まちがえる もようをかかない（せんいは、向きも場所も ばらばら）
//   - 台には、目もりに見える、同じ間かくの線や点をかかない
//   - 飾り（屋台・ちょうちん・花・子ども）は、台の外だけに置く。切り紙に見える四角い飾りを、つるさない
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const L = Euclid.foldLevels;
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function mix(a, b, t) { // '#rrggbb' どうしをまぜる
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    return '#' + [16, 8, 0].map(function (sh) { const p = (pa >> sh) & 255, q = (pb >> sh) & 255; return Math.round(p + (q - p) * t).toString(16).padStart(2, '0'); }).join('');
  }
  // 描いた物を、まわりの光の色にそめて写す（左上が x, y）
  function tinted(c, x, y, w, h, fill, alpha, paint) {
    const img = art.sheet(w, h, 2, function (g) {
      paint(g);
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = alpha;
      g.fillStyle = fill;
      g.fillRect(0, 0, w, h);
    });
    c.drawImage(img, x, y, w, h);
  }

  // ---- 景色 ----

  // 浜の割りつけ（shadow-art.js の beach・festival に渡す）。gy: 屋台や子どもの足もと
  function plan(w, h, title) { return { w: w, h: h, s: h * 0.16, gy: h * 0.81, light: 1, title: title }; }

  // ちょうちん（つり下げる点が原点、丸みの半径 r）
  function lantern(c, r, color, night) {
    const y = r * 1.75;
    c.fillStyle = art.rad(c, 0, y, r * 0.3, r * 3, [night ? 'rgba(255, 190, 90, 0.5)' : 'rgba(255, 220, 130, 0.42)', 'rgba(255, 170, 80, 0)']);
    c.beginPath(); c.arc(0, y, r * 3, 0, TAU); c.fill();
    c.strokeStyle = '#4a2716'; c.lineWidth = Math.max(1, r * 0.1);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, r * 0.7); c.stroke();
    art.oval(c, 0, y, r * 0.92, r, art.rad(c, 0, y + r * 0.15, 0, r * 1.05, ['#fff3b8', mix(color, '#ffd76a', 0.45), color]));
    c.strokeStyle = 'rgba(120, 30, 20, 0.35)'; c.lineWidth = Math.max(0.7, r * 0.05);
    [-0.5, 0.06, 0.52].forEach(function (k) { const x = r * 0.92 * Math.sqrt(1 - k * k); c.beginPath(); c.ellipse(0, y + k * r, x, r * 0.13, 0, 0.1, Math.PI - 0.1); c.stroke(); });
    c.fillStyle = '#4a2716';
    c.beginPath(); c.roundRect(-r * 0.42, y - r * 1.1, r * 0.84, r * 0.2, r * 0.07); c.fill();
    c.beginPath(); c.roundRect(-r * 0.42, y + r * 0.92, r * 0.84, r * 0.2, r * 0.07); c.fill();
    c.strokeStyle = '#e8b84a'; c.lineWidth = Math.max(1, r * 0.1);
    c.beginPath(); c.moveTo(0, y + r * 1.1); c.lineTo(0, y + r * 1.5); c.stroke();
  }

  // 屋台（足もとのまんなかが原点、高さは s）。goods(c): 台の上の物
  function stall(c, s, cloth, goods, night) {
    const w = s * 0.62;
    art.oval(c, 0, s * 0.01, w * 1.35, s * 0.09, 'rgba(50, 24, 40, 0.35)');
    c.fillStyle = art.lin(c, 0, -s * 0.72, 0, -s * 0.3, ['#7a3f24', '#c97a34']); // 中の明かり
    c.fillRect(-w * 0.9, -s * 0.72, w * 1.8, s * 0.45);
    c.fillStyle = art.rad(c, 0, -s * 0.52, 0, w * 0.95, ['rgba(255, 238, 170, 0.95)', 'rgba(255, 200, 100, 0.35)', 'rgba(255, 180, 80, 0)']);
    c.fillRect(-w * 0.9, -s * 0.72, w * 1.8, s * 0.45);
    c.fillStyle = '#5c3520';
    [-1, 1].forEach(function (d) { c.fillRect(d * w * 0.92 - s * 0.02, -s * 0.78, s * 0.04, s * 0.78); });
    goods(c, s, w);
    c.beginPath(); c.roundRect(-w * 1.02, -s * 0.34, w * 2.04, s * 0.32, s * 0.02); // 売り台
    c.fillStyle = art.lin(c, 0, -s * 0.34, 0, 0, ['#c0834a', '#7d4a28']); c.fill();
    c.fillStyle = '#e0ab6c'; c.fillRect(-w * 1.08, -s * 0.37, w * 2.16, s * 0.05);
    // 布の屋根。下のふちは、大きさのちがう波
    const eave = [[-1.2, -0.62], [-0.72, -0.56], [-0.14, -0.6], [0.4, -0.55], [0.82, -0.59], [1.2, -0.62]];
    c.beginPath(); c.moveTo(-w * 0.86, -s); c.lineTo(w * 0.86, -s); c.lineTo(w * 1.2, -s * 0.68);
    for (let i = eave.length - 1; i > 0; i--) { const a = eave[i], b = eave[i - 1]; c.quadraticCurveTo((a[0] + b[0]) / 2 * w, -s * 0.5, b[0] * w, b[1] * s); }
    c.lineTo(-w * 1.2, -s * 0.68); c.closePath();
    c.fillStyle = art.lin(c, 0, -s, 0, -s * 0.55, [mix(cloth, '#ffffff', 0.25), cloth, mix(cloth, '#3a1030', 0.25)]); c.fill();
    c.strokeStyle = 'rgba(70, 20, 30, 0.45)'; c.lineWidth = Math.max(1, s * 0.012); c.stroke();
    c.fillStyle = 'rgba(255, 244, 214, 0.85)'; c.fillRect(-w * 0.9, -s * 1.01, w * 1.8, s * 0.035);
    [[-1.1, 0.075], [1.1, 0.075]].forEach(function (p) { c.save(); c.translate(p[0] * w, -s * 0.62); lantern(c, p[1] * s, '#f0523c', night); c.restore(); });
  }
  function fruits(c, s, w) { [[-0.7, 0.075, '#ff9a3c'], [-0.42, 0.085, '#ffb347'], [-0.56, 0.07, '#ff8a2b', 0.09], [0.1, 0.07, '#7fc25a'], [0.42, 0.1, '#8a5a2b'], [0.72, 0.09, '#9a6a35']].forEach(function (p) { const y = -s * (0.37 + p[1] * 0.8 + (p[3] || 0)); art.disc(c, p[0] * w, y, p[1] * s, p[2]); art.disc(c, p[0] * w - s * 0.02, y - s * 0.025, p[1] * s * 0.3, 'rgba(255,255,255,0.45)'); }); }
  function sweets(c, s, w) { // 棒つきのあめ
    [[-0.62, 0.17, '#ff6f91'], [-0.3, 0.13, '#ffd35a'], [0.02, 0.19, '#7ad0c4'], [0.4, 0.14, '#ff8a5c'], [0.68, 0.18, '#c79aea']].forEach(function (p) {
      const x = p[0] * w, y = -s * (0.37 + p[1]);
      c.strokeStyle = '#fff3d6'; c.lineWidth = s * 0.016; c.beginPath(); c.moveTo(x, -s * 0.36); c.lineTo(x, y); c.stroke();
      art.disc(c, x, y, s * 0.055, p[2]); art.disc(c, x - s * 0.016, y - s * 0.018, s * 0.016, 'rgba(255,255,255,0.7)');
    });
  }

  // 画面の両はしの、手前のヤシの木。ひもを結んである。幹のはばは W、葉の長さは m
  function palms(c, w, h, tone, alpha) {
    const W = clamp(w * 0.03, 12, 34), m = clamp(Math.min(w, h) * 0.24, 70, 210), foot = h + 6;
    [-1, 1].forEach(function (d) {
      c.save();
      c.translate(d < 0 ? 0 : w, 0);
      c.scale(-d, 1);
      tinted(c, -W, -m * 0.5, m * 1.5 + W, foot + m * 0.5, tone, alpha, function (g) {
        g.translate(W, m * 0.5);
        const x = W * 0.3; // 木のてっぺん
        g.beginPath();
        g.moveTo(-W * 1.1, foot); g.quadraticCurveTo(-W * 0.3, h * 0.45, x - W * 0.3, 8);
        g.lineTo(x + W * 0.3, 8); g.quadraticCurveTo(W * 0.62, h * 0.45, W * 0.55, foot); g.closePath();
        g.fillStyle = art.lin(g, -W * 0.6, 0, W * 0.6, 0, ['#7a4a26', '#c08a4e', '#8a5a2b']); g.fill();
        g.save(); g.clip();
        g.strokeStyle = 'rgba(70, 36, 14, 0.5)';
        const q = art.rng(17);
        for (let y = 24; y < foot; y += W * (0.8 + q() * 0.7)) { g.lineWidth = Math.max(1, W * 0.1); g.beginPath(); g.moveTo(-W * 1.5, y); g.quadraticCurveTo(0, y + W * 0.5, W * 1.5, y - W * 0.1); g.stroke(); }
        g.restore();
        [[1.25, 0.72, 0.16, '#176a43'], [-0.42, 0.95, 0.3, '#176a43'], [0.12, 1.12, 0.3, '#228552'], [0.92, 0.95, 0.1, '#228552'], [-0.1, 1.05, 0.34, '#2f9a54'], [0.52, 1.12, 0.2, '#35a05c'], [1.6, 0.6, 0.1, '#2f9a54']].forEach(function (f) {
          art.frond(g, x, 6, f[0], m * f[1], m * 0.13, f[2], f[3], 'rgba(200, 240, 160, 0.4)', 13);
        });
        [[-0.2, 0.35], [0.4, 0.45], [0.05, 0.62]].forEach(function (p) { art.disc(g, x + p[0] * W, 6 + p[1] * W, W * 0.3, '#7a4a26'); });
      });
      c.restore();
    });
  }

  // 屋台を立てる場所。o.stalls: 立てるか、o.mast: 木につるすちょうちんの高さ（0 なら、つるさない）
  function village(c, w, h, o, night) {
    const V = plan(w, h), s = Math.min(h * 0.27, w * 0.2);
    if (o.stalls) {
      const y = V.gy + s * 0.02, x = Math.max(s * 0.86, w * 0.135);
      [[x, '#e2503f', fruits], [w - x, '#8a4fc0', sweets]].forEach(function (p) { c.save(); c.translate(p[0], y); stall(c, s, p[1], p[2], night); c.restore(); });
    }
    palms(c, w, h, night ? '#17163f' : '#6b2d55', night ? 0.6 : 0.34);
    if (o.mast) [[-1, '#f0523c'], [1, '#f59a2c']].forEach(function (p) {
      const r = clamp(Math.min(w, h) * 0.026, 9, 22), x = p[0] < 0 ? r * 1.35 : w - r * 1.35;
      c.strokeStyle = '#4a2716'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, r); c.lineTo(x, o.mast); c.stroke();
      c.save(); c.translate(x, o.mast); lantern(c, r, p[1], night); c.restore();
    });
  }
  function evening(c, w, h, o) {
    Euclid.shadowArt.beach(c, plan(w, h, o.title), 0.94);
    c.fillStyle = art.lin(c, 0, 0, 0, h * 0.6, ['rgba(62, 40, 128, 0.8)', 'rgba(110, 48, 130, 0.5)', 'rgba(190, 70, 120, 0.16)', 'rgba(255, 140, 110, 0)']); // 上のほうから、夜になっていく
    c.fillRect(0, 0, w, h * 0.6);
    village(c, w, h, o, false);
  }
  function night(c, w, h, o) {
    const V = plan(w, h);
    Euclid.shadowArt.festival(c, V, { x: w / 2, y: V.gy });
    c.fillStyle = art.lin(c, 0, 0, 0, h * 0.66, ['rgba(12, 16, 70, 0.6)', 'rgba(20, 20, 84, 0.4)', 'rgba(40, 24, 90, 0)']);
    c.fillRect(0, 0, w, h * 0.66);
    village(c, w, h, o, true);
  }

  // まつりの仲間（場所の列 [x, y, だれか]、高さ u）
  function friends(ctx, list, u, now) {
    list.forEach(function (p) {
      art.oval(ctx, p[0], p[1], u * 0.3, u * 0.07, 'rgba(60, 24, 40, 0.32)');
      ctx.save(); ctx.translate(p[0], p[1]); Euclid.shadowArt.drawFriend(ctx, u, p[2], now * 3 + p[2]); ctx.restore();
    });
  }

  // 花火。t: 上がりはじめてからの秒
  const SPARKS = ['#ffd84a', '#ff7ab8', '#7ad7ff', '#a8f08a', '#ffa25c', '#d9a6ff'];
  function fireworks(ctx, w, h, t) {
    const m = Math.min(w, h);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const u = t * 0.55 - i * 0.37;
      if (u < 0) continue;
      const n = Math.floor(u / 1.6), k = (u % 1.6) / 1.1; // 上がるたびに場所と色が変わる
      if (k > 1) continue;
      const x = w * (0.1 + 0.8 * ((i * 0.37 + n * 0.29) % 1)), y = h * (0.09 + 0.34 * ((i * 0.53 + n * 0.41) % 1));
      const go = 1 - Math.pow(1 - k, 3), R = m * 0.25 * go, tail = m * 0.07 * (1 - k), drop = k * k * m * 0.035;
      if (k < 0.35) { ctx.globalAlpha = (1 - k / 0.35) * 0.8; art.disc(ctx, x, y, m * 0.12, art.rad(ctx, x, y, 0, m * 0.12, ['#fffbe0', 'rgba(255, 240, 180, 0)'])); }
      ctx.globalAlpha = 1 - k * k * k;
      [[1, 18, 0], [0.62, 12, 1]].forEach(function (g) {
        const color = SPARKS[(i + n + g[2] * 2) % SPARKS.length], r1 = R * g[0], r0 = Math.max(0, r1 - tail), z = m * 0.0065 * (1 - k * 0.45);
        ctx.strokeStyle = color; ctx.lineWidth = z;
        ctx.beginPath();
        for (let j = 0; j < g[1]; j++) { const a = (j + g[2] * 0.5) * TAU / g[1]; ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 + drop * 0.6); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 + drop); }
        ctx.stroke();
        ctx.fillStyle = mix(color, '#ffffff', 0.55);
        ctx.beginPath();
        for (let j = 0; j < g[1]; j++) { const a = (j + g[2] * 0.5) * TAU / g[1], px = x + Math.cos(a) * r1, py = y + Math.sin(a) * r1 + drop; ctx.moveTo(px + z, py); ctx.arc(px, py, z, 0, TAU); }
        ctx.fill();
      });
    }
    ctx.restore();
  }

  // 紙ふぶき（まんなかが x, y、広がりは size）。t: 0〜1.3 秒
  function confetti(ctx, x, y, size, t, colors) {
    const go = 1 - Math.pow(1 - clamp(t / 1.3, 0, 1), 3), z = clamp(size * 0.013, 4, 7);
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4, r = size * (0.38 + ((i * 37) % 10) / 20) * go;
      ctx.save();
      ctx.globalAlpha = 1 - t / 1.3;
      ctx.translate(x + Math.cos(a) * r, y + Math.sin(a) * r + t * t * 60);
      ctx.rotate(t * 4 + i);
      ctx.scale(1, Math.cos(t * 9 + i));
      ctx.fillStyle = mix(colors[i % colors.length], '#ffffff', 0.25);
      ctx.fillRect(-z, -z * 0.7, z * 2, z * 1.4);
      ctx.restore();
    }
  }

  // ---- ひもと、せんたくばさみ ----

  // at(x): ひもの高さ。画面のはしから、はしまで
  function rope(ctx, w, at) {
    const line = function () { ctx.beginPath(); for (let i = 0; i <= 48; i++) { const x = w * i / 48; if (i) ctx.lineTo(x, at(x)); else ctx.moveTo(x, at(x)); } };
    ctx.save();
    ctx.lineJoin = 'round';
    line();
    ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = '#f0d39a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.setLineDash([2, 5]); ctx.strokeStyle = 'rgba(140, 86, 36, 0.7)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  // せんたくばさみ（ひもの上の点が原点）
  function clip(ctx, s) {
    ctx.fillStyle = '#7a4a1e';
    ctx.beginPath(); ctx.roundRect(-s * 0.32, -s * 0.5, s * 0.64, s * 1.56, s * 0.14); ctx.fill();
    ctx.fillStyle = '#e6b06a';
    ctx.beginPath(); ctx.roundRect(-s * 0.32, -s * 0.55, s * 0.28, s * 1.5, s * 0.12); ctx.roundRect(s * 0.04, -s * 0.55, s * 0.28, s * 1.5, s * 0.12); ctx.fill();
    ctx.fillStyle = '#8b939c';
    ctx.fillRect(-s * 0.36, -s * 0.02, s * 0.72, s * 0.18);
  }
  // まだの場所（まんなかが x, y）。on: いまの問題
  function vacant(ctx, x, y, size, on) {
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x - size / 2, y - size / 2, size, size, size * 0.1);
    ctx.fillStyle = on ? 'rgba(255, 244, 210, 0.26)' : 'rgba(255, 255, 255, 0.07)';
    ctx.fill();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = on ? '#fff3c4' : 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = on ? 2.5 : 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // ---- 紙 ----

  function trace(ctx, polys, cx, cy, k) {
    ctx.beginPath();
    polys.forEach(function (P) {
      P.forEach(function (p, i) { const x = cx + (p.x - L.C) * k, y = cy + (p.y - L.C) * k; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.closePath();
    });
  }
  const edges = new WeakMap(); // 紙の外と穴のふち（紙ごとに1回だけ計算する）
  function edge(polys) {
    let e = edges.get(polys);
    if (!e) { e = Array.from(L.outline(polys)).map(function (key) { return key.split(/[,>]/).map(Number); }); edges.set(polys, e); }
    return e;
  }
  function odd(i) { let n = 0; for (; i; i >>= 1) n += i & 1; return n % 2 === 1; }

  // 紙の明るさ（紙1まいの正方形ぶん）。片がわだけを暗くしないように、まんなかを通る線では分けない
  function sheen(ctx, cx, cy, size) { return art.lin(ctx, cx - size * 0.3, cy - size * 0.5, cx + size * 0.3, cy + size * 0.5, ['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.03)', 'rgba(70, 0, 50, 0.13)']); }

  // 紙のせんい（1辺 size の正方形。紙の形に切りぬいて写す）
  function fibers(g, size) {
    const q = art.rng(29);
    g.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const x = q() * size, y = q() * size, a = q() * TAU, l = size * (0.008 + q() * 0.03), b = (q() - 0.5) * l;
      g.strokeStyle = i % 3 ? 'rgba(255, 255, 255, 0.15)' : 'rgba(60, 10, 40, 0.05)';
      g.lineWidth = 0.7 + q() * 0.9;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 - Math.sin(a) * b, y + Math.sin(a) * l / 2 + Math.cos(a) * b, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }

  // 開いた紙（まんなかが cx, cy、1辺 size）。2つの多角形のつぎ目は見せない。
  // o.fold: 折った あとの、面ごとの明るさの差をつける（自分で開いた紙だけ）、o.grain: せんいの絵
  function paper(ctx, polys, cx, cy, size, color, o) {
    o = o || {};
    const k = size / L.N, t = clamp(size * 0.009, 0.8, 4);
    ctx.save();
    ctx.lineJoin = 'round';
    trace(ctx, polys, cx, cy + t, k); // 紙のあつみ
    ctx.fillStyle = ctx.strokeStyle = mix(color, '#2a0a24', 0.42);
    ctx.lineWidth = 0.8;
    ctx.fill(); ctx.stroke();
    trace(ctx, polys, cx, cy, k);
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = sheen(ctx, cx, cy, size);
    ctx.fill();
    if (o.grain) { ctx.save(); ctx.clip(); ctx.drawImage(o.grain, cx - size / 2, cy - size / 2, size, size); ctx.restore(); }
    if (o.fold && polys.length > 1) {
      trace(ctx, polys.filter(function (_, i) { return odd(i); }), cx, cy, k);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fill();
    }
    ctx.beginPath();
    edge(polys).forEach(function (e) { ctx.moveTo(cx + (e[0] - L.C) * k, cy + (e[1] - L.C) * k); ctx.lineTo(cx + (e[2] - L.C) * k, cy + (e[3] - L.C) * k); });
    ctx.strokeStyle = mix(color, '#ffffff', 0.42);
    ctx.lineWidth = clamp(size * 0.004, 0.6, 2);
    ctx.stroke();
    ctx.restore();
  }

  // ---- 台 ----

  // 紙をのせる、木のわくの台（まんなかが原点、紙の1辺 size、紙の外がわの余白 pad）。flowers: すみに花をかざる
  function board(c, size, pad, flowers) {
    const z = size + pad * 2, f = pad * 0.46, r = Math.min(14, pad * 0.8);
    const box = function (e, dy, rr, fill) { c.fillStyle = fill; c.beginPath(); c.roundRect(-z / 2 + e, -z / 2 + e + dy, z - e * 2, z - e * 2, Math.max(0, rr)); c.fill(); };
    box(-1, pad * 0.42, r, 'rgba(40, 14, 40, 0.3)');
    box(0, pad * 0.2, r, '#5f3517');
    box(0, 0, r, art.lin(c, 0, -z / 2, 0, z / 2, ['#dba564', '#b9793b', '#a0642c']));
    c.save(); // 木目（長さも場所も、ばらばら）
    c.beginPath(); c.roundRect(-z / 2, -z / 2, z, z, r); c.clip();
    const q = art.rng(61);
    c.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const side = i % 4, d = q() * f * 0.9 + f * 0.05, a = (q() - 0.5) * z, l = z * (0.05 + q() * 0.16);
      c.strokeStyle = i % 3 ? 'rgba(90, 48, 14, 0.26)' : 'rgba(255, 226, 170, 0.3)'; c.lineWidth = Math.max(0.7, pad * 0.035);
      c.save(); c.rotate(side * Math.PI / 2); c.beginPath(); c.moveTo(a, -z / 2 + d); c.lineTo(a + l, -z / 2 + d + (q() - 0.5) * f * 0.12); c.stroke(); c.restore();
    }
    c.strokeStyle = 'rgba(70, 34, 8, 0.45)'; c.lineWidth = Math.max(0.8, pad * 0.05); // すみの合わせ目
    [0, 1, 2, 3].forEach(function (i) { c.save(); c.rotate(i * Math.PI / 2); c.beginPath(); c.moveTo(-z / 2, -z / 2); c.lineTo(-z / 2 + f, -z / 2 + f); c.stroke(); c.restore(); });
    c.restore();
    c.strokeStyle = '#6d3f18'; c.lineWidth = Math.max(1, pad * 0.07);
    c.beginPath(); c.roundRect(-z / 2, -z / 2, z, z, r); c.stroke();
    box(f, 0, r * 0.4, '#8a5a2b');
    box(f + Math.max(1, pad * 0.06), 0, r * 0.35, art.lin(c, 0, -z / 2, 0, z / 2, ['#fff8e6', '#fdefcf']));
    c.save(); // わくの かげ
    c.beginPath(); c.rect(-z / 2 + f, -z / 2 + f, z - f * 2, z - f * 2); c.clip();
    c.fillStyle = art.lin(c, 0, -z / 2 + f, 0, -z / 2 + pad, ['rgba(120, 70, 20, 0.26)', 'rgba(120, 70, 20, 0)']);
    c.fillRect(-z / 2, -z / 2 + f, z, pad - f);
    c.restore();
    if (flowers) [[-1, -1, '#ff8a86', '#cf2c54'], [1, 1, '#ffd27a', '#ee7a2c']].forEach(function (p) {
      c.save(); c.translate(p[0] * (z / 2 - pad * 0.24), p[1] * (z / 2 - pad * 0.24));
      [0.3, 1.27].forEach(function (a) { c.save(); c.scale(-p[0], -p[1]); art.frond(c, 0, 0, a, pad * 1.02, pad * 0.17, 0, '#3a9a56', 'rgba(210, 250, 170, 0.5)', 7); c.restore(); });
      art.hibiscus(c, pad * 0.56, p[0] * 0.5, p[2], p[3]); c.restore();
    });
  }

  // ---- ハサミ ----

  // 原点が刃の先で、右（+x）へ切っていく。open: 刃の開き（0〜1）
  function scissors(ctx, s, open) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    [1, -1].forEach(function (m) {
      ctx.save();
      ctx.translate(-s * 0.55, 0);
      ctx.rotate(m * (0.06 + 0.3 * open));
      const arm = function (color, lw) {
        ctx.strokeStyle = color; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(-s * 0.03, -m * s * 0.01); ctx.quadraticCurveTo(-s * 0.16, -m * s * 0.02, -s * 0.24, -m * s * 0.07); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(-s * 0.4, -m * s * 0.11, s * 0.18, s * 0.125, m * 0.2, 0, TAU); ctx.stroke();
      };
      ctx.fillStyle = art.lin(ctx, 0, -s * 0.07, 0, s * 0.07, m > 0 ? ['#ffffff', '#b8c4d0'] : ['#e9eff5', '#95a5b5']);
      ctx.strokeStyle = '#4e5d6c';
      ctx.lineWidth = Math.max(1.2, s * 0.026);
      ctx.beginPath(); ctx.moveTo(s * 0.6, 0); ctx.quadraticCurveTo(s * 0.3, -m * s * 0.105, -s * 0.06, -m * s * 0.1); ctx.lineTo(-s * 0.1, m * s * 0.035); ctx.closePath(); ctx.fill(); ctx.stroke();
      arm('#8f2418', s * 0.125);
      arm('#f0604a', s * 0.075);
      ctx.strokeStyle = 'rgba(255, 220, 200, 0.75)'; ctx.lineWidth = s * 0.022;
      ctx.beginPath(); ctx.ellipse(-s * 0.4, -m * s * 0.11, s * 0.19, s * 0.135, m * 0.2, Math.PI * 1.1, Math.PI * 1.55); ctx.stroke();
      ctx.restore();
    });
    art.disc(ctx, -s * 0.55, 0, s * 0.055, '#4e5d6c');
    art.disc(ctx, -s * 0.565, -s * 0.015, s * 0.022, '#e3ebf2');
    ctx.restore();
  }

  // ---- ふだ・ボタン ----

  function font(ctx, size) { ctx.font = '800 ' + size + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; }

  // 説明（木のふだ）。台の上のはし y にのせる。room: 使えるはば。tone: 'good' 合った / 'no' ちがった
  function hint(ctx, x, y, text, size, room, tone) {
    text = Euclid.lang.say(text);
    ctx.save();
    font(ctx, size);
    let tw = ctx.measureText(text).width;
    if (tw > room - size * 1.5) { size = Math.max(1, size * (room - size * 1.5) / tw); font(ctx, size); tw = ctx.measureText(text).width; }
    const h = size * 1.62, cy = y - h / 2 + 2;
    art.wood(ctx, x, cy, tw + size * 1.5, h, { lineWidth: 3, line: tone === 'good' ? '#3f9a5c' : tone === 'no' ? '#cf7a2a' : undefined });
    ctx.fillStyle = tone === 'good' ? '#1c7040' : tone === 'no' ? '#a34c0c' : '#5a3d1c';
    ctx.fillText(text, x, cy + size * 0.05);
    ctx.restore();
  }
  // こい木の名札（まんなかが x, y）
  function tag(ctx, x, y, text, size) {
    text = Euclid.lang.say(text);
    ctx.save();
    font(ctx, size);
    art.wood(ctx, x, y, ctx.measureText(text).width + size, size * 1.55, { dark: true, line: '#6d3f18', lineWidth: 2 });
    ctx.strokeStyle = '#6d3f18'; ctx.lineWidth = size * 0.22; ctx.strokeText(text, x, y + size * 0.06);
    ctx.fillStyle = '#ffffff'; ctx.fillText(text, x, y + size * 0.06);
    ctx.restore();
  }

  const PILLS = {
    undo: { edge: '#5a3212', rim: '#fff3d0', face: ['#c98a4e', '#a5682f', '#8a5423'], line: '#5a3212' },
    again: { edge: '#1c4f86', rim: '#ffffff', face: ['#6cb6ee', '#3f8bd2', '#2f73b8'], line: '#1c4f86' },
  };
  // 横長のボタン（まんなかが b.x, b.y）。kind: 'main' / 'undo' / 'again'、k: 大きさ
  function pill(ctx, b, label, kind, k) {
    label = Euclid.lang.say(label);
    const w = b.w, h = b.h, size = Math.min(h * 0.42, w / (Euclid.lang.wide(label) + 1.2)), p = PILLS[kind];
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(k, k);
    font(ctx, size);
    if (!p) {
      art.pill(ctx, -w / 2, -h / 2, w, h);
      ctx.strokeStyle = 'rgba(255, 246, 214, 0.8)'; ctx.lineWidth = size * 0.2; ctx.strokeText(label, 0, 1);
      ctx.fillStyle = '#5a3006';
    } else {
      const box = function (e, dy, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(-w / 2 + e, -h / 2 + e + dy, w - e * 2, h - e * 2, h / 2.3 - e * 0.5); ctx.fill(); };
      box(-1, h * 0.17, 'rgba(40, 20, 30, 0.25)');
      box(0, h * 0.1, p.edge);
      box(0, 0, p.rim);
      box(h * 0.07, 0, art.lin(ctx, 0, -h / 2, 0, h / 2, p.face));
      ctx.strokeStyle = p.line; ctx.lineWidth = size * 0.2; ctx.strokeText(label, 0, 1);
      ctx.fillStyle = '#ffffff';
    }
    ctx.fillText(label, 0, 1);
    ctx.restore();
  }

  // 折り方のボタンの台（まんなかが原点）
  function card(ctx, w, h, on) { art.wood(ctx, 0, 0, w, h, { line: on ? '#e58a00' : '#b07a34', lineWidth: 3 }); if (on) { ctx.fillStyle = 'rgba(255, 200, 70, 0.32)'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(h * 0.22, 14)); ctx.fill(); } }

  // あと何回切れるかのふだ（まんなかが原点）
  function count(ctx, w, h, n) {
    const on = n > 0;
    ctx.save();
    art.wood(ctx, 0, 0, w, h, { dark: true, line: '#6d3f18', lineWidth: Math.max(2, w * 0.025) });
    ctx.beginPath(); ctx.roundRect(-w * 0.42, -h * 0.43, w * 0.84, h * 0.86, w * 0.08);
    ctx.fillStyle = on ? art.lin(ctx, 0, -h / 2, 0, h / 2, ['#fffaea', '#fdecc4']) : '#d9cdb8';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 75, 25, 0.5)'; ctx.lineWidth = Math.max(1, w * 0.015); ctx.stroke();
    ctx.save();
    ctx.globalAlpha = on ? 1 : 0.45;
    ctx.translate(w * 0.29, -h * 0.26);
    scissors(ctx, w * 0.52, 0.62);
    ctx.restore();
    font(ctx, w * 0.56);
    if (on) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w * 0.09; ctx.strokeText(String(n), -w * 0.12, h * 0.215); }
    ctx.fillStyle = on ? '#d9480f' : '#8a8073';
    ctx.fillText(String(n), -w * 0.12, h * 0.215);
    font(ctx, w * 0.17);
    ctx.fillStyle = on ? '#5a3d1c' : '#8a8073';
    ctx.fillText(Euclid.lang.say('かい'), w * 0.23, h * 0.3);
    ctx.restore();
  }

  // 紙の色をならべる、たて長の木の皿（まんなかが原点）
  function tray(ctx, w, h) {
    const r = w * 0.4, box = function (e, dy, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(-w / 2 + e, -h / 2 + e + dy, w - e * 2, h - e * 2, Math.max(0, r - e)); ctx.fill(); };
    box(-1, w * 0.17, 'rgba(40, 14, 40, 0.28)');
    box(0, w * 0.09, '#5f3517');
    box(0, 0, art.lin(ctx, 0, -h / 2, 0, h / 2, ['#dba564', '#b9793b', '#a0642c']));
    box(w * 0.1, 0, '#6d3f18');
    box(w * 0.13, 0, art.lin(ctx, 0, -h / 2, 0, h / 2, ['#9c6533', '#b67b42']));
  }

  // 紙の色（まんなかが原点、半径 r）
  function dye(ctx, r, color, on) {
    art.disc(ctx, 0, r * 0.14, r * (on ? 1.2 : 0.98), 'rgba(50, 24, 20, 0.35)');
    art.disc(ctx, 0, 0, r * (on ? 1.2 : 0.98), on ? '#ffd84a' : '#fff3d6');
    art.disc(ctx, 0, 0, r * (on ? 0.98 : 0.84), art.lin(ctx, 0, -r, 0, r, [mix(color, '#ffffff', 0.22), color, mix(color, '#2a0a24', 0.18)]));
    art.oval(ctx, 0, -r * 0.44, r * 0.5, r * 0.22, 'rgba(255, 255, 255, 0.3)');
  }

  // ---- 題字 ----

  const INK = { dark: '#6a1238', mid: '#e0405f' };
  // 1行の題字（まんなかが x, y）
  function heading(ctx, x, y, F, text) {
    const chars = Array.from(text).map(function (ch) { return ch === ' ' ? null : [ch, '']; });
    art.titleRows(ctx, [chars], F, 0.98, { gap: 0.4 })[0].forEach(function (c) { ctx.save(); ctx.translate(x + c.x, y); art.letter(ctx, c.ch, c.F, INK); ctx.restore(); });
  }
  // 星の数など、小さい金色の字
  function small(ctx, x, y, size, text, face) {
    ctx.save();
    if (face) font(ctx, size); else { ctx.font = '900 ' + size + 'px ' + MINCHO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; }
    ctx.strokeStyle = INK.dark; ctx.lineWidth = size * 0.28; ctx.strokeText(text, x, y);
    ctx.fillStyle = '#fff1d0'; ctx.fillText(text, x, y);
    ctx.restore();
  }

  Euclid.foldArt = {
    mix: mix, plan: plan, lantern: lantern, evening: evening, night: night, friends: friends, fireworks: fireworks, confetti: confetti,
    rope: rope, clip: clip, vacant: vacant, sheen: sheen, fibers: fibers, paper: paper, board: board, scissors: scissors,
    hint: hint, tag: tag, pill: pill, card: card, count: count, tray: tray, dye: dye, star: art.star, heading: heading, small: small, INK: INK,
  };
})(typeof self !== 'undefined' ? self : this);
