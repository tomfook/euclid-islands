// 「島の地図」の、海と島の絵。置き場所と形は js/island-land-data.js。
// sheet が動かない絵（海・砂浜・草地・小道・木・山）で、1まいに描きためて使う。surf と shade は、毎コマ動く絵。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const data = Euclid.islandLandData;
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const STEPS = 96; // 島のふちを、何本の線で描くか
  // 島ごとの草地の色（明るい・こい・ふち）
  const GRASS = {
    circle: { top: ['#a5e07a', '#7cc864'], side: '#3f9a52' },
    mirror: { top: ['#96dcae', '#5fbd92'], side: '#2f8f74' },
    shape: { top: ['#cbe57c', '#93c95a'], side: '#5b9a3e' },
  };

  // 島のふちの道を足す（ctx.beginPath は、呼ぶ側）
  function addShore(ctx, isl, k, ky, dy) {
    for (let n = 0; n < STEPS; n++) {
      const p = data.edgePoint(isl, (n / STEPS) * TAU, k, ky, dy);
      if (n) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
    }
    ctx.closePath();
  }
  function shore(ctx, isl, k, ky, dy) { ctx.beginPath(); addShore(ctx, isl, k, ky, dy); }
  function fillShore(ctx, isl, k, ky, dy, fill) { shore(ctx, isl, k, ky, dy); ctx.fillStyle = fill; ctx.fill(); }

  // 小道（場所を順につなぐ、なめらかな線）
  function trail(ctx, spots) {
    ctx.beginPath();
    spots.forEach(function (s, k) {
      const y = s.y + s.r * data.PATH_Y;
      if (k === 0) { ctx.moveTo(s.x, y); return; }
      const o = spots[k - 1], mx = (o.x + s.x) / 2;
      ctx.bezierCurveTo(mx, o.y + o.r * data.PATH_Y, mx, y, s.x, y);
    });
  }

  function polygon(ctx, pts, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.fill();
  }

  // 島のしるしの山（ふもとのまんなかが原点、はばは約 S * 2）。形は、タイトル画面の島と同じ
  function hill(ctx, key, S) {
    const at = function (pts, d) { return pts.map(function (p) { return [d * p[0] * S, -p[1] * S]; }); };
    const down = function (colors) { return art.lin(ctx, 0, -S, 0, 0, colors); };
    art.oval(ctx, S * 0.08, 0, S * 0.98, S * 0.14, 'rgba(25, 80, 55, 0.25)');
    if (key === 'circle') { // 木のしげった、丸い山
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, S * 0.86, Math.PI, TAU); ctx.closePath();
      ctx.fillStyle = art.rad(ctx, -S * 0.3, -S * 0.55, 0, S * 1.2, ['#a9e07a', '#4fa65c']);
      ctx.fill();
      ctx.clip();
      const q = art.rng(9), clumps = [];
      for (let n = 0; n < 130; n++) clumps.push([(q() * 2 - 1) * S, q(), S * (0.05 + q() * 0.06)]);
      clumps.sort(function (a, b) { return a[1] - b[1]; }).forEach(function (c) {
        const x = c[0], y = S * (c[1] * 0.95 - 0.9), r = c[2];
        art.disc(ctx, x, y + r * 0.35, r * 1.1, 'rgba(24, 100, 62, 0.25)');
        art.disc(ctx, x, y, r, art.rad(ctx, x - r * 0.3, y - r * 0.35, 0, r * 1.2, x < 0 ? ['#b3e47f', '#74c065'] : ['#96d679', '#58ab5e']));
      });
      ctx.restore();
    } else if (key === 'mirror') { // 左右がまったく同じ、2つの山
      [-1, 1].forEach(function (d) {
        polygon(ctx, at([[0.95, 0], [0.47, 0.98], [0, 0]], d), down(['#8cc3cf', '#5b98a6']));
        polygon(ctx, at([[0, 0], [0.47, 0.98], [0.41, 0.6], [0.5, 0.36], [0.4, 0]], d), down(['#d3ece8', '#94cbc8']));
        polygon(ctx, at([[0.61, 0.7], [0.47, 0.98], [0.33, 0.7], [0.4, 0.62], [0.47, 0.71], [0.54, 0.62]], d), '#ffffff');
      });
    } else { // 三角の山
      polygon(ctx, at([[-0.75, 0], [0.05, 0.95], [0.85, 0]], 1), down(['#4fa862', '#2f8559']));
      polygon(ctx, at([[-0.75, 0], [0.05, 0.95], [0.25, 0]], 1), down(['#dcf39a', '#86cb68']));
    }
  }

  function drawThing(ctx, key, t) {
    ctx.save();
    ctx.translate(t.x, t.y);
    if (t.flip) ctx.scale(-1, 1);
    if (t.kind === 'hill') hill(ctx, key, t.s);
    else if (t.kind === 'palm') art.palm(ctx, t.s, t.lean);
    else if (t.kind === 'roundTree') art.roundTree(ctx, t.s, t.tone);
    else if (t.kind === 'pointTree') art.pointTree(ctx, t.s, t.tone);
    else if (t.kind === 'rock') art.rock(ctx, t.s);
    else if (t.kind === 'starfish') art.starfish(ctx, t.s, t.turn);
    else if (t.kind === 'shell') art.shell(ctx, t.s, t.color);
    else if (t.kind === 'tuft') art.tuft(ctx, t.s, t.color);
    else art.flower(ctx, t.s, t.color);
    ctx.restore();
  }

  function paintSea(ctx, lay, w, h) {
    ctx.fillStyle = art.lin(ctx, 0, 0, 0, h, ['#2ba3dd', '#1c86cb', '#1470b4']);
    ctx.fillRect(0, 0, w, h);
    lay.islands.forEach(function (isl) { // 島のまわりほど明るい
      ctx.save();
      ctx.translate(isl.cx, isl.cy);
      ctx.scale(isl.rx * 1.5, isl.ry * 1.5);
      art.disc(ctx, 0, 0, 1, art.rad(ctx, 0, 0, 0.5, 1, ['rgba(120, 226, 236, 0.75)', 'rgba(120, 226, 236, 0)']));
      ctx.restore();
    });
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 2;
    const q = art.rng(5);
    for (let i = 0; i < 60; i++) {
      const x = q() * w, y = q() * h, l = 16 + q() * 30;
      ctx.beginPath(); ctx.moveTo(x - l, y); ctx.quadraticCurveTo(x, y - l * 0.35, x + l, y); ctx.stroke();
    }
  }

  function paintIsland(ctx, lay, i, w, h) {
    const isl = lay.islands[i], p = data.plan(lay, i, w, h), look = GRASS[isl.key], U = p.U;
    // 浅瀬と砂浜
    fillShore(ctx, isl, 1.09, 0, p.thick * 0.6, 'rgba(150, 240, 240, 0.4)');
    fillShore(ctx, isl, 1.045, 0, p.thick * 0.7, 'rgba(190, 250, 244, 0.6)');
    fillShore(ctx, isl, data.SAND, 0, p.thick * 0.55, '#c99a55');
    fillShore(ctx, isl, data.SAND, 0, 0, art.lin(ctx, 0, isl.cy - isl.ry, 0, isl.cy + isl.ry, ['#fff0c0', '#f6dc9c', '#eccb83']));
    ctx.save();
    ctx.clip();
    p.dots.forEach(function (d) { art.disc(ctx, d.x, d.y, d.r, 'rgba(170, 120, 50, 0.22)'); });
    ctx.restore();
    // 草地: こい色のふちで、少し高く見せる
    fillShore(ctx, isl, p.gx, p.gy, p.thick * 0.75, 'rgba(150, 105, 45, 0.3)');
    fillShore(ctx, isl, p.gx, p.gy, p.thick * 0.45, look.side);
    fillShore(ctx, isl, p.gx, p.gy, 0, art.rad(ctx, isl.cx - isl.rx * 0.2, isl.cy - isl.ry * 0.5, 0, Math.max(isl.rx, isl.ry) * 1.3, look.top));
    ctx.save();
    ctx.clip();
    p.patches.forEach(function (c) { // まだら。形の島は六角形の畑、鏡の島は左右に同じもの
      ctx.fillStyle = c.light ? 'rgba(255, 255, 210, 0.16)' : 'rgba(30, 120, 70, 0.10)';
      if (isl.key === 'shape') {
        ctx.beginPath();
        for (let n = 0; n < 6; n++) ctx.lineTo(c.x + Math.cos(n * TAU / 6) * c.r, c.y + Math.sin(n * TAU / 6) * c.r * 0.8);
        ctx.closePath();
        ctx.fill();
        return;
      }
      (isl.key === 'mirror' ? [c.x, 2 * isl.cx - c.x] : [c.x]).forEach(function (x) { art.oval(ctx, x, c.y, c.r * 1.2, c.r * 0.75, ctx.fillStyle); });
    });
    ctx.restore();
    // 小道
    const mine = lay.spots.filter(function (s) { return s.island === isl.key; });
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    [['rgba(120, 85, 35, 0.35)', 0.72], ['#f3dca2', 0.56], ['rgba(170, 120, 55, 0.55)', 0.17]].forEach(function (l, n) {
      ctx.setLineDash(n === 2 ? [1, U * 0.55] : []);
      ctx.strokeStyle = l[0];
      ctx.lineWidth = U * l[1];
      trail(ctx, mine);
      ctx.stroke();
    });
    ctx.restore();
    p.things.forEach(function (t) { drawThing(ctx, isl.key, t); });
  }

  // 動かない絵のすべて
  function paint(ctx, lay, w, h) {
    paintSea(ctx, lay, w, h);
    lay.islands.forEach(function (isl, i) { paintIsland(ctx, lay, i, w, h); });
  }

  // 描きためた絵。描くのに時間がかかるので（遅い端末で約0.6秒）、画面の大きさが変わるまで使い回す。
  // main.js が、タイトル画面を出す前に1度呼んでおく（地図へ変わるときに、動きが止まらないように）
  let kept = null;
  function sheet(lay, w, h, dpr) {
    const key = [w, h, dpr, Euclid.lang.now()].join(); // 島の名前のはばで、木の置き場所が変わる
    if (!kept || kept.key !== key) kept = { key: key, img: art.sheet(w, h, dpr, function (g) { paint(g, lay, w, h); }) };
    return kept.img;
  }

  // 水ぎわによせる白い波と、海のきらめき
  function surf(ctx, lay, w, h, now) {
    lay.islands.forEach(function (isl, i) {
      const thick = data.thickness(isl);
      ctx.save();
      ctx.beginPath(); // 島の上には出さない
      ctx.rect(0, 0, w, h);
      addShore(ctx, isl, data.SAND, 0, thick * 0.55);
      ctx.clip('evenodd');
      [0, 0.5].forEach(function (d) {
        const t = (now * 0.16 + d + i * 0.21) % 1;
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.75 * Math.sin(Math.PI * t)).toFixed(3) + ')';
        ctx.lineWidth = 1.5 + 2 * t;
        shore(ctx, isl, 1.075 - 0.08 * t, 0, thick * 0.6);
        ctx.stroke();
      });
      ctx.restore();
    });
    art.glints(ctx, [0, 0, w, h * 0.12], 8, now, 4, 7);
    art.glints(ctx, [0, h * 0.9, w, h], 8, now, 6, 7);
  }

  // ゆっくり流れる、雲のかげ
  function shade(ctx, w, h, now) {
    ctx.fillStyle = 'rgba(10, 60, 100, 0.055)';
    [0.3, 0.72, 0.5].forEach(function (y, k) {
      const r = Math.min(w, h) * (0.07 + k * 0.015), x = ((k * 0.41 + now * 0.008) % 1.3 - 0.15) * w;
      ctx.beginPath();
      [[-1.4, 0, 0.8], [-0.4, -0.35, 1.05], [0.7, -0.1, 0.95], [1.6, 0.1, 0.6]].forEach(function (p) {
        const cx = x + p[0] * r, cy = y * h + p[1] * r;
        ctx.moveTo(cx + p[2] * r, cy);
        ctx.ellipse(cx, cy, p[2] * r, p[2] * r * 0.6, 0, 0, TAU);
      });
      ctx.fill();
    });
  }

  Euclid.islandLand = { sheet: sheet, surf: surf, shade: shade };
})(typeof self !== 'undefined' ? self : this);
