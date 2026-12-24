// 「ひかりの洞窟」の背景（岩壁と飾り）の絵。面ごとに、的に合わせて変わる
// （面1: 小さな水晶、面2: 草ときのこ、面3: 恐竜などの化石）。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 飾りは部屋の外の岩壁だけに置く。床（光と的が動く所）には何も足さない。光が当たって止まる物や、的に見える
//   - 部屋のふちはまっすぐにかく。光は、そのまっすぐな壁で止まる（laser-levels.js の ROOM）
//   - 飾りは暗くくすんだ色にする。的より目立たせない
//   （上と下の2つは、e2e/laser.play.js が絵の点を読んで確かめる）
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  // bg: 奥の暗さ、floor: 床（1色のまま）、rock: 岩（赤, 緑, 青）、rim: 部屋のふち、glow: 飾りのまわりの、ほのかな明るさ
  const THEMES = [
    { bg: ['#1b1730', '#0e0b1c'], floor: '#25304a', rock: [[84, 76, 112], [74, 66, 102], [92, 82, 118]], rim: ['#645c80', '#746e86', '#121a2e'], glow: '100, 80, 165', deco: crystals },
    { bg: ['#16211a', '#0a110d'], floor: '#263230', rock: [[74, 88, 72], [64, 78, 66], [84, 94, 74]], rim: ['#647a62', '#6f8068', '#0e1712'], glow: '90, 130, 90', deco: plants },
    { bg: ['#271a14', '#120b08'], floor: '#3a2c2a', rock: [[108, 82, 58], [96, 72, 52], [116, 92, 66]], rim: ['#7c5f42', '#86704f', '#1e120c'], glow: '130, 100, 60', deco: fossils },
  ];
  const BRIGHTEST = 128; // 岩は、これより明るくしない（飾りも、だいたいこの明るさまで）

  // 岩の形と飾りの場所は、面ごとにいつも同じにする（画面の大きさを変えても、ちらつかない）
  const seeded = art.rng;

  // 岩の色。light: 光の当たりぐあい（1 がもとの色）、dark: 0（手前）〜 1（奥。背景にとけこむ）
  function tone(rgb, light, back, dark) {
    return 'rgb(' + rgb.map(function (v, i) { return Math.round(Math.min(BRIGHTEST, v * light) * (1 - dark) + back[i] * dark); }).join(',') + ')';
  }
  function rgbOf(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); }); }

  function poly(ctx, pts) {
    ctx.beginPath();
    pts.forEach(function (p, i) {
      if (i) ctx.lineTo(p[0], p[1]);
      else ctx.moveTo(p[0], p[1]);
    });
    ctx.closePath();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---- 飾り。原点が根もと、s が大きさ ----

  const DIM = ['#64597e', '#50476b', '#3a3154', 'rgba(120, 112, 128, 0.8)']; // 明るい面・まんなか・暗い面・ふちの光
  // 水晶のかたまり。pal: 色（題名の画面だけ、明るい色を使う）
  function crystals(ctx, s, rnd, i, pal) {
    const c = pal || DIM;
    [{ x: -0.36, h: 0.42, a: -0.62, w: 0.1 }, { x: 0.38, h: 0.46, a: 0.6, w: 0.1 }, { x: -0.2, h: 0.72, a: -0.26, w: 0.13 }, { x: 0.22, h: 0.62, a: 0.28, w: 0.13 }, { x: 0.02, h: 1, a: 0.03, w: 0.16 }].forEach(function (q) {
      const h = q.h * (0.85 + rnd() * 0.3) * s;
      const w = q.w * s;
      const y = -h * 0.76;
      ctx.save();
      ctx.translate(q.x * s, 0);
      ctx.rotate(q.a);
      [[[-w, 0], [-w, y], [0, -h], [-w * 0.2, y * 0.94], [-w * 0.2, 0]], [[-w * 0.2, 0], [-w * 0.2, y * 0.94], [0, -h], [w * 0.55, y * 0.96], [w * 0.55, 0]], [[w * 0.55, 0], [w * 0.55, y * 0.96], [0, -h], [w, y], [w, 0]]].forEach(function (f, i) {
        poly(ctx, f);
        ctx.fillStyle = c[i];
        ctx.fill();
      });
      ctx.strokeStyle = c[3];
      ctx.lineWidth = Math.max(0.8, s * 0.018);
      ctx.beginPath();
      ctx.moveTo(-w, y * 0.5); ctx.lineTo(-w, y); ctx.lineTo(0, -h); ctx.lineTo(-w * 0.2, y * 0.94); ctx.lineTo(-w * 0.2, y * 0.3);
      ctx.stroke();
      ctx.restore();
    });
  }

  // 草ときのこ
  function plants(ctx, s, rnd) {
    if (rnd() < 0.5) {
      [[-2.65, 0.5, '#33472f'], [-0.5, 0.5, '#33472f'], [-2.1, 0.75, '#43603c'], [-1.02, 0.75, '#43603c'], [-1.56, 0.9, '#55753f']].forEach(function (f) {
        art.frond(ctx, 0, 0, f[0], s * f[1], s * 0.12, 0.06, f[2], 'rgba(120, 130, 90, 0.5)', 8);
      });
    } else {
      [{ x: -0.26, h: 0.42, w: 0.2 }, { x: 0.3, h: 0.36, w: 0.17 }, { x: 0.04, h: 0.72, w: 0.3 }].forEach(function (q) {
        const x = q.x * s, y = -q.h * s, w = q.w * s;
        ctx.fillStyle = art.lin(ctx, x - w * 0.3, 0, x + w * 0.3, 0, ['#80785f', '#4d4836']);
        ctx.beginPath(); ctx.moveTo(x - w * 0.18, y); ctx.lineTo(x + w * 0.18, y); ctx.lineTo(x + w * 0.26, 0); ctx.lineTo(x - w * 0.26, 0); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x - w, y + w * 0.08);
        ctx.bezierCurveTo(x - w, y - w * 1.15, x + w, y - w * 1.15, x + w, y + w * 0.08);
        ctx.quadraticCurveTo(x, y + w * 0.34, x - w, y + w * 0.08);
        ctx.closePath();
        ctx.fillStyle = art.lin(ctx, 0, y - w * 0.8, 0, y + w * 0.2, ['#807050', '#544a30']);
        ctx.fill();
        [[-0.45, -0.28, 0.13], [0.08, -0.52, 0.16], [0.52, -0.22, 0.11]].forEach(function (d) { art.oval(ctx, x + d[0] * w, y + d[1] * w, d[2] * w, d[2] * w * 0.8, 'rgba(128, 124, 98, 0.8)'); });
      });
    }
    // 根もとのこけ
    art.oval(ctx, 0, s * 0.03, s * 0.52, s * 0.13, '#3c4f33');
    art.oval(ctx, -s * 0.12, 0, s * 0.3, s * 0.07, '#4d6440');
  }

  const BONE = '#82765e';
  const BONE_LINE = '#33281b'; // 骨のふちと、くぼみ

  // 恐竜の頭の骨（横向き）
  function skull(ctx, s) {
    ctx.fillStyle = BONE;
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s * 0.28);
    ctx.quadraticCurveTo(-s * 0.46, -s * 0.5, -s * 0.16, -s * 0.54);
    ctx.quadraticCurveTo(s * 0.06, -s * 0.8, s * 0.34, -s * 0.72);
    ctx.quadraticCurveTo(s * 0.56, -s * 0.62, s * 0.5, -s * 0.3);
    ctx.lineTo(s * 0.26, -s * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 下のあご
    ctx.beginPath();
    ctx.moveTo(s * 0.46, -s * 0.26);
    ctx.quadraticCurveTo(s * 0.4, -s * 0.02, s * 0.12, -s * 0.03);
    ctx.lineTo(-s * 0.4, -s * 0.06);
    ctx.lineTo(-s * 0.42, -s * 0.14);
    ctx.lineTo(s * 0.2, -s * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 歯
    for (let i = 0; i < 5; i++) {
      const x = s * (-0.42 + i * 0.13);
      poly(ctx, [[x, -s * 0.28], [x + s * 0.09, -s * 0.275], [x + s * 0.045, -s * 0.17]]);
      ctx.fill();
    }
    // 目と鼻の穴
    ctx.fillStyle = BONE_LINE;
    ctx.beginPath();
    ctx.ellipse(s * 0.2, -s * 0.52, s * 0.1, s * 0.09, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-s * 0.34, -s * 0.4, s * 0.05, s * 0.035, -0.4, 0, TAU);
    ctx.fill();
  }

  // 背骨とあばら
  function ribs(ctx, s) {
    ctx.strokeStyle = BONE;
    ctx.lineWidth = s * 0.06;
    for (let i = 0; i < 5; i++) {
      const x = s * (-0.36 + i * 0.17);
      const h = s * [0.3, 0.42, 0.46, 0.38, 0.24][i];
      ctx.beginPath();
      ctx.moveTo(x, -s * 0.56);
      ctx.quadraticCurveTo(x + s * 0.16, -s * 0.5 + h * 0.5, x - s * 0.02, -s * 0.54 + h);
      ctx.stroke();
    }
    ctx.fillStyle = BONE;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.ellipse(s * (-0.5 + i * 0.14), -s * (0.6 + 0.07 * Math.sin((i / 7) * Math.PI)), s * 0.062, s * 0.08, 0, 0, TAU);
      ctx.fill();
    }
  }

  // アンモナイト
  function ammonite(ctx, s) {
    const cx = 0;
    const cy = -s * 0.4;
    ctx.fillStyle = '#6f6149';
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.4, 0, TAU);
    ctx.fill();
    ctx.stroke();
    const at = function (t) { return s * 0.38 * Math.pow(0.5, t / TAU); }; // 1まわりで半分になるうずまき
    ctx.beginPath();
    for (let t = 0; t <= TAU * 2.6; t += 0.15) ctx.lineTo(cx + Math.cos(t) * at(t), cy + Math.sin(t) * at(t));
    ctx.stroke();
    ctx.lineWidth *= 0.6;
    for (let t = 0.2; t < TAU * 1.5; t += 0.36) {
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(t) * at(t) * 0.96, cy + Math.sin(t) * at(t) * 0.96);
      ctx.lineTo(cx + Math.cos(t + 0.12) * at(t) * 0.62, cy + Math.sin(t + 0.12) * at(t) * 0.62);
      ctx.stroke();
    }
  }

  // 恐竜の足あと（平たい石のくぼみ。石が無いと、岩のつぎ目にまぎれる）
  function footprint(ctx, s) {
    poly(ctx, [[-s * 0.46, -s * 0.1], [-s * 0.5, -s * 0.6], [-s * 0.22, -s * 0.88], [s * 0.26, -s * 0.86], [s * 0.5, -s * 0.52], [s * 0.42, -s * 0.06], [0, s * 0.06]]);
    ctx.fillStyle = '#6f6149';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = BONE_LINE;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.18, s * 0.17, s * 0.16, 0, 0, TAU);
    ctx.fill();
    [-0.6, 0, 0.6].forEach(function (a) {
      ctx.save();
      ctx.translate(0, -s * 0.2);
      ctx.rotate(a);
      poly(ctx, [[-s * 0.1, 0], [-s * 0.09, -s * 0.38], [0, -s * 0.58], [s * 0.09, -s * 0.38], [s * 0.1, 0]]);
      ctx.fill();
      ctx.restore();
    });
  }

  const FOSSILS = [skull, ammonite, ribs, footprint];

  // 化石: 4しゅるいを順に出す。左右の向きと傾きは少し変える
  function fossils(ctx, s, rnd, i) {
    const flip = rnd() < 0.5 ? -1 : 1;
    ctx.rotate((rnd() - 0.5) * 0.4);
    ctx.scale(flip, 1);
    ctx.lineCap = 'round';
    ctx.strokeStyle = BONE_LINE;
    ctx.lineWidth = Math.max(s * 0.04, 1);
    FOSSILS[i % FOSSILS.length](ctx, s);
  }

  // ---- 岩壁 ----

  // 部屋のふちから off だけ外を1周する道の上の、始めから d の所
  function around(box, off, d) {
    const w = box.x1 - box.x0 + off * 2;
    const h = box.y1 - box.y0 + off * 2;
    if (d < w) return { x: box.x0 - off + d, y: box.y0 - off };
    d -= w;
    if (d < h) return { x: box.x1 + off, y: box.y0 - off + d };
    d -= h;
    if (d < w) return { x: box.x1 + off - d, y: box.y1 + off };
    return { x: box.x0 - off, y: box.y1 + off - (d - w) };
  }

  // 岩1つ。まんなかの平らな面と、まわりの斜めの面。光は左上から
  function boulder(ctx, x, y, R, rnd, rgb, back, dark) {
    const n = 7 + Math.floor(rnd() * 3), turn = rnd() * TAU, out = [], top = [];
    for (let j = 0; j < n; j++) {
      const a = turn + ((j + (rnd() - 0.5) * 0.5) / n) * TAU, q = R * (0.86 + rnd() * 0.26), k = 0.5 + rnd() * 0.16;
      const px = Math.cos(a) * q, py = Math.sin(a) * q * 0.88;
      out.push([x + px, y + py]);
      top.push([x + px * k - R * 0.05, y + py * k - R * 0.08]);
    }
    poly(ctx, out);
    ctx.fillStyle = tone(rgb, 0.8, back, dark); // 面のつぎ目に、暗い線が出ないように
    ctx.fill();
    for (let j = 0; j < n; j++) {
      const i = (j + 1) % n;
      const mx = (out[j][0] + out[i][0]) / 2 - x, my = (out[j][1] + out[i][1]) / 2 - y, d = Math.hypot(mx, my) || 1;
      const light = 0.84 - (my / d) * 0.36 - (mx / d) * 0.16;
      poly(ctx, [out[j], out[i], top[i], top[j]]);
      ctx.fillStyle = tone(rgb, light, back, dark);
      ctx.fill();
    }
    poly(ctx, top);
    ctx.fillStyle = tone(rgb, 1.04, back, dark);
    ctx.fill();
    poly(ctx, out);
    ctx.strokeStyle = tone(rgb, 0.3, back, dark);
    ctx.lineWidth = Math.max(1.5, R * 0.05);
    ctx.stroke();
  }

  // 岩を1周ならべる。外がわほど大きい
  function rockRing(ctx, size, theme, rnd, off, step, dark) {
    const box = size.box, back = rgbOf(theme.bg[1]);
    const total = 2 * (box.x1 - box.x0 + box.y1 - box.y0 + off * 4);
    for (let d = 0; d < total; d += step * (0.7 + rnd() * 0.3)) {
      const p = around(box, off + (rnd() - 0.5) * step * 0.25, d);
      const R = step * (0.64 + rnd() * 0.26), rgb = theme.rock[Math.floor(rnd() * 3)];
      const cover = R * 0.3; // 床でほとんどかくれる岩は、かかない
      if (p.x > box.x0 + cover && p.x < box.x1 - cover && p.y > box.y0 + cover && p.y < box.y1 - cover) continue;
      if (p.x > -R && p.x < size.w + R && p.y > -R && p.y < size.h + R) boulder(ctx, p.x, p.y, R, rnd, rgb, back, dark);
    }
  }

  // つらら石（天井から下がる）。up なら、床から立つ石のたけのこ。根もとが x, y
  function spike(ctx, x, y, w, len, up, rgb, back, dark) {
    ctx.save();
    ctx.translate(x, y);
    if (up) ctx.scale(1, -1);
    ctx.beginPath();
    ctx.moveTo(-w, -w * 0.4);
    ctx.bezierCurveTo(-w * 0.45, len * 0.25, -w * 0.3, len * 0.6, 0, len);
    ctx.bezierCurveTo(w * 0.24, len * 0.6, w * 0.5, len * 0.25, w, -w * 0.4);
    ctx.closePath();
    ctx.fillStyle = art.lin(ctx, -w * 0.7, 0, w * 0.7, 0, [tone(rgb, 1.05, back, dark), tone(rgb, 0.8, back, dark), tone(rgb, 0.42, back, dark)]);
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = tone(rgb, 0.6, back, dark);
    ctx.lineWidth = Math.max(1, w * 0.05);
    [0.14, 0.4].forEach(function (k) { ctx.beginPath(); ctx.moveTo(-w, len * k - w * 0.1); ctx.quadraticCurveTo(0, len * k + w * 0.22, w, len * k - w * 0.1); ctx.stroke(); });
    ctx.restore();
  }

  // 天井のつらら石と、下のたけのこ石。部屋にはとどかない長さにする
  function spikes(ctx, size, theme, rnd) {
    const box = size.box, back = rgbOf(theme.bg[1]), m = Math.min(size.w, size.h);
    const above = box.y0 - m * 0.05, below = size.h - box.y1 - m * 0.05;
    [0.55, 0.25].forEach(function (dark, layer) {
      for (let x = m * 0.02; x < size.w; x += m * (0.075 + rnd() * 0.075)) {
        const side = Math.abs(x / size.w - 0.5) * 2; // まんなかほど短い（説明のふだと、ボタンの所）
        const len = m * (0.07 + rnd() * 0.12) * (0.35 + side) * (layer ? 0.75 : 1.15), rgb = theme.rock[Math.floor(rnd() * 3)];
        spike(ctx, x, 0, len * 0.2 + m * 0.008, Math.min(len, above), false, rgb, back, dark);
        if (below > m * 0.22 && side > 0.42) spike(ctx, x, size.h, len * 0.24 + m * 0.01, Math.min(len * 1.1, below), true, rgb, back, dark);
      }
    });
  }

  function corner(size) { return Math.min(size.w, size.h) * 0.15; } // 下のすみの、大きい飾りの大きさ

  function decorate(ctx, size, theme, rnd) {
    const box = size.box;
    const s = size.unit;
    const W = box.x1 - box.x0;
    const H = box.y1 - box.y0;
    const n = 14;
    const S = corner(size);
    const spots = [];
    const put = function (x, y, u) { spots.push([x, y, u]); };
    // 下の両すみ
    put(S * 0.62, size.h - S * 0.12, S);
    put(size.w - S * 0.62, size.h - S * 0.12, S);
    for (let i = 0; i < n; i++) {
      const p = around(box, 0, ((i + 0.5 + (rnd() - 0.5) * 0.5) / n) * 2 * (W + H));
      const u = s * (0.78 + rnd() * 0.3);
      // 部屋にかからない所まで、外へずらす（絵は根もとから上へのびる）
      if (p.y === box.y0) p.y -= s * 0.2;
      else if (p.y === box.y1) p.y += s * 1.35;
      else p.x += p.x === box.x0 ? -s * 0.75 : s * 0.75;
      // 撃つボタンと問題のしるし（まんなか）、「ちず」ボタン（左上）の所と、すみの飾りにかかる所、画面のはしで切れる所には置かない
      if (Math.abs(p.x - size.w / 2) < Math.max(110, s * 1.6)) continue;
      if (p.x < 130 && p.y < 60) continue;
      if (Math.min(p.x, size.w - p.x) < S * 1.5 && p.y > size.h - S * 1.3) continue;
      if (p.x < s * 0.45 || p.x > size.w - s * 0.45) continue;
      put(p.x, p.y, u);
    }
    // ほのかな明るさを先に全部ぬる（あとからぬると、となりの飾りまで明るくなる）
    spots.forEach(function (q) { art.disc(ctx, q[0], q[1] - q[2] * 0.35, q[2] * 1.25, art.rad(ctx, q[0], q[1] - q[2] * 0.35, 0, q[2] * 1.25, ['rgba(' + theme.glow + ', 0.15)', 'rgba(' + theme.glow + ', 0)'])); });
    spots.forEach(function (q, i) {
      ctx.save();
      ctx.translate(q[0], q[1]);
      theme.deco(ctx, q[2], rnd, i);
      ctx.restore();
    });
  }

  // 背景を1枚かく。size: { w, h: 画面の大きさ, unit: 1目もりの長さ, box: 部屋の四角 { x0, y0, x1, y1 } }
  function paint(ctx, size, face) {
    const theme = THEMES[face];
    const box = size.box;
    const s = size.unit;
    const rnd = seeded(11 + face * 7);
    ctx.fillStyle = art.lin(ctx, 0, 0, 0, size.h, theme.bg);
    ctx.fillRect(0, 0, size.w, size.h);
    // 岩（奥の列から順に、画面のはしまで）
    ctx.lineJoin = 'round';
    const reach = Math.max(box.x0, box.y0, size.w - box.x1, size.h - box.y1);
    const rings = [{ off: 0.28, step: 0.72 }];
    for (let off = 0.95, step = 1.05; off * s < reach + s; off += step * 0.76, step = Math.min(step * 1.25, 2.3)) rings.push({ off: off, step: step });
    for (let i = rings.length - 1; i >= 0; i--) rockRing(ctx, size, theme, rnd, rings[i].off * s, rings[i].step * s, Math.min(i * 0.17, 0.72));
    // 画面のはしへ向かって暗くする
    ctx.fillStyle = art.rad(ctx, size.w / 2, (box.y0 + box.y1) / 2, Math.min(size.w, size.h) * 0.4, Math.hypot(size.w, size.h) * 0.56, ['rgba(4, 3, 10, 0)', 'rgba(4, 3, 10, 0.6)']);
    ctx.fillRect(0, 0, size.w, size.h);
    spikes(ctx, size, theme, rnd);
    decorate(ctx, size, theme, rnd);
    // 床とふち（岩と飾りが部屋へはみ出した分は、床でかくれる）。床は1色のまま。ふちの線は、部屋の内がわ4pxまで
    const room = function (g) { roundRect(ctx, box.x0 - g, box.y0 - g, box.x1 - box.x0 + g * 2, box.y1 - box.y0 + g * 2, 22 + g); };
    room(9);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'; // 岩に落ちるかげ
    ctx.fill();
    room(0);
    ctx.fillStyle = theme.floor;
    ctx.fill();
    [[1.5, 5, theme.rim[0]], [3.2, 1.6, theme.rim[1]], [-2.4, 2.8, theme.rim[2]]].forEach(function (q) {
      room(q[0]);
      ctx.lineWidth = q[1];
      ctx.strokeStyle = q[2];
      ctx.stroke();
    });
  }

  Euclid.laserCave = { THEMES: THEMES, paint: paint, boulder: boulder, spike: spike, crystals: crystals };
})(typeof self !== 'undefined' ? self : this);
