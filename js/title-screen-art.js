// 「タイトル画面」の絵: 3つの島と、子どもの乗った船（船は「宝の地図」でも使う）。
//
// 決まり:
//   - 日は、画面のまんなか（鏡の島の、2つの山のあいだ）にある
//   - 鏡の島は、山も木も明るさも、左右がまったく同じ（右がわを描いて、左は裏返す）
//   - 船の帆に、「大きな帆」のもよう（青とオレンジの布）は描かない（答えなので）
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;
  const TAU = Math.PI * 2;

  function poly(ctx, pts, fill, stroke, width) {
    ctx.beginPath();
    pts.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (!stroke) return;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  // 島の絵（水ぎわのまんなかが原点）。日は画面のまんなか（鏡の島の、2つの山のあいだ）にあるので、
  // 左の島は右がわ、右の島は左がわが明るい。鏡の島は、明るさも左右で同じ（左右が同じ山、を崩さない）
  function island(ctx, i, s) {
    const sand = function () {
      ctx.fillStyle = art.lin(ctx, 0, -s * 0.17, 0, 0, ['#fbe7ae', '#e8c67c']);
      ctx.beginPath(); ctx.ellipse(0, 0, s * 1.15, s * 0.17, 0, Math.PI, TAU); ctx.fill();
    };
    const grass = function (ry) {
      ctx.fillStyle = art.lin(ctx, 0, -s * ry, 0, -s * 0.05, ['#9ad873', '#57a957']);
      ctx.beginPath(); ctx.ellipse(0, -s * 0.05, s * 0.98, s * ry, 0, Math.PI, TAU); ctx.fill();
    };
    const plant = function (list, draw) {
      list.forEach(function (t) { ctx.save(); ctx.translate(t[0] * s, -t[1] * s); draw(t); ctx.restore(); });
    };
    sand();
    if (i === 0) {
      // まるい山: 木がこんもり茂る。右上が明るい
      const R = s * 0.72, y0 = -s * 0.06;
      ctx.save();
      ctx.beginPath(); ctx.arc(0, y0, R, Math.PI, TAU); ctx.closePath();
      ctx.fillStyle = art.rad(ctx, R * 0.35, y0 - R * 0.55, R * 0.05, R * 1.35, ['#b4e57e', '#6fbf62', '#3b9155']);
      ctx.fill();
      ctx.clip();
      // 木のかたまり。上から順に重ね、大きさも場所もばらばらにする
      const q = art.rng(7), clumps = [];
      for (let k = 0; k < 150; k++) clumps.push([(q() * 2 - 1) * R, q(), R * (0.05 + q() * 0.075), q()]);
      clumps.sort(function (a, b) { return a[1] - b[1]; });
      clumps.forEach(function (c) {
        const x = c[0], y = y0 - R * 1.02 + c[1] * R * 1.05, rr = c[2], lit = Math.max(0, Math.min(1, 0.45 + x / R * 0.4 - (c[1] - 0.4) * 0.3 + (c[3] - 0.5) * 0.35));
        ctx.fillStyle = 'rgba(24, 100, 62, 0.22)';
        ctx.beginPath(); ctx.ellipse(x - rr * 0.1, y + rr * 0.35, rr * 1.15, rr, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = art.rad(ctx, x + rr * 0.3, y - rr * 0.35, 0, rr * 1.15, ['rgb(' + Math.round(125 + lit * 75) + ',' + Math.round(195 + lit * 40) + ',' + Math.round(100 + lit * 25) + ')', 'rgb(' + Math.round(70 + lit * 60) + ',' + Math.round(158 + lit * 35) + ',' + Math.round(84 + lit * 15) + ')']);
        ctx.beginPath(); ctx.ellipse(x, y, rr * 1.1, rr * 0.92, 0, 0, TAU); ctx.fill();
      });
      ctx.fillStyle = art.lin(ctx, -R, 0, R, 0, ['rgba(18, 80, 80, 0.4)', 'rgba(18, 80, 80, 0)', 'rgba(255, 240, 160, 0.22)']);
      ctx.fillRect(-R, y0 - R, 2 * R, R);
      ctx.restore();
      grass(0.13);
      plant([[-0.72, 0.09, 0.2, 0], [-0.52, 0.07, 0.24, 1], [-0.2, 0.06, 0.2, 2], [0.1, 0.06, 0.25, 1], [0.42, 0.06, 0.2, 0]], function (t) { art.roundTree(ctx, s * t[2], t[3]); });
      ctx.save(); ctx.translate(s * 0.68, -s * 0.07); art.palm(ctx, s * 0.36, -0.16); ctx.restore();
      ctx.save(); ctx.translate(s * 0.86, -s * 0.05); art.palm(ctx, s * 0.55, 0.24); ctx.restore();
    } else if (i === 1) {
      // 左右がまったく同じ2つの山。右を描いて、左は裏返す
      const half = function () {
        const P = [0.48, 0.98], base = 0.06;
        // 外がわと、内がわ（日の当たる面）
        poly(ctx, [[s * 0.95, -s * base], [s * P[0], -s * P[1]], [0, -s * base]], art.lin(ctx, 0, -s, 0, 0, ['#7fb8c8', '#4f8a9c']));
        poly(ctx, [[0, -s * base], [s * P[0], -s * P[1]], [s * 0.42, -s * 0.62], [s * 0.5, -s * 0.4], [s * 0.4, -s * base]], art.lin(ctx, 0, -s, 0, 0, ['#c9e6e2', '#86bfc0']));
        const snow = [[0.62, 0.71], [0.48, 0.98], [0.34, 0.71], [0.41, 0.64], [0.48, 0.72], [0.55, 0.64]].map(function (p) { return [s * p[0], -s * p[1]]; });
        poly(ctx, snow, '#ffffff');
        poly(ctx, [[0.62, 0.71], [0.48, 0.98], [0.46, 0.8], [0.5, 0.7], [0.55, 0.64]].map(function (p) { return [s * p[0], -s * p[1]]; }), 'rgba(140, 185, 215, 0.55)');
      };
      const trees = function () {
        [[0.2, 0.1, 0.2, 2], [0.36, 0.13, 0.24, 0], [0.55, 0.14, 0.22, 2], [0.72, 0.12, 0.24, 0], [0.12, 0.05, 0.17, 0], [0.86, 0.07, 0.18, 2], [0.46, 0.06, 0.2, 0], [0.64, 0.05, 0.18, 2]].forEach(function (t) {
          ctx.save(); ctx.translate(t[0] * s, -t[1] * s); art.pointTree(ctx, s * t[2], t[3]); ctx.restore();
        });
      };
      const both = function (draw) { [1, -1].forEach(function (k) { ctx.save(); ctx.scale(k, 1); draw(); ctx.restore(); }); };
      both(half);
      grass(0.2);
      both(trees);
    } else {
      // 三角の山: 左の面が日なた、右の面が日かげ
      const A = [-s * 0.3, -s * 0.06], T = [s * 0.27, -s * 0.95], B = [s * 0.84, -s * 0.06], M = [s * 0.42, -s * 0.06];
      poly(ctx, [A, T, B], art.lin(ctx, 0, -s, 0, 0, ['#5fae68', '#2f8559']));
      poly(ctx, [A, T, M], art.lin(ctx, 0, -s, 0, 0, ['#d2ee8c', '#7cc566']));
      ctx.save();
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(T[0], T[1]); ctx.lineTo(B[0], B[1]); ctx.closePath(); ctx.clip();
      // だんだん畑のような、水平な帯
      for (let k = 1; k < 6; k++) { ctx.fillStyle = k % 2 ? 'rgba(20, 100, 70, 0.10)' : 'rgba(255, 255, 200, 0.10)'; ctx.fillRect(-s, -s * (0.95 - k * 0.15), 2 * s, s * 0.075); }
      ctx.restore();
      grass(0.15);
      plant([[0.02, 0.1, 0.2, 1], [0.2, 0.08, 0.24, 0], [0.42, 0.08, 0.2, 1], [0.62, 0.09, 0.24, 0], [0.8, 0.06, 0.17, 1], [-0.86, 0.05, 0.15, 1]], function (t) { art.pointTree(ctx, s * t[2], t[3]); });
      const u = s * 0.24;
      art.oval(ctx, -s * 0.56, -s * 0.11, u * 0.8, u * 0.18, 'rgba(30, 70, 40, 0.3)');
      for (let k = 0; k < 3; k++) {
        ctx.save();
        ctx.translate(-s * 0.58, -s * 0.12 - k * u);
        Euclid.games.shadow.drawBlock(ctx, u, k, k === 2);
        ctx.restore();
      }
    }
  }

  // 子どもの乗った船（水ぎわの少し上が原点。はばは約 u * 2.3）
  function boat(ctx, u, time) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#6e4a26';
    ctx.lineWidth = u * 0.07;
    ctx.beginPath();
    ctx.moveTo(u * 0.18, 0);
    ctx.lineTo(u * 0.18, -u * 1.75);
    ctx.stroke();
    // 風をはらんだ帆
    ctx.beginPath(); ctx.moveTo(u * 0.25, -u * 1.72); ctx.quadraticCurveTo(u * 0.98, -u * 1.05, u * 1.06, -u * 0.35); ctx.quadraticCurveTo(u * 0.62, -u * 0.24, u * 0.25, -u * 0.35); ctx.closePath();
    ctx.fillStyle = art.lin(ctx, u * 0.25, 0, u * 1.05, 0, ['#ffffff', '#fff4d6', '#f3d9a4']);
    ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(232, 74, 60, 0.85)'; ctx.fillRect(0, -u * 0.86, u * 1.2, u * 0.17); ctx.restore();
    ctx.strokeStyle = '#a9772f'; ctx.lineWidth = u * 0.04; ctx.stroke();
    poly(ctx, [[u * 0.11, -u * 1.5], [-u * 0.28, -u * 1.36], [u * 0.11, -u * 1.22]], '#e84a3c');
    ctx.save();
    ctx.translate(-u * 0.42, u * 0.06);
    Euclid.games.shadow.drawKid(ctx, u * 0.95, '#e8743b', time * 2);
    ctx.restore();
    // 船の体（子どもの足は、この向こうにかくれる）
    const hull = function () {
      ctx.beginPath();
      ctx.moveTo(-u * 1.05, -u * 0.18);
      ctx.lineTo(u * 1.2, -u * 0.18);
      ctx.quadraticCurveTo(u, u * 0.42, u * 0.6, u * 0.42);
      ctx.lineTo(-u * 0.65, u * 0.42);
      ctx.quadraticCurveTo(-u * 0.95, u * 0.36, -u * 1.05, -u * 0.18);
      ctx.closePath();
    };
    hull();
    ctx.fillStyle = art.lin(ctx, 0, -u * 0.18, 0, u * 0.42, ['#d29a58', '#a56c33', '#7d4c22']);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(90, 50, 20, 0.55)';
    ctx.lineWidth = u * 0.03;
    [0.02, 0.2].forEach(function (y) { ctx.beginPath(); ctx.moveTo(-u * 1.1, u * y); ctx.quadraticCurveTo(0, u * (y + 0.06), u * 1.2, u * y); ctx.stroke(); });
    ctx.restore();
    hull();
    ctx.strokeStyle = '#6e4a26';
    ctx.lineWidth = u * 0.05;
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#f0c27c';
    ctx.lineWidth = u * 0.09;
    ctx.beginPath(); ctx.moveTo(-u * 1.03, -u * 0.18); ctx.lineTo(u * 1.18, -u * 0.18); ctx.stroke();
  }

  // 海にうかんで、ゆれている船と、船の下の波
  function afloat(ctx, x, y, u, time) {
    ctx.save();
    ctx.translate(x, y + Math.sin(time * 1.8) * u * 0.07);
    ctx.rotate(Math.sin(time * 1.4) * 0.04);
    boat(ctx, u, time);
    ctx.restore();
    ctx.lineWidth = u * 0.06;
    ctx.lineCap = 'round';
    [[1.5, 0.44, 0.62, 1.35, 0.8], [1.15, 0.6, 0.76, 1.0, 0.4]].forEach(function (f, k) {
      const m = Math.sin(time * 2 + k) * u * 0.05;
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + f[4] + ')';
      ctx.beginPath();
      ctx.moveTo(x - u * f[0] + m, y + u * f[1]);
      ctx.quadraticCurveTo(x, y + u * f[2], x + u * f[3] + m, y + u * (f[1] - 0.04));
      ctx.stroke();
    });
  }

  Euclid.titleScreenArt = { island: island, afloat: afloat };
})(typeof self !== 'undefined' ? self : this);
