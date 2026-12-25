// エンディングの飾り（光のつぶ・紙ふぶき・風船・イルカ・火の粉）。どれも時刻から場所が決まる（つぶを1つずつ覚えない）ので、いつの画面でも作り直せる。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;
  const TAU = Math.PI * 2;
  const COLORS = ['#ffd23f', '#ff6f91', '#4fb6ff', '#7ddb6a', '#ff9f45', '#c08bff', '#ffffff'];
  const OUTLINE = '#2a2230';

  function seeded(s) { return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  // ---- まるい光の絵。色ごとに1まいだけ作って使い回す（毎回グラデーションを作ると重い） ----
  const sprites = {};
  function sprite(rgb) {
    if (sprites[rgb]) return sprites[rgb];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.12, 'rgba(' + rgb + ',1)');
    g.addColorStop(0.32, 'rgba(' + rgb + ',0.5)');
    g.addColorStop(0.6, 'rgba(' + rgb + ',0.12)');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return (sprites[rgb] = c);
  }
  function light(ctx, x, y, r, rgb, a) {
    if (a <= 0.01 || r <= 0) return;
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(sprite(rgb), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  // 四つの先のある、きらめき
  function twinkle(ctx, x, y, r, rgb, a) {
    if (a <= 0.01 || r <= 0) return;
    ctx.fillStyle = 'rgba(' + rgb + ',' + Math.min(1, a) + ')';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const q = (i / 8) * TAU, d = i % 2 ? r * 0.16 : r;
      ctx.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d);
    }
    ctx.closePath();
    ctx.fill();
  }

  // ---- 紙ふぶき。(x, y) から ang の向きへ打ち上げる。t: 打ってからの秒 ----
  // o: gold: 金の紙と星にする、n 数, seed, ang, spread 開き（ラジアン）, power 飛ぶ長さ, size 紙の大きさ, life 秒
  function confetti(ctx, x, y, t, o) {
    if (t < 0 || t > o.life) return;
    const rnd = seeded(o.seed);
    for (let i = 0; i < o.n; i++) {
      const a = o.ang + (rnd() - 0.5) * o.spread, v = o.power * (0.35 + 0.65 * rnd()), spin = 3 + rnd() * 7, ph = rnd() * TAU, z = o.size * (0.7 + rnd() * 0.6);
      const k = (1 - Math.exp(-2.6 * t)), fall = o.power * 0.16 * (t * 1.15 - 0.4 * (1 - Math.exp(-2.5 * t)));
      const px = x + Math.cos(a) * v * k + Math.sin(t * 2.2 + ph) * o.size * 1.6 * k, py = y + Math.sin(a) * v * k + Math.max(0, fall) * (0.8 + 0.5 * rnd());
      const fold = Math.cos(t * spin + ph);
      ctx.globalAlpha = clamp01((o.life - t) / 0.6);
      if (o.gold && i % 9 === 0) { Euclid.endingGold.star(ctx, px, py, z * 0.72, ph + t * spin * 0.4, 1); continue; }
      ctx.fillStyle = o.gold ? Euclid.endingGold.PAPER[i % 6] : COLORS[i % COLORS.length];
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ph + t * spin * 0.4);
      ctx.fillRect(-z / 2, (-z * 0.32) * fold, z, Math.max(1, Math.abs(z * 0.64 * fold)));
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ひらひら落ちつづける紙ふぶき（くり返す）。gold: 金の紙と星にする
  function drift(ctx, w, h, t, n, size, a, gold) {
    if (a <= 0) return;
    const rnd = seeded(77);
    for (let i = 0; i < n; i++) {
      const sp = 0.07 + rnd() * 0.06, ph = rnd() * TAU, x0 = rnd(), y0 = rnd(), y = ((y0 + t * sp) % 1.1) - 0.05, z = size * (0.6 + rnd() * 0.7), fold = Math.cos(t * (2 + rnd() * 3) + ph);
      ctx.globalAlpha = a * clamp01((1 - y) * 6);
      if (gold && i % 3 === 0) { Euclid.endingGold.star(ctx, (((x0 + t * 0.012) % 1.05) - 0.02) * w + Math.sin(t * 1.1 + ph) * size * 2.4, y * h, z * 0.7, ph + t, 1); continue; }
      ctx.fillStyle = gold ? Euclid.endingGold.PAPER[i % 6] : COLORS[i % COLORS.length];
      ctx.save();
      ctx.translate((((x0 + t * 0.012) % 1.05) - 0.02) * w + Math.sin(t * 1.1 + ph) * size * 2.4, y * h);
      ctx.rotate(ph + t);
      ctx.fillRect(-z / 2, -z * 0.3 * fold, z, Math.max(1, Math.abs(z * 0.6 * fold)));
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ---- 風船 ----
  function balloon(ctx, x, y, r, color, t) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath(); ctx.moveTo(x, y + r * 1.15); ctx.quadraticCurveTo(x + Math.sin(t * 3) * r * 0.5, y + r * 2, x, y + r * 2.9); ctx.stroke();
    ctx.fillStyle = color;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath(); ctx.moveTo(x - r * 0.16, y + r * 1.32); ctx.lineTo(x + r * 0.16, y + r * 1.32); ctx.lineTo(x, y + r * 1.05); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.92, r * 1.12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = art.rad(ctx, x - r * 0.3, y - r * 0.42, 0, r * 1.6, ['rgba(255,255,255,0.62)', 'rgba(255,255,255,0.1)', 'rgba(50,20,80,0.12)', 'rgba(50,20,80,0.4)']); // 丸み
    ctx.fill();
    ctx.globalAlpha = 0.7; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.5, r * 0.13, r * 0.25, 0.5, 0, TAU); ctx.fill();
  }

  // ---- イルカ（右向き。長さは約 2.2s） ----
  function dolphin(ctx, s, gold) {
    ctx.save();
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.045;
    ctx.strokeStyle = gold ? '#8a5200' : '#1f3f6e';
    const skin = art.lin(ctx, 0, -0.62, 0, 0.3, gold ? ['#fff3a6', '#f9c62f', '#d18a10'] : ['#7dbdf0', '#4d92d6', '#2f6cb4']);
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.moveTo(0.12, -0.3); ctx.quadraticCurveTo(-0.08, -0.66, -0.34, -0.64); ctx.quadraticCurveTo(-0.2, -0.44, -0.26, -0.22); ctx.closePath(); ctx.fill(); ctx.stroke(); // 背びれ
    ctx.beginPath(); ctx.moveTo(-0.86, 0.06); ctx.quadraticCurveTo(-1.02, -0.2, -1.3, -0.26); ctx.quadraticCurveTo(-1.18, -0.02, -1.22, 0.06); ctx.quadraticCurveTo(-1.24, 0.2, -1.2, 0.36); ctx.quadraticCurveTo(-0.98, 0.3, -0.86, 0.14); ctx.closePath(); ctx.fill(); ctx.stroke(); // 尾びれ
    const body = function () {
      ctx.beginPath();
      ctx.moveTo(1.08, 0.1);
      ctx.quadraticCurveTo(0.95, 0.0, 0.84, -0.02);
      ctx.bezierCurveTo(0.66, -0.36, 0.1, -0.46, -0.3, -0.26);
      ctx.bezierCurveTo(-0.6, -0.12, -0.78, 0.0, -0.95, 0.06);
      ctx.bezierCurveTo(-0.72, 0.2, -0.3, 0.32, 0.1, 0.33);
      ctx.bezierCurveTo(0.5, 0.33, 0.78, 0.26, 0.86, 0.17);
      ctx.quadraticCurveTo(1.02, 0.2, 1.08, 0.1);
      ctx.closePath();
    };
    body(); ctx.fill();
    ctx.save(); body(); ctx.clip();
    ctx.fillStyle = 'rgba(200,232,255,0.6)'; // せなかの光
    ctx.beginPath(); ctx.moveTo(-0.5, -0.12); ctx.quadraticCurveTo(0.2, -0.4, 0.72, -0.14); ctx.quadraticCurveTo(0.2, -0.29, -0.5, -0.12); ctx.fill();
    ctx.fillStyle = art.lin(ctx, 0, 0.05, 0, 0.36, ['#ffffff', '#cfe4f6']);
    ctx.beginPath(); ctx.moveTo(1.1, 0.14); ctx.bezierCurveTo(0.6, 0.12, 0.2, 0.06, -0.8, 0.16); ctx.lineTo(-0.4, 0.5); ctx.lineTo(1.1, 0.5); ctx.closePath(); ctx.fill();
    ctx.restore();
    body(); ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.moveTo(0.34, 0.2); ctx.quadraticCurveTo(0.2, 0.5, -0.04, 0.58); ctx.quadraticCurveTo(0.0, 0.36, 0.1, 0.22); ctx.closePath(); ctx.fill(); ctx.stroke(); // 胸びれ
    ctx.fillStyle = OUTLINE;
    ctx.beginPath(); ctx.arc(0.62, -0.06, 0.05, 0, TAU); ctx.fill();
    art.disc(ctx, 0.635, -0.078, 0.018, '#ffffff');
    ctx.lineWidth = 0.04;
    ctx.beginPath(); ctx.moveTo(1.0, 0.11); ctx.quadraticCurveTo(0.84, 0.14, 0.7, 0.07); ctx.stroke();
    ctx.restore();
  }

  // 水面 y から、はばのぶんだけとんで、もぐる。u: 0〜1（とび出してから、もぐるまで）。gold: 金のイルカ
  function leap(ctx, x, y, s, span, high, u, gold) {
    if (u > -0.02 && u < 1.02) {
      const v = clamp01(u), px = x + (v - 0.5) * span, py = y - high * 4 * v * (1 - v) + s * 0.25;
      ctx.save();
      ctx.beginPath(); ctx.rect(x - span * 2 - s * 3, y - high * 3 - s * 3, span * 4 + s * 6, high * 3 + s * 3); ctx.clip();
      ctx.translate(px, py);
      ctx.rotate(Math.atan2(-high * 4 * (1 - 2 * v), span));
      dolphin(ctx, s, gold);
      ctx.restore();
    }
    splash(ctx, x - span / 2, y, s, u);
    splash(ctx, x + span / 2, y, s, u - 0.93);
  }

  // 水しぶき。u: 0〜0.5
  function splash(ctx, x, y, s, u) {
    if (u < 0 || u > 0.5) return;
    const k = u / 0.5;
    ctx.fillStyle = 'rgba(255,255,255,' + 0.9 * (1 - k) + ')';
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * (0.14 + (0.72 * i) / 8), v = s * (0.7 + (i % 3) * 0.28);
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * v * k * 1.2, y + Math.sin(a) * v * k * 1.9 + s * 1.5 * k * k, s * 0.085 * (1.2 - k), 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,' + 0.8 * (1 - k) + ')';
    ctx.lineWidth = Math.max(1, s * 0.06);
    ctx.beginPath(); ctx.ellipse(x, y, s * (0.3 + 1.1 * k), s * (0.06 + 0.14 * k), 0, 0, TAU); ctx.stroke();
  }

  // ---- まんなかから広がる光のすじ ----
  function rays(ctx, x, y, r, n, turn, rgb, a) {
    if (a <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const q = turn + (i / n) * TAU, d = (TAU / n) * 0.25;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(q - d) * r, y + Math.sin(q - d) * r);
      ctx.lineTo(x + Math.cos(q + d) * r, y + Math.sin(q + d) * r);
      ctx.closePath();
    }
    ctx.fill();
  }

  // ---- 花火の火の粉 ----

  // 玉のように広がる火の粉の向きと速さ（はじめに1回だけ作る）
  const shells = {};
  function shell(n, seed) {
    const key = n + ':' + seed;
    if (shells[key]) return shells[key];
    const rnd = seeded(seed * 37 + 5), out = [];
    for (let i = 0; i < n; i++) {
      const a = (i + rnd() * 0.7) * 2.39996, z = 1 - (2 * (i + 0.5)) / n; // 球の上に、まんべんなく
      out.push({ x: Math.cos(a) * Math.sqrt(1 - z * z), y: Math.sin(a) * Math.sqrt(1 - z * z), v: 0.88 + 0.2 * rnd(), life: 0.75 + 0.5 * rnd(), ph: rnd() * TAU, c: i });
    }
    return (shells[key] = out);
  }

  // 開いてから t 秒の火の粉。R: 広がる大きさ、cols: 色の列、life: 消えるまでの秒
  function burst(ctx, x, y, t, R, n, seed, cols, life) {
    if (t < 0 || t > life * 1.25) return;
    const pts = shell(n, seed), drag = 3.4;
    const reach = function (q) { return q <= 0 ? 0 : 1 - Math.exp(-drag * q); };
    ctx.lineCap = 'round';
    cols.forEach(function (col, ci) {
      const heads = [];
      ctx.beginPath();
      pts.forEach(function (p, i) {
        if (i % cols.length !== ci) return;
        const L = life * p.life;
        if (t > L) return;
        const k = t / L, d = reach(t) * p.v * R, d0 = reach(t - 0.13) * p.v * R, g = R * 0.2 * t * t, t0 = Math.max(0, t - 0.13), g0 = R * 0.2 * t0 * t0;
        const hx = x + p.x * d, hy = y + p.y * d + g;
        ctx.moveTo(x + p.x * d0, y + p.y * d0 + g0);
        ctx.lineTo(hx, hy);
        heads.push([hx, hy, k > 0.55 ? (0.5 + 0.5 * Math.sin(t * 26 + p.ph)) * (1 - k) * 2.2 : 1]); // 消えぎわに、ちらちらする
      });
      ctx.strokeStyle = 'rgba(' + col + ',' + 0.8 * clamp01(1.15 - t / life) + ')';
      ctx.lineWidth = Math.max(1.4, R * 0.014);
      ctx.stroke();
      heads.forEach(function (q) { light(ctx, q[0], q[1], Math.max(3, R * 0.05), col, q[2]); });
    });
  }

  // しだれ柳。金の光が、尾を引いてたれる。gold: もっと こい金にする
  function willow(ctx, x, y, t, R, n, seed, life, gold) {
    if (t < 0 || t > life) return;
    const pts = shell(n, seed), at = function (p, q) {
      q = Math.max(0, q);
      const d = (1 - Math.exp(-2.4 * q)) * R * p.v;
      return [x + p.x * d, y + p.y * d * 0.9 + R * 0.34 * q * q * (0.8 + 0.3 * p.life)];
    };
    const fade = clamp01((life - t) / (life * 0.45));
    ctx.lineCap = 'round';
    for (let j = 0; j < 5; j++) {
      ctx.beginPath();
      pts.forEach(function (p) {
        const a = at(p, t - j * 0.085), b = at(p, t - (j + 1) * 0.085);
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      });
      ctx.strokeStyle = gold ? 'rgba(255,' + (186 - j * 14) + ',' + (44 - j * 9) + ',' + fade * (0.8 - j * 0.13) + ')' : 'rgba(255,' + (222 - j * 14) + ',' + (140 - j * 18) + ',' + fade * (0.75 - j * 0.13) + ')';
      ctx.lineWidth = Math.max(1, R * 0.016 * (1 - j * 0.13));
      ctx.stroke();
    }
    ctx.fillStyle = (gold ? 'rgba(255,214,96,' : 'rgba(255,236,180,') + fade * 0.9 + ')'; // 先の光（数が多いので、1回でぬる）
    ctx.beginPath();
    pts.forEach(function (p) {
      const a = at(p, t), r = Math.max(1.4, R * 0.013) * (0.6 + 0.6 * Math.abs(Math.sin(t * 11 + p.ph)));
      ctx.moveTo(a[0] + r, a[1]); ctx.arc(a[0], a[1], r, 0, TAU);
    });
    ctx.fill();
  }

  Euclid.endingFx = { COLORS: COLORS, seeded: seeded, light: light, twinkle: twinkle, confetti: confetti, drift: drift, balloon: balloon, leap: leap, splash: splash, rays: rays, burst: burst, willow: willow };
})(typeof self !== 'undefined' ? self : this);
