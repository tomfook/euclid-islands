// 画面の上に出す、説明の文字のふだ（「流木の三角」「ひかりの洞窟」「大きな帆」「ふたつの灯台」「合わせ鏡と 三つ子の竜」が使う）。
// 文は、各ゲームの面データ（triangle-levels.js / laser-levels.js / pythagoras-levels.js / shoot-levels.js / rail-levels.js の hintText）が持つ。
// 答え（学びの芯や、予想の当たり方）は、決して書かない。書いてよいのは、問いかけ・操作・起きたことだけ。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const TOP = 42; // しるしの列のすぐ下
  const LINES = 2; // いつも2行ぶんの場所をあけておく（文が変わっても、下の絵の大きさは変わらない）

  function size(w, h) { return Math.max(14, Math.min(22, Math.min(w, h) * 0.03)); }
  function height(fs, n) { return fs * 1.45 * n + fs * 0.7; }
  // 説明の下のはし。ゲームの絵は、ここより下に置く
  function bottom(w, h) { return TOP + height(size(w, h), LINES) + 8; }

  function draw(ctx, w, h, lines) {
    if (!lines.length) return;
    lines = lines.map(Euclid.lang.say);
    let fs = size(w, h);
    const boxH = height(fs, lines.length);
    ctx.save();
    ctx.font = '800 ' + fs + 'px ' + FONT;
    let tw = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
    const room = w - 24 - fs * 1.4;
    if (tw > room) { // 長い文は、幅におさまる大きさにする
      fs *= room / tw;
      tw = room;
      ctx.font = '800 ' + fs + 'px ' + FONT;
    }
    Euclid.scenery.wood(ctx, w / 2, TOP + boxH / 2, tw + fs * 1.6, boxH, { lineWidth: 3 });
    ctx.fillStyle = '#5a3d1c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach(function (l, i) { ctx.fillText(l, w / 2, TOP + boxH / 2 + fs * 1.45 * (i - (lines.length - 1) / 2)); });
    ctx.restore();
  }

  Euclid.hintPlate = { draw: draw, bottom: bottom };
})(typeof self !== 'undefined' ? self : this);
