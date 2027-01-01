// 「合わせ鏡と 三つ子の竜」の絵: 竜・スイカ・小さな竜の顔・鏡の洞窟（岩・水晶・鏡）・道具（台・ふだ・ボタン）。動きと遊びの決まりは js/rail.js。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 竜の口は、三角の角と同じだけ開く。絵の都合で、開きを変えない（もぐもぐする間だけは、とじたり開いたりする）
//   - スイカの切り口は、判定に使う大きさ（度）のまま。かく大きさ（半径）が変わっても、開きは同じ
//   - スイカの皮に、同じ間かくのしまもようをかかない（数えると、角度の目もりになる）
//     （面3のたねだけは、見分けるために、15度に1つにする。D45）
//   - 遊ぶ所のまん中には、飾りを置かない（三角の線や、光とまちがえる）。岩は四方のはしだけで、三角の形にも、まっすぐな線にもしない
//   - 題名の、鏡の中の景色は、まん中の景色をうら返したもの。大きさは変えない
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;
  const rocks = Euclid.laserCave;
  const TAU = Math.PI * 2, RAD = Math.PI / 180;

  // 三つ子の色。b: 体、hi: 明るい所、lo: かげ、w: つばさ、v: つばさの明るい所、t: おなか、l: ふちの線
  const KIDS = [
    { b: '#5fd39b', hi: '#b9f7cf', lo: '#2f9f75', w: '#2f9a72', v: '#7fdcae', t: '#eafccf', l: '#17573f' },
    { b: '#ffb25c', hi: '#ffe3ad', lo: '#e58432', w: '#dd7a2a', v: '#ffc67c', t: '#fff2cf', l: '#7a3f0e' },
    { b: '#a6b0ff', hi: '#e0e5ff', lo: '#6f78de', w: '#666fd6', v: '#b4bbff', t: '#f3f0ff', l: '#343b8d' },
  ];

  function clamp01(t) { return Math.max(0, Math.min(1, t)); }
  function poly(c, pts, fill) {
    c.beginPath();
    pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); });
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }

  // p を先（とがった所）にした扇。dir: 向き（ラジアン）、ang: 開き（度）
  function fan(c, p, dir, ang, r, fill, stroke, width) {
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.arc(p.x, p.y, r, dir - (ang * RAD) / 2, dir + (ang * RAD) / 2);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineJoin = 'round'; c.lineWidth = width || 2; c.strokeStyle = stroke; c.stroke(); }
  }

  // marks: たねの場所（rail-levels.js の seedMarks）。省くと、どの大きさも同じ4つ
  function melon(c, p, dir, ang, r, alpha, marks) {
    const h = (ang * RAD) / 2;
    c.save();
    c.globalAlpha *= alpha === undefined ? 1 : alpha;
    fan(c, p, dir, ang, r, art.rad(c, p.x, p.y, r * 0.88, r, ['#58b957', '#2f8f43', '#1f6f35']), '#17502a', 2);
    fan(c, p, dir, ang, r * 0.9, '#f1fad2');
    fan(c, p, dir, ang, r * 0.84, art.rad(c, p.x, p.y, 0, r * 0.84, [[0, '#ff7d7c'], [0.55, '#ff5265'], [0.9, '#ff5f6e'], [1, '#ff9d9a']]));
    // 皮のつや
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    c.lineWidth = r * 0.028;
    c.beginPath(); c.arc(p.x, p.y, r * 0.962, dir - h * 0.7, dir - h * 0.1); c.stroke();
    // たね。数で見分けるときは、少し大きく
    const plain = [[0.45, 0], [0.64, -0.5], [0.64, 0.5], [0.66, 0]].map(function (q) { return [q[0], h * (ang < 50 ? q[1] * 0.6 : q[1])]; }), u = marks ? 1.25 : 1;
    (marks || plain).forEach(function (q) {
      const a = dir + q[1], x = p.x + Math.cos(a) * r * q[0], y = p.y + Math.sin(a) * r * q[0];
      c.fillStyle = '#3a1a1c';
      c.beginPath(); c.ellipse(x, y, r * 0.05 * u, r * 0.03 * u, a, 0, TAU); c.fill();
      if (r > 30) art.disc(c, x - r * 0.01, y - r * 0.01, r * 0.01, 'rgba(255, 255, 255, 0.75)');
    });
    c.restore();
  }

  // 竜。i: 三つ子の番号、m: { ang, dir }（口）、o: { held: つまんでいる, bite: 食べてからの秒, hurt: 入らなかった時からの秒, happy }
  function dragon(c, p, R, i, m, now, o) {
    o = o || {};
    const k = KIDS[i], bite = o.bite === undefined ? 9 : o.bite, hurt = o.hurt === undefined ? 9 : o.hurt;
    let ang = m.ang;
    if (bite < 0.9) { // もぐもぐ
      ang *= bite < 0.12 ? 1 - bite / 0.12 : Math.abs(Math.sin((bite - 0.12) * 13)) * 0.35 * (1 - (bite - 0.12) / 0.78) + clamp01((bite - 0.55) / 0.35);
    }
    const h = (Math.max(ang, 3) * RAD) / 2, flip = Math.cos(m.dir) < 0 ? -1 : 1;
    const shake = hurt < 0.6 ? Math.sin(hurt * 50) * 7 * (1 - hurt / 0.6) : 0, size = o.held ? 1.06 : 1;
    const ux = -Math.sin(m.dir), uy = -Math.abs(Math.cos(m.dir)); // 画面の上の向き（絵の中の向きで）。光は、いつも上から
    c.save();
    c.translate(p.x + shake, p.y);
    c.rotate(m.dir);
    c.scale(size, flip * size);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = k.l;
    c.lineWidth = 2.5;
    // しっぽ（先は、やじりの形）
    const flap = Math.sin(now * (o.held ? 16 : 5) + i) * 0.18;
    c.fillStyle = art.lin(c, -R * 0.8, 0, -R * 1.7, 0, [k.b, k.lo]);
    c.beginPath();
    c.moveTo(-R * 0.78, R * 0.3);
    c.quadraticCurveTo(-R * 1.42, R * 0.78, -R * 1.62, R * (0.24 + flap));
    c.quadraticCurveTo(-R * 1.32, R * 0.34, -R * 0.85, -R * 0.18);
    c.closePath(); c.fill(); c.stroke();
    c.save();
    c.translate(-R * 1.6, R * (0.26 + flap));
    c.rotate(-1.15 + flap);
    c.fillStyle = k.v;
    c.beginPath(); c.moveTo(R * 0.34, 0); c.quadraticCurveTo(R * 0.06, -R * 0.08, -R * 0.06, -R * 0.24); c.quadraticCurveTo(-R * 0.02, 0, -R * 0.06, R * 0.24); c.quadraticCurveTo(R * 0.06, R * 0.08, R * 0.34, 0); c.closePath(); c.fill(); c.stroke();
    c.restore();
    // つばさ（ほねと、まく）
    c.save();
    c.translate(-R * 0.62, -R * 0.5);
    c.rotate(flap * 1.6);
    c.fillStyle = art.lin(c, R * 0.1, R * 0.1, -R * 0.9, -R * 0.75, [k.w, k.v]);
    c.beginPath();
    c.moveTo(R * 0.2, 0);
    c.quadraticCurveTo(-R * 0.1, -R * 1.05, -R * 1.05, -R * 0.75);
    c.quadraticCurveTo(-R * 0.72, -R * 0.5, -R * 0.8, -R * 0.2);
    c.quadraticCurveTo(-R * 0.45, -R * 0.25, -R * 0.3, R * 0.15);
    c.closePath(); c.fill(); c.stroke();
    c.globalAlpha *= 0.55;
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -R * 0.08); c.quadraticCurveTo(-R * 0.4, -R * 0.62, -R * 0.96, -R * 0.72); c.moveTo(0, -R * 0.08); c.quadraticCurveTo(-R * 0.4, -R * 0.4, -R * 0.74, -R * 0.24); c.stroke();
    c.restore();
    const at = function (a, r) { return [Math.cos(a) * R * r, Math.sin(a) * R * r]; };
    // つの（先が、うしろへまがる）
    [[0.6, 1.36], [0.79, 1.28]].forEach(function (q) {
      const a = -(h + (Math.PI - h) * q[0]), p0 = at(a + 0.17, 0.94), p1 = at(a - 0.05, q[1]), p2 = at(a - 0.15, 0.94), c0 = at(a + 0.12, 1.16), c1 = at(a - 0.1, 1.1);
      c.beginPath(); c.moveTo(p0[0], p0[1]); c.quadraticCurveTo(c0[0], c0[1], p1[0], p1[1]); c.quadraticCurveTo(c1[0], c1[1], p2[0], p2[1]); c.closePath();
      c.fillStyle = art.lin(c, p0[0], p0[1], p1[0], p1[1], ['#f2b85a', '#fff3cd']);
      c.fill(); c.stroke();
    });
    // 頭。口は、三角の角と同じだけ開く
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R * 0.36, -h, h); c.closePath(); c.fillStyle = art.rad(c, 0, 0, 0, R * 0.36, ['#5e1430', '#a5304a']); c.fill();
    const head = function () { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, h, TAU - h); c.closePath(); };
    head();
    c.fillStyle = art.rad(c, ux * R * 0.5, uy * R * 0.5, 0, R * 1.6, [[0, k.hi], [0.35, k.b], [0.68, k.b], [1, k.lo]]);
    c.fill();
    // おなか・あごの明るい所と、頭のつや。口にかかる向きのときは、消す（切り抜きは重いので、使わない）
    const up = Math.acos(Math.max(-1, Math.min(1, ux))), down = up - Math.PI; // 口の向きから、上・下までの角
    const belly = clamp01((-uy - 0.3) / 0.35) * clamp01((-down - h - 0.25) / 0.4), shine = clamp01((up - h - 0.25) / 0.3), alpha = c.globalAlpha;
    if (belly > 0) {
      const a = Math.PI - up, a0 = Math.max(h, a - 0.62), a1 = Math.min(TAU - h, a + 0.62), p0 = at(a0, 0.98), q = at(a, 0.22);
      c.globalAlpha = alpha * belly;
      c.fillStyle = k.t;
      c.beginPath(); c.arc(0, 0, R * 0.98, a0, a1); c.quadraticCurveTo(q[0], q[1], p0[0], p0[1]); c.closePath(); c.fill();
    }
    if (shine > 0) {
      c.globalAlpha = alpha * shine;
      c.fillStyle = 'rgba(255, 255, 255, 0.5)';
      c.beginPath(); c.ellipse(ux * R * 0.74, uy * R * 0.74, R * 0.36, R * 0.11, Math.atan2(uy, ux) + Math.PI / 2, 0, TAU); c.fill();
    }
    c.globalAlpha = alpha;
    [[0.93, 0.7, 0.09], [0.86, 0.45, 0.07], [1.04, 0.42, 0.06]].forEach(function (q) { const s = at(-(h + (Math.PI - h) * q[0]), q[1]); art.disc(c, s[0], s[1], R * q[2], k.lo); }); // うろこ
    head();
    c.strokeStyle = k.l;
    c.lineWidth = 3;
    c.stroke();
    // 歯
    if (h > 0.12) {
      [-1, 1].forEach(function (s) {
        c.save();
        c.rotate(s * h);
        [0.62, 0.84].forEach(function (q) { poly(c, [[R * (q - 0.07), 0], [R * (q + 0.07), 0], [R * q, -s * R * 0.13]], '#fff'); });
        c.restore();
      });
    }
    // 鼻の穴と、ほっぺ
    const n = at(-(h + 0.2), 0.86), b = at(-(h + Math.max(0.26, (Math.PI - h) * 0.15)), 0.52); // ほっぺは、口にはみ出さない角にする
    art.disc(c, n[0], n[1], R * 0.04, k.l);
    art.disc(c, b[0], b[1], R * 0.12, 'rgba(255, 110, 130, 0.5)');
    // 目（いつも、頭が上に見える向き）
    const e = at(-(h + (Math.PI - h) * 0.4), 0.62);
    c.save();
    c.translate(e[0], e[1]);
    c.rotate(-m.dir * flip);
    if (hurt < 1.1) { // ×の目
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(-R * 0.12, -R * 0.12); c.lineTo(R * 0.12, R * 0.12); c.moveTo(R * 0.12, -R * 0.12); c.lineTo(-R * 0.12, R * 0.12); c.stroke();
    } else if (bite < 1.2 || o.happy) { // にっこり
      c.lineWidth = 4;
      c.beginPath(); c.arc(0, R * 0.06, R * 0.14, Math.PI, TAU); c.stroke();
    } else {
      art.disc(c, 0, 0, R * 0.22, k.l);
      art.disc(c, 0, 0, R * 0.19, '#ffffff');
      art.disc(c, R * 0.035, R * 0.005, R * 0.135, '#20233a');
      art.disc(c, R * 0.08, -R * 0.045, R * 0.055, '#ffffff');
      art.disc(c, -R * 0.02, R * 0.055, R * 0.028, 'rgba(255, 255, 255, 0.85)');
    }
    c.restore();
    c.restore();
  }

  // 発射台の席につける、小さな竜の顔
  function face(c, x, y, r, i) {
    const k = KIDS[i];
    c.save();
    c.translate(x, y);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = k.l;
    c.lineWidth = r * 0.16;
    [-1, 1].forEach(function (s) {
      c.beginPath(); c.moveTo(s * r * 0.25, -r * 0.8); c.quadraticCurveTo(s * r * 0.4, -r * 1.3, s * r * 0.85, -r * 1.5); c.quadraticCurveTo(s * r * 1.02, -r * 0.9, s * r * 0.85, -r * 0.4); c.closePath();
      c.fillStyle = '#ffe3a3'; c.fill(); c.stroke();
    });
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = art.rad(c, 0, -r * 0.45, 0, r * 1.5, [k.hi, k.b, k.lo]); c.fill(); c.stroke();
    [-1, 1].forEach(function (s) {
      art.disc(c, s * r * 0.4, -r * 0.15, r * 0.27, '#fff');
      art.disc(c, s * r * 0.4, -r * 0.12, r * 0.17, '#20233a');
      art.disc(c, s * r * 0.4 + r * 0.06, -r * 0.2, r * 0.07, '#fff');
      art.disc(c, s * r * 0.64, r * 0.28, r * 0.14, 'rgba(255, 110, 130, 0.5)');
    });
    c.lineWidth = r * 0.13;
    c.beginPath(); c.arc(0, r * 0.2, r * 0.36, 0.25, Math.PI - 0.25); c.stroke();
    c.restore();
  }

  // ---- 鏡の洞窟。青緑の岩と、青むらさきの水晶（「ひかりの洞窟」のむらさきの岩と、見分けられるように）----

  const ROCK = [[56, 112, 126], [46, 98, 116], [68, 122, 128]], LEDGE = [92, 150, 152], BACK = [28, 80, 108];
  const CRYSTAL = [['#a8f2ec', '#55c9cf', '#2688a3', '#eaffff'], ['#d3c8ff', '#9c8df0', '#5f54bd', '#f6f2ff'], ['#a9dcff', '#5cabee', '#2f6cba', '#eefaff']];

  // 根もとが x, y の、光る水晶のかたまり。u: 大きさ、col: 色の番号、dull: まわりの光を付けない
  function crystals(c, x, y, u, rnd, col, dull) {
    if (!dull) art.disc(c, x, y - u * 0.4, u * 1.5, art.rad(c, x, y - u * 0.4, 0, u * 1.5, ['rgba(150, 235, 245, 0.4)', 'rgba(120, 200, 240, 0)']));
    c.save();
    c.translate(x, y);
    rocks.crystals(c, u, rnd, 0, CRYSTAL[col]);
    c.restore();
  }

  // 岩や水晶の大きさのもと。画面がとても小さいときに、岩の数が増えすぎないように、下限を付ける
  function unit(w, h) { return Math.max(120, Math.min(w, h)); }

  // 洞窟のおくと、四方の岩。floor: 床の画面の y、wall: 左右の岩のあつみ（画面のはばの何倍か）、side: 左右の岩に水晶をつけるか
  function cave(c, w, h, floor, wall, side) {
    const rnd = art.rng(7), m = unit(w, h), step = m * 0.1;
    c.fillStyle = art.lin(c, 0, 0, 0, floor, ['#1b4a6c', '#2a6f8e', '#1f5676']);
    c.fillRect(0, 0, w, h);
    c.fillStyle = art.rad(c, w / 2, floor * 0.5, 0, Math.max(w, floor) * 0.56, ['rgba(126, 220, 222, 0.42)', 'rgba(84, 170, 192, 0.2)', 'rgba(30, 80, 120, 0)']);
    c.fillRect(0, 0, w, h);
    // まわりの岩。まん中に近い岩ほど、おくの色にとけこむ
    const list = [];
    for (let y = -step * 0.5; y < floor + step; y += step) for (let x = -step * 0.5; x < w + step; x += step * 1.05) {
      const px = x + (rnd() - 0.5) * step * 0.6, py = y + (rnd() - 0.5) * step * 0.6;
      const d = Math.min(Math.min(px, w - px) / (w * wall), py / (m * 0.13));
      if (d < 1) list.push([d, px, py]);
    }
    list.sort(function (a, b) { return b[0] - a[0]; });
    list.forEach(function (q) { rocks.boulder(c, q[1], q[2], step * (0.7 + rnd() * 0.3), rnd, ROCK[Math.floor(rnd() * 3)], BACK, 0.3 + 0.45 * clamp01(q[0])); });
    if (side) {
      [[0, 0.47, 0.8, 1], [1, 0.38, 0.9, 2]].forEach(function (q) {
        c.save();
        c.globalAlpha = 0.7;
        c.translate(q[0] * w, q[1] * floor);
        c.rotate(q[0] < 0.5 ? Math.PI / 2 : -Math.PI / 2);
        crystals(c, 0, m * 0.012, m * 0.085 * q[2], rnd, q[3]);
        c.restore();
      });
    }
    // 天井のつらら石（まん中は短く）
    [0.45, 0.12].forEach(function (dark, layer) {
      for (let x = m * 0.01; x < w; x += m * (0.07 + rnd() * 0.07)) {
        const q = Math.abs(x / w - 0.5) * 2, len = m * (0.06 + rnd() * 0.08) * (0.45 + q * 0.9) * (layer ? 0.8 : 1.35);
        rocks.spike(c, x, 0, len * 0.2 + m * 0.012, len, false, ROCK[Math.floor(rnd() * 3)], BACK, dark);
      }
    });
  }

  // 手前の床の岩。上のふちは明るい。deep: 下へいくほど暗くするはやさ、corner: 下の両すみの水晶の大きさ（0 なら無し）
  function ground(c, w, h, floor, deep, corner) {
    const rnd = art.rng(21), m = unit(w, h), R = m * 0.05;
    c.fillStyle = art.lin(c, 0, floor, 0, h, ['#2d6c84', '#16405e', '#0f2c49']);
    c.fillRect(0, floor, w, h - floor);
    c.save();
    c.beginPath(); c.rect(0, floor, w, h - floor); c.clip();
    for (let y = floor + R * 1.7; y < h + R; y += R * 1.5) for (let x = rnd() * R - R; x < w + R; x += R * (1.7 + rnd() * 0.8)) {
      rocks.boulder(c, x, y, R * (1.1 + rnd() * 0.45), rnd, ROCK[Math.floor(rnd() * 3)], BACK, Math.min(0.8, 0.3 + (y - floor) / (h - floor) * deep));
    }
    for (let x = 0; x < w + R; x += R * 0.95) rocks.boulder(c, x, floor + R * 0.62, R * (0.62 + rnd() * 0.12), rnd, LEDGE, BACK, 0.08);
    c.restore();
    if (!corner) return;
    [[0.42, 1, 0], [1.25, 0.55, 2]].forEach(function (q) {
      crystals(c, corner * q[0], h + corner * 0.05, corner * q[1], rnd, q[2]);
      crystals(c, w - corner * q[0], h + corner * 0.05, corner * q[1] * 0.92, rnd, q[2] ? 0 : 1);
    });
  }

  const GOLD = ['#fff0b8', '#e9b94c', '#a8741f'], DULL = ['#c8b98a', '#9a8148', '#66521f'];

  // 鏡。lit: 0 くもっている 〜 1 かがやく、shine: まわりの光、upright: 縦に立てる。金のわくは、鏡の面の内がわにかく（面の場所は、変わらない）
  function mirror(c, x, y, w, h, lit, shine, upright) {
    const g = upright ? c.createLinearGradient(0, y, 0, y + h) : c.createLinearGradient(x, 0, x + w, 0);
    [0, 0.2, 0.27, 0.5, 0.72, 0.8, 1].forEach(function (o, i) { g.addColorStop(o, i % 2 ? '#f6fdff' : '#9fd6ee'); });
    c.save();
    if (shine) { c.shadowColor = '#fff6b0'; c.shadowBlur = 34 * shine; }
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    c.shadowBlur = 0;
    // ななめの照り
    c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    const len = upright ? h : w, thick = upright ? w : h;
    for (let q = 60; q < len; q += 230) {
      [[0, 7], [15, 3]].forEach(function (o) {
        c.lineWidth = o[1];
        c.beginPath();
        if (upright) { c.moveTo(x - 2, y + q + o[0] + thick); c.lineTo(x + thick + 2, y + q + o[0]); }
        else { c.moveTo(x + q + o[0], y + thick + 2); c.lineTo(x + q + o[0] + thick, y - 2); }
        c.stroke();
      });
    }
    c.restore();
    if (lit < 1) { c.fillStyle = 'rgba(24, 66, 92, ' + (0.6 * (1 - lit)).toFixed(3) + ')'; c.fillRect(x, y, w, h); }
    // 金のわく
    const col = lit > 0.5 ? GOLD : DULL, f = Math.max(3.5, thick * 0.2);
    (upright ? [[x, y, f, h], [x + w - f, y, f, h]] : [[x, y, w, f], [x, y + h - f, w, f]]).forEach(function (q) {
      c.fillStyle = upright ? art.lin(c, q[0], 0, q[0] + f, 0, col) : art.lin(c, 0, q[1], 0, q[1] + f, col);
      c.fillRect(q[0], q[1], q[2], q[3]);
    });
    c.strokeStyle = lit > 0.5 ? '#6b4510' : '#3d3216';
    c.lineWidth = 1.2;
    c.strokeRect(x, y, w, h);
    c.restore();
  }

  // ---- 道具 ----

  // スイカを入れる、浅い木の箱（左上が x, y）
  function crate(c, x, y, w, h, r) {
    const e = Math.min(9, h * 0.09);
    c.fillStyle = 'rgba(4, 18, 32, 0.4)'; c.beginPath(); c.roundRect(x, y + 5, w, h, r); c.fill();
    c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = art.lin(c, 0, y, 0, y + h, ['#dfa765', '#b87c40', '#8e5a2a']); c.fill();
    c.strokeStyle = '#4f2f12'; c.lineWidth = 2; c.stroke();
    c.save();
    c.beginPath(); c.roundRect(x + e, y + e, w - e * 2, h - e * 2, Math.max(2, r - e * 0.6)); c.fillStyle = art.lin(c, 0, y, 0, y + h, ['#8a5c34', '#a06d3f']); c.fill();
    c.clip();
    c.strokeStyle = 'rgba(64, 34, 10, 0.35)'; c.lineWidth = 1.5; // 板の木目
    [0.36, 0.68].forEach(function (k) { c.beginPath(); c.moveTo(x, y + h * k); c.bezierCurveTo(x + w * 0.3, y + h * (k + 0.035), x + w * 0.62, y + h * (k - 0.03), x + w, y + h * (k + 0.01)); c.stroke(); });
    c.fillStyle = art.lin(c, 0, y + e, 0, y + e + 14, ['rgba(40, 18, 2, 0.5)', 'rgba(40, 18, 2, 0)']); c.fillRect(x, y + e, w, 14); // ふちのかげ
    c.restore();
    c.strokeStyle = 'rgba(255, 236, 196, 0.6)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x + 2.5, y + 2.5, w - 5, h - 5, r - 2); c.stroke();
  }

  // 発射台の横木と足（まん中の上が x, y）。half: はばの半分、foot: 足の長さ
  function beam(c, x, y, half, foot, s) {
    [-1, 1].forEach(function (d) {
      const q = x + d * (half - 22 * s);
      c.beginPath(); c.moveTo(q - 7 * s, y + 13 * s); c.lineTo(q + 7 * s, y + 13 * s); c.lineTo(q + 14 * s, y + foot); c.lineTo(q - 14 * s, y + foot); c.closePath();
      c.fillStyle = art.lin(c, q - 12 * s, 0, q + 12 * s, 0, ['#b87c40', '#7a4b22']); c.fill();
      c.strokeStyle = '#4f2f12'; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
    });
    c.beginPath(); c.roundRect(x - half, y, half * 2, 22 * s, 9 * s);
    c.fillStyle = art.lin(c, 0, y, 0, y + 22 * s, ['#edbd7c', '#c58a4a', '#94602e']); c.fill();
    c.strokeStyle = '#4f2f12'; c.lineWidth = Math.max(2, 2.5 * s); c.stroke();
    c.strokeStyle = 'rgba(255, 240, 205, 0.6)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x - half + 9 * s, y + 4 * s); c.lineTo(x + half - 9 * s, y + 4 * s); c.stroke();
  }

  // びょう
  function nail(c, x, y, r) { art.disc(c, x, y, r + 1.2, '#4f2f12'); art.disc(c, x, y, r, art.rad(c, x - r * 0.3, y - r * 0.4, 0, r * 1.4, ['#fff6d4', '#eabf5c', '#a8741f'])); }

  const IRON = ['#eaf2f6', '#a3b4bf', '#5d707d'];

  // 発射台の、かえられない席の鉄のわく（左上が x, y）。びょうは右上だけ。左上は錠（lock）の場所、下は横木にかくれる
  function ironSeat(c, x, y, w, h, s) {
    const box = function (e) { c.beginPath(); c.roundRect(x + e, y + e, w - e * 2, h - e * 2, Math.max(2, 14 * s - e)); };
    c.save();
    box(0); c.fillStyle = art.lin(c, 0, y, 0, y + h, ['#2c3d49', '#465b69']); c.fill();
    c.strokeStyle = '#1f2d38'; c.lineWidth = 7.5 * s; c.stroke();
    c.strokeStyle = art.lin(c, 0, y, 0, y + h, IRON); c.lineWidth = 5 * s; c.stroke();
    const u = x + w - 3 * s, v = y + 3 * s;
    art.disc(c, u, v, 4.6 * s, '#1f2d38');
    art.disc(c, u, v, 3.5 * s, art.rad(c, u - s, v - 1.4 * s, 0, 5 * s, IRON));
    c.restore();
  }

  // かえられない席につける南京錠。(x, y): 錠のまん中、s: 大きさ
  function lock(c, x, y, s) {
    c.save();
    c.lineCap = 'butt';
    [['#1f2d38', 8.5], [art.lin(c, x - 9 * s, 0, x + 9 * s, 0, IRON), 4.5]].forEach(function (q) {
      c.strokeStyle = q[0];
      c.lineWidth = q[1] * s;
      c.beginPath(); c.moveTo(x - 6.5 * s, y - 5 * s); c.lineTo(x - 6.5 * s, y - 9 * s); c.arc(x, y - 9 * s, 6.5 * s, Math.PI, TAU); c.lineTo(x + 6.5 * s, y - 5 * s); c.stroke();
    });
    c.beginPath(); c.roundRect(x - 12 * s, y - 8 * s, 24 * s, 19 * s, 5 * s);
    c.fillStyle = art.lin(c, 0, y - 8 * s, 0, y + 11 * s, GOLD); c.fill();
    c.strokeStyle = '#4f2f12'; c.lineWidth = Math.max(1.5, 2 * s); c.stroke();
    c.fillStyle = '#4f2f12';
    c.beginPath(); c.arc(x, y - s, 3 * s, 0, TAU); c.fill();
    c.fillRect(x - 1.3 * s, y - s, 2.6 * s, 7.5 * s);
    c.restore();
  }

  // 横長のボタン。kind: 'main'（押せる）| 'off'（まだ押せない）| 'plain'（目立たせない）。字の色を返す
  const PILLS = {
    off: { edge: '#4b6472', rim: '#a9bcc6', face: ['#8fa6b2', '#7b939f'], ink: '#4a606c' },
    plain: { edge: '#a9772f', rim: '#ffffff', face: ['#fff8e4', '#f6e2b2'], ink: '#5a3d1c' },
  };
  function pill(c, b, kind) {
    if (kind === 'main') { art.pill(c, b.x, b.y, b.w, b.h); return '#5a3006'; }
    const p = PILLS[kind], r = b.h / 2.3, d = b.h * 0.07;
    const box = function (dy, e, fill) { c.fillStyle = fill; c.beginPath(); c.roundRect(b.x + e, b.y + dy + e, b.w - e * 2, b.h - e * 2, r); c.fill(); };
    box(b.h * 0.09, 0, p.edge);
    box(0, 0, p.rim);
    box(0, d, art.lin(c, 0, b.y, 0, b.y + b.h, p.face));
    return p.ink;
  }

  // ---- 題名の画面 ----

  // t: { cx, half: 鏡と鏡の間の半分, top, floor, n: 片がわに見える鏡の景色の数, bar: 鏡のはば }
  // 鏡の間の景色を、うら返しと元どおりで、かわりばんこにならべる
  function titleCave(c, w, h, t) {
    const m = Math.min(w, h), H = t.floor - t.top, u = t.half;
    cave(c, w, h, t.floor, 0.14, false);
    const view = art.sheet(u * 2, H, 2, function (g) { // 鏡の間の景色
      const rnd = art.rng(3);
      g.fillStyle = art.lin(g, 0, 0, 0, H, ['#286a8b', '#4aa0b4', '#2f7c96']);
      g.fillRect(0, 0, u * 2, H);
      g.fillStyle = art.rad(g, u, H * 0.55, 0, u * 1.1, ['rgba(190, 246, 236, 0.5)', 'rgba(150, 225, 230, 0)']);
      g.fillRect(0, 0, u * 2, H);
      const R = u * 0.13;
      crystals(g, u * 1.62, H - R * 0.7, u * 0.2, rnd, 1);
      crystals(g, u * 0.86, H - R * 0.7, u * 0.13, rnd, 0);
      for (let x = 0; x < u * 2 + R; x += R * 0.95) rocks.boulder(g, x, H - R * 0.1, R * (0.75 + rnd() * 0.3), rnd, LEDGE, BACK, 0.2);
    });
    const open = art.sheet(u * 2, H, 2, function (g) { // まん中は、わくが無いので、上のはしを洞窟にとけこませる
      g.drawImage(view, 0, 0, u * 2, H);
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = art.lin(g, 0, 0, 0, H * 0.4, ['rgba(0, 0, 0, 0)', '#000']);
      g.fillRect(0, 0, u * 2, H);
    });
    for (let n = t.n; n >= 0; n--) (n ? [-1, 1] : [0]).forEach(function (d) {
      c.save();
      c.translate(t.cx + d * n * 2 * u, t.top);
      if (n % 2) c.scale(-1, 1);
      c.drawImage(n ? view : open, -u, 0, u * 2, H);
      c.restore();
    });
    // 鏡のわくの、上のふち
    [[-10, t.cx - u], [t.cx + u, w + 10]].forEach(function (q) {
      c.fillStyle = 'rgba(6, 26, 44, 0.4)'; c.fillRect(q[0], t.top, q[1] - q[0], 6);
      c.fillStyle = art.lin(c, 0, t.top - 11, 0, t.top + 1, GOLD); c.fillRect(q[0], t.top - 11, q[1] - q[0], 12);
      c.strokeStyle = '#6b4510'; c.lineWidth = 1.2; c.strokeRect(q[0], t.top - 11, q[1] - q[0], 12);
    });
    ground(c, w, h, t.floor, 0.5, m * 0.17);
  }

  // 手前に見える、縦の鏡1まい（はば b * 3、高さ H + b * 4 の絵。鏡の面のまん中が x = b * 1.5、上のはしが y = b * 2.4）
  function pillar(c, b, H) {
    c.shadowColor = 'rgba(255, 246, 190, 0.8)'; c.shadowBlur = b * 0.7;
    c.fillStyle = '#fff'; c.fillRect(b, b * 2.4, b, H);
    c.shadowBlur = 0; c.shadowColor = 'transparent';
    mirror(c, b, b * 2.4, b, H, 1, 0, true);
    crystals(c, b * 1.5, b * 2.1, b * 1.5, art.rng(9), 0, true);
    [[b * 2.1, 1.7, 0.55], [b * 2.4 + H - b * 0.5, 1.9, 0.6]].forEach(function (q) {
      c.beginPath(); c.roundRect(b * (1.5 - q[1] / 2), q[0], b * q[1], b * q[2], b * 0.18);
      c.fillStyle = art.lin(c, 0, q[0], 0, q[0] + b * q[2], GOLD); c.fill();
      c.strokeStyle = '#6b4510'; c.lineWidth = 1.2; c.stroke();
    });
  }

  Euclid.railArt = {
    KIDS: KIDS, poly: poly, fan: fan, melon: melon, dragon: dragon, face: face, cave: cave, ground: ground, mirror: mirror,
    crate: crate, beam: beam, nail: nail, ironSeat: ironSeat, lock: lock, pill: pill, titleCave: titleCave, pillar: pillar,
  };
})(typeof self !== 'undefined' ? self : this);
