// エンディング「はたの船出」の景色（港・夕方の海・夜の海・夜明けの、空と海と陸）と、波・雲・見送る島。船と灯台と石像は ending-art.js。
//
// 決まり（くずさないこと）:
//   - 見送る島は、タイトル画面と同じ絵（鏡の島は、左右が同じ）。水に映る島は、同じ大きさで上下に返す
//   - 遠ざかる島は、近くの形のまま縮める（形を描き分けない）
//   - 波・板・波うちぎわの線は、長さも間もばらばらにする（同じ間かくにすると、目もりに見える）
//   - 「大きな帆」の布のもようは、景色に描かない。月は描かない（夜の月をじいさんの顔にする案は、選ばなかった）
//   - 島が見送る場面の景色に、石像の説明になる物を足さない
// 動かない絵は、画面の大きさごとに1まいずつ描きためる（open）。帆を上げるのを待つあいだに prepare で先に描いておき、場面の始まりで止まらないようにする。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;
  const data = Euclid.endingData;
  const put = Euclid.endingArt.put;

  const TAU = Math.PI * 2;
  const DUSK_LIGHT = '#e89a78', DAWN_LIGHT = '#ffd0a0'; // 石像にかかる、夕方と朝の光

  function poly(c, pts) { c.beginPath(); pts.forEach(function (p) { c.lineTo(p[0], p[1]); }); c.closePath(); }

  // 海の、動かない小さな波（遠いほど短く、間がつまる）
  function ripples(c, w, y0, h, n, seed, rgb, a) {
    const q = art.rng(seed);
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const d = q(), x = q() * w, y = y0 + 4 + d * d * (h - y0), l = (5 + q() * 24) * (0.3 + d);
      c.strokeStyle = 'rgba(' + rgb + ', ' + (a * (0.4 + q() * 0.6)).toFixed(3) + ')';
      c.lineWidth = 0.8 + d * 1.5;
      c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x, y - 1.5 - 3 * d, x + l, y); c.stroke();
    }
  }
  // 海の、大きなうねりの明るさ
  function swell(c, w, y0, h, seed, light, dark) {
    const q = art.rng(seed);
    for (let i = 0; i < 26; i++) {
      const d = q(), x = q() * w, y = y0 + d * (h - y0), r = Math.min(w, h) * (0.06 + 0.2 * d);
      c.save(); c.translate(x, y); c.scale(1, 0.16);
      art.disc(c, 0, 0, r, art.rad(c, 0, 0, 0, r, [i % 2 ? light : dark, 'rgba(120, 160, 200, 0)']));
      c.restore();
    }
  }
  function skySea(c, w, h, hz, sky, sea) {
    c.fillStyle = art.lin(c, 0, 0, 0, hz, sky); c.fillRect(0, 0, w, hz + 1);
    c.fillStyle = art.lin(c, 0, hz, 0, h, sea); c.fillRect(0, hz, w, h - hz);
  }

  // ---- 港 ----

  function portBack(c, w, h) {
    const hz = h * 0.56, m = Math.min(w, h);
    skySea(c, w, h, hz, ['#3ba6e6', '#7ccbf3', '#c3e9f8', '#fdf4d8'], [[0, '#a4e4ea'], [0.12, '#5cc6e0'], [0.5, '#2e9fd3'], [1, '#1b78b8']]);
    c.fillStyle = art.rad(c, w * 0.86, 0, 0, Math.max(w, h) * 0.6, ['rgba(255, 253, 226, 0.75)', 'rgba(255, 250, 220, 0.22)', 'rgba(255, 250, 220, 0)']); c.fillRect(0, 0, w, hz);
    const q = art.rng(3);
    for (let i = 0; i < 8; i++) art.cloud(c, w * (i / 7 + (q() - 0.5) * 0.08), hz + 2, m * (0.018 + q() * 0.02), 0.6);
    Euclid.shadowArt.farIsle(c, w * 0.76, hz + 1, m * 0.42, m * 0.075, '#8cc3cd', 1);
    Euclid.shadowArt.farIsle(c, w * 0.3, hz + 1, m * 0.24, m * 0.04, '#a9d5da', 1);
    c.fillStyle = 'rgba(255, 255, 255, 0.6)'; c.fillRect(0, hz, w, 1.5);
    swell(c, w, hz, h, 6, 'rgba(170, 240, 245, 0.2)', 'rgba(10, 70, 140, 0.16)');
    ripples(c, w, hz, h, 60, 5, '255, 255, 255', 0.42);
  }

  // 浜と、さんばしと、手前の葉
  function portFront(c, w, h) {
    const hz = h * 0.56, m = Math.min(w, h), q = art.rng(24);
    const coast = function () { c.beginPath(); c.moveTo(-60, hz - 12); c.lineTo(0, hz - 10); c.quadraticCurveTo(w * 0.16, hz + 10, w * 0.2, h * 0.78); c.quadraticCurveTo(w * 0.2, h * 0.95, w * 0.14, h); c.lineTo(w * 0.13, h + 60); c.lineTo(-60, h + 60); c.closePath(); };
    c.lineJoin = 'round';
    c.save(); c.beginPath(); c.rect(0, hz, w, h); c.clip(); // 浅瀬と、よせる波（水平線より下だけ）
    coast();
    [[0.13, 'rgba(120, 226, 224, 0.22)'], [0.085, 'rgba(150, 236, 228, 0.3)'], [0.045, 'rgba(196, 248, 238, 0.45)'], [0.02, 'rgba(255, 255, 255, 0.95)']].forEach(function (k) { c.lineWidth = m * k[0]; c.strokeStyle = k[1]; c.stroke(); });
    c.restore();
    coast();
    c.fillStyle = art.lin(c, 0, hz, 0, h, ['#fdeebc', '#f8dfa2', '#eac684']); c.fill();
    c.save(); c.clip();
    c.lineWidth = m * 0.036; c.strokeStyle = 'rgba(176, 124, 62, 0.22)'; c.stroke(); // ぬれた砂
    for (let i = 0; i < 12; i++) { const x = q() * w * 0.17, y = hz + h * 0.06 + q() * (h - hz), l = m * (0.02 + q() * 0.05); c.lineWidth = 1.5 + q() * 2; c.strokeStyle = i % 2 ? 'rgba(255, 252, 230, 0.6)' : 'rgba(186, 134, 64, 0.2)'; c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x, y - l * 0.16, x + l, y + l * 0.05); c.stroke(); }
    for (let i = 0; i < 150; i++) art.disc(c, q() * w * 0.2, hz + q() * (h - hz), 0.6 + q() * 1.2, i % 2 ? 'rgba(255, 255, 255, 0.55)' : 'rgba(150, 100, 45, 0.28)');
    // 草の丘
    c.beginPath(); c.moveTo(-60, hz - 40); c.lineTo(-4, hz - 12); c.bezierCurveTo(w * 0.07, hz - h * 0.004, w * 0.115, hz + h * 0.045, w * 0.1, hz + h * 0.075); c.bezierCurveTo(w * 0.09, hz + h * 0.1, w * 0.03, hz + h * 0.09, -4, hz + h * 0.12); c.lineTo(-60, hz + h * 0.2); c.closePath();
    c.fillStyle = art.lin(c, 0, hz - h * 0.02, 0, hz + h * 0.11, ['#9ad873', '#62b65c', '#3f9a55']); c.fill();
    c.restore();
    const plant = function (x, y, f) { c.save(); c.translate(x, y); f(); c.restore(); };
    art.oval(c, w * 0.032, hz + h * 0.024, m * 0.036, m * 0.009, 'rgba(30, 80, 40, 0.3)');
    plant(w * 0.022, hz + h * 0.022, function () { art.palm(c, Math.min(h * 0.23, w * 0.22), -0.1, 0); });
    art.oval(c, w * 0.085, hz + h * 0.053, m * 0.05, m * 0.012, 'rgba(30, 80, 40, 0.3)');
    plant(w * 0.07, hz + h * 0.05, function () { art.palm(c, Math.min(h * 0.36, w * 0.34), 0.22, 0); });
    [[0.035, 0.072, 0.034, '#4f9e4a'], [0.096, 0.058, 0.026, '#4f9e4a'], [0.012, 0.1, 0.03, '#3f9550']].forEach(function (t) { plant(w * t[0], hz + h * t[1], function () { art.tuft(c, m * t[2], t[3]); }); });
    [[0.052, 0.068, 0.011, '#ff9db0'], [0.02, 0.082, 0.01, '#ffffff'], [0.088, 0.07, 0.009, '#ffd35a']].forEach(function (t) { plant(w * t[0], hz + h * t[1], function () { art.flower(c, m * t[2], t[3]); }); });
    plant(w * 0.125, hz + h * 0.135, function () { art.starfish(c, m * 0.017, 0.4); });
    plant(w * 0.05, hz + h * 0.19, function () { art.shell(c, m * 0.017, '#ffc2c8'); });
    // さんばし。板のはばは、ばらばら
    const x0 = w * 0.12, x1 = w * 0.32, y = h * 0.79, t = Math.min(m * 0.027, h * 0.03), post = t * 0.62, leg = Math.min(h * 0.082, m * 0.1);
    art.oval(c, (x0 + x1) / 2 + w * 0.02, y + t + leg * 0.92, w * 0.11, m * 0.014, 'rgba(8, 60, 110, 0.22)');
    [0.2, 0.55, 0.93].forEach(function (k) {
      const x = x0 + (x1 - x0) * k, y1 = y + t + leg;
      c.beginPath(); c.roundRect(x - post / 2, y + t * 0.6, post, y1 - y - t * 0.6, post * 0.2);
      c.fillStyle = art.lin(c, x - post / 2, 0, x + post / 2, 0, ['#a8743f', '#8a5a2b', '#5f3a18']); c.fill();
      c.strokeStyle = '#5b3718'; c.lineWidth = Math.max(1.2, post * 0.12); c.stroke();
      if (k > 0.3) { c.strokeStyle = 'rgba(255, 255, 255, 0.85)'; c.lineWidth = Math.max(1.5, post * 0.16); c.beginPath(); c.ellipse(x, y1, post * 1.05, post * 0.3, 0, 0, TAU); c.stroke(); }
    });
    c.fillStyle = '#6e4423'; c.beginPath(); c.roundRect(x0 - 2, y + t * 0.72, x1 - x0 + 4, t * 0.46, t * 0.12); c.fill();
    for (let x = x0, i = 0; x < x1 - 1; i++) {
      let b = (w * 0.0222) * (0.72 + q() * 0.6);
      if (x1 - x - b < w * 0.012) b = x1 - x;
      c.beginPath(); c.roundRect(x + 0.6, y, b - 1.2, t * 0.84, t * 0.14);
      c.fillStyle = art.lin(c, 0, y, 0, y + t * 0.84, i % 3 === 1 ? ['#e2b27a', '#b27c44'] : ['#d6a266', '#a56f3a']); c.fill();
      c.strokeStyle = '#6e4423'; c.lineWidth = Math.max(1, t * 0.08); c.stroke();
      art.disc(c, x + b / 2 + (q() - 0.5) * b * 0.3, y + t * 0.24, Math.max(0.8, t * 0.06), '#6e4423');
      x += b;
    }
    // 船をつなぐ くい
    const px = x1 - w * 0.012;
    c.beginPath(); c.roundRect(px - post * 0.42, y - t * 1.25, post * 0.84, t * 1.5, post * 0.2); c.fillStyle = art.lin(c, px - post / 2, 0, px + post / 2, 0, ['#c08a4e', '#7d4c22']); c.fill(); c.strokeStyle = '#5b3718'; c.lineWidth = Math.max(1.2, post * 0.1); c.stroke();
    [0.62, 0.42].forEach(function (k) { c.strokeStyle = '#6e4a26'; c.lineWidth = t * 0.24; c.beginPath(); c.moveTo(px - post * 0.5, y - t * k); c.lineTo(px + post * 0.5, y - t * (k + 0.06)); c.stroke(); c.strokeStyle = '#f2e2b8'; c.lineWidth = t * 0.14; c.stroke(); });
    // 手前のすみの葉と花
    const s = m * 0.2;
    c.save(); c.translate(0, h); c.scale(1, -1); art.cornerFronds(c, s, 0); c.restore();
    [[0.2, 0.5, 0.22, '#ff7d92', '#d3204f'], [0.58, 0.36, 0.15, '#ffd05a', '#f07f1e']].forEach(function (f, i) { plant(f[0] * s, h - f[1] * s, function () { art.hibiscus(c, f[2] * s, i, f[3], f[4]); }); });
  }

  // ---- 夕方の海（見送り） ----

  // late: 日がくれたあと
  function shoreBack(c, w, h, late) {
    const hz = h * 0.5, m = Math.min(w, h), q = art.rng(31);
    skySea(c, w, h, hz,
      late ? [[0, '#161f52'], [0.4, '#43438a'], [0.7, '#84659f'], [0.9, '#cf8593'], [1, '#f3b08c']] : [[0, '#5a5cae'], [0.32, '#a96fa8'], [0.6, '#ee8580'], [0.84, '#ffb478'], [1, '#ffe2a2']],
      late ? [[0, '#c78d9a'], [0.16, '#7f6d9f'], [0.5, '#404e8c'], [1, '#1f3264']] : [[0, '#ffd09a'], [0.14, '#e2949a'], [0.45, '#8c79b6'], [1, '#3d5698']]);
    const glow = late ? '255, 190, 150' : '255, 240, 190';
    c.fillStyle = art.rad(c, w * 0.5, hz, 0, Math.max(w * 0.62, h * 0.5), ['rgba(' + glow + ', 0.75)', 'rgba(' + glow + ', 0.2)', 'rgba(' + glow + ', 0)']);
    c.fillRect(0, 0, w, h);
    if (late) for (let i = 0; i < 60; i++) art.disc(c, q() * w, q() * hz * 0.6, 0.5 + q() * 1.1, 'rgba(255, 250, 230, ' + (0.25 + q() * 0.5).toFixed(2) + ')');
    const r = art.rng(8);
    for (let i = 0; i < 12; i++) { const x = r() * w, y = hz * (0.3 + 0.62 * r()), l = m * (0.08 + r() * 0.2); art.oval(c, x, y, l, m * (0.003 + r() * 0.007), late ? 'rgba(232, 150, 170, 0.28)' : 'rgba(255, 214, 176, 0.42)'); }
    c.fillStyle = 'rgba(255, 244, 214, 0.55)'; c.fillRect(0, hz, w, 1.5);
    swell(c, w, hz, h, 9, late ? 'rgba(240, 170, 180, 0.13)' : 'rgba(255, 214, 176, 0.2)', 'rgba(40, 30, 110, 0.16)');
    ripples(c, w, hz, h, 60, 9, '255, 236, 216', late ? 0.26 : 0.4);
  }

  // 夕やけ雲。ゆっくり流れる。dusk: 0 夕方 〜 1 日がくれた
  const CLOUDS = [[0.12, 0.27, 1.25], [0.8, 0.22, 1.5], [0.45, 0.42, 0.9], [0.98, 0.52, 0.8], [0.3, 0.64, 0.6]]; // x, y（水平線までの割合）, 大きさ
  function clouds(ctx, w, h, hz, now, dusk) {
    const u = Math.min(w, h) * 0.037;
    CLOUDS.forEach(function (k, i) {
      const r = u * k[2], x = ((k[0] + 0.15 + now * 0.0035) % 1.3 - 0.15) * w, y = Math.max(k[1] * hz, r * 2.6 + 10);
      [[0.62, (1 - dusk) * 0.88], [1, dusk * 0.62]].forEach(function (t) {
        if (t[1] <= 0.01) return;
        ctx.save(); ctx.translate(x, y); ctx.globalAlpha = t[1];
        put(ctx, 'cloud' + i + '/' + t[0], r, [-2.6, -2.6, 5.2, 2.8], function (g, z) { Euclid.shadowArt.tintedCloud(g, 0, 0, z, t[0], 1); });
        ctx.restore();
      });
    });
  }

  // 見送る島（水ぎわのまんなかが原点）。light: まわりの光の色（かけ合わせる）
  const LIGHT = { dusk: ['#ffe9d2', '#ffd8bd', '#f0bcb4'], dawn: ['#fff0da', '#fbe0cc', '#e6c6c4'] };
  function island(ctx, i, s, light) {
    const box = [-1.3, -1.12, 2.6, 1.14];
    put(ctx, 'isle' + light + i, s, box, function (g, k) {
      g.drawImage(Euclid.shootArt.nightSheet(box[2] * k, box[3] * k, 1, function (c) { c.translate(-box[0] * k, -box[1] * k); Euclid.titleScreenArt.island(c, i, k); }, LIGHT[light]), box[0] * k, box[1] * k);
    });
  }
  // 島の水ぎわの、白い波
  function islandFoam(ctx, x, y, s, i, now) {
    ctx.lineCap = 'round';
    [[1.17, 0.75, 0.022], [1.25, 0.35, 0.012]].forEach(function (f, k) {
      const b = 1 + 0.02 * Math.sin(now * 1.3 + i + k);
      ctx.strokeStyle = 'rgba(255, 248, 235, ' + f[1] + ')';
      ctx.lineWidth = Math.max(1, s * f[2]);
      ctx.beginPath(); ctx.ellipse(x, y - s * 0.015, s * f[0] * b, s * (k ? 0.075 : 0.04) * b, 0, 0.04, Math.PI - 0.04); ctx.stroke();
    });
  }

  // ---- 夜の海（花火） ----

  function nightBack(c, w, h) {
    const hz = h * 0.6, q = art.rng(11);
    skySea(c, w, h, hz, [[0, '#080f33'], [0.45, '#15265c'], [0.8, '#2a4783'], [1, '#476ba3']], [[0, '#3a619a'], [0.12, '#264a80'], [0.5, '#163461'], [1, '#0b1d40']]);
    c.save(); c.beginPath(); c.rect(0, 0, w, hz); c.clip();
    for (let i = 0; i < 30; i++) { // 天の川
      const u = i / 29, x = (-0.05 + 1.1 * u) * w, y = hz * (0.8 - 0.74 * u + 0.05 * Math.sin(u * 9)), r = w * 0.09 + h * 0.05;
      art.disc(c, x, y, r, art.rad(c, x, y, 0, r, [i % 3 ? 'rgba(150, 172, 255, 0.10)' : 'rgba(236, 180, 255, 0.10)', 'rgba(170, 180, 255, 0)']));
    }
    for (let i = 0; i < 300; i++) {
      const u = q(), y = i % 2 ? hz * (0.8 - 0.74 * u + (q() - 0.5) * 0.34) : q() * hz * 0.95, r = 0.4 + q() * q() * 1.7;
      art.disc(c, u * w, y, r, ['rgba(255, 248, 220, ', 'rgba(190, 215, 255, ', 'rgba(255, 220, 200, '][i % 3] + (0.3 + q() * 0.6).toFixed(2) + ')');
    }
    c.restore();
    c.fillStyle = 'rgba(170, 206, 255, 0.35)'; c.fillRect(0, hz, w, 1.5);
    swell(c, w, hz, h, 14, 'rgba(120, 180, 250, 0.12)', 'rgba(2, 8, 36, 0.24)');
    ripples(c, w, hz, h, 80, 15, '176, 212, 255', 0.3);
  }

  // 左右の岬。灯台の立つ所と、灯台のあいだ（船が通る所）はあけておく。木は、画面のはしだけ
  const LAND_TOP = 0.32, LAND_LOW = 0.075; // 描く範囲（水平線からの、画面の高さの割合）
  function nightLand(w, h, dpr) {
    const hz = h * 0.6, y0 = hz - h * LAND_TOP, m = Math.min(w, h), N = data.night(w, h), top = N.base;
    return Euclid.shootArt.nightSheet(w, h * (LAND_TOP + LAND_LOW), dpr, function (c) {
      c.translate(0, -y0);
      [[0, 1], [w, -1]].forEach(function (k, i) {
        const q = art.rng(9 + i), end = w * (i ? 0.292 : 0.3);
        c.save(); c.translate(k[0], 0); c.scale(k[1], 1);
        const land = function () {
          c.beginPath(); c.moveTo(-4, hz + h * 0.052); c.lineTo(-4, top - h * (i ? 0.045 : 0.055));
          c.bezierCurveTo(w * 0.05, top - h * 0.055, w * 0.1, top - h * 0.018, w * 0.14, top - h * 0.002);
          c.lineTo(w * 0.248, top + h * 0.002); c.bezierCurveTo(w * 0.268, top + h * 0.008, end - w * 0.012, hz + h * 0.006, end, hz + h * 0.022);
          c.quadraticCurveTo(w * 0.2, hz + h * 0.05, -4, hz + h * 0.052); c.closePath();
        };
        land(); c.strokeStyle = 'rgba(210, 236, 255, 0.55)'; c.lineWidth = m * 0.012; c.stroke();
        c.fillStyle = art.lin(c, 0, top - h * 0.05, 0, hz + h * 0.05, [[0, '#8fd36c'], [0.4, '#4fae5b'], [0.56, '#c9a56c'], [1, '#8e6f4c']]); c.fill();
        c.save(); land(); c.clip();
        for (let n = 0; n < 26; n++) { const x = q() * end, y = hz + h * (0.006 + q() * 0.045), z = m * (0.012 + q() * 0.014); poly(c, [[x, y - z * 0.7], [x + z, y - z * 0.2], [x + z * 0.6, y + z * 0.6], [x - z * 0.8, y + z * 0.5]]); c.fillStyle = q() < 0.5 ? 'rgba(255, 236, 200, 0.38)' : 'rgba(70, 44, 24, 0.36)'; c.fill(); }
        for (let n = 0; n < 16; n++) { const x = q() * w * 0.24, y = top - h * 0.02 + q() * h * 0.03, r = m * (0.02 + q() * 0.03); c.save(); c.translate(x, y); c.scale(1, 0.4); art.disc(c, 0, 0, r, art.rad(c, 0, 0, 0, r, [n % 2 ? 'rgba(180, 236, 140, 0.4)' : 'rgba(20, 80, 60, 0.35)', 'rgba(60, 140, 80, 0)'])); c.restore(); }
        c.restore();
        const u = Math.min(h, w * 0.95);
        (i ? [[0.012, 0.046, 0.13, 0], [0.05, 0.043, 0.085, 1], [0.082, 0.028, 0.1, 4], [0.122, 0.008, 0.055, 2], [0.262, -0.003, 0.03, 1]] : [[0.008, 0.052, 0.095, 1], [0.038, 0.05, 0.135, 4], [0.075, 0.034, 0.08, 0], [0.115, 0.012, 0.06, 2], [0.268, -0.004, 0.035, 0]]).forEach(function (t) {
          c.save(); c.translate(t[0] * w, top - t[1] * h + h * 0.006); if (t[3] === 4) art.palm(c, t[2] * u, 0.16, 0); else art.roundTree(c, t[2] * u, t[3]); c.restore();
        });
        c.restore();
      });
    }, ['#6b84c8', '#6f88c8', '#8096cc'], function (c) { // 灯台の足もとの、あかり
      c.translate(0, -y0);
      N.lights.forEach(function (x) { art.disc(c, x, top, N.tall * 0.45, art.rad(c, x, top, 0, N.tall * 0.45, ['rgba(255, 224, 130, 0.22)', 'rgba(255, 224, 130, 0)'])); });
    });
  }

  // 海にうつる、灯台のあかり（長さも間も、ばらばらの光）
  function lampPath(ctx, x, y0, h, tall, i, now) {
    const q = art.rng(3 + i);
    ctx.lineCap = 'round';
    for (let k = 0, y = y0; k < 9; k++) {
      const l = tall * (0.16 - k * 0.011) * (0.55 + q() * 0.8), dx = Math.sin(now * 1.3 + k * 1.7) * tall * 0.03 + (q() - 0.5) * tall * 0.09;
      ctx.strokeStyle = 'rgba(255, 232, 150, ' + (0.6 - k * 0.055).toFixed(2) + ')'; ctx.lineWidth = Math.max(1.5, h * 0.0035);
      ctx.beginPath(); ctx.moveTo(x + dx - l, y); ctx.quadraticCurveTo(x + dx, y - 2, x + dx + l, y); ctx.stroke();
      y += h * (0.008 + k * 0.0045 + q() * 0.006);
    }
  }

  // ---- 夜明け ----

  // full: 日がのぼったあと（'gold' なら、金の空と海）
  function dawnBack(c, w, h, full) {
    const hz = h * 0.55, m = Math.min(w, h);
    skySea(c, w, h, hz,
      full === 'gold' ? [[0, '#e8703f'], [0.3, '#f79a3c'], [0.6, '#ffc247'], [0.84, '#ffe07a'], [1, '#fff6c4']] : full ? [[0, '#5fb0ea'], [0.35, '#a8d2ee'], [0.62, '#fbd7c0'], [0.84, '#ffdf9c'], [1, '#fff0b8']] : [[0, '#26407e'], [0.4, '#7b6a9f'], [0.72, '#d98f92'], [1, '#ffb98a']],
      full === 'gold' ? [[0, '#ffeaa0'], [0.14, '#ffcf6a'], [0.34, '#e39a62'], [0.62, '#8d6f94'], [1, '#33507f']] : full ? [[0, '#ffe6ac'], [0.12, '#a8d8d6'], [0.42, '#4fb0d6'], [1, '#1f79b6']] : [[0, '#e2a08c'], [0.14, '#8a7f9f'], [0.5, '#3b6699'], [1, '#17406f']]);
    const g = full ? '255, 244, 190' : '255, 206, 150';
    c.fillStyle = art.rad(c, w * 0.5, hz, 0, Math.max(w, h) * 0.5, ['rgba(' + g + ', 0.9)', 'rgba(' + g + ', 0.26)', 'rgba(' + g + ', 0)']); c.fillRect(0, 0, w, h);
    [[0.06, 0.6, 1.15], [0.93, 0.66, 1.3], [0.24, 0.86, 0.55], [0.74, 0.88, 0.62]].forEach(function (k) { Euclid.shadowArt.tintedCloud(c, k[0] * w, k[1] * hz, m * 0.042 * k[2], full ? 0.5 : 0.95, full ? 0.92 : 0.8); });
    const q = art.rng(17);
    for (let i = 0; i < 9; i++) art.oval(c, q() * w, hz * (0.5 + 0.44 * q()), m * (0.06 + q() * 0.16), m * (0.003 + q() * 0.006), full ? 'rgba(255, 255, 240, 0.5)' : 'rgba(255, 196, 176, 0.4)');
    c.fillStyle = 'rgba(255, 252, 226, 0.7)'; c.fillRect(0, hz, w, 1.5);
    swell(c, w, hz, h, 19, full ? 'rgba(255, 246, 210, 0.2)' : 'rgba(255, 200, 170, 0.16)', 'rgba(10, 60, 130, 0.14)');
    ripples(c, w, hz, h, 60, 3, '255, 255, 245', full ? 0.45 : 0.3);
  }

  // ---- 描きため ----

  // 先に描いておく順。port: 帆を上げるのを待つあいだ、dawn: 花火が終わって、船が見えなくなったあと
  const AHEAD = { port: ['portBack', 'portFront', 'shore', 'isle0', 'isle1', 'isle2', 'clouds', 'shoreLate', 'night', 'nightLand'], dawn: ['dawnEarly', 'dawn'], dawnGold: ['dawnEarly', 'dawnGold'] };

  // 画面の大きさごとの、動かない絵。画面の点と同じ細かさで描く（ちがう細かさの絵を画面いっぱいに写すと、とても重い）。
  // stamp(ctx, 名前, x, y): 写す（無ければ描く）、prepare('port'か'dawn'): まだの絵を1つ描く（描いたら true）、drop(名前の列): もう使わない絵を捨てる、close: 全部捨てる
  function open(w, h, dpr) {
    const full = function (paint, late) { return function () { return art.sheet(w, h, dpr, function (c) { paint(c, w, h, late); }); }; };
    const warm = function (f) { return function () { const c = document.createElement('canvas').getContext('2d'); c.scale(dpr, dpr); f(c); return true; }; }; // put の描きためを作るだけ
    const isle = function (i) { return warm(function (c) { island(c, i, data.shore(w, h, 0).s, 'dusk'); }); };
    const make = {
      portBack: full(portBack), shore: full(shoreBack, false), shoreLate: full(shoreBack, true), night: full(nightBack), dawnEarly: full(dawnBack, false), dawn: full(dawnBack, true), dawnGold: full(dawnBack, 'gold'),
      portFront: function () { return art.sheet(w * 0.42, h, dpr, function (c) { portFront(c, w, h); }); },
      nightLand: function () { return nightLand(w, h, dpr); },
      isle0: isle(0), isle1: isle(1), isle2: isle(2),
      clouds: warm(function (c) { clouds(c, w, h, h * 0.5, 0, 0.5); }),
    };
    const kept = {}, get = function (n) { return kept[n] || (kept[n] = make[n]()); };
    return {
      key: [w, h, dpr].join(),
      stamp: function (ctx, n, x, y) { art.stamp(ctx, get(n), x || 0, y || 0, dpr); },
      prepare: function (when) { const n = AHEAD[when].find(function (k) { return !kept[k]; }); if (n) get(n); return !!n; },
      drop: function (list) { list.forEach(function (n) { art.free(kept[n]); delete kept[n]; }); },
      close: function () { this.drop(Object.keys(kept)); },
    };
  }

  // 動く波（手前ほど大きい）。rgb: 色、a: こさ
  function waves(ctx, w, y0, h, now, n, seed, rgb, a) {
    const q = art.rng(seed);
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const d = q(), x = q() * w + Math.sin(now * 0.8 + i) * 8, y = y0 + (h - y0) * (0.05 + d * 0.93), l = 6 + d * 28;
      ctx.strokeStyle = 'rgba(' + rgb + ', ' + (a * (0.6 + 0.4 * Math.sin(now * 0.9 + i * 2))).toFixed(3) + ')';
      ctx.lineWidth = 1.1 + d * 1.9;
      ctx.beginPath(); ctx.moveTo(x - l, y); ctx.quadraticCurveTo(x - l / 2, y - l * 0.24, x, y); ctx.quadraticCurveTo(x + l / 2, y + l * 0.24, x + l, y); ctx.stroke();
    }
  }

  Euclid.endingScene = {
    open: open, waves: waves, clouds: clouds, island: island, islandFoam: islandFoam, lampPath: lampPath,
    LAND_TOP: LAND_TOP, DUSK_LIGHT: DUSK_LIGHT, DAWN_LIGHT: DAWN_LIGHT,
  };
})(typeof self !== 'undefined' ? self : this);
