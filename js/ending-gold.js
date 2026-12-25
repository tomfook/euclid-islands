// エンディングの「金の船出」（11本とも特別なはたのとき。ending-data.js の golden）だけの飾り。どれも時刻から場所が決まる（ending-fx.js と同じ）。
//
// 守ること:
//   - 帆のもようは金にしない（2まいの布を組んだことが見えなくなる）。金にするのは、木の所だけ
//   - 花火は11発のまま。金の雨は、さいごに いっせいに開いた11発のなごりとして降らせ、12発めに見える玉は出さない
//   - 石像の顔に、星も光もかけない。石像そのものが金になる
//   - 広い所をちらつかせない（光に弱い子のため）。きらめきは、1つずつ ばらばらに、小さく
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const fx = Euclid.endingFx, pics = Euclid.scenery, art = Euclid.endingArt;
  const TAU = Math.PI * 2;
  // 光の色（明るい金と、もっと明るい金）
  const RGB = '255,214,92', PALE = '255,246,200';
  const PAPER = ['#ffd23f', '#fff0a0', '#ffb81c', '#ffffff', '#ffd23f', '#e8443a']; // 紙ふぶきの色

  // 金の星。turn: 回す角、a: こさ
  function star(ctx, x, y, r, turn, a) {
    if (r <= 0.3 || a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, a);
    ctx.translate(x, y); ctx.rotate(turn || 0);
    art.put(ctx, 'goldstar', r, [-1.25, -1.25, 2.5, 2.5], function (g, k) { pics.star(g, k); }, 48);
    ctx.restore();
  }

  // 船のまわりの、小さなきらめき。b: 船 { x, y, s, tilt }、a: こさ
  const SPOTS = [[-0.95, -0.24], [-0.5, 0.1], [0.05, -0.2], [0.48, 0.14], [0.98, -0.22], [0, -1.98], [-0.6, -1.72], [0.6, -1.72], [-0.1, 0.22], [0.75, 0.02]];
  function glitter(ctx, b, now, a) {
    const t = b.tilt || 0;
    SPOTS.forEach(function (p, i) {
      const u = Math.max(0, Math.sin(now * 1.7 + i * 2.3)), k = u * u * u;
      fx.twinkle(ctx, b.x + (p[0] * Math.cos(t) - p[1] * Math.sin(t)) * b.s, b.y + (p[0] * Math.sin(t) + p[1] * Math.cos(t)) * b.s, b.s * 0.17 * k, '255,255,238', 0.95 * a * k);
    });
  }

  // 船のあとにのこる、金の光の道。水の上に うかんで、ゆれながら消える
  function trail(ctx, b, now, n) {
    const q = fx.seeded(31);
    for (let i = 0; i < n; i++) {
      const u = (now * 0.32 + i / n) % 1, side = q() - 0.5, x = b.x - b.s * (0.75 + u * 4.2), y = b.y + b.s * (0.4 + side * (0.1 + 0.28 * u) + 0.03 * Math.sin(now * 3 + i));
      const beat = 0.65 + 0.35 * Math.sin(now * 5 + i * 2.1), a = Math.min(1, u * 8) * (1 - u);
      if (i % 4 === 0) star(ctx, x, y - b.s * 0.02, b.s * 0.1 * (1 - 0.4 * u), now + i, a * 1.3);
      else fx.light(ctx, x, y, b.s * (0.09 + 0.05 * (i % 3)) * beat, i % 3 ? RGB : PALE, a * 1.2);
    }
  }

  // 船の上から、扇のように星がとび出す。t: とび出してからの秒
  function fountain(ctx, x, y, t, R, n, seed, life) {
    if (t < 0 || t > life) return;
    const q = fx.seeded(seed), k = 1 - Math.exp(-2.8 * t);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (((i + q()) / n) - 0.5) * 3.6, v = R * (0.5 + 0.5 * q()), z = R * (0.03 + 0.035 * q());
      star(ctx, x + Math.cos(a) * v * k, y + Math.sin(a) * v * k + R * 0.16 * t * t, z * Math.min(1, t * 8), t * (2 + 3 * q()) * (i % 2 ? 1 : -1), (life - t) / (life * 0.4));
    }
  }

  // 金の雨。空いちめんに、ゆっくり降る。t: 降りはじめてからの秒、h: 水平線まで、end: やむまでの秒
  function rain(ctx, w, h, t, n, end) {
    if (t < 0 || t > end) return;
    const q = fx.seeded(57), u = Math.min(w, h);
    for (let i = 0; i < n; i++) {
      const x0 = q(), born = q() * (end - 2.6), sp = 0.16 + 0.1 * q(), y0 = 0.02 + 0.5 * q(), z = u * (0.006 + 0.009 * q()), ph = q() * TAU, a = t - born;
      if (a < 0) continue;
      const x = x0 * w + Math.sin(a * 0.9 + ph) * u * 0.03, y = (y0 + sp * a) * h, fade = Math.min(1, a / 0.5) * Math.min(1, Math.max(0, (h - y) / (h * 0.12))) * Math.min(1, (end - t) / 1.2);
      if (fade <= 0) continue;
      for (let j = 4; j >= 1; j--) fx.light(ctx, x - Math.cos(a * 0.9 + ph) * j * u * 0.002, y - j * z * 1.5, z * (1.1 - j * 0.16), '255,158,24', fade * (0.6 - j * 0.1));
      fx.light(ctx, x, y, z * 2.4, i % 3 ? '255,176,36' : RGB, fade * (0.8 + 0.2 * Math.sin(a * 4 + ph)));
    }
  }

  // 海にちらばる、金の光（手前ほど大きい）。a: こさ
  function sea(ctx, w, y0, h, now, n, a) {
    if (a <= 0) return;
    const q = fx.seeded(43);
    for (let i = 0; i < n; i++) {
      const d = q(), x = q() * w, y = y0 + (h - y0) * (0.04 + 0.94 * d), k = Math.max(0, Math.sin(now * (0.8 + q()) + i * 2.4));
      fx.twinkle(ctx, x, y, (3 + d * 9) * k, '255,232,140', 0.85 * a * k);
    }
  }

  Euclid.endingGold = { RGB: RGB, PALE: PALE, PAPER: PAPER, star: star, glitter: glitter, trail: trail, fountain: fountain, rain: rain, sea: sea };
})(typeof self !== 'undefined' ? self : this);
