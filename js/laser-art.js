// 「ひかりの洞窟」の道具（ランタン・鏡・つまみ）と、題名の画面の洞窟の絵。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 鏡の絵の表は、光がはね返る線（局所の y = 0）の上にかく。裏は、木のわくで、光を返さないことが分かる絵にする
//   - 大きさは、判定（laser-levels.js の MIRROR_HALF・LASER_R）と合わせる
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;
  const cave = Euclid.laserCave;
  const TAU = Math.PI * 2;

  function box(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  // ランタン。原点がまんなか、光は右（+x）へ出る。s: 1目もり、lit: あかりがついているか、ring: 撃てるときの、ふちの光の太さ（0 なら無し）
  function lantern(ctx, s, lit, ring) {
    if (lit) art.disc(ctx, 0, 0, s * 1.6, art.rad(ctx, 0, 0, s * 0.1, s * 1.6, ['rgba(255, 214, 110, 0.45)', 'rgba(255, 190, 90, 0.16)', 'rgba(255, 190, 90, 0)']));
    const brass = art.lin(ctx, 0, -s * 0.45, 0, s * 0.45, ['#f6d88c', '#cf9a44', '#8c5f22']);
    // 持ち手（うしろ）
    ctx.lineCap = 'round';
    [[0.13, '#5a3c14'], [0.075, '#cf9a44']].forEach(function (q) {
      ctx.strokeStyle = q[1];
      ctx.lineWidth = Math.max(s * q[0], q[0] > 0.1 ? 4.5 : 2.5);
      ctx.beginPath(); ctx.arc(-s * 0.55, 0, s * 0.28, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    });
    // 光の出口（つつと、レンズ）
    ctx.beginPath(); ctx.moveTo(s * 0.36, -s * 0.27); ctx.lineTo(s * 0.7, -s * 0.19); ctx.lineTo(s * 0.7, s * 0.19); ctx.lineTo(s * 0.36, s * 0.27); ctx.closePath();
    ctx.fillStyle = brass; ctx.fill();
    ctx.strokeStyle = '#5a3c14'; ctx.lineWidth = Math.max(1.2, s * 0.035); ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = lit ? '#fff3c0' : '#4a3620';
    ctx.beginPath(); ctx.ellipse(s * 0.7, 0, s * 0.07, s * 0.16, 0, 0, TAU); ctx.fill(); ctx.stroke();
    // 箱
    box(ctx, -s * 0.55, -s * 0.42, s * 0.95, s * 0.84, s * 0.14);
    ctx.fillStyle = brass; ctx.fill();
    ctx.strokeStyle = ring ? '#fff1b8' : '#5a3c14';
    ctx.lineWidth = ring || Math.max(1.5, s * 0.045);
    ctx.stroke();
    // 両はしの帯と、びょう
    ctx.fillStyle = 'rgba(90, 55, 15, 0.4)';
    ctx.fillRect(-s * 0.45, -s * 0.38, s * 0.035, s * 0.76); ctx.fillRect(s * 0.265, -s * 0.38, s * 0.035, s * 0.76);
    // 窓（中のほのお）
    box(ctx, -s * 0.36, -s * 0.27, s * 0.56, s * 0.54, s * 0.1);
    ctx.fillStyle = lit ? art.rad(ctx, -s * 0.08, 0, 0, s * 0.36, ['#ffffff', '#fff0b4', '#ffc04a']) : art.lin(ctx, 0, -s * 0.27, 0, s * 0.27, ['#3a2a1c', '#5c4630']);
    ctx.fill();
    ctx.strokeStyle = '#5a3c14'; ctx.lineWidth = Math.max(1.2, s * 0.035); ctx.stroke();
    ctx.fillStyle = lit ? '#ff8f2e' : '#8a6a3a';
    ctx.beginPath(); ctx.ellipse(-s * 0.08, 0, s * 0.13, s * 0.09, 0, 0, TAU); ctx.fill();
    if (lit) { ctx.fillStyle = '#ffe48f'; ctx.beginPath(); ctx.ellipse(-s * 0.05, 0, s * 0.07, s * 0.045, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'; // ガラスと箱のつや
    box(ctx, -s * 0.31, -s * 0.23, s * 0.46, s * 0.07, s * 0.03); ctx.fill();
    box(ctx, -s * 0.47, -s * 0.38, s * 0.78, s * 0.05, s * 0.025); ctx.fill();
  }

  // 鏡。原点が支点、x が鏡の面の向き、+y が表。L: 長さの半分
  function mirror(ctx, L, s) {
    const f = Math.max(s * 0.12, 4), t = Math.max(s * 0.24, 6.5), e = f * 0.5; // 表の太さ・わくの太さ・はしの丸み
    // 裏（光を返さない）: 木のわくと、斜めのみぞ
    box(ctx, -L - e, -t, (L + e) * 2, t, t * 0.35);
    ctx.fillStyle = art.lin(ctx, 0, -t, 0, 0, ['#5a3a1e', '#8c5f36', '#6b4526']);
    ctx.fill();
    ctx.strokeStyle = '#2c1a0c'; ctx.lineWidth = Math.max(1.2, s * 0.035); ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(30, 16, 6, 0.55)'; ctx.lineWidth = Math.max(1.2, s * 0.03);
    for (let i = -7; i <= 7; i++) { const x = (i / 7.5) * L; ctx.beginPath(); ctx.moveTo(x - t * 0.45, -t); ctx.lineTo(x + t * 0.35, 0); ctx.stroke(); }
    ctx.restore();
    // 表（光を返す）: 銀色のガラス
    box(ctx, -L - e, -f / 2, (L + e) * 2, f, f / 2);
    ctx.fillStyle = art.lin(ctx, 0, -f / 2, 0, f / 2, ['#8fb0de', '#cfe2ff', '#ffffff']);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    [[-0.78, 0.3], [-0.36, 0.1], [0.4, 0.42]].forEach(function (q) { box(ctx, q[0] * L, -f * 0.22, q[1] * L, f * 0.44, f * 0.22); ctx.fill(); });
    // 支点
    const r = Math.max(s * 0.1, 4);
    art.disc(ctx, 0, 0, r * 1.18, '#5a3c14');
    art.disc(ctx, 0, 0, r, '#d9ab58');
    art.disc(ctx, -r * 0.25, -r * 0.3, r * 0.35, '#fff0c0');
  }

  // 鏡のつまみ
  function knob(ctx, x, y, r, held) {
    art.disc(ctx, x, y + r * 0.16, r * 1.1, 'rgba(0, 0, 0, 0.35)');
    art.disc(ctx, x, y, r + 1.5, '#2a2f3a');
    art.disc(ctx, x, y, r - 1, art.rad(ctx, x - r * 0.35, y - r * 0.4, 0, r * 1.5, held ? ['#fff6cc', '#ffcf45', '#e59a12'] : ['#ffffff', '#f2f4fa', '#a9b4cc']));
  }

  // ---- 題名の画面 ----

  const BRIGHT = [['#d9b8ff', '#a678ee', '#6a3fc0', '#f6ecff'], ['#a9dcff', '#62a8ee', '#3463bb', '#eefaff'], ['#ffc4e2', '#ee7fba', '#a83f88', '#fff0f8']];
  const WALL = [[96, 78, 150], [84, 66, 136], [108, 90, 160]];
  const LEDGE = [128, 108, 176]; // 地面のふちの岩（明るい所は laser-cave.js の上限で止まり、灰色がかる）

  // 題名の洞窟（動かない所）。p: ランタン・鏡・巣の場所 { L0, M, T, s }
  function titleCave(ctx, w, h, p) {
    const m = Math.min(w, h), rnd = art.rng(5), back = [22, 14, 48], s = p.s;
    ctx.fillStyle = art.lin(ctx, 0, 0, 0, h, ['#2a1d5c', '#5b3f9a', '#38256e']);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = art.rad(ctx, w / 2, h * 0.4, 0, Math.max(w, h) * 0.46, ['rgba(255, 206, 150, 0.55)', 'rgba(214, 130, 190, 0.28)', 'rgba(120, 80, 200, 0)']);
    ctx.fillRect(0, 0, w, h);
    // まわりの岩のかべ。まんなかの明るい口に近い岩ほど、明るい
    const list = [], step = m * 0.095;
    for (let y = -step; y < h + step; y += step) for (let x = -step; x < w + step; x += step * 1.05) {
      const px = x + (rnd() - 0.5) * step * 0.6, py = y + (rnd() - 0.5) * step * 0.6;
      const d = Math.pow(Math.pow(Math.abs(px - w / 2) / (w * 0.43), 3) + Math.pow(Math.abs(py - h * 0.42) / (h * 0.42), 3), 1 / 3);
      if (d > 1 && py < p.L0.y + s * 0.6 + step) list.push([d, px, py]); // 地面の下にかくれる岩は、かかない
    }
    list.sort(function (a, b) { return b[0] - a[0]; });
    list.forEach(function (q) { cave.boulder(ctx, q[1], q[2], step * (0.72 + rnd() * 0.3), rnd, WALL[Math.floor(rnd() * 3)], back, Math.min(0.8, 0.3 + (q[0] - 1) * 1.6)); });
    // 天井のつらら石
    [0.35, 0].forEach(function (dark, layer) {
      for (let x = m * 0.01; x < w; x += m * (0.07 + rnd() * 0.07)) {
        const side = Math.abs(x / w - 0.5) * 2, len = m * (0.06 + rnd() * 0.1) * (0.3 + side * 1.2) * (layer ? 0.8 : 1.4);
        cave.spike(ctx, x, 0, len * 0.2 + m * 0.012, len, false, WALL[Math.floor(rnd() * 3)], back, dark);
      }
    });
    // 地面: 左右の岩だなが高く、まんなかの谷に鏡がある（光の通り道には、かからない）
    const g = [[-10, p.L0.y + s * 0.3], [p.L0.x - s * 1.5, p.L0.y + s * 0.62], [p.L0.x + s * 0.55, p.L0.y + s * 0.62], [p.L0.x + s * 1.05, p.M.y + s * 0.2], [p.M.x, p.M.y + s * 0.38], [p.T.x - s * 1.05, p.M.y + s * 0.2], [p.T.x - s * 0.62, p.T.y + s * 0.66], [p.T.x + s * 1.5, p.T.y + s * 0.66], [w + 10, p.T.y + s * 0.3], [w + 10, h + 10], [-10, h + 10]];
    ctx.beginPath(); g.forEach(function (q) { ctx.lineTo(q[0], q[1]); }); ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = art.lin(ctx, 0, p.L0.y, 0, h, ['#6a51a6', '#432f7c', '#241748']);
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let y = p.L0.y + s * 1.1; y < h + m * 0.1; y += m * 0.1) for (let x = rnd() * m * 0.1 - m * 0.05; x < w + m * 0.1; x += m * (0.115 + rnd() * 0.07)) {
      cave.boulder(ctx, x, y, m * (0.076 + rnd() * 0.035), rnd, WALL[Math.floor(rnd() * 3)], back, Math.min(0.85, 0.12 + (y - p.L0.y) / (h - p.L0.y) * 0.75));
    }
    ctx.restore();
    // 地面のふちの岩（上の面が、口の光で明るい）
    for (let i = 0; i < 8; i++) {
      const a = g[i], b = g[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), R0 = s * 0.42, n = Math.max(1, Math.round(L / (R0 * 1.25)));
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n, R = R0 * (0.9 + rnd() * 0.25);
        cave.boulder(ctx, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + R * 0.9, R, rnd, LEDGE, back, 0.05);
      }
    }
    // 水晶
    const put = function (x, y, u, c) {
      art.disc(ctx, x, y - u * 0.4, u * 1.7, art.rad(ctx, x, y - u * 0.4, 0, u * 1.7, ['rgba(190, 150, 255, 0.5)', 'rgba(170, 130, 255, 0)']));
      ctx.save(); ctx.translate(x, y); cave.crystals(ctx, u, rnd, 0, BRIGHT[c]); ctx.restore();
    };
    put(m * 0.2, h + m * 0.01, m * 0.13, 1); put(w - m * 0.2, h + m * 0.01, m * 0.12, 2);
    put(m * 0.085, h + m * 0.015, m * 0.24, 0); put(w - m * 0.08, h + m * 0.015, m * 0.22, 0);
  }

  Euclid.laserArt = { lantern: lantern, mirror: mirror, knob: knob, titleCave: titleCave };
})(typeof self !== 'undefined' ? self : this);
