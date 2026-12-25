// 「ふたつの灯台」の絵: 夜の入り江、灯台、船、小船、うき、岩、ロープ、港、光の扇、通った道、つまみ、しるしの札、題名の景色。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 海の上には、飾りを置かない（岩・うき・小船と まちがえる物、輪や道に見える線をかかない）。飾りは、岸の上だけに置く
//   - 海に、2つの灯台のまんなかを示す物をかかない（月あかりは、右によせる）
//   - 波や、浅瀬のふちの白い波は、長さも間もばらばらにする（同じ間かくにすると、遠さをはかる目もりになる）
//   - 灯台の大きさ・根もとの点・岩の大きさは、受け取ったまま描く（はかる所と、当たる所が、絵とずれないように）
//   - ともっていない灯台の窓は、暗くする（ともったかどうかが、絵だけで分かるように）
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif';
  const OUTLINE = '#2f2118';
  const NIGHT = ['#6f86c4', '#7d95cc', '#8fa6d6']; // 昼の色に かけ合わせる、夜の色（上から下へ）

  // ---- 描きため ----

  // 小さな絵を1回だけ描いて、使い回す。大きさ（u）か画面の細かさが変わったら、描き直す。
  // 岩は問題ごとにちがうので、KEEP まいをこえたら、いちど捨てる
  const KEEP = 120;
  let store = {}, storeKey = '', stored = 0;
  function sprite(dpr, u, name, w, h, paint) {
    const key = dpr + '/' + u;
    if (key !== storeKey || stored >= KEEP) { store = {}; storeKey = key; stored = 0; }
    if (!store[name]) { store[name] = art.sheet(w, h, dpr, paint); stored++; }
    return store[name];
  }
  // 昼の色で描いてから、夜の色にする。after: そのあとに、上へ重ねる物（あかりなど、暗くしない物）
  function nightSheet(w, h, dpr, paint, stops, after) {
    const day = art.sheet(w, h, dpr, paint);
    return art.sheet(w, h, dpr, function (c) {
      art.stamp(c, day, 0, 0, dpr);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = art.lin(c, 0, 0, 0, h, stops || NIGHT);
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'destination-in';
      art.stamp(c, day, 0, 0, dpr);
      if (after) { c.globalCompositeOperation = 'source-over'; after(c); }
    });
  }
  function glow(ctx, x, y, r, rgb, a) { if (r > 0) art.disc(ctx, x, y, r, art.rad(ctx, x, y, 0, r, ['rgba(' + rgb + ',' + a + ')', 'rgba(' + rgb + ',' + a * 0.35 + ')', 'rgba(' + rgb + ',0)'])); }
  function poly(c, pts) { c.beginPath(); pts.forEach(function (p) { c.lineTo(p[0], p[1]); }); c.closePath(); }

  // ---- 遊ぶ所の、海と陸 ----

  // 小屋（根もとのまんなかが原点、はばは s）。窓のあかりは、夜の色にしたあとで hutLight が足す
  function hut(c, s) {
    art.oval(c, s * 0.08, 0, s * 0.66, s * 0.14, 'rgba(20, 40, 30, 0.35)');
    c.fillStyle = art.lin(c, -s * 0.42, 0, s * 0.42, 0, ['#e2b27a', '#b9814a']);
    c.fillRect(-s * 0.42, -s * 0.5, s * 0.84, s * 0.5);
    c.fillStyle = '#6b4322'; c.fillRect(s * 0.1, -s * 0.36, s * 0.2, s * 0.36);
    c.beginPath(); c.moveTo(-s * 0.62, -s * 0.42); c.quadraticCurveTo(-s * 0.2, -s * 0.66, 0, -s * 1.02); c.quadraticCurveTo(s * 0.2, -s * 0.66, s * 0.62, -s * 0.42); c.quadraticCurveTo(0, -s * 0.32, -s * 0.62, -s * 0.42); c.closePath();
    c.fillStyle = art.lin(c, 0, -s, 0, -s * 0.35, ['#f0cf86', '#b98a45']); c.fill();
    c.strokeStyle = 'rgba(110, 70, 20, 0.45)'; c.lineWidth = Math.max(0.8, s * 0.025);
    [-0.4, -0.14, 0.17, 0.42].forEach(function (k) { c.beginPath(); c.moveTo(k * s * 0.12, -s * 0.92); c.quadraticCurveTo(k * s * 0.6, -s * 0.62, k * s * 1.2, -s * 0.4); c.stroke(); });
  }
  function hutLight(c, s) {
    glow(c, -s * 0.18, -s * 0.25, s * 0.75, '255, 190, 90', 0.5);
    c.fillStyle = '#ffd98a'; c.fillRect(-s * 0.28, -s * 0.35, s * 0.2, s * 0.17);
    c.strokeStyle = '#6b4322'; c.lineWidth = Math.max(0.8, s * 0.03); c.strokeRect(-s * 0.28, -s * 0.35, s * 0.2, s * 0.17);
  }

  // 浅瀬の岩（まんなかが x, y、大きさ r）。白い波がかかる
  function reefRock(c, x, y, r, q) {
    c.strokeStyle = 'rgba(235, 248, 255, 0.5)'; c.lineWidth = Math.max(1, r * 0.16); c.lineCap = 'round';
    art.oval(c, x, y + r * 0.2, r * 1.4, r * 0.74, 'rgba(220, 242, 250, 0.3)');
    c.beginPath(); c.ellipse(x, y + r * 0.2, r * 1.3, r * 0.68, 0, 0.3 + q(), 2.6 + q()); c.stroke();
    const pts = [];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, z = r * (0.78 + 0.3 * q()); pts.push([x + Math.cos(a) * z, y + Math.sin(a) * z * 0.78]); }
    poly(c, pts); c.fillStyle = art.lin(c, x, y - r, x, y + r, ['#8b98ab', '#4d5a70', '#333e52']); c.fill();
    poly(c, pts.map(function (p) { return [x + (p[0] - x) * 0.5 - r * 0.14, y + (p[1] - y) * 0.45 - r * 0.24]; })); c.fillStyle = 'rgba(205, 220, 240, 0.4)'; c.fill();
  }

  // 海と陸（描きためて、1まいにする）。G: { u, X0, shore, half: 灯台のまんなかからの遠さ, coastY, mouth }（歩の座標。shoot.js の geom と同じ）
  function place(w, h, dpr, G) {
    const u = G.u, X = function (x) { return G.X0 + x * u; }, Y = function (y) { return G.shore + y * u; };
    const xl = -G.X0 / u - 1, xr = (w - G.X0) / u + 1;
    const edge = function (x) { return G.mouth + 0.06 * Math.sin(x * 2.3) + 0.04 * Math.sin(x * 1.31 + 1.1) + 0.02 * Math.sin(x * 4.7); }; // ゆれの間が、そろわないように
    const free = function (x, y) { return Math.abs(Math.abs(x) - G.half) > 1.05 || y < -2.75; }; // 灯台のまわりを、あけておく
    const coast = function (c, dy) {
      c.beginPath(); c.moveTo(-6, -6);
      for (let sx = -6; sx <= w + 6; sx += 4) c.lineTo(sx, Y(G.coastY((sx - G.X0) / u) + dy));
      c.lineTo(w + 6, -6); c.closePath();
    };
    const side = xr - 1 > G.half + 4.5 ? -(G.half + 3.7) : null; // 小屋を置く所（せまい画面では、無し）
    const land = nightSheet(w, Math.max(1, Y(0.9)), dpr, function (c) {
      const q = art.rng(31);
      coast(c, 0); c.fillStyle = art.lin(c, 0, Y(-2.2), 0, Y(0.5), ['#f0d79c', '#fff0c4', '#e9c88a']); c.fill();
      c.save(); c.clip();
      for (let i = 0; i < 160; i++) { const x = xl + q() * (xr - xl); art.disc(c, X(x), Y(G.coastY(x) - q() * 0.35), 0.6 + q() * 1.1, q() < 0.5 ? 'rgba(150, 100, 45, 0.35)' : 'rgba(255, 255, 255, 0.6)'); }
      c.restore();
      coast(c, -0.13); c.fillStyle = 'rgba(120, 90, 40, 0.28)'; c.fill();
      coast(c, -0.2); c.fillStyle = art.lin(c, 0, 0, 0, Y(0.4), ['#3f9a5c', '#58b268', '#83cb74']); c.fill();
      c.save(); c.clip();
      for (let i = 0; i < 26; i++) { const x = X(xl + q() * (xr - xl)), y = q() * Y(0), r = (0.7 + q() * 1.3) * u; c.save(); c.translate(x, y); c.scale(1, 0.55); art.disc(c, 0, 0, r, art.rad(c, 0, 0, 0, r, [q() < 0.6 ? 'rgba(170, 230, 130, 0.35)' : 'rgba(20, 80, 60, 0.35)', 'rgba(60, 140, 80, 0)'])); c.restore(); }
      c.restore();
      const things = [];
      for (let i = 0; i < Math.round((w / u) * 3.4); i++) {
        const x = xl + q() * (xr - xl), top = G.coastY(x), y = Math.min(-0.25, top - 0.55) - q() * (G.shore / u + top);
        if (y > top - 0.5 || !free(x, y) || (side !== null && Math.abs(x - side) < 1.5 && y > -2.2)) continue;
        things.push([x, y, q()]);
      }
      things.sort(function (a, b) { return a[1] - b[1]; }).forEach(function (t) {
        const s = u * (0.85 + t[2] * 0.5), kind = (t[2] * 97) % 1;
        c.save(); c.translate(X(t[0]), Y(t[1]));
        if (kind < 0.2) art.palm(c, s * 1.25, (kind - 0.1) * 3, 0); else if (kind < 0.5) art.pointTree(c, s * 1.1, Math.floor(kind * 30) % 2); else art.roundTree(c, s, Math.floor(kind * 30) % 3);
        c.restore();
      });
      if (side !== null) { c.save(); c.translate(X(side), Y(G.coastY(side) - 0.75)); hut(c, u * 0.95); c.restore(); }
      for (let i = 0; i < Math.round((w / u) * 1.6); i++) { // 草と花（岸の近く。灯台の根もとは、あける）
        const x = xl + q() * (xr - xl), y = G.coastY(x) - 0.42 - q() * 0.25;
        if (Math.abs(Math.abs(x) - G.half) < 0.62) continue;
        c.save(); c.translate(X(x), Y(y));
        if (q() < 0.45) art.flower(c, u * 0.055, ['#ffd0de', '#fff4d8', '#ffc67a'][i % 3]); else art.tuft(c, u * 0.17, '#2f8a4e');
        c.restore();
      }
    }, ['#5a70b4', '#7a92cc', '#a3b6e2']);
    return art.sheet(w, h, dpr, function (c) {
      const q = art.rng(17), span = Math.max(1, h - G.shore);
      c.fillStyle = art.lin(c, 0, G.shore, 0, h, ['#2b6d9c', '#1f5485', '#183f6e', '#122e57']);
      c.fillRect(0, 0, w, h);
      // 月あかり（右から）と、うねり
      c.fillStyle = art.rad(c, w * 0.92, Y(0.6), 0, Math.max(w, h) * 0.75, ['rgba(150, 214, 255, 0.26)', 'rgba(130, 196, 250, 0.08)', 'rgba(120, 190, 250, 0)']);
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 34; i++) {
        const x = q() * w, y = Y(G.mouth) + q() * span, r = (1.2 + q() * 2.4) * u;
        c.save(); c.translate(x, y); c.rotate((q() - 0.5) * 0.3); c.scale(1, 0.2);
        art.disc(c, 0, 0, r, art.rad(c, 0, 0, 0, r, [q() < 0.5 ? 'rgba(130, 200, 240, 0.13)' : 'rgba(6, 20, 54, 0.17)', 'rgba(60, 120, 180, 0)']));
        c.restore();
      }
      c.lineCap = 'round';
      for (let i = 0; i < Math.round((w * span) / 6500); i++) {
        const x = q() * w, y = Y(G.mouth + 0.4) + q() * span, l = 5 + q() * 17, a = 0.1 + q() * 0.16;
        c.strokeStyle = 'rgba(176, 220, 250, ' + a.toFixed(3) + ')'; c.lineWidth = 1 + q() * 1.1;
        c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x - l * 0.4, y - 3 - q() * 2, x, y); if (q() < 0.5) c.quadraticCurveTo(x + l * 0.5, y + 3, x + l, y - 1); c.stroke();
      }
      // 岸ぞいの浅瀬
      const shallow = function (dy) { c.beginPath(); for (let x = xl; x <= xr; x += 0.1) c.lineTo(X(x), Y(edge(x) + dy)); c.lineTo(X(xr), Y(-4)); c.lineTo(X(xl), Y(-4)); c.closePath(); };
      [0.42, 0.28, 0.14].forEach(function (d) { shallow(d); c.fillStyle = 'rgba(80, 176, 200, 0.13)'; c.fill(); });
      shallow(0); c.fillStyle = art.lin(c, 0, Y(-2), 0, Y(G.mouth), ['#57b3b4', '#4099ad', '#2f7ea2']); c.fill();
      c.save(); c.clip();
      for (let i = 0; i < 46; i++) { const x = X(xl + q() * (xr - xl)), y = Y(-2.2 + q() * 2.7); c.save(); c.translate(x, y); c.rotate((q() - 0.5) * 0.8); c.scale(1, 0.45); const r = (0.3 + q() * 0.6) * u; art.disc(c, 0, 0, r, art.rad(c, 0, 0, 0, r, ['rgba(255, 236, 184, 0.26)', 'rgba(255, 236, 184, 0)'])); c.restore(); }
      c.restore();
      coast(c, 0.2); c.fillStyle = 'rgba(190, 240, 232, 0.28)'; c.fill();
      coast(c, 0.07); c.fillStyle = 'rgba(238, 252, 255, 0.72)'; c.fill();
      // 岩: 入り江と、外がわの波うちぎわ
      const rocks = [];
      for (let i = 0; i < 10; i++) { const x = (q() * 2 - 1) * (G.half - 0.9), top = G.coastY(x) + 0.4; rocks.push([x, top + q() * (G.mouth - 0.25 - top), 0.15 + q() * 0.13]); }
      for (let i = 0; i < 15; i++) { const x = (q() < 0.5 ? -1 : 1) * (G.half + 1 + q() * Math.max(1, Math.min(-xl, xr) - G.half - 1.5)); rocks.push([x, G.coastY(x) + 0.35 + q() * (G.mouth - 0.55 - G.coastY(x)), 0.11 + q() * 0.1]); }
      rocks.filter(function (r) { return r[1] < G.mouth - 0.1; }).sort(function (a, b) { return a[1] - b[1]; }).forEach(function (r) { reefRock(c, X(r[0]), Y(r[1]), r[2] * u, q); });
      // 浅瀬のふちの、くだける波（船は、ここより岸へ入れない）
      c.beginPath(); for (let x = xl; x < xr; x += 0.1) c.lineTo(X(x), Y(edge(x) - 0.02)); c.strokeStyle = 'rgba(226, 246, 255, 0.42)'; c.lineWidth = 2.2; c.stroke();
      [[0, 'rgba(240, 250, 255, 0.86)', 3.2], [-0.11, 'rgba(225, 244, 252, 0.42)', 2]].forEach(function (k) {
        c.strokeStyle = k[1];
        for (let x = xl; x < xr;) {
          const l = 0.22 + q() * 0.75;
          c.lineWidth = k[2] * (0.7 + q() * 0.6);
          c.beginPath();
          for (let t = 0; t <= 1.001; t += 0.2) c.lineTo(X(x + l * t), Y(edge(x + l * t) + k[0] - 0.05 * Math.sin(Math.PI * t)));
          c.stroke();
          x += l + 0.08 + q() * 0.22;
        }
      });
      art.stamp(c, land, 0, 0, dpr);
      if (side !== null) { c.save(); c.translate(X(side), Y(G.coastY(side) - 0.75)); hutLight(c, u * 0.95); c.restore(); }
      // 画面の上を、少し暗く（札と、しるしが読みやすいように）
      c.fillStyle = art.lin(c, 0, 0, 0, Math.max(1, Y(-1)), ['rgba(8, 18, 52, 0.42)', 'rgba(8, 18, 52, 0)']);
      c.fillRect(0, 0, w, Math.max(1, Y(-1)));
    });
  }

  // 水面の、月のきらめき（毎コマ）
  function shine(ctx, w, h, top, now) { ctx.save(); ctx.globalAlpha = 0.6; art.glints(ctx, [0, top, w, h], 16, now * 0.7, 21, 4.5); ctx.restore(); }

  // ---- 灯台 ----

  // 塔（根もとが原点、塔の高さ hgt、下と上のはばの半分 wb, wt）。lit: ともっている
  function tower(c, hgt, wb, wt, lit) {
    const top = -hgt, lw = Math.max(1.4, hgt * 0.022);
    const at = function (y) { return wb + (wt - wb) * (-y / hgt); }; // 高さ y での、はばの半分
    c.lineJoin = 'round'; c.lineCap = 'round';
    const body = function () { c.beginPath(); c.moveTo(-wb, 0); c.lineTo(-wt, top); c.lineTo(wt, top); c.lineTo(wb, 0); c.quadraticCurveTo(0, wb * 0.34, -wb, 0); c.closePath(); };
    c.save(); body(); c.fillStyle = '#fbf6ea'; c.fill(); c.clip();
    c.fillStyle = '#e04a38';
    for (let k = 0; k < 4; k += 2) { // 赤いしま（丸い塔なので、下へふくらむ）
      const y0 = (-hgt * k) / 4, y1 = (-hgt * (k + 1)) / 4, b = wb * 0.32;
      c.beginPath(); c.moveTo(-wb * 1.1, y1); c.quadraticCurveTo(0, y1 + b, wb * 1.1, y1); c.lineTo(wb * 1.1, y0); c.quadraticCurveTo(0, y0 + b, -wb * 1.1, y0); c.closePath(); c.fill();
    }
    c.fillStyle = art.lin(c, -wb, 0, wb, 0, [[0, 'rgba(20, 30, 90, 0.42)'], [0.3, 'rgba(20, 30, 90, 0.08)'], [0.62, 'rgba(255, 255, 255, 0.28)'], [0.8, 'rgba(255, 255, 255, 0.05)'], [1, 'rgba(20, 30, 90, 0.34)']]);
    c.fillRect(-wb * 1.2, top, wb * 2.4, hgt + wb);
    if (!lit) { c.fillStyle = 'rgba(24, 40, 104, 0.22)'; c.fillRect(-wb * 1.2, top, wb * 2.4, hgt + wb); }
    c.fillStyle = art.lin(c, 0, top, 0, top + hgt * 0.45, lit ? ['rgba(255, 226, 120, 0.6)', 'rgba(255, 226, 120, 0)'] : ['rgba(20, 30, 80, 0.3)', 'rgba(20, 30, 80, 0)']);
    c.fillRect(-wb * 1.2, top, wb * 2.4, hgt * 0.45);
    c.restore();
    c.strokeStyle = OUTLINE; c.lineWidth = lw; body(); c.stroke();
    // 小窓
    const wy = -hgt * 0.62, ww = at(wy) * 0.3;
    c.beginPath(); c.moveTo(-ww, wy + ww * 1.6); c.lineTo(-ww, wy - ww * 0.4); c.arc(0, wy - ww * 0.4, ww, Math.PI, 0); c.lineTo(ww, wy + ww * 1.6); c.closePath();
    c.fillStyle = lit ? '#ffe9a0' : '#33456e'; c.fill(); c.lineWidth = lw * 0.7; c.stroke();
    // 台と手すり
    const rail = wt * 1.55;
    c.lineWidth = lw * 0.7; c.strokeStyle = OUTLINE;
    c.beginPath(); c.moveTo(-rail, top - hgt * 0.085); c.lineTo(rail, top - hgt * 0.085); [-1, -0.45, 0.45, 1].forEach(function (k) { c.moveTo(k * rail, top - hgt * 0.085); c.lineTo(k * rail, top); }); c.stroke();
    // あかりの部屋
    const r0 = top - hgt * 0.015, r1 = top - hgt * 0.205;
    c.beginPath(); c.rect(-wt * 0.85, r1, wt * 1.7, r0 - r1);
    c.fillStyle = lit ? art.lin(c, 0, r1, 0, r0, ['#fffef0', '#ffe98c']) : art.lin(c, -wt, r1, wt, r0, ['#5b7099', '#2f4168']); c.fill(); c.lineWidth = lw * 0.85; c.stroke();
    c.lineWidth = lw * 0.55; c.beginPath(); [-0.28, 0.28].forEach(function (k) { c.moveTo(k * wt, r1); c.lineTo(k * wt, r0); }); c.stroke();
    // 台の板
    c.fillStyle = art.lin(c, -rail, 0, rail, 0, ['#4a4f66', '#9aa3bd', '#3c4058']); c.beginPath(); c.roundRect(-rail * 1.06, top - hgt * 0.022, rail * 2.12, hgt * 0.05, hgt * 0.02); c.fill(); c.lineWidth = lw * 0.7; c.stroke();
    // 屋根
    const rf = top - hgt * 0.355;
    c.beginPath(); c.moveTo(-wt * 1.2, r1); c.quadraticCurveTo(-wt * 0.85, rf + hgt * 0.045, 0, rf); c.quadraticCurveTo(wt * 0.85, rf + hgt * 0.045, wt * 1.2, r1); c.closePath();
    c.fillStyle = art.lin(c, -wt * 1.2, 0, wt * 1.2, 0, ['#9c2c26', '#ee6350', '#a83029']); c.fill(); c.lineWidth = lw * 0.85; c.stroke();
    art.disc(c, 0, rf, hgt * 0.022, '#ffd766');
  }

  // 遊ぶ画面の灯台（根もとの点 x, y が、はかる点）。塔は 1.75 歩、屋根のてっぺんまで 2.37 歩
  function lighthouse(ctx, x, y, u, dpr, lit, now) {
    const lampY = y - 1.97 * u, pulse = lit ? 0.85 + 0.15 * Math.sin(now * 5) : 0;
    const img = sprite(dpr, u, 'tower' + lit, u * 1.5, u * 3, function (c) {
      c.translate(u * 0.75, u * 2.6);
      art.oval(c, u * 0.05, u * 0.05, u * 0.56, u * 0.22, 'rgba(10, 20, 40, 0.35)');
      const q = art.rng(4), pts = [];
      for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU, z = 0.94 + q() * 0.12; pts.push([Math.cos(a) * u * 0.5 * z, Math.sin(a) * u * 0.2 * z]); }
      poly(c, pts); c.fillStyle = art.lin(c, 0, -u * 0.2, 0, u * 0.2, ['#a9b0c4', '#6c7490', '#434a63']); c.fill(); c.lineJoin = 'round'; c.lineWidth = Math.max(1.4, u * 0.035); c.strokeStyle = OUTLINE; c.stroke();
      tower(c, u * 1.75, u * 0.3, u * 0.2, lit);
      art.disc(c, 0, 0, u * 0.115, OUTLINE); // はかる点
      art.disc(c, 0, 0, u * 0.08, lit ? '#fff6b0' : '#ffd84a');
    });
    if (lit) glow(ctx, x, lampY, 1.65 * u * pulse, '255, 238, 150', 0.9);
    art.stamp(ctx, img, x - u * 0.75, y - u * 2.6, dpr);
    if (!lit) return;
    glow(ctx, x, lampY, 0.5 * u, '255, 252, 226', 0.85);
    ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = Math.max(2, u * 0.05); ctx.lineCap = 'round';
    ctx.beginPath();
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + 0.2 + now * 0.6, r0 = 0.46 * u, r1 = 0.72 * u * pulse; ctx.moveTo(x + Math.cos(a) * r0, lampY + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, lampY + Math.sin(a) * r1); }
    ctx.stroke();
  }
  // 合いそうなときの、ほのかなあかり。k: 0〜1
  function almost(ctx, x, y, u, k) { glow(ctx, x, y - 1.97 * u, u * 1.05, '255, 238, 150', 0.75 * k); }

  // ---- 光の扇 ----

  function wedge(ctx, o, a0, a1, rad) { ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.arc(o.x, o.y, rad, a0, a1); ctx.closePath(); }
  // near, far: 船のそばと、先のこさ
  function beam(ctx, o, a0, a1, rad, near, far) {
    ctx.fillStyle = art.rad(ctx, o.x, o.y, 0, rad, [[0, 'rgba(255, 232, 140, ' + near + ')'], [0.35, 'rgba(255, 226, 122, ' + (near * 0.62 + far * 0.38) + ')'], [1, 'rgba(255, 220, 110, ' + far + ')']]);
    wedge(ctx, o, a0, a1, rad); ctx.fill();
  }
  // いまの線のまわりの、やわらかい かがやき。w: いちばん外のはば、a: こさ
  function halo(ctx, w, a) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    [0.9, 0.64, 0.4].forEach(function (k) { ctx.strokeStyle = 'rgba(255, 176, 30, ' + (0.12 * a).toFixed(3) + ')'; ctx.lineWidth = w * k; ctx.stroke(); });
    ctx.restore();
  }
  // 扇の2本のふち。lit: ぴったりのとき、a: こさ
  function beamEdges(ctx, o, a0, a1, rad, lit, a, u) {
    const both = function () { ctx.beginPath(); [a0, a1].forEach(function (t) { ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + Math.cos(t) * rad, o.y + Math.sin(t) * rad); }); };
    ctx.lineCap = 'round';
    both(); halo(ctx, Math.min(lit ? 22 : 12, u * 0.5), lit ? a : 0.7 * a);
    ctx.strokeStyle = lit ? 'rgba(255, 249, 214, ' + a + ')' : 'rgba(255, 228, 128, ' + 0.92 * a + ')'; ctx.lineWidth = lit ? 5 : 3; ctx.stroke();
  }
  // れんしゅうの「あまり」（光の中で、灯台の線の外がわ）
  function spare(ctx, o, a0, a1, rad) {
    ctx.save();
    wedge(ctx, o, a0, a1, rad); ctx.fillStyle = 'rgba(10, 22, 52, 0.74)'; ctx.fill(); ctx.clip();
    ctx.strokeStyle = 'rgba(255, 226, 120, 0.42)'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let k = -Math.ceil((rad * 2) / 12); k < Math.ceil((rad * 2) / 12); k++) { ctx.moveTo(o.x + k * 12, o.y - rad * 2); ctx.lineTo(o.x + k * 12 + rad * 2, o.y); }
    ctx.stroke();
    ctx.restore();
  }
  // れんしゅうの「はみ出し」（船・灯台・扇のふちの三角）。d: 灯台までの遠さ
  function over(ctx, o, a0, a1, d) {
    poly(ctx, [[o.x, o.y], [o.x + Math.cos(a0) * d, o.y + Math.sin(a0) * d], [o.x + Math.cos(a1) * d, o.y + Math.sin(a1) * d]]);
    ctx.fillStyle = art.rad(ctx, o.x, o.y, 0, d, ['rgba(255, 110, 90, 0.72)', 'rgba(238, 66, 66, 0.66)']); ctx.fill();
  }

  // 船が通った道（円の一部）。bright: いまの道・着いた道、dash: 点線、a: こさ
  function trail(ctx, x, y, r, a0, a1, bright, dash, a, u) {
    if (!(r > 0)) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r, a0, a1);
    if (bright) {
      halo(ctx, Math.min(26, u * 0.55), 1.15);
      ctx.strokeStyle = 'rgba(255, 240, 178, 0.97)'; ctx.lineWidth = 5.5; ctx.stroke();
    } else {
      if (dash) ctx.setLineDash([11, 9]);
      ctx.strokeStyle = 'rgba(255, 224, 146, ' + a + ')'; ctx.lineWidth = 4.5; ctx.stroke();
    }
    ctx.restore();
  }

  // ---- 船（真上から）----

  function lantern(ctx, x, y, u) {
    glow(ctx, x, y, u * 0.62, '255, 220, 120', 0.55);
    art.disc(ctx, x, y, u * 0.17, OUTLINE);
    art.disc(ctx, x, y, u * 0.145, '#c98a2c');
    art.disc(ctx, x, y, u * 0.108, art.rad(ctx, x, y, 0, u * 0.11, ['#fffdf0', '#ffe27a', '#ffc94a']));
  }
  function turned(ctx, img, x, y, a, dpr) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); art.stamp(ctx, img, -img.width / dpr / 2, -img.height / dpr / 2, dpr); ctx.restore(); }

  // 小さな船。a: へさきの向き（上向きが 0）。ランタンの点が、船の場所
  function boat(ctx, x, y, u, dpr, a) {
    const l = 0.62 * u, w = 0.3 * u, S = u * 1.8;
    const hull = function (c, k, back) { c.beginPath(); c.moveTo(0, -l * 1.15 * k); c.quadraticCurveTo(w * 1.3 * k, -l * 0.3 * k, w * k, l * back * k); c.quadraticCurveTo(0, l * (back + 0.1) * k, -w * k, l * back * k); c.quadraticCurveTo(-w * 1.3 * k, -l * 0.3 * k, 0, -l * 1.15 * k); c.closePath(); };
    const shade = sprite(dpr, u, 'boat-shade', S, S, function (c) { c.translate(S / 2, S / 2); hull(c, 1.06, 0.85); c.fillStyle = 'rgba(4, 14, 40, 0.42)'; c.fill(); });
    const img = sprite(dpr, u, 'boat', S, S, function (c) {
      c.translate(S / 2, S / 2); c.lineJoin = 'round';
      hull(c, 1, 0.85); c.fillStyle = art.lin(c, -w, 0, w, 0, ['#8a5426', '#d08a48', '#8f5828']); c.fill(); c.lineWidth = Math.max(1.6, u * 0.05); c.strokeStyle = OUTLINE; c.stroke();
      c.save(); hull(c, 0.78, 0.85); c.fillStyle = art.lin(c, -w, 0, w, 0, ['#a9713a', '#e8b97a', '#c98f52']); c.fill(); c.clip();
      c.strokeStyle = 'rgba(110, 62, 22, 0.45)'; c.lineWidth = Math.max(0.8, u * 0.018);
      [-0.42, 0.02, 0.45].forEach(function (k) { c.beginPath(); c.moveTo(k * w, -l); c.quadraticCurveTo(k * w * 1.25, 0, k * w * 1.05, l); c.stroke(); });
      c.restore();
      [[0.5, 0.86], [-0.42, 0.72]].forEach(function (k) { c.fillStyle = art.lin(c, 0, l * k[0] - u * 0.05, 0, l * k[0] + u * 0.05, ['#f0c78c', '#a86e36']); c.beginPath(); c.roundRect(-w * k[1], l * k[0] - u * 0.045, w * k[1] * 2, u * 0.09, u * 0.02); c.fill(); c.lineWidth = Math.max(1, u * 0.022); c.strokeStyle = 'rgba(70, 38, 12, 0.85)'; c.stroke(); });
    });
    turned(ctx, shade, x + u * 0.05, y + u * 0.09, a, dpr);
    turned(ctx, img, x, y, a, dpr);
    lantern(ctx, x, y, u);
  }

  // 大きな船（面3）
  function ship(ctx, x, y, u, dpr, a) {
    const l = 0.86 * u, w = 0.33 * u, S = u * 2.4;
    const hull = function (c, k) {
      c.beginPath(); c.moveTo(0, -l * 1.05 * k);
      c.bezierCurveTo(w * 1.1 * k, -l * 0.6 * k, w * 1.15 * k, l * 0.2 * k, w * 0.72 * k, l * 0.9 * k); c.lineTo(-w * 0.72 * k, l * 0.9 * k);
      c.bezierCurveTo(-w * 1.15 * k, l * 0.2 * k, -w * 1.1 * k, -l * 0.6 * k, 0, -l * 1.05 * k); c.closePath();
    };
    const shade = sprite(dpr, u, 'ship-shade', S, S, function (c) { c.translate(S / 2, S / 2); hull(c, 1.05); c.fillStyle = 'rgba(4, 14, 40, 0.45)'; c.fill(); });
    const img = sprite(dpr, u, 'ship', S, S, function (c) {
      c.translate(S / 2, S / 2); c.lineJoin = 'round';
      hull(c, 1); c.fillStyle = art.lin(c, -w, 0, w, 0, ['#7a4720', '#bb7a3c', '#7d4a22']); c.fill(); c.lineWidth = Math.max(1.6, u * 0.052); c.strokeStyle = OUTLINE; c.stroke();
      c.save(); hull(c, 0.78); c.fillStyle = art.lin(c, -w, 0, w, 0, ['#b27a42', '#edc58a', '#cc9358']); c.fill(); c.clip();
      c.strokeStyle = 'rgba(110, 62, 22, 0.4)'; c.lineWidth = Math.max(0.8, u * 0.016);
      [-0.55, -0.18, 0.2, 0.58].forEach(function (k) { c.beginPath(); c.moveTo(k * w, -l); c.lineTo(k * w, l); c.stroke(); });
      c.restore();
      [[-0.42, 1.25], [0.45, 1.05]].forEach(function (k) { // 2まいの帆
        const y0 = l * k[0], b = w * k[1];
        c.beginPath(); c.moveTo(-b, y0 + 0.15 * u); c.quadraticCurveTo(0, y0 - 0.16 * u, b, y0 + 0.15 * u); c.quadraticCurveTo(0, y0 + 0.06 * u, -b, y0 + 0.15 * u); c.fillStyle = 'rgba(60, 30, 10, 0.3)'; c.fill();
        c.beginPath(); c.moveTo(-b, y0 + 0.09 * u); c.quadraticCurveTo(0, y0 - 0.22 * u, b, y0 + 0.09 * u); c.quadraticCurveTo(0, y0 - 0.02 * u, -b, y0 + 0.09 * u); c.closePath();
        c.fillStyle = art.lin(c, -b, 0, b, 0, ['#d9d3e6', '#ffffff', '#fff3d6', '#cfc6d6']); c.fill(); c.lineWidth = Math.max(1.2, u * 0.036); c.strokeStyle = OUTLINE; c.stroke();
      });
    });
    turned(ctx, shade, x + u * 0.06, y + u * 0.11, a, dpr);
    turned(ctx, img, x, y, a, dpr);
    lantern(ctx, x, y, u);
  }

  // ---- まいごの小船 ----

  // まんなかが x, y、大きさ r。mood: 'happy' | 'lost' | 'ghost'（まだ帰っていない しるし）
  function kid(ctx, x, y, r, color, mood, u, dpr) {
    const W = r * 3, H = r * 3.2;
    const img = sprite(dpr, u, 'kid' + r + color + mood, W, H, function (c) {
      c.translate(W / 2, H * 0.62);
      c.lineJoin = 'round'; c.lineCap = 'round';
      const lw = Math.max(1.3, r * 0.1);
      const head = function () { c.beginPath(); c.arc(0, -r * 0.35, r * 0.62, 0, TAU); };
      const cap = function () { c.beginPath(); c.moveTo(-r * 0.66, -r * 0.55); c.quadraticCurveTo(0, -r * 1.55, r * 0.66, -r * 0.55); c.quadraticCurveTo(0, -r * 0.74, -r * 0.66, -r * 0.55); c.closePath(); };
      const hull = function () { c.beginPath(); c.moveTo(-r * 1.1, 0); c.quadraticCurveTo(0, r * 0.1, r * 1.1, 0); c.quadraticCurveTo(r * 0.8, r * 0.8, 0, r * 0.8); c.quadraticCurveTo(-r * 0.8, r * 0.8, -r * 1.1, 0); c.closePath(); };
      if (mood === 'ghost') { c.fillStyle = 'rgba(90, 70, 40, 0.3)'; [head, cap, hull].forEach(function (f) { f(); c.fill(); }); return; }
      c.strokeStyle = OUTLINE; c.lineWidth = lw;
      head(); c.fillStyle = art.rad(c, -r * 0.15, -r * 0.55, 0, r * 0.9, ['#ffffff', '#fff6e6', '#f0dcc6']); c.fill(); c.stroke();
      cap(); c.fillStyle = color; c.fill(); c.fillStyle = art.lin(c, -r * 0.6, 0, r * 0.6, 0, ['rgba(255, 255, 255, 0.45)', 'rgba(255, 255, 255, 0)', 'rgba(20, 20, 70, 0.2)']); c.fill(); c.stroke();
      art.disc(c, 0, -r * 1.06, r * 0.1, '#ffffff');
      // 顔
      [-1, 1].forEach(function (s) {
        art.oval(c, s * r * 0.4, -r * 0.14, r * 0.1, r * 0.065, 'rgba(255, 120, 120, 0.6)');
        c.strokeStyle = OUTLINE; c.lineWidth = lw * 0.9;
        if (mood === 'happy') { c.beginPath(); c.arc(s * r * 0.24, -r * 0.25, r * 0.12, Math.PI, 0); c.stroke(); } else { art.oval(c, s * r * 0.23, -r * 0.3, r * 0.08, r * 0.11, OUTLINE); art.disc(c, s * r * 0.23 - r * 0.025, -r * 0.34, r * 0.03, '#ffffff'); }
      });
      c.lineWidth = lw * 0.8; c.beginPath(); if (mood === 'happy') c.arc(0, -r * 0.19, r * 0.1, 0.2, Math.PI - 0.2); else c.arc(0, -r * 0.03, r * 0.08, Math.PI + 0.3, -0.3); c.stroke();
      // 船
      hull(); c.fillStyle = color; c.fill(); c.fillStyle = art.lin(c, 0, 0, 0, r * 0.8, ['rgba(255, 255, 255, 0.3)', 'rgba(255, 255, 255, 0)', 'rgba(20, 20, 70, 0.32)']); c.fill();
      c.save(); hull(); c.clip(); c.strokeStyle = 'rgba(255, 255, 255, 0.85)'; c.lineWidth = r * 0.11; c.beginPath(); c.moveTo(-r * 1.1, r * 0.24); c.quadraticCurveTo(0, r * 0.36, r * 1.1, r * 0.24); c.stroke(); c.restore();
      c.strokeStyle = OUTLINE; c.lineWidth = lw; hull(); c.stroke();
    });
    art.stamp(ctx, img, x - W / 2, y - H * 0.62, dpr);
  }
  // 小船のまわりの水
  function ripple(ctx, x, y, r) {
    art.oval(ctx, x, y + r * 0.62, r * 1.45, r * 0.42, 'rgba(6, 18, 50, 0.3)');
    ctx.strokeStyle = 'rgba(205, 236, 255, 0.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.55, r * 1.5, r * 0.48, 0, 0.15, 1.1); ctx.moveTo(x - r * 1.5 * Math.cos(0.2), y + r * 0.55 + r * 0.48 * Math.sin(0.2)); ctx.ellipse(x, y + r * 0.55, r * 1.5, r * 0.48, 0, Math.PI - 0.2, Math.PI - 1.2, true); ctx.stroke();
  }

  // ---- うき・ロープ・岩・港 ----

  // うき（底の点が x, y。大きさ r）。ghost: まだ置いていない しるし
  function buoy(ctx, x, y, r, u, dpr, ghost) {
    const W = r * 2.6, H = r * 3;
    const img = sprite(dpr, u, 'buoy' + r + !!ghost, W, H, function (c) {
      c.translate(W / 2, H * 0.82); c.lineJoin = 'round'; c.lineCap = 'round';
      const ball = function (a0, a1) { c.beginPath(); c.arc(0, -r * 0.35, r * 0.62, a0, a1); }, flag = function () { poly(c, [[0, -r * 2.1], [r * 0.9, -r * 1.8], [0, -r * 1.5]]); };
      if (ghost) { c.fillStyle = 'rgba(90, 70, 40, 0.3)'; ball(0, TAU); c.fill(); flag(); c.fill(); c.fillRect(-r * 0.07, -r * 1.55, r * 0.14, r * 0.7); return; }
      c.strokeStyle = OUTLINE; c.lineWidth = Math.max(2.4, r * 0.18); c.beginPath(); c.moveTo(0, -r * 0.9); c.lineTo(0, -r * 2.1); c.stroke();
      c.lineWidth = Math.max(1.4, r * 0.11);
      flag(); c.fillStyle = art.lin(c, 0, 0, r * 0.9, 0, ['#ffe98a', '#ffc21f']); c.fill(); c.stroke();
      ball(0, Math.PI); c.fillStyle = '#fbf6ea'; c.fill(); ball(Math.PI, 0); c.fillStyle = '#ea4a3b'; c.fill();
      ball(0, TAU); c.fillStyle = art.rad(c, -r * 0.2, -r * 0.6, 0, r * 0.95, ['rgba(255, 255, 255, 0.6)', 'rgba(255, 255, 255, 0)', 'rgba(20, 20, 70, 0.42)']); c.fill(); c.stroke();
    });
    art.stamp(ctx, img, x - W / 2, y - H * 0.82, dpr);
  }

  // 船が動けるロープ。a, b: 両はし（画面）
  function rope(ctx, a, b, u, dpr) {
    const line = function (dx, dy) { ctx.beginPath(); ctx.moveTo(a.x + dx, a.y + dy); ctx.lineTo(b.x + dx, b.y + dy); };
    ctx.lineCap = 'round';
    line(2, 4); ctx.strokeStyle = 'rgba(4, 14, 40, 0.35)'; ctx.lineWidth = 7; ctx.stroke();
    line(0, 0); ctx.strokeStyle = '#4a2f18'; ctx.lineWidth = 7.5; ctx.stroke();
    ctx.strokeStyle = '#efcf95'; ctx.lineWidth = 4.6; ctx.stroke();
    ctx.lineCap = 'butt'; ctx.setLineDash([2, 4]); ctx.strokeStyle = 'rgba(140, 86, 36, 0.75)'; ctx.stroke(); ctx.setLineDash([]);
    const q = 0.24 * u, S = q * 3;
    const img = sprite(dpr, u, 'float', S, S, function (c) {
      c.translate(S / 2, S / 2);
      art.oval(c, q * 0.15, q * 0.3, q * 1.15, q * 1.05, 'rgba(4, 14, 40, 0.35)');
      art.disc(c, 0, 0, q, '#fbf6ea'); c.beginPath(); c.arc(0, 0, q, Math.PI, 0); c.fillStyle = '#ea4a3b'; c.fill();
      art.disc(c, 0, 0, q, art.rad(c, -q * 0.3, -q * 0.4, 0, q * 1.5, ['rgba(255, 255, 255, 0.65)', 'rgba(255, 255, 255, 0)', 'rgba(20, 20, 70, 0.45)']));
      c.beginPath(); c.arc(0, 0, q, 0, TAU); c.lineWidth = Math.max(1.4, u * 0.04); c.strokeStyle = OUTLINE; c.stroke();
    });
    [a, b].forEach(function (p) { art.stamp(ctx, img, p.x - S / 2, p.y - S / 2, dpr); });
  }

  // 面3の岩（まんなかが x, y、半径 r。当たる大きさと同じ）。hit: 当たったところ
  function rock(ctx, x, y, r, seed, u, dpr, hit, dx) {
    const S = r * 2.8;
    const img = sprite(dpr, u, 'rock' + seed + '/' + r + !!hit, S, S, function (c) {
      c.translate(S / 2, S / 2);
      art.oval(c, 0, r * 0.12, r * 1.22, r * 1.1, art.rad(c, 0, r * 0.12, r * 0.8, r * 1.24, ['rgba(235, 248, 255, 0.55)', 'rgba(215, 240, 255, 0.34)', 'rgba(200, 232, 255, 0)'])); // 岩にかかる波
      let n = seed;
      const pts = [];
      for (let i = 0; i < 8; i++) { n = (n * 9301 + 49297) % 233280; const a = (i / 8) * TAU, z = r * (0.86 + 0.16 * (n / 233280)); pts.push([Math.cos(a) * z, Math.sin(a) * z]); }
      const shape = function (m, ox, oy) { poly(c, pts.map(function (p) { return [p[0] * m + ox, p[1] * m + oy]; })); };
      c.lineJoin = 'round';
      shape(1, 0, 0); c.fillStyle = art.lin(c, -r * 0.5, -r, r * 0.5, r, hit ? ['#e79a86', '#b05a4a', '#6e2f28'] : ['#a9aeb9', '#747a88', '#434857']); c.fill();
      const t = pts.map(function (p) { return [p[0] * 0.56 - r * 0.08, p[1] * 0.52 - r * 0.2]; });
      pts.forEach(function (p, i) { // 岩の面。上の左が明るい
        const j = (i + 1) % 8, lit = -(p[0] + pts[j][0]) * 0.4 - (p[1] + pts[j][1]) * 0.8;
        poly(c, [p, pts[j], t[j], t[i]]); c.fillStyle = lit > 0 ? 'rgba(225, 236, 255, ' + (0.17 * lit / r).toFixed(3) + ')' : 'rgba(8, 14, 40, ' + (-0.17 * lit / r).toFixed(3) + ')'; c.fill();
      });
      poly(c, t); c.fillStyle = hit ? 'rgba(255, 190, 170, 0.75)' : art.lin(c, -r * 0.4, -r * 0.7, r * 0.3, r * 0.3, ['#cdd2da', '#8f96a5']); c.fill();
      shape(1, 0, 0); c.lineWidth = Math.max(1.4, u * 0.042); c.strokeStyle = '#1f2636'; c.stroke();
    });
    art.stamp(ctx, img, x + dx - S / 2, y - S / 2, dpr);
  }
  // 岩に当たった所の×。a: こさ
  function cross(ctx, x, y, z, a) {
    ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round';
    [['#5a1410', 9], ['#ff7a5c', 5]].forEach(function (k) { ctx.strokeStyle = k[0]; ctx.lineWidth = k[1]; ctx.beginPath(); ctx.moveTo(x - z, y - z); ctx.lineTo(x + z, y + z); ctx.moveTo(x + z, y - z); ctx.lineTo(x - z, y + z); ctx.stroke(); });
    ctx.restore();
  }

  // 港のさん橋（下のはしのまんなかが x, y）と旗。s: 旗のなびく側
  function harbor(ctx, x, y, u, s, dpr, now) {
    const W = u * 1.4, H = u * 1.6;
    const img = sprite(dpr, u, 'pier', W, H, function (c) {
      c.translate(W / 2, u * 1.25);
      c.fillStyle = 'rgba(4, 14, 40, 0.35)'; c.fillRect(-0.28 * u, -0.96 * u, 0.66 * u, 1.16 * u);
      [-1, 1].forEach(function (k) { [-0.7, 0.02].forEach(function (y0) { c.fillStyle = '#5a371a'; c.beginPath(); c.roundRect(k * 0.3 * u - 0.055 * u, y0 * u, 0.11 * u, 0.24 * u, 0.04 * u); c.fill(); }); });
      const q = art.rng(5);
      for (let i = 0; i < 5; i++) { // 板。はばは少しずつちがう
        const y0 = -1.0 * u + i * 0.214 * u;
        c.fillStyle = art.lin(c, 0, y0, 0, y0 + 0.2 * u, i % 2 ? ['#dcae72', '#a9743c'] : ['#cf9c5e', '#9c6833']); c.beginPath(); c.roundRect((-0.32 - q() * 0.03) * u, y0, (0.64 + q() * 0.05) * u, 0.2 * u, 0.03 * u); c.fill();
        c.lineWidth = Math.max(1, u * 0.024); c.strokeStyle = 'rgba(62, 34, 12, 0.9)'; c.stroke();
      }
      [-1, 1].forEach(function (k) { art.disc(c, k * 0.33 * u, 0.02 * u, 0.075 * u, '#5a371a'); art.disc(c, k * 0.33 * u, 0, 0.055 * u, '#e2b679'); });
    });
    art.stamp(ctx, img, x - W / 2, y - u * 1.25, dpr);
    const fx = x - s * 0.42 * u, fy = y - 0.2 * u, wave = Math.sin(now * 4) * 0.06 * u, top = fy - 1.3 * u;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = Math.max(3, u * 0.085); ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, top); ctx.stroke();
    ctx.strokeStyle = '#e8c58c'; ctx.lineWidth = Math.max(1.2, u * 0.04); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx, top); ctx.quadraticCurveTo(fx - s * 0.35 * u, top + 0.05 * u + wave, fx - s * 0.75 * u, top + 0.25 * u + wave); ctx.quadraticCurveTo(fx - s * 0.35 * u, top + 0.42 * u + wave * 0.6, fx, top + 0.55 * u); ctx.closePath();
    ctx.fillStyle = art.lin(ctx, fx, 0, fx - s * 0.75 * u, 0, ['#ffc21f', '#ffe98a', '#ffcf3f']); ctx.fill(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = Math.max(1.5, u * 0.04); ctx.stroke();
    art.disc(ctx, fx, top, u * 0.06, '#ffe27a');
  }

  // ---- つまみ・ボタン・しるし ----

  // 光のふちの、つまみの丸（まんなかが x, y、半径 r）。a: ふちの向き
  function knob(ctx, x, y, a, r) {
    ctx.save();
    ctx.translate(x, y);
    const y0 = art.button(ctx, r, {});
    ctx.translate(0, y0); ctx.rotate(a + Math.PI / 2);
    ctx.strokeStyle = '#6a3d0c'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * 5, -5); ctx.lineTo(s * 11, 0); ctx.lineTo(s * 5, 5); ctx.stroke(); });
    ctx.restore();
  }
  function tray(ctx, x, y, w, h) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(w, h) / 2);
    ctx.fillStyle = 'rgba(255, 246, 220, 0.86)'; ctx.fill();
    ctx.strokeStyle = 'rgba(169, 119, 47, 0.85)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  // 上のまんなかの札（れんしゅう）
  function label(ctx, x, y, text) {
    text = Euclid.lang.say(text);
    ctx.save();
    ctx.font = '800 15px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 30;
    tray(ctx, x - w / 2, y - 13, w, 26);
    ctx.fillStyle = '#5a3d1c'; ctx.fillText(text, x, y + 1);
    ctx.restore();
  }
  // 「ちかいよ！」のふきだし。cx, cy, w, h: 札のまんなかと大きさ、foot: うきの場所、side: 出す側、r: うきの大きさ
  function bubble(ctx, text, fs, cx, cy, w, h, foot, side, r) {
    const shape = function (dy) { ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - h / 2 + dy, w, h, h * 0.42); };
    ctx.lineJoin = 'round';
    shape(4); ctx.fillStyle = 'rgba(4, 14, 40, 0.35)'; ctx.fill();
    shape(0); ctx.fillStyle = art.lin(ctx, 0, cy - h / 2, 0, cy + h / 2, ['#fffdf2', '#ffeec4']); ctx.fill(); ctx.strokeStyle = '#d4572f'; ctx.lineWidth = 3; ctx.stroke();
    const tail = function (dy) { ctx.beginPath(); ctx.moveTo(foot.x + side * r * 1.5, cy + h / 2 + dy); ctx.lineTo(foot.x + side * r * 0.7, foot.y - r * 0.9); ctx.lineTo(foot.x + side * r * 2.5, cy + h / 2 + dy); };
    tail(-2.5); ctx.fillStyle = '#ffeec4'; ctx.fill(); tail(0); ctx.stroke();
    ctx.fillStyle = '#a03a1c'; ctx.font = '800 ' + fs + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, cx, cy + 1);
  }

  // ---- 題名の画面（横から見た夜の入り江）----

  // 灯台の置き場所。返す値: { hz: 水平線, x: [左, 右], base: 根もと, lh: 塔の高さ }
  function titlePlan(w, h) { const hz = h * 0.6; return { hz: hz, x: [w * 0.24, w * 0.76], base: hz - h * 0.035, lh: h * 0.2 }; }

  // 空と海（描きためる）
  function titleSky(w, h, dpr) {
    const P = titlePlan(w, h), hz = P.hz, m = Math.min(w, h);
    return art.sheet(w, h, dpr, function (c) {
      const q = art.rng(12);
      c.fillStyle = art.lin(c, 0, 0, 0, hz, ['#0c1642', '#1c2f6e', '#38599c', '#7393c4']); c.fillRect(0, 0, w, hz + 1);
      // 天の川
      c.save(); c.translate(w * 0.42, hz * 0.4); c.rotate(-0.42);
      for (let i = 0; i < 28; i++) { const x = (q() - 0.5) * Math.max(w, h) * 1.3, y = (q() + q() - 1) * m * 0.12, r = m * (0.05 + q() * 0.1); art.disc(c, x, y, r, art.rad(c, x, y, 0, r, [q() < 0.5 ? 'rgba(190, 200, 255, 0.13)' : 'rgba(240, 190, 255, 0.10)', 'rgba(170, 190, 255, 0)'])); }
      for (let i = 0; i < 170; i++) art.disc(c, (q() - 0.5) * Math.max(w, h) * 1.3, (q() + q() - 1) * m * 0.17, 0.4 + q() * 0.7, 'rgba(255, 255, 255, ' + (0.25 + q() * 0.5).toFixed(2) + ')');
      c.restore();
      for (let i = 0; i < 90; i++) art.disc(c, q() * w, q() * hz * 0.86, 0.5 + q() * 1.1, 'rgba(255, 250, 226, ' + (0.4 + q() * 0.5).toFixed(2) + ')');
      // 月（三日月）
      const mx = w * 0.88, my = w > h ? h * 0.14 : h * 0.07, mr = m * 0.052;
      glow(c, mx, my, mr * 4.2, '255, 240, 190', 0.38);
      const moon = art.sheet(mr * 2.4, mr * 2.4, dpr, function (k) {
        art.disc(k, mr * 1.2, mr * 1.2, mr, art.lin(k, 0, 0, mr * 2, mr * 2, ['#fffbe2', '#ffe9a6', '#f6cf7c']));
        k.globalCompositeOperation = 'destination-out'; art.disc(k, mr * 1.62, mr * 0.96, mr * 0.88, '#000');
      });
      art.stamp(c, moon, mx - mr * 1.2, my - mr * 1.2, dpr);
      // 雲（夜の色）
      [[0.12, 0.33, 0.045, 0.5], [0.62, 0.5, 0.05, 0.42], [0.94, 0.42, 0.04, 0.42]].forEach(function (k) {
        const r = k[2] * m * 1.5, im = nightSheet(r * 5.4, r * 2.8, dpr, function (g) { art.cloud(g, r * 2.7, r * 2.6, r, 1); }, ['#8fa3dc', '#5670b4']);
        c.save(); c.globalAlpha = k[3]; art.stamp(c, im, k[0] * w - r * 2.7, k[1] * h - r * 2.6, dpr); c.restore();
      });
      // 海
      c.fillStyle = art.lin(c, 0, hz, 0, h, ['#4f7fb4', '#2b5b94', '#1a3f74', '#102a54']); c.fillRect(0, hz, w, h - hz);
      c.fillStyle = art.rad(c, w * 0.88, hz, 0, w * 0.4, ['rgba(255, 240, 200, 0.24)', 'rgba(200, 220, 255, 0)']); c.fillRect(0, hz, w, h - hz);
      c.lineCap = 'round';
      for (let i = 0; i < 90; i++) { const d = q(), x = q() * w, y = hz + 6 + d * d * (h - hz), l = (5 + q() * 22) * (0.35 + d); c.strokeStyle = 'rgba(190, 224, 255, ' + (0.1 + q() * 0.2).toFixed(2) + ')'; c.lineWidth = 0.8 + d * 1.6; c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x, y - 2 - 3 * d, x + l, y); c.stroke(); }
    });
  }

  // 向こうの岸と灯台、手前のすみの葉（描きためる。光の帯の手前に重ねる）。返す値: 絵の列 [{ img, x, y, flip }]
  function titleLand(w, h, dpr) {
    const P = titlePlan(w, h), hz = P.hz, m = Math.min(w, h), y0 = P.base - h * 0.31, tint = ['#6b84c8', '#7d95d2', '#93a9dc'];
    const land = nightSheet(w, h * 0.39, dpr, function (c) {
      c.translate(0, -y0);
      // 遠くの低い岸
      c.beginPath(); c.moveTo(w * 0.2, hz + 2); c.bezierCurveTo(w * 0.36, hz - h * 0.02, w * 0.44, hz - h * 0.006, w * 0.52, hz - h * 0.016); c.bezierCurveTo(w * 0.62, hz - h * 0.028, w * 0.7, hz - h * 0.01, w * 0.8, hz + 2); c.closePath();
      c.fillStyle = '#5f9f94'; c.fill();
      [[0, 1], [w, -1]].forEach(function (k, i) { // 2つの岬。左右で、形と木がちがう
        const end = w * (i ? 0.385 : 0.365), top = P.base;
        c.save(); c.translate(k[0], 0); c.scale(k[1], 1);
        c.beginPath(); c.moveTo(-4, hz + h * 0.018); c.lineTo(-4, top - h * 0.05); c.bezierCurveTo(w * 0.07, top - h * 0.055, w * 0.13, top - h * 0.012, w * 0.17, top - 1); c.lineTo(w * 0.31, top); c.bezierCurveTo(w * 0.335, top + h * 0.006, end - w * 0.015, hz - h * 0.006, end, hz + h * 0.004); c.quadraticCurveTo(w * 0.2, hz + h * 0.026, -4, hz + h * 0.018); c.closePath();
        c.fillStyle = art.lin(c, 0, top - h * 0.05, 0, hz + h * 0.02, ['#8fd36c', '#4fae5b', '#c9a56c', '#8e6f4c']); c.fill();
        c.save(); c.clip();
        const q = art.rng(9 + i);
        for (let n = 0; n < 22; n++) { const x = q() * end, y = hz - h * 0.012 + q() * h * 0.03; poly(c, [[x, y - m * 0.012], [x + m * 0.02, y - m * 0.004], [x + m * 0.012, y + m * 0.01], [x - m * 0.014, y + m * 0.008]]); c.fillStyle = q() < 0.5 ? 'rgba(255, 236, 200, 0.35)' : 'rgba(70, 44, 24, 0.35)'; c.fill(); }
        c.restore();
        (i ? [[0.02, 0.05, 0.16, 0], [0.065, 0.045, 0.1, 1], [0.1, 0.035, 0.13, 4], [0.145, 0.012, 0.075, 2], [0.325, 0, 0.05, 1]] : [[0.015, 0.05, 0.12, 1], [0.05, 0.05, 0.17, 4], [0.09, 0.038, 0.1, 0], [0.135, 0.014, 0.08, 2], [0.318, 0, 0.055, 0]]).forEach(function (t) {
          c.save(); c.translate(t[0] * w, top - t[1] * h + h * 0.006); if (t[3] === 4) art.palm(c, t[2] * h, 0.16, 0); else art.roundTree(c, t[2] * h, t[3]); c.restore();
        });
        c.restore();
      });
    }, tint, function (c) {
      c.translate(0, -y0);
      P.x.forEach(function (x) {
        c.save(); c.translate(x, P.base);
        art.oval(c, 0, P.lh * 0.012, P.lh * 0.2, P.lh * 0.05, '#4a5674'); art.oval(c, 0, 0, P.lh * 0.18, P.lh * 0.04, '#8a96b4');
        tower(c, P.lh, P.lh * 0.13, P.lh * 0.085, true);
        c.restore();
        glow(c, x, P.base, P.lh * 0.4, '255, 220, 120', 0.12);
      });
    });
    return [{ img: land, x: 0, y: y0 }].concat([0.3, 0.26].map(function (k, i) { // すみの葉と花。左下と右下（右は、左右を裏返す）
      const s = m * k;
      return { x: i ? w : 0, y: h - s * 1.4, flip: !!i, img: nightSheet(s * 1.5, s * 1.4, dpr, function (c) {
        c.translate(0, s * 1.4);
        c.save(); c.scale(1, -1); art.cornerFronds(c, s, 0); c.restore();
        [[0.22, 0.5, 0.21, '#ff9db0', '#e0406a'], [0.58, 0.36, 0.14, '#ffe08a', '#f0902e']].forEach(function (f, j) { c.save(); c.translate(f[0] * s, -f[1] * s); art.hibiscus(c, f[2] * s, i + j, f[3], f[4]); c.restore(); });
      }, tint) };
    }));
  }
  function stampLand(ctx, list, dpr) { list.forEach(function (k) { ctx.save(); ctx.translate(k.x, k.y); if (k.flip) ctx.scale(-1, 1); art.stamp(ctx, k.img, 0, 0, dpr); ctx.restore(); }); }

  // 回る光の帯（左右で逆まわり。横から見ているので、長さが変わって見える）
  function titleBeams(ctx, w, h, now) {
    const P = titlePlan(w, h), lamp = P.base - P.lh * 1.1;
    P.x.forEach(function (x, i) {
      const a = (i === 0 ? 1 : -1) * now * 0.7 + (i === 0 ? 0 : Math.PI), k = Math.cos(a), len = w * 0.5 * Math.abs(k), d = k >= 0 ? 1 : -1;
      if (len > 4) [[0.06, 0.3, 0.26], [0.11, 0.25, 0.42]].forEach(function (q) {
        ctx.fillStyle = art.lin(ctx, x, lamp, x + d * len, lamp + 0.18 * len, ['rgba(255, 240, 170, ' + q[2] + ')', 'rgba(255, 236, 150, 0)']);
        poly(ctx, [[x, lamp], [x + d * len, lamp + q[0] * len], [x + d * len, lamp + q[1] * len]]); ctx.fill();
      });
    });
  }
  // 灯台のあかりと、海にうつる光
  function titleGlow(ctx, w, h, now) {
    const P = titlePlan(w, h), lamp = P.base - P.lh * 1.1;
    P.x.forEach(function (x, i) {
      glow(ctx, x, lamp, P.lh * (0.52 + 0.03 * Math.sin(now * 3 + i)), '255, 240, 160', 0.85);
      ctx.lineCap = 'round';
      const q = art.rng(3 + i), y0 = P.hz + h * 0.034;
      for (let k = 0; k < 9; k++) {
        const y = y0 + k * k * h * 0.0032 + k * h * 0.008, l = P.lh * (0.16 - k * 0.011) * (0.6 + q() * 0.7), dx = Math.sin(now * 1.3 + k * 1.7) * P.lh * 0.03 + (q() - 0.5) * P.lh * 0.08;
        ctx.strokeStyle = 'rgba(255, 232, 150, ' + (0.62 - k * 0.055).toFixed(2) + ')'; ctx.lineWidth = Math.max(1.5, h * 0.004);
        ctx.beginPath(); ctx.moveTo(x + dx - l, y); ctx.quadraticCurveTo(x + dx, y - 2, x + dx + l, y); ctx.stroke();
      }
    });
  }
  function twinkle(ctx, w, h, now) {
    const q = art.rng(41), hz = h * 0.6;
    for (let i = 0; i < 26; i++) {
      const x = q() * w, y = q() * hz * 0.8, r = 1.1 + q() * 1.5, k = 0.5 + 0.5 * Math.sin(now * (0.9 + q()) + q() * TAU);
      ctx.globalAlpha = 0.25 + 0.75 * k;
      art.disc(ctx, x, y, r, '#fff8dc');
      if (r > 2) { ctx.strokeStyle = 'rgba(255, 250, 226, 0.6)'; ctx.lineWidth = 1; const z = r * (1.6 + 1.6 * k); ctx.beginPath(); ctx.moveTo(x - z, y); ctx.lineTo(x + z, y); ctx.moveTo(x, y - z); ctx.lineTo(x, y + z); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }

  // 手前の船（横から）とランタン。まんなかが x, y、はばの半分が s
  function sideBoat(ctx, x, y, s, now) {
    // 海にうつる、ランタンのあかり
    ctx.lineCap = 'round';
    for (let k = 0; k < 6; k++) { const l = s * (0.62 - k * 0.075), dx = Math.sin(now * 1.6 + k * 1.4) * s * 0.06 + s * 0.12; ctx.strokeStyle = 'rgba(255, 216, 120, ' + (0.42 - k * 0.055).toFixed(2) + ')'; ctx.lineWidth = Math.max(2, s * 0.035); ctx.beginPath(); ctx.moveTo(x + dx - l, y + s * (0.46 + k * 0.1)); ctx.quadraticCurveTo(x + dx, y + s * (0.43 + k * 0.1), x + dx + l, y + s * (0.46 + k * 0.1)); ctx.stroke(); }
    ctx.save();
    ctx.translate(x, y); ctx.rotate(Math.sin(now * 1.4) * 0.03);
    const lx = s * 0.4, ly = -s * 0.98;
    glow(ctx, lx, ly, s * 1.7, '255, 214, 110', 0.62);
    ctx.lineJoin = 'round';
    art.oval(ctx, 0, s * 0.34, s * 1.02, s * 0.12, 'rgba(4, 14, 40, 0.4)');
    // 船の内がわ
    ctx.beginPath(); ctx.moveTo(-s * 1.02, -s * 0.34); ctx.quadraticCurveTo(0, -s * 0.12, s * 1.06, -s * 0.4); ctx.quadraticCurveTo(0, -s * 0.34, -s * 1.02, -s * 0.34); ctx.closePath(); ctx.fillStyle = '#5a3517'; ctx.fill();
    // 柱とランタン
    ctx.strokeStyle = '#4a2c14'; ctx.lineWidth = s * 0.075; ctx.beginPath(); ctx.moveTo(lx - s * 0.18, -s * 0.2); ctx.lineTo(lx - s * 0.18, -s * 1.22); ctx.quadraticCurveTo(lx - s * 0.16, -s * 1.32, lx, -s * 1.27); ctx.stroke();
    ctx.strokeStyle = '#a56a34'; ctx.lineWidth = s * 0.035; ctx.stroke();
    ctx.save(); ctx.translate(lx, -s * 1.25); ctx.rotate(Math.sin(now * 2.1) * 0.09);
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = s * 0.03; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, s * 0.12); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-s * 0.115, s * 0.15, s * 0.23, s * 0.27, s * 0.05); ctx.fillStyle = art.rad(ctx, 0, s * 0.29, 0, s * 0.2, ['#fffef0', '#ffe27a', '#ffb93a']); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a5702a'; [[0.1, 0.09], [0.4, 0.06]].forEach(function (k) { ctx.beginPath(); ctx.roundRect(-s * 0.15, s * k[0], s * 0.3, s * k[1], s * 0.025); ctx.fill(); ctx.stroke(); });
    ctx.restore();
    // 船体
    const hull = function () { ctx.beginPath(); ctx.moveTo(-s * 1.04, -s * 0.36); ctx.quadraticCurveTo(0, -s * 0.02, s * 1.1, -s * 0.44); ctx.quadraticCurveTo(s * 0.92, s * 0.22, s * 0.56, s * 0.34); ctx.quadraticCurveTo(0, s * 0.44, -s * 0.62, s * 0.34); ctx.quadraticCurveTo(-s * 0.94, s * 0.16, -s * 1.04, -s * 0.36); ctx.closePath(); };
    hull(); ctx.fillStyle = art.lin(ctx, 0, -s * 0.4, 0, s * 0.42, ['#cf8a48', '#a5672f', '#6b3f1b']); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = art.rad(ctx, lx, -s * 0.4, 0, s * 0.9, ['rgba(255, 220, 120, 0.5)', 'rgba(255, 210, 110, 0)']); ctx.fillRect(-s * 1.2, -s * 0.6, s * 2.4, s * 1.2);
    ctx.strokeStyle = 'rgba(70, 36, 10, 0.55)'; ctx.lineWidth = s * 0.02;
    [0.14, 0.29].forEach(function (d) { ctx.beginPath(); ctx.moveTo(-s * 1.1, -s * 0.36 + d * s); ctx.quadraticCurveTo(0, s * (-0.02 + d), s * 1.1, -s * 0.44 + d * s); ctx.stroke(); });
    ctx.restore();
    hull(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = Math.max(2, s * 0.035); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 1.04, -s * 0.36); ctx.quadraticCurveTo(0, -s * 0.02, s * 1.1, -s * 0.44); ctx.strokeStyle = '#4a2c14'; ctx.lineWidth = s * 0.085; ctx.lineCap = 'round'; ctx.stroke(); ctx.strokeStyle = '#efbf7c'; ctx.lineWidth = s * 0.045; ctx.stroke();
    ctx.restore();
    // 水ぎわの波
    ctx.strokeStyle = 'rgba(215, 238, 255, 0.6)'; ctx.lineWidth = Math.max(1.5, s * 0.03); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - s * 1.05, y + s * 0.34); ctx.quadraticCurveTo(x - s * 0.7, y + s * 0.42, x - s * 0.3, y + s * 0.4); ctx.moveTo(x + s * 0.2, y + s * 0.42); ctx.quadraticCurveTo(x + s * 0.7, y + s * 0.42, x + s * 0.98, y + s * 0.32); ctx.stroke();
  }
  // 白い、ふちどりの小さい字（題名の画面）
  function small(ctx, x, y, size, text) {
    ctx.save();
    ctx.font = '900 ' + size + 'px ' + MINCHO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0b1c4c'; ctx.lineWidth = size * 0.28; ctx.strokeText(text, x, y);
    ctx.fillStyle = '#ffffff'; ctx.fillText(text, x, y);
    ctx.restore();
  }

  Euclid.shootArt = {
    place: place, shine: shine, tower: tower, nightSheet: nightSheet, lighthouse: lighthouse, almost: almost, glow: glow,
    beam: beam, beamEdges: beamEdges, spare: spare, over: over, trail: trail,
    boat: boat, ship: ship, kid: kid, ripple: ripple, buoy: buoy, rope: rope, rock: rock, cross: cross, harbor: harbor,
    knob: knob, tray: tray, label: label, bubble: bubble,
    titleSky: titleSky, titleLand: titleLand, stampLand: stampLand, titleBeams: titleBeams, titleGlow: titleGlow, twinkle: twinkle, sideBoat: sideBoat, small: small,
  };
})(typeof self !== 'undefined' ? self : this);
