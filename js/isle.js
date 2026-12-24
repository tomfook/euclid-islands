// 海にうかぶ、砂の島の絵（「宝の地図」の全部の面で使う）。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 島の上には、砂の色と質感のほかに何も置かない（木・石・草・貝は、目印や見つけた物に見える）
//   - 海の飾りも、輪に見える物は置かない。浅瀬と波は、岸の形にそわせる（木からの輪と、まぎれないように）
//   - 海の岩は、島から離し、画面の右はしに置く
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;
  const TAU = Math.PI * 2;
  const STEPS = 90;

  // shape: { x, y: 島のまんなか（画面の点）、r(a): 向き a の岸までの長さ、u: 1歩の長さ }
  // 岸を grow 歩だけ広げた道を足す
  function addShore(ctx, shape, grow, dy) {
    for (let i = 0; i < STEPS; i++) {
      const a = i / STEPS * TAU, r = shape.r(a) + grow * shape.u;
      const x = shape.x + Math.cos(a) * r, y = shape.y + dy + Math.sin(a) * r;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
  }
  function shore(ctx, shape, grow, dy) { ctx.beginPath(); addShore(ctx, shape, grow, dy); }

  function paint(ctx, view, shape) {
    const w = view.w, h = view.h, u = shape.u, q = art.rng(17), R = shape.r(0);
    const fill = function (grow, dy, c) { shore(ctx, shape, grow, dy); ctx.fillStyle = c; ctx.fill(); };
    ctx.fillStyle = art.lin(ctx, 0, 0, 0, h, ['#2aa5de', '#1b87cc', '#1370b5']);
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      const x = q() * w, y = q() * h, l = 14 + q() * 30;
      ctx.beginPath(); ctx.moveTo(x - l, y); ctx.quadraticCurveTo(x, y - l * 0.35, x + l, y); ctx.stroke();
    }
    // 浅瀬: 岸の形のまま、外へうすくなる
    for (let k = 9; k >= 0; k--) fill(0.3 + k * 0.13, 0, 'rgba(110, 226, 232, 0.13)');
    fill(0.34, u * 0.05, 'rgba(180, 250, 244, 0.5)');
    // 島の厚みと、ぬれた砂・かわいた砂
    fill(0.16, u * 0.13, '#b98a48');
    fill(0.16, 0, '#e2bd78');
    fill(0.02, 0, '#edcd8b');
    shore(ctx, shape, -0.1, 0);
    ctx.fillStyle = art.lin(ctx, 0, shape.y - R, 0, shape.y + R, ['#fbe8b4', '#f4d898', '#ecc983']);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = art.rad(ctx, shape.x - R * 0.25, shape.y - R * 0.45, 0, R * 1.5, ['rgba(255, 253, 230, 0.65)', 'rgba(255, 253, 230, 0)']);
    ctx.fillRect(shape.x - R * 1.4, shape.y - R * 1.4, R * 2.8, R * 2.8);
    // 風のあと（みじかい横の線）と砂のつぶ
    ctx.strokeStyle = 'rgba(190, 138, 66, 0.15)';
    for (let i = 0; i < 46; i++) {
      const x = shape.x + (q() * 2 - 1) * R, y = shape.y + (q() * 2 - 1) * R, l = u * (0.25 + q() * 0.45);
      ctx.beginPath(); ctx.moveTo(x - l, y); ctx.bezierCurveTo(x - l * 0.4, y - u * 0.07, x + l * 0.3, y + u * 0.06, x + l, y); ctx.stroke();
    }
    for (let i = 0; i < 420; i++) art.disc(ctx, shape.x + (q() * 2 - 1) * R * 1.1, shape.y + (q() * 2 - 1) * R * 1.1, 0.6 + q() * 1.2, q() < 0.5 ? 'rgba(160, 110, 50, 0.22)' : 'rgba(255, 255, 255, 0.45)');
    ctx.restore();
    // 海の岩（画面の右はしの、島から離れた所だけ。左は、地図の紙や文が出る）
    const m = Math.min(w, h);
    [[0.958, 0.33, 0.05], [0.925, 0.365, 0.028], [0.972, 0.62, 0.034]].forEach(function (p) {
      const x = p[0] * w, y = p[1] * h, s = p[2] * m, a = Math.atan2(y - shape.y, x - shape.x);
      if (Math.hypot(x - shape.x, y - shape.y) < shape.r(a) + u * 0.9 + s) return;
      ctx.fillStyle = 'rgba(200, 250, 250, 0.4)'; ctx.beginPath(); ctx.ellipse(x, y + s * 0.06, s * 0.85, s * 0.3, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(x, y); art.rock(ctx, s); ctx.restore();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y + s * 0.08, s * 0.68, s * 0.2, 0, 0.1, Math.PI - 0.1); ctx.stroke();
    });
  }

  // 動かない絵は、画面の大きさか島の形が変わったときだけ描き直す
  function create() {
    let img = null, key = '';
    function draw(ctx, view, shape, now) {
      const k = [view.w, view.h, view.dpr, shape.x, shape.y, shape.u, shape.r(0), shape.r(2)].join();
      if (k !== key) { key = k; img = art.sheet(view.w, view.h, view.dpr, function (g) { paint(g, view, shape); }); }
      art.stamp(ctx, img, 0, 0, view.dpr);
      // よせる波（岸の形にそう。島の上には出さない）
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, view.w, view.h);
      addShore(ctx, shape, 0.16, 0);
      ctx.clip('evenodd');
      [0, 0.5].forEach(function (d) {
        const t = (now * 0.17 + d) % 1;
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.85 * Math.sin(Math.PI * t)).toFixed(3) + ')';
        ctx.lineWidth = shape.u * (0.03 + 0.05 * t);
        shore(ctx, shape, 0.62 - 0.46 * t, 0);
        ctx.stroke();
      });
      ctx.restore();
      art.glints(ctx, [0, 0, view.w, view.h * 0.16], 9, now, 4, 7);
      art.glints(ctx, [0, view.h * 0.86, view.w, view.h], 9, now, 6, 7);
    }
    return { draw: draw };
  }

  Euclid.isle = { create: create };
})(typeof self !== 'undefined' ? self : this);
