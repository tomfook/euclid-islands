// 「ひかりの洞窟」の的の絵。
//
// 的は面ごとに決まっている（面1: 水晶の石、面2: 光の花、面3: 竜のたまご）。光が当たると、光る・ひらく・かえる。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 当てる前の絵は、どれも半径 r の丸をうめる（当たりは丸で決めるので、絵のすき間に光が当たる場所を作らない）。
//     丸の外へはみ出すのは、当たったあとだけ（e2e/laser.play.js が、絵の点を読んで確かめる）
//   - しん（どまんなかの点）は、当てる前もあとも、的のまんなかに、かくさずにかく
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid.laserTargets = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TAU = Math.PI * 2;
  const FACES = ['geode', 'flower', 'egg']; // 面1・面2・面3の的
  // 当たったときの光の色（赤, 緑, 青）
  const LIGHT = { geode: '205, 175, 255', flower: '255, 175, 220', egg: '159, 245, 200' };

  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  // 少し行きすぎてから戻る動き（0 → 1）
  function overshoot(t) {
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  }

  // 2つの色（#rrggbb）の間
  function mix(a, b, k) {
    const part = function (s, i) { return parseInt(s.slice(i, i + 2), 16); };
    return 'rgb(' + [1, 3, 5].map(function (i) { return Math.round(part(a, i) + (part(b, i) - part(a, i)) * k); }).join(',') + ')';
  }

  function path(ctx, pts) {
    ctx.beginPath();
    pts.forEach(function (p, i) {
      if (i) ctx.lineTo(p[0], p[1]);
      else ctx.moveTo(p[0], p[1]);
    });
  }

  function poly(ctx, pts) {
    path(ctx, pts);
    ctx.closePath();
  }

  function disc(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
  }

  // 以下の絵は、どれも原点が的のまんなか。r: 半径、k: 0（当てる前）〜 1（当たったあと）、u: 線の太さの単位

  // 水晶の石: 割った丸い岩の中に、水晶がつまっている
  function geode(ctx, r, k, u) {
    const rim = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      const q = r * (i % 2 ? 1 : 0.96);
      rim.push([Math.cos(a) * q, Math.sin(a) * q]);
    }
    poly(ctx, rim);
    ctx.fillStyle = '#8b7a69';
    ctx.fill();
    ctx.strokeStyle = '#4a3c30';
    ctx.lineWidth = 2.5 * u;
    ctx.stroke();
    ctx.fillStyle = mix('#d9cbb5', '#fff6dc', k);
    disc(ctx, 0, 0, r * 0.82);
    ctx.fill();
    ctx.fillStyle = mix('#33205c', '#7a4be0', k);
    disc(ctx, 0, 0, r * 0.75);
    ctx.fill();
    // 内がわへ向かってのびる水晶（外の輪と内の輪）
    [
      { n: 11, from: 0.75, to: 0.4, w: 0.15, turn: 0 },
      { n: 9, from: 0.56, to: 0.16, w: 0.14, turn: 0.3 },
    ].forEach(function (ring) {
      for (let i = 0; i < ring.n; i++) {
        const x0 = r * ring.from;
        const x1 = r * (ring.to + (i % 3) * 0.05);
        const h = r * ring.w;
        ctx.save();
        ctx.rotate((i / ring.n) * TAU + ring.turn);
        poly(ctx, [[x0, -h], [x1 + h, -h], [x1, 0], [x0, 0]]);
        ctx.fillStyle = i % 2 ? mix('#8f6bd0', '#f3e6ff', k) : mix('#7a58bd', '#d9bcff', k);
        ctx.fill();
        poly(ctx, [[x0, h], [x1 + h, h], [x1, 0], [x0, 0]]);
        ctx.fillStyle = mix('#5a3d9a', '#b388ff', k);
        ctx.fill();
        poly(ctx, [[x0, -h], [x1 + h, -h], [x1, 0], [x1 + h, h], [x0, h]]);
        ctx.strokeStyle = mix('#2a1850', '#ffffff', k * 0.8);
        ctx.lineWidth = 1.2 * u;
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  // 光の花: かたいつぼみが、ひらく
  function flower(ctx, r, k, u) {
    const b = overshoot(k);
    // 葉
    ctx.fillStyle = '#4f8a4a';
    ctx.strokeStyle = '#264a28';
    ctx.lineWidth = 2 * u;
    for (let i = 0; i < 6; i++) {
      const tip = r * (0.98 + 0.17 * b);
      ctx.save();
      ctx.rotate((i / 6) * TAU + 0.5);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.4);
      ctx.quadraticCurveTo(r * 0.9, -r * 0.5, tip, 0);
      ctx.quadraticCurveTo(r * 0.9, r * 0.5, 0, r * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    if (k < 1) {
      ctx.globalAlpha *= 1 - k;
      ctx.fillStyle = '#5f7d4c';
      disc(ctx, 0, 0, r * 0.98);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    // 花びら（外・中・内）。とじている間は、的の丸からはみ出さない
    ctx.save();
    if (k < 1) {
      disc(ctx, 0, 0, r * (1 + 0.8 * b));
      ctx.clip();
    }
    [
      { n: 5, len: [0.92, 1.5], w: [0.95, 0.6], color: ['#6f9158', '#ff9ad5'] },
      { n: 5, len: [0.68, 1.08], w: [0.8, 0.42], color: ['#8d7a9c', '#ffc1e6'] },
      { n: 4, len: [0.42, 0.66], w: [0.5, 0.28], color: ['#b58fc0', '#ffe6f5'] },
    ].forEach(function (ring, j) {
      const L = r * (ring.len[0] + (ring.len[1] - ring.len[0]) * b);
      const W = r * (ring.w[0] + (ring.w[1] - ring.w[0]) * b);
      const twist = (1 - k) * r * 0.28;
      ctx.fillStyle = mix(ring.color[0], ring.color[1], k);
      ctx.strokeStyle = mix('#4a2c68', '#d85aa6', k);
      ctx.lineWidth = 1.8 * u;
      for (let i = 0; i < ring.n; i++) {
        ctx.save();
        ctx.rotate((i / ring.n) * TAU + j * 0.35 + (1 - k) * 0.5);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(L * 0.3, -W, L * 0.9, -W + twist, L, twist * 0.6);
        ctx.bezierCurveTo(L * 0.9, W + twist, L * 0.3, W * 0.8, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    });
    ctx.restore();
    // おしべ
    if (k > 0) {
      ctx.fillStyle = 'rgba(255, 214, 90, ' + k.toFixed(3) + ')';
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        disc(ctx, Math.cos(a) * r * 0.24 * b, Math.sin(a) * r * 0.24 * b, r * 0.06);
        ctx.fill();
      }
    }
  }

  function eggShell(ctx, r, u) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.6, r * 0.7, 0, 0, TAU);
    ctx.fillStyle = '#f2ead2';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#5fae8c';
    [[-0.36, -0.3, 0.15], [0.32, -0.42, 0.12], [0.42, 0.08, 0.14], [-0.42, 0.2, 0.12], [0.12, 0.46, 0.16], [-0.05, -0.6, 0.1]].forEach(function (s) {
      disc(ctx, s[0] * r, s[1] * r, s[2] * r);
      ctx.fill();
    });
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.6, r * 0.7, 0, 0, TAU);
    ctx.strokeStyle = '#6b5a38';
    ctx.lineWidth = 2.2 * u;
    ctx.stroke();
    ctx.restore();
  }

  function babyDragon(ctx, r, u) {
    const line = '#1f5a42';
    ctx.strokeStyle = line;
    ctx.lineWidth = 2 * u;
    [-1, 1].forEach(function (s) {
      // つばさ
      ctx.fillStyle = '#3f9a74';
      ctx.beginPath();
      ctx.moveTo(s * r * 0.35, r * 0.25);
      ctx.quadraticCurveTo(s * r * 1.15, -r * 0.35, s * r * 1.2, r * 0.1);
      ctx.quadraticCurveTo(s * r * 0.95, r * 0.1, s * r * 0.85, r * 0.35);
      ctx.quadraticCurveTo(s * r * 0.65, r * 0.25, s * r * 0.35, r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // つの
      ctx.fillStyle = '#ffe0a0';
      poly(ctx, [[s * r * 0.18, -r * 0.42], [s * r * 0.4, -r * 0.8], [s * r * 0.46, -r * 0.3]]);
      ctx.fill();
      ctx.stroke();
    });
    // 顔
    ctx.fillStyle = '#67cf9f';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.58, r * 0.54, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d8f7e2';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.2, r * 0.36, r * 0.22, 0, 0, TAU);
    ctx.fill();
    [-1, 1].forEach(function (s) {
      ctx.fillStyle = '#20302a';
      ctx.beginPath();
      ctx.ellipse(s * r * 0.26, -r * 0.1, r * 0.1, r * 0.14, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      disc(ctx, s * r * 0.26 + r * 0.03, -r * 0.15, r * 0.045);
      ctx.fill();
      ctx.fillStyle = line;
      disc(ctx, s * r * 0.09, r * 0.1, r * 0.03);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 130, 130, 0.6)';
      disc(ctx, s * r * 0.44, r * 0.1, r * 0.08);
      ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(0, r * 0.15, r * 0.13, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  // 竜のたまご: 巣のたまごが割れて、ちび竜が顔を出す。しんは、下に残る殻にある
  function egg(ctx, r, k, u) {
    // 巣
    ctx.fillStyle = '#6b4a28';
    disc(ctx, 0, 0, r);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.07;
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * TAU;
      const q = r * (0.82 + 0.1 * ((i % 3) - 1));
      const q2 = Math.min(q * 1.06, r * 0.95);
      ctx.strokeStyle = ['#a87a44', '#8a6034', '#c2955a'][i % 3];
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.32) * q, Math.sin(a - 0.32) * q);
      ctx.lineTo(Math.cos(a + 0.32) * q2, Math.sin(a + 0.32) * q2);
      ctx.stroke();
    }
    ctx.fillStyle = '#3a2614';
    disc(ctx, 0, 0, r * 0.7);
    ctx.fill();
    if (k <= 0) {
      eggShell(ctx, r, u);
      return;
    }
    ctx.save();
    ctx.translate(0, -r * 0.52 * overshoot(k));
    babyDragon(ctx, r, u);
    ctx.restore();
    // 割れて残った、下の殻
    const crack = [];
    for (let i = 0; i <= 8; i++) crack.push([r * (-0.6 + (1.2 * i) / 8), -r * (i % 2 ? 0.3 : 0.14)]);
    ctx.save();
    poly(ctx, crack.concat([[r, r], [-r, r]]));
    ctx.clip();
    eggShell(ctx, r, u);
    ctx.restore();
    ctx.strokeStyle = '#6b5a38';
    ctx.lineWidth = 2 * u;
    path(ctx, crack);
    ctx.stroke();
  }

  const ART = {
    geode: { draw: geode, core: '#f0e2ff', edge: '#2a1850' },
    flower: { draw: flower, core: '#fff0b0', edge: '#7a5200' },
    egg: { draw: egg, core: '#ffcf5a', edge: '#8a5a10' },
  };

  // 的を、いまの原点にかく。k: 0（当てる前）〜 1（当たったあと）。coreR: しんの半径（0 ならかかない）
  function draw(ctx, kind, r, k, coreR) {
    const art = ART[kind];
    const u = Math.min(r / 43, 1.6); // 小さくかくときは、線も細くする
    k = clamp01(k);
    ctx.save();
    ctx.lineJoin = 'round';
    art.draw(ctx, r, k, u);
    ctx.restore();
    if (k < 1) { // まるみ（丸の中だけ。左上が明るく、右下がこい）
      ctx.save();
      ctx.globalAlpha *= 1 - k;
      disc(ctx, 0, 0, r * 0.98);
      const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, -r * 0.1, -r * 0.1, r * 1.12);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
      g.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
      g.addColorStop(0.62, 'rgba(12, 6, 30, 0)');
      g.addColorStop(1, 'rgba(12, 6, 30, 0.36)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }
    if (!coreR) return;
    ctx.save();
    ctx.fillStyle = mix(art.core, '#ffffff', k);
    ctx.strokeStyle = art.edge;
    ctx.lineWidth = 1.5;
    disc(ctx, 0, 0, coreR);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  return { FACES: FACES, LIGHT: LIGHT, draw: draw };
});
