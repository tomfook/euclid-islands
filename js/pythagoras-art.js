// 「大きな帆」の絵: 浜の景色、布、帆のわく、船、棒とロープ、つまみ、切る線、丸いボタン、しるしの列、題字。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 布の織り目と明るさは、どの向きから見ても同じにする（回したかけらが、別の布に見えないように）。布の形・大きさ・ます目は、受け取ったまま描く
//   - 景色・船・木には、布のます目とまちがえる、同じ間かくの線や点をかかない
//   - 青とオレンジの布の もようは答えなので、布と、組んだ帆のほかには描かない（船のはたは赤、紙ふぶきにも青とオレンジを使わない）
//   - 直角に見えるしるし（船の張り綱、木の枝など）を、棒と布のそばに置かない
//   - 飾り（みさき・葉・貝）は、画面のはしだけに置く。布を組む所と、棒が動く所には、何も置かない
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif';
  const BLUE = { name: 'blue', fill: '#55a4e0', edge: '#28618f', thread: ['rgba(20, 70, 130, 0.09)', 'rgba(220, 242, 255, 0.12)'] };
  const ORANGE = { name: 'orange', fill: '#f39d45', edge: '#a85a1f', thread: ['rgba(150, 70, 10, 0.08)', 'rgba(255, 240, 210, 0.13)'] };
  const INK = '#5a3d1c';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // ---- 景色 ----

  // 水ぎわの高さ
  function shoreY(o, w, h, x) { const t = x / w; return o.shore + (Math.sin(t * 5.1 + 0.4) * 0.007 + Math.sin(t * 12.3 + 1.7) * 0.003) * h; }
  function shoreBand(c, o, w, h, d0, d1, fill) {
    c.beginPath();
    for (let i = 0; i <= 40; i++) { const x = (w * i) / 40; c.lineTo(x, shoreY(o, w, h, x) + d1); }
    for (let i = 40; i >= 0; i--) { const x = (w * i) / 40; c.lineTo(x, shoreY(o, w, h, x) + d0); }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }

  // 遠くの島（まんなかが x、水平線が y）
  function isle(c, x, y, s, top, foot) {
    c.beginPath();
    c.moveTo(x - s, y);
    c.bezierCurveTo(x - s * 0.75, y - s * 0.2, x - s * 0.55, y - s * 0.46, x - s * 0.24, y - s * 0.42);
    c.bezierCurveTo(x - s * 0.05, y - s * 0.4, x + s * 0.02, y - s * 0.22, x + s * 0.24, y - s * 0.27);
    c.bezierCurveTo(x + s * 0.55, y - s * 0.33, x + s * 0.7, y - s * 0.08, x + s, y);
    c.closePath();
    c.fillStyle = art.lin(c, 0, y - s * 0.45, 0, y, [top, foot]);
    c.fill();
  }

  // ヤシの生えた みさき。side: −1 左のはし、1 右のはし。r: 海へつき出す長さ
  function cape(c, w, y, r, side) {
    c.save();
    c.translate(side < 0 ? 0 : w, y);
    c.scale(-side, 1);
    art.oval(c, 0, r * 0.1, r * 1.06, r * 0.1, 'rgba(255, 255, 255, 0.55)');
    c.beginPath(); c.moveTo(-4, -r * 0.1); c.quadraticCurveTo(r * 0.7, -r * 0.08, r, r * 0.07); c.quadraticCurveTo(r * 0.5, r * 0.15, -4, r * 0.13); c.closePath();
    c.fillStyle = art.lin(c, 0, -r * 0.1, 0, r * 0.14, ['#fbe7b4', '#e6c481']); c.fill();
    [[0.62, 0.34, 0.12], [0.3, 0.4, 0.05]].forEach(function (p) { c.save(); c.translate(r * p[0], -r * 0.03); art.palm(c, r * p[1], p[2], 0); c.restore(); });
    c.beginPath(); c.moveTo(-4, -r * 0.44); c.bezierCurveTo(r * 0.3, -r * 0.42, r * 0.42, -r * 0.16, r * 0.66, -r * 0.02); c.quadraticCurveTo(r * 0.3, r * 0.05, -4, r * 0.05); c.closePath();
    c.fillStyle = art.lin(c, 0, -r * 0.44, 0, r * 0.05, ['#8fd36c', '#3f9f61', '#2a7d5a']); c.fill();
    [[0.1, -0.3, 0.26, 1], [0.27, -0.16, 0.22, 0], [0.44, -0.04, 0.17, 2]].forEach(function (p) { c.save(); c.translate(r * p[0], r * p[1]); art.roundTree(c, r * p[2], p[3]); c.restore(); });
    c.restore();
  }

  // 動かない景色。o: { sea: 水平線, shore: 水ぎわ, clouds: [[x, y, 大きさ, こさ]…]（画面の割合）, isles: [[x, 大きさ]…],
  //   cape: みさきの側（0 なら、無し）, capeR, bottom: 下のすみの葉 [左, 右]（短い辺の割合。0 なら、無し）, things: 浜の小物 }
  function scene(c, w, h, o) {
    const m = Math.min(w, h), q = art.rng(43), sea = o.sea;
    c.fillStyle = art.lin(c, 0, 0, 0, sea, ['#46aee8', '#86d0f4', '#c9ecfa', '#f3fafa']);
    c.fillRect(0, 0, w, sea + 1);
    c.fillStyle = art.rad(c, w * o.sun, 0, 0, Math.max(w, h) * 0.62, ['rgba(255, 255, 250, 0.72)', 'rgba(255, 255, 255, 0.24)', 'rgba(255, 255, 255, 0)']);
    c.fillRect(0, 0, w, sea + 1);
    o.clouds.forEach(function (k) { art.cloud(c, k[0] * w, k[1] * h, k[2] * m, k[3]); });
    o.isles.forEach(function (k) { isle(c, k[0] * w, sea + 1, k[1] * m, '#8fc6cf', '#b9e0e2'); });
    // 海
    c.fillStyle = art.lin(c, 0, sea, 0, o.shore, ['#2a8fcd', '#36aeda', '#62cfdf', '#a5ebe4']);
    c.fillRect(0, sea, w, h - sea);
    c.fillStyle = 'rgba(255, 255, 255, 0.55)';
    c.fillRect(0, sea, w, 1.5);
    c.lineCap = 'round';
    for (let i = 0; i < 44; i++) { // 波。長さも場所も、ばらばら（遠いほど短い）
      const d = q(), y = sea + 5 + d * (o.shore - sea - 10), x = q() * w, l = (6 + q() * 20) * (0.4 + d);
      c.strokeStyle = 'rgba(255, 255, 255, ' + (0.16 + q() * 0.24) + ')';
      c.lineWidth = 1 + d * 1.2;
      c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x, y - 2.5 * d - 1, x + l, y); c.stroke();
    }
    if (o.cape) cape(c, w, sea + (o.shore - sea) * 0.3, o.capeR * m, o.cape);
    // 砂浜
    c.beginPath();
    c.moveTo(0, h);
    for (let i = 0; i <= 40; i++) { const x = (w * i) / 40; c.lineTo(x, shoreY(o, w, h, x)); }
    c.lineTo(w, h);
    c.closePath();
    c.fillStyle = art.lin(c, 0, o.shore, 0, h, ['#fbeabc', '#f7dda0', '#ecc884']);
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = art.rad(c, w * 0.45, (o.shore + h) / 2, 0, w * 0.6, ['rgba(255, 252, 228, 0.6)', 'rgba(255, 252, 228, 0)']);
    c.fillRect(0, o.shore - h * 0.03, w, h);
    shoreBand(c, o, w, h, 0, h * 0.026, 'rgba(176, 124, 62, 0.24)'); // ぬれた砂
    shoreBand(c, o, w, h, 0, h * 0.014, 'rgba(176, 124, 62, 0.2)');
    c.lineWidth = 2;
    c.strokeStyle = 'rgba(190, 140, 70, 0.14)';
    for (let i = 0; i < 30; i++) {
      const x = q() * w, y = o.shore + h * 0.05 + q() * (h - o.shore), l = 22 + q() * 50;
      c.beginPath(); c.moveTo(x - l, y); c.bezierCurveTo(x - l * 0.4, y - 6, x + l * 0.3, y + 5, x + l, y - 1); c.stroke();
    }
    for (let i = 0; i < 230; i++) art.disc(c, q() * w, o.shore + h * 0.03 + q() * (h - o.shore), 0.7 + q() * 1.2, q() < 0.5 ? 'rgba(150, 100, 45, 0.22)' : 'rgba(255, 255, 255, 0.45)');
    c.restore();
    // はしの小物
    o.things.forEach(function (t) {
      c.save(); c.translate(t[1] * w, t[2] * h);
      const s = t[3] * m;
      if (t[0] === 'star') art.starfish(c, s, 0.4); else if (t[0] === 'rock') art.rock(c, s); else if (t[0] === 'tuft') { art.tuft(c, s, '#4f9e4a'); } else art.shell(c, s, t[4] || '#ffc2c8');
      c.restore();
    });
    // 下のすみの葉と花
    [[0, 1], [w, -1]].forEach(function (k, i) {
      const s = o.bottom[i] * m;
      if (!s) return;
      c.save(); c.translate(k[0], h); c.scale(k[1], -1); art.cornerFronds(c, s, 0); c.restore();
      [[0.2, 0.52, 0.22, '#ff7d92', '#d3204f'], [0.6, 0.4, 0.15, '#ffd05a', '#f07f1e']].forEach(function (f, j) {
        c.save(); c.translate(k[0] + k[1] * f[0] * s, h - f[1] * s); art.hibiscus(c, f[2] * s, i + j, f[3], f[4]); c.restore();
      });
    });
  }

  // 毎コマ動く波うちぎわと、水面のきらめき
  function water(ctx, w, h, o, now) {
    const t = Math.sin(now * 0.8) * h * 0.005;
    shoreBand(ctx, o, w, h, -h * 0.022, t, 'rgba(170, 238, 230, 0.75)');
    shoreBand(ctx, o, w, h, t - h * 0.001, t + h * 0.007, 'rgba(255, 255, 255, 0.92)');
    art.glints(ctx, [0, o.sea + 6, w, o.shore - h * 0.02], 14, now, 8, 6);
  }

  // ---- 布 ----

  // n ますの布（1ます u）。織り目と明るさは、回しても裏返しても同じに見える
  function cloth(c, n, u, col) {
    const z = n * u, q = art.rng(n * 7 + (col === BLUE ? 1 : 2));
    c.fillStyle = col.fill;
    c.fillRect(0, 0, z, z);
    c.lineCap = 'round';
    const N = Math.min(900, Math.round(n * n * 14)); // 糸（たてと横に同じだけ）
    for (let i = 0; i < N; i++) {
      const x = q() * z, y = q() * z, l = u * (0.08 + q() * 0.22), v = i % 2;
      c.strokeStyle = col.thread[(i >> 1) % 2];
      c.lineWidth = Math.max(0.6, u * 0.025);
      c.beginPath(); c.moveTo(x - (v ? 0 : l), y - (v ? l : 0)); c.lineTo(x + (v ? 0 : l), y + (v ? l : 0)); c.stroke();
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { // ますごとの、まんなかの ふくらみ
      const x = (i + 0.5) * u, y = (j + 0.5) * u;
      c.fillStyle = art.rad(c, x, y, 0, u * 0.68, ['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.05)', 'rgba(40, 20, 0, 0.07)']);
      c.fillRect(i * u, j * u, u, u);
    }
    const lines = function (style, lw) {
      c.strokeStyle = style; c.lineWidth = lw;
      c.beginPath();
      for (let i = 1; i < n; i++) { c.moveTo(i * u, 0); c.lineTo(i * u, z); c.moveTo(0, i * u); c.lineTo(z, i * u); }
      c.stroke();
    };
    c.lineCap = 'butt';
    lines('rgba(60, 30, 10, 0.13)', Math.max(1.6, u * 0.09));
    lines('rgba(255, 255, 255, 0.62)', Math.max(0.9, u * 0.042));
  }

  // 組んだ帆の ぬい目と、光るふち（いまの変換は、1ます = 1。L: pythagorasLevels）
  function sewn(ctx, a, b, outline) {
    const n = a + b, seam = function () { ctx.beginPath(); ctx.moveTo(0, a); ctx.lineTo(a, a); ctx.moveTo(a, b); ctx.lineTo(n, b); ctx.moveTo(a, Math.min(a, b)); ctx.lineTo(a, n); };
    const rim = function () { ctx.beginPath(); outline.forEach(function (p) { ctx.lineTo(p[0], p[1]); }); ctx.closePath(); };
    ctx.lineJoin = 'round';
    seam(); ctx.strokeStyle = 'rgba(90, 50, 15, 0.4)'; ctx.lineWidth = 0.09; ctx.stroke();
    ctx.setLineDash([0.18, 0.14]);
    ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 0.06; ctx.stroke();
    ctx.setLineDash([]);
    rim(); ctx.strokeStyle = 'rgba(255, 226, 96, 0.35)'; ctx.lineWidth = 0.3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 240, 150, 0.97)'; ctx.lineWidth = 0.12; ctx.stroke();
  }

  // 帆のわく（いまの変換の (0, 0) から n ます。px: 1ますの画面の大きさ）。front: ふちのロープだけ（布の上に重ねる）
  function sailFrame(ctx, n, px, front) {
    if (!front) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.46)';
      ctx.fillRect(0, 0, n, n);
      ctx.strokeStyle = 'rgba(105, 78, 44, 0.42)';
      ctx.lineWidth = 1.2 / px;
      ctx.beginPath();
      for (let i = 1; i < n; i++) { ctx.moveTo(i, 0); ctx.lineTo(i, n); ctx.moveTo(0, i); ctx.lineTo(n, i); }
      ctx.stroke();
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#6a4120';
    ctx.lineWidth = 3.4 / px;
    ctx.strokeRect(0, 0, n, n);
    ctx.setLineDash([8 / px, 6 / px]);
    ctx.strokeStyle = '#ffe6ae';
    ctx.lineWidth = 1.8 / px;
    ctx.strokeRect(0, 0, n, n);
    ctx.setLineDash([]);
    [[0, 0], [n, 0], [0, n], [n, n]].forEach(function (p) { art.disc(ctx, p[0], p[1], 5 / px, '#6a4120'); art.disc(ctx, p[0], p[1], 2.8 / px, '#ffd766'); });
  }
  // 帆のわく（n ます）のうち、上のふちにそろえた1辺 side の布がとどかない所を、赤くぬる。わくのますは、すけて見える
  function sailGap(ctx, n, side) {
    ctx.beginPath();
    ctx.rect(0, 0, n, n);
    ctx.rect((n - side) / 2, 0, side, side);
    ctx.fillStyle = 'rgba(232, 48, 58, 0.78)';
    ctx.fill('evenodd');
  }

  // ---- 木とロープ ----

  // 丸い木の棒（a から b まで、太さ t）
  function pole(ctx, a, b, t) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    ctx.save();
    ctx.translate(a[0], a[1]);
    ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    const flip = b[0] < a[0] || (b[0] === a[0] && b[1] > a[1]) ? -1 : 1; // 光は、いつも上（たての棒は左）から
    ctx.scale(1, flip);
    ctx.beginPath(); ctx.roundRect(-t / 2, -t / 2, l + t, t, t / 2);
    ctx.fillStyle = art.lin(ctx, 0, -t / 2, 0, t / 2, ['#d29a5c', '#b0753c', '#7a4a22']);
    ctx.fill();
    ctx.strokeStyle = '#5b3718'; ctx.lineWidth = clamp(t * 0.14, 1, 2.5); ctx.stroke();
    ctx.restore();
  }
  function ropeLine(ctx, a, b, t) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = t + 2.4; ctx.stroke();
    ctx.strokeStyle = '#f6dfae'; ctx.lineWidth = t; ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.setLineDash([1.6, 3.2]); ctx.strokeStyle = 'rgba(140, 86, 36, 0.55)'; ctx.stroke();
    ctx.restore();
  }
  // 棒のつなぎ目
  function joint(ctx, p, r) {
    art.disc(ctx, p[0], p[1], r, '#4a2c12');
    art.disc(ctx, p[0], p[1], r * 0.72, art.lin(ctx, 0, p[1] - r, 0, p[1] + r, ['#ffe08a', '#c98a2b']));
    art.disc(ctx, p[0], p[1], r * 0.26, '#6a4120');
  }

  // ---- 船 ----

  // 船の体（上のふちのまんなかが x, y。half: 半分のはば、d: 高さ）
  function hull(ctx, x, y, half, d) {
    const body = function () {
      ctx.beginPath();
      ctx.moveTo(-half, -d * 0.16);
      ctx.quadraticCurveTo(0, d * 0.14, half, -d * 0.16);
      ctx.quadraticCurveTo(half * 0.84, d, half * 0.55, d);
      ctx.lineTo(-half * 0.55, d);
      ctx.quadraticCurveTo(-half * 0.84, d, -half, -d * 0.16);
      ctx.closePath();
    };
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    body();
    ctx.fillStyle = art.lin(ctx, 0, -d * 0.1, 0, d, ['#d99b5b', '#b8743a', '#7f4a22']);
    ctx.fill();
    ctx.save();
    ctx.clip();
    const curve = function (k, sag) { ctx.beginPath(); ctx.moveTo(-half, d * (k - 0.2)); ctx.quadraticCurveTo(0, d * (k + sag), half, d * (k - 0.2)); };
    curve(0.36, 0.12); ctx.strokeStyle = '#fff1d2'; ctx.lineWidth = d * 0.2; ctx.stroke(); // 赤い帯
    ctx.strokeStyle = '#dc4b3e'; ctx.lineWidth = d * 0.13; ctx.stroke();
    ctx.strokeStyle = 'rgba(70, 36, 12, 0.5)'; ctx.lineWidth = Math.max(1, d * 0.035);
    curve(0.6, 0.12); ctx.stroke();
    curve(0.83, 0.1); ctx.stroke();
    ctx.beginPath(); // 板のつぎ目（場所は ばらばら）
    [[-0.52, 0.62, 0.8], [0.14, 0.7, 0.92], [0.5, 0.62, 0.8], [-0.2, 0.92, 1]].forEach(function (p) { ctx.moveTo(half * p[0], d * p[1]); ctx.lineTo(half * p[0], d * p[2]); });
    ctx.stroke();
    ctx.restore();
    body();
    ctx.strokeStyle = '#5b3718'; ctx.lineWidth = clamp(d * 0.07, 1.4, 3.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-half * 1.02, -d * 0.18); ctx.quadraticCurveTo(0, d * 0.13, half * 1.02, -d * 0.18); // 船べり
    ctx.strokeStyle = '#5b3718'; ctx.lineWidth = d * 0.24; ctx.stroke();
    ctx.strokeStyle = '#e6b373'; ctx.lineWidth = d * 0.14; ctx.stroke();
    ctx.restore();
  }
  // 船をのせる木の台と、砂の上のかげ（bottom: 船の底の高さ）
  function cradle(ctx, x, bottom, half, d) {
    art.oval(ctx, x, bottom + d * 0.5, half * 0.86, d * 0.2, 'rgba(110, 70, 25, 0.26)');
    [-0.44, 0.44].forEach(function (k) {
      const cx = x + k * half, t = half * 0.13;
      ctx.beginPath(); ctx.moveTo(cx - t, bottom - d * 0.12); ctx.lineTo(cx + t, bottom - d * 0.12); ctx.lineTo(cx + t * 1.45, bottom + d * 0.5); ctx.lineTo(cx - t * 1.45, bottom + d * 0.5); ctx.closePath();
      ctx.fillStyle = art.lin(ctx, 0, bottom - d * 0.1, 0, bottom + d * 0.5, ['#7d4f28', '#b58148']); ctx.fill();
      ctx.strokeStyle = '#5b3718'; ctx.lineWidth = clamp(d * 0.05, 1.2, 2.5); ctx.lineJoin = 'round'; ctx.stroke();
    });
  }
  // マストの先の赤いはた（風で波うつ。右へなびく）
  function pennant(ctx, x, y, s, now) {
    const f = Math.sin(now * 5) * s * 0.07, g = Math.sin(now * 5 - 1.4) * s * 0.12;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s * 0.5, y + s * 0.02 + f, x + s, y + s * 0.26 + g); ctx.quadraticCurveTo(x + s * 0.5, y + s * 0.42 + f, x, y + s * 0.46); ctx.closePath();
    ctx.fillStyle = art.lin(ctx, x, 0, x + s, 0, ['#f0604a', '#c93a34']); ctx.fill();
    ctx.strokeStyle = '#8f2418'; ctx.lineWidth = clamp(s * 0.05, 0.8, 2); ctx.lineJoin = 'round'; ctx.stroke();
  }

  // 帆のない船（x, y は船体の上のまんなか、s は大きさ）。onBlocks: 浜の台にのせる
  function boat(ctx, x, y, s, onBlocks, now) {
    const half = s * 0.85, d = s * 0.34, top = y - s * 0.12;
    if (onBlocks) cradle(ctx, x, top + d, half, d);
    else art.oval(ctx, x, top + d * 0.98, half * 1.02, d * 0.26, 'rgba(14, 82, 124, 0.32)');
    pole(ctx, [x, y], [x, y - s * 1.5], s * 0.06);
    pennant(ctx, x + s * 0.02, y - s * 1.52, s * 0.26, now);
    pole(ctx, [x - s * 0.42, y - s * 1.32], [x + s * 0.42, y - s * 1.32], s * 0.045);
    hull(ctx, x, top, half, d);
    if (onBlocks) return;
    ctx.save(); // 船の下の波
    ctx.translate(x, top + d);
    ctx.lineCap = 'round';
    [[1.12, 0.02, 0.05, 0.95], [1.3, 0.2, 0.035, 0.6]].forEach(function (k, i) {
      const r = half * k[0] * (1 + 0.02 * Math.sin(now * 2 + i));
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + k[3] + ')'; ctx.lineWidth = s * k[2];
      ctx.beginPath(); ctx.moveTo(-r, d * (k[1] - 0.12)); ctx.quadraticCurveTo(-r * 0.4, d * (k[1] + 0.12), 0, d * k[1]); ctx.quadraticCurveTo(r * 0.45, d * (k[1] - 0.06), r, d * (k[1] - 0.14)); ctx.stroke();
    });
    ctx.restore();
  }
  // 面2の、大きい帆のわくをつるす船。x: まんなか、y: 帆げた、FS: 帆の1辺、top: 船べりの高さ、half: 半分のはば
  function bigBoat(ctx, x, y, FS, top, half, now) {
    const d = half * 0.32;
    cradle(ctx, x, top + d, half, d);
    pole(ctx, [x, top + d * 0.2], [x, y - FS * 0.1], Math.max(7, FS * 0.035));
    pennant(ctx, x + 2, y - FS * 0.1, clamp(FS * 0.1, 10, 34), now);
    pole(ctx, [x - FS / 2 - 14, y], [x + FS / 2 + 14, y], Math.max(6, FS * 0.026));
    hull(ctx, x, top, half, d);
  }
  // 風のすじ。x, y: 帆のまんなかの左、s: 船の大きさ
  function wind(ctx, list) {
    ctx.save();
    ctx.lineCap = 'round';
    list.forEach(function (k) { // [x, y, 長さ, こさ]
      ctx.globalAlpha = k[3];
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)'; ctx.lineWidth = clamp(k[2] * 0.05, 2, 4);
      ctx.beginPath(); ctx.moveTo(k[0], k[1]); ctx.quadraticCurveTo(k[0] + k[2] * 0.5, k[1] - k[2] * 0.16, k[0] + k[2], k[1]); ctx.stroke();
    });
    ctx.restore();
  }

  // ---- 点・つまみ・切る線 ----

  // 面1の、切る所を選ぶ点（半径 R）
  function tick(ctx, x, y, R, on, now) {
    if (on) art.disc(ctx, x, y, R * (1.5 + 0.12 * Math.sin(now * 5)), 'rgba(255, 220, 90, 0.5)');
    art.disc(ctx, x, y + R * 0.16, R * 1.05, 'rgba(90, 50, 15, 0.35)');
    art.disc(ctx, x, y, R, on ? '#a0520e' : '#6b4a2a');
    art.disc(ctx, x, y, R * 0.79, art.lin(ctx, 0, y - R, 0, y + R, on ? ['#ffe98a', '#ffc21f'] : ['#ffffff', '#f1e3c6']));
    art.oval(ctx, x, y - R * 0.36, R * 0.4, R * 0.18, 'rgba(255, 255, 255, 0.75)');
  }
  // 面3の つまみ（半径 R）。free: 光ってゆれる
  function knob(ctx, x, y, R, free, now) {
    if (free) { const k = (Math.sin(now * 4) + 1) / 2; art.disc(ctx, x, y, R + 6 + 8 * k, 'rgba(255, 214, 70, ' + (0.5 - 0.3 * k) + ')'); }
    ctx.save();
    ctx.translate(x, y);
    art.disc(ctx, 0, R * 0.16, R * 1.04, 'rgba(80, 40, 10, 0.35)');
    art.disc(ctx, 0, 0, R, '#a0520e');
    art.disc(ctx, 0, 0, R * 0.86, art.lin(ctx, 0, -R, 0, R, ['#ffe27a', '#ffc21f', '#f59a0c']));
    art.oval(ctx, 0, -R * 0.42, R * 0.48, R * 0.22, 'rgba(255, 255, 255, 0.6)');
    ctx.restore();
  }
  // ほばしらの先が通る道（点線）と、両はしの矢印。pts: 画面の点の列
  function track(ctx, pts) {
    const line = function (style, lw) { ctx.beginPath(); pts.forEach(function (p) { ctx.lineTo(p[0], p[1]); }); ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.stroke(); };
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    line('rgba(255, 246, 220, 0.6)', 6);
    ctx.setLineDash([7, 8]);
    line('rgba(150, 74, 12, 0.85)', 3);
    ctx.restore();
    const n = pts.length - 1;
    [[pts[0], pts[1]], [pts[n], pts[n - 1]]].forEach(function (e) {
      ctx.save();
      ctx.translate(e[0][0], e[0][1]);
      ctx.rotate(Math.atan2(e[0][1] - e[1][1], e[0][0] - e[1][0]));
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6.6, 7.7); ctx.lineTo(-6.6, -7.7); ctx.closePath();
      ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff3d0'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#a0520e'; ctx.fill();
      ctx.restore();
    });
  }
  function stop(ctx, p) { art.disc(ctx, p[0], p[1], 7.5, '#a0520e'); art.disc(ctx, p[0], p[1], 5.2, '#fff8e4'); }

  // 切る線。s0: 切る点、l・r: 左右の角（画面）、k: はさみの進み（0 なら、まだ切っていない）、size: はさみの大きさ
  function cutLines(ctx, s0, l, r, k, size, now) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const both = function () { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(s0[0], s0[1]); ctx.lineTo(r[0], r[1]); };
    both(); ctx.strokeStyle = 'rgba(255, 250, 230, 0.6)'; ctx.lineWidth = 7; ctx.stroke();
    ctx.setLineDash([12, 9]);
    ctx.strokeStyle = '#3b2a1a'; ctx.lineWidth = 3.6; ctx.stroke();
    ctx.setLineDash([]);
    if (k > 0) {
      const tip = [l, r].map(function (q) { return [s0[0] + (q[0] - s0[0]) * k, s0[1] + (q[1] - s0[1]) * k]; });
      ctx.beginPath(); ctx.moveTo(tip[0][0], tip[0][1]); ctx.lineTo(s0[0], s0[1]); ctx.lineTo(tip[1][0], tip[1][1]);
      ctx.strokeStyle = 'rgba(70, 40, 15, 0.45)'; ctx.lineWidth = 6.5; ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
      if (k < 1) [l, r].forEach(function (q, i) {
        ctx.save();
        ctx.translate(tip[i][0], tip[i][1]);
        ctx.rotate(Math.atan2(q[1] - s0[1], q[0] - s0[0]));
        Euclid.foldArt.scissors(ctx, size, 0.45 + 0.45 * Math.sin(now * 26 + i * 2));
        ctx.restore();
      });
    } else [l, r].forEach(function (q) { art.disc(ctx, q[0], q[1], 7.5, '#fff3d0'); art.disc(ctx, q[0], q[1], 5.6, '#3b2a1a'); });
    ctx.restore();
  }

  // 面2の「？」（まんなかが x, y、大きさ q）
  function question(ctx, x, y, q) {
    ctx.save();
    ctx.font = '800 ' + q + 'px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255, 250, 230, 0.9)'; ctx.lineWidth = q * 0.2; ctx.strokeText('？', x, y);
    ctx.fillStyle = '#a0683a'; ctx.fillText('？', x, y);
    ctx.restore();
  }

  // ---- ボタンと しるし ----

  // 丸いボタン（まんなかが b.x, b.y、半径 b.r）。kind: 'cut' / 'back' / 'next'
  function button(ctx, b, kind, label, o) {
    const r = b.r;
    label = Euclid.lang.say(label);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.save();
    if (!o.active) ctx.globalAlpha = 0.5;
    if (o.pulse) ctx.scale(o.pulse, o.pulse);
    if (kind === 'next') art.playButton(ctx, r, o.down);
    else if (kind === 'back') {
      const y = art.button(ctx, r, { down: o.down, edge: '#5a3212', rim: '#fff3d0', face: ['#cf9156', '#a5682f', '#8a5423'] });
      const arrow = function (dy, color) {
        ctx.strokeStyle = color; ctx.lineWidth = r * 0.15; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.arc(0, y + dy, r * 0.43, Math.PI * 1.15, Math.PI * 2.6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-r * 0.57, y + dy - r * 0.31); ctx.lineTo(-r * 0.38, y + dy - r * 0.02); ctx.lineTo(-r * 0.12, y + dy - r * 0.26); ctx.stroke();
      };
      arrow(r * 0.06, 'rgba(60, 28, 8, 0.5)');
      arrow(0, '#ffffff');
    } else {
      const y = art.button(ctx, r, { down: o.down, edge: '#b8771c', rim: '#ffcf4d', face: ['#ffffff', '#fff6dc', '#fbe3ae'], flat: !o.active }), s = r * 0.95;
      ctx.translate(0, y);
      ctx.rotate(Math.PI * 0.75);
      ctx.translate(s * 0.45, 0);
      Euclid.foldArt.scissors(ctx, s, 0.75);
    }
    ctx.restore();
    ctx.font = '800 16px ' + FONT;
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255, 248, 226, 0.92)'; ctx.lineWidth = 4.5; ctx.strokeText(label, 0, r + 22);
    ctx.fillStyle = INK; ctx.fillText(label, 0, r + 22);
    ctx.restore();
  }

  // 上の列（問題ごと）と、左下の列（いくつめの面か）
  function marks(ctx, w, h, stars, at, face, faces) {
    const tray = function (x, y, tw, th) { ctx.beginPath(); ctx.roundRect(x, y, tw, th, th / 2); ctx.fillStyle = 'rgba(255, 246, 220, 0.82)'; ctx.fill(); ctx.strokeStyle = 'rgba(169, 119, 47, 0.75)'; ctx.lineWidth = 1.5; ctx.stroke(); };
    const n = stars.length, gap = 30, x0 = w / 2 - ((n - 1) * gap) / 2;
    tray(x0 - 18, 9, (n - 1) * gap + 36, 27);
    stars.forEach(function (s, i) {
      const x = x0 + i * gap, y = 22.5;
      if (s === true) { ctx.save(); ctx.translate(x, y); Euclid.foldArt.star(ctx, 10); ctx.restore(); }
      else if (s === null && i === at) { art.disc(ctx, x, y, 7.5, '#a9772f'); art.disc(ctx, x, y, 4.8, '#ffc21f'); }
      else art.disc(ctx, x, y, 5.5, s === false ? '#a5845a' : 'rgba(150, 110, 55, 0.35)');
    });
    tray(9, h - 28, (faces - 1) * 18 + 22, 20);
    for (let i = 0; i < faces; i++) art.disc(ctx, 20 + i * 18, h - 18, 5, i === face ? '#d98a12' : 'rgba(150, 110, 55, 0.35)');
  }

  // 白い、ふちどりの小さい字（題名の画面）
  function small(ctx, x, y, size, text, round) {
    ctx.save();
    ctx.font = (round ? '800 ' : '900 ') + size + 'px ' + (round ? FONT : MINCHO);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f4c7d'; ctx.lineWidth = size * 0.28; ctx.strokeText(text, x, y);
    ctx.fillStyle = '#ffffff'; ctx.fillText(text, x, y);
    ctx.restore();
  }

  Euclid.pythagorasArt = {
    BLUE: BLUE, ORANGE: ORANGE, CONFETTI: ['#ff6f91', '#ffd35a', '#7fd08a', '#c79aea', '#ffffff'],
    scene: scene, water: water, cloth: cloth, sewn: sewn, sailFrame: sailFrame, sailGap: sailGap, pole: pole, ropeLine: ropeLine, joint: joint,
    boat: boat, bigBoat: bigBoat, wind: wind, tick: tick, knob: knob, track: track, stop: stop, cutLines: cutLines, question: question,
    button: button, marks: marks, small: small,
  };
})(typeof self !== 'undefined' ? self : this);
