// 面のはじめに出す「いま何面か」のふだ。どのゲームも同じ絵を使う。
// 木のふだに大きな数字と、面の数だけの丸（いまの面までぬる）が出て、少しのあいだ見えてから消える。
// 遊びは止めない（ふだが出ているあいだも、下の画面をさわれる）。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const IN = 0.35; // 出てくる時間（秒）
  const HOLD = 1.25; // 見えている時間
  const OUT = 0.4; // 消える時間

  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  // t: 面が始まってからの秒数
  function active(t) { return t >= 0 && t < IN + HOLD + OUT; }

  // index: いまの面（0 から）。total: 面の数
  function draw(ctx, w, h, index, total, t) {
    if (!active(t)) return;
    const kin = clamp01(t / IN);
    const kout = clamp01((t - IN - HOLD) / OUT);
    const c = 1.70158;
    const pop = 1 + (c + 1) * Math.pow(kin - 1, 3) + c * Math.pow(kin - 1, 2); // 少し行きすぎて戻る
    const alpha = 1 - kout;
    const S = Math.max(90, Math.min(w, h) * 0.26); // ふだの高さ
    const W = Math.max(S * 1.15, S * 0.42 * total + S * 0.3);
    ctx.save();
    // 画面を少し暗くして、ふだを目立たせる
    ctx.fillStyle = 'rgba(20, 20, 30, ' + (0.22 * Math.min(kin, alpha)).toFixed(3) + ')';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = alpha;
    ctx.translate(w / 2, h * 0.42 - kout * S * 0.3);
    ctx.scale(pop, pop);
    ctx.rotate(-0.04);
    // ふだ
    const art = Euclid.scenery;
    [-1, 1].forEach(function (k) { // 両わきの葉と花
      ctx.save(); ctx.translate(k * W * 0.5, S * 0.42); ctx.scale(k, -1);
      art.cornerFronds(ctx, S * 0.36, 0);
      ctx.restore();
    });
    art.wood(ctx, 0, 0, W * 1.06, S * 1.06, { dark: true, line: '#7d4c22' });
    art.wood(ctx, 0, 0, W * 0.92, S * 0.88, { line: 'rgba(120, 75, 25, 0.5)', lineWidth: 2 });
    [[-0.5, 0.44, 0.13, '#ff7d92', '#d3204f'], [0.5, 0.44, 0.1, '#ffd05a', '#f07f1e']].forEach(function (f) { ctx.save(); ctx.translate(f[0] * W, f[1] * S); art.hibiscus(ctx, S * f[2], f[0], f[3], f[4]); ctx.restore(); });
    // 数字
    ctx.fillStyle = '#5a3d1c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 ' + Math.round(S * 0.6) + 'px ' + FONT;
    ctx.fillText(String(index + 1), 0, -S * 0.1);
    // 面の数だけの丸
    const gap = S * 0.2;
    for (let i = 0; i < total; i++) {
      const x = (i - (total - 1) / 2) * gap;
      ctx.beginPath();
      ctx.arc(x, S * 0.33, i === index ? S * 0.065 : S * 0.045, 0, TAU);
      ctx.fillStyle = i <= index ? '#e8962e' : 'rgba(90, 61, 28, 0.25)';
      ctx.fill();
    }
    ctx.restore();
  }

  Euclid.faceBanner = { draw: draw, active: active, LENGTH: IN + HOLD + OUT };
})(typeof self !== 'undefined' ? self : this);
