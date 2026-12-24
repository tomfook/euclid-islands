// 「流木の三角」の背景（波打ちぎわの砂浜）の絵。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 飾りは画面のすみとはしだけに置く。棒を組む所には、何も置かない
//   - 棒に見える物（流木・まっすぐな草の葉）は、どこにも置かない
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;
  const STEPS = 48; // 水ぎわを、何本の線で描くか

  // 水ぎわの高さ。sea: 海の深さ（画面の上のはしから）
  function shoreY(view, sea, x) {
    const t = x / view.w;
    return sea + (Math.sin(t * 5.2 + 0.6) * 0.012 + Math.sin(t * 11 + 2) * 0.005) * view.h;
  }
  // 画面の上のはしから、水ぎわ + dy までをぬる
  function fillWater(ctx, view, sea, dy, fill) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let i = 0; i <= STEPS; i++) { const x = view.w * i / STEPS; ctx.lineTo(x, shoreY(view, sea, x) + dy); }
    ctx.lineTo(view.w, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  // 動かない絵: 砂・ぬれた砂・ヤシのかげ・すみの草花・貝
  function paint(ctx, view, sea) {
    const w = view.w, h = view.h, m = Math.min(w, h), q = art.rng(31);
    const at = function (x, y, draw) { ctx.save(); ctx.translate(x, y); draw(); ctx.restore(); };
    ctx.fillStyle = art.lin(ctx, 0, 0, 0, h, ['#fbe9b9', '#f8dfa2', '#efcd88']);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = art.rad(ctx, w * 0.5, h * 0.5, 0, Math.max(w, h) * 0.6, ['rgba(255, 252, 226, 0.75)', 'rgba(255, 252, 226, 0)']);
    ctx.fillRect(0, 0, w, h);
    // 風のあとと、砂のつぶ
    ctx.lineCap = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(196, 146, 74, 0.13)';
    for (let i = 0; i < 46; i++) {
      const x = q() * w, y = h * 0.18 + q() * h * 0.82, l = 30 + q() * 60;
      ctx.beginPath(); ctx.moveTo(x - l, y); ctx.bezierCurveTo(x - l * 0.4, y - 7, x + l * 0.3, y + 6, x + l, y - 1); ctx.stroke();
    }
    for (let i = 0; i < 260; i++) art.disc(ctx, q() * w, q() * h, 0.7 + q() * 1.3, q() < 0.5 ? 'rgba(160, 110, 50, 0.2)' : 'rgba(255, 255, 255, 0.4)');
    // ぬれた砂
    fillWater(ctx, view, sea, h * 0.035, 'rgba(176, 124, 62, 0.28)');
    fillWater(ctx, view, sea, h * 0.018, 'rgba(176, 124, 62, 0.22)');
    // ヤシのかげ
    [[w * 1.02, h * 0.66, Math.PI, 0.9], [-w * 0.02, h * 0.6, 0, 0.8]].forEach(function (p) {
      [-0.75, -0.35, 0.05, 0.45, 0.85].forEach(function (a) { art.frond(ctx, p[0], p[1], p[2] + a, m * 0.27 * p[3], m * 0.036, 0.04, 'rgba(150, 100, 50, 0.13)', null, 14); });
    });
    // 下のすみの葉と花
    [[0, 1], [w, -1]].forEach(function (c, i) {
      at(c[0], h, function () { ctx.scale(c[1], -1); art.cornerFronds(ctx, m * 0.19, 0); });
      [[0.05, 0.045, 0.045, '#ff7d92', '#d3204f'], [0.115, 0.03, 0.03, '#ffd05a', '#f07f1e']].slice(i).forEach(function (f, k) {
        at(c[0] + c[1] * f[0] * m, h - f[1] * m, function () { art.hibiscus(ctx, f[2] * m, k + i, f[3], f[4]); });
      });
    });
    // はしの貝と石
    const y1 = sea + h * 0.075;
    at(w * 0.045, y1, function () { art.starfish(ctx, m * 0.022, 0.3); });
    at(w * 0.955, y1 + h * 0.02, function () { art.shell(ctx, m * 0.022, '#ffc2c8'); });
    at(w * 0.915, y1 - h * 0.012, function () { art.shell(ctx, m * 0.015, '#fff3df'); });
    at(w * 0.975, h * 0.44, function () { art.rock(ctx, m * 0.04); });
    at(w * 0.022, h * 0.38, function () { art.rock(ctx, m * 0.032); });
  }

  // view: { w, h, dpr }、sea: 海の深さ。動かない絵は、画面か海の深さが変わったときだけ描き直す
  function create() {
    let img = null, key = '';
    function draw(ctx, view, sea, now) {
      const k = [view.w, view.h, view.dpr, sea].join();
      if (k !== key) {
        key = k;
        img = art.sheet(view.w, view.h, view.dpr, function (g) { paint(g, view, sea); });
      }
      art.stamp(ctx, img, 0, 0, view.dpr);
      // よせては返す波
      const t = Math.sin(now * 0.8) * view.h * 0.008;
      fillWater(ctx, view, sea, t + view.h * 0.007, 'rgba(255, 255, 255, 0.95)');
      fillWater(ctx, view, sea, t, '#aeeef0');
      fillWater(ctx, view, sea, t * 0.6 - view.h * 0.014, art.lin(ctx, 0, 0, 0, sea, ['#1f93d2', '#35b5dc', '#7fe0e4']));
      art.glints(ctx, [0, 4, view.w, sea * 0.8], 16, now, 8, 7);
    }
    return { draw: draw };
  }

  Euclid.triangleBeach = { create: create };
})(typeof self !== 'undefined' ? self : this);
