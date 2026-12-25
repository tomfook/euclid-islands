// エンディング「はたの船出」の絵（船・灯台・石像のじいさん）。どれも、描く先の ctx を最初に受けとる。空・海・島の景色は ending-scene.js。
// 船は、島の地図（js/island-map.js）でも使う。
//
// 船の大きさ・帆げたの高さ・はたの場所は、ending-data.js の SHIP のまま描く（つなを引いた長さと、帆の上がる長さが、絵でも同じになるように）。
// 帆の布は「大きな帆」の本物（pythagorasArt の cloth・sewn）。帆のもようは答えなので、帆と、たたんだ帆のほかには描かない。
// 金の船（gold）は、木の所と ロープだけを金にする。帆は、2まいの布を組んだことが見えるように、金にしない。
//
// 石像のじいさん（ユークリッド）: 円の島の丘の上に、だまって立っている。目で船を追い、船が通りすぎると片目をつぶる。さわると びっくりして、つづけると へんな顔をする。
// 11本とも特別なはたのときは、金の船が前を通ると、石像も金になる（2026-12-25、作者の判断）。
// 名前も説明も、画面には出さない（2026-12-23、作者の判断。イースター島のモアイのもじり）。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const data = Euclid.endingData;
  const art = Euclid.scenery;
  const cloths = Euclid.pythagorasArt;

  const TAU = Math.PI * 2;
  const EDGE = '#5b3718'; // 木のふちの線
  const SHIP = data.SHIP;
  const mix = data.mix;

  function path(ctx, pts) {
    ctx.beginPath();
    pts.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
    ctx.closePath();
  }

  // まるい光。rgb: '255,240,150' の形、a: まんなかの濃さ
  function glow(ctx, x, y, r, rgb, a) {
    if (r <= 0 || a <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
    g.addColorStop(0.5, 'rgba(' + rgb + ',' + a * 0.36 + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }

  // 動かない絵を1まいに描きためて写す（1つの名前に1まい。画面での大きさが足りなくなるか、小さくなりすぎたら、描き直す）。
  // u: 1の長さ（px）、box: 描く範囲 [左, 上, はば, 高さ]（u の割合）、paint(g, k): k を1の長さとして描く、
  // fine: 描く細かさ（省くと、いまの画面での大きさ。はずんで大きさが変わる絵は、決めて渡す）
  const store = {};
  function put(ctx, name, u, box, paint, fine) {
    const t = ctx.getTransform(), need = fine || Math.max(4, Math.hypot(t.a, t.b) * u);
    let e = store[name];
    if (!e || e.k < need * 0.995 || e.k > need * 1.7) {
      const k = Math.ceil(e && e.k < need ? need * 1.25 : need); // 大きくなっていくあいだは、少し大きめに描いておく
      e = store[name] = { k: k, img: art.sheet(box[2] * k, box[3] * k, 1, function (g) { g.translate(-box[0] * k, -box[1] * k); paint(g, k); }) };
    }
    ctx.drawImage(e.img, box[0] * u, box[1] * u, (e.img.width / e.k) * u, (e.img.height / e.k) * u);
  }

  // ---- 帆とはた ----

  // 「大きな帆」で組んだ帆（かけらの切り方と回し方は js/pythagoras-levels.js）。x, y: 上のふちのまんなか、side: 1辺
  function patchSail(ctx, x, y, side) {
    const L = Euclid.pythagorasLevels, a = 3, b = 4, n = a + b, m = Math.hypot(a, b), pad = 0.05;
    ctx.save();
    ctx.translate(x, y + side / 2);
    put(ctx, 'sail', side, [-0.5 - pad, -0.5 - pad, 1 + pad * 2, 1 + pad * 2], function (g, k) {
      const px = k / m, sheets = [[a, cloths.BLUE], [b, cloths.ORANGE]].map(function (q) { return art.sheet(q[0] * px, q[0] * px, 1, function (c) { cloths.cloth(c, q[0], px, q[1]); }); });
      g.scale(px, -px);
      g.rotate(-Math.atan2(b, a));
      g.translate(-n / 2, -n / 2);
      L.pieces(a, b, b).forEach(function (pc) {
        g.save();
        g.translate(pc.pivot[0], pc.pivot[1]);
        g.rotate(pc.turn);
        g.translate(-pc.pivot[0], -pc.pivot[1]);
        path(g, pc.poly);
        g.clip();
        g.drawImage(sheets[0], 0, 0, a, a);
        g.drawImage(sheets[1], a, 0, b, b);
        g.restore();
      });
      cloths.sewn(g, a, b, L.square(a, b));
    });
    ctx.restore();
  }

  // ロープにつるしたはた（地図の攻略のはたと同じ色）。x, y: 上のふちのまんなか、special: 赤い布に金の星の、特別なはたか
  function flag(ctx, x, y, w, sway, special) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-w * 0.46, 0);
    ctx.lineTo(w * 0.46, 0);
    ctx.lineTo(w * 0.5, w * 0.95);
    if (special) { ctx.lineTo(w * 0.5, w * 1.22); ctx.lineTo(0, w * 0.95); ctx.lineTo(-w * 0.5, w * 1.22); } // つばめの尾
    else {
      ctx.quadraticCurveTo(w * 0.24, w * 1.12, 0, w * 0.93);
      ctx.quadraticCurveTo(-w * 0.24, w * 0.76, -w * 0.5, w * 0.95);
    }
    ctx.closePath();
    ctx.fillStyle = art.lin(ctx, -w * 0.5, 0, w * 0.5, w * 0.3, special ? ['#e8332a', '#ff6a55', '#d3261f'] : [[0, '#ffd848'], [0.3, '#ffe88e'], [0.62, '#ffc928'], [1, '#f2a413']]);
    ctx.fill();
    ctx.strokeStyle = special ? '#8a4a00' : '#a86a00';
    ctx.lineWidth = Math.max(1, w * 0.07);
    ctx.stroke();
    ctx.fillStyle = special ? '#ffd23f' : '#c98a12';
    ctx.beginPath(); ctx.roundRect(-w * 0.5, -w * 0.07, w, w * 0.16, w * 0.07); ctx.fill();
    if (special) { ctx.translate(0, w * 0.52); art.star(ctx, w * 0.3); }
    ctx.restore();
  }

  // ---- 船 ----

  // 船の木の所の色。gold: 金の船（11本とも特別なはたのとき）
  const WOOD = { hull: ['#dba062', '#b8743a', '#7a4620'], edge: EDGE, band: ['#fff1d2', '#dc4b3e'], seam: 'rgba(70, 36, 12, 0.5)', rail: '#e9b878', shine: ['rgba(255, 236, 190, 0.22)', 'rgba(50, 20, 20, 0.2)'], rope: ['#6b4a22', '#e9cb92'] };
  const GOLD = { hull: ['#fff3a6', '#f9c62f', '#c07a08'], edge: '#7d4a00', band: ['#fffbe0', '#e8332a'], seam: 'rgba(140, 80, 0, 0.45)', rail: '#fff6bd', shine: ['rgba(255, 255, 240, 0.5)', 'rgba(130, 60, 0, 0.18)'], rope: ['#8a5600', '#ffe68a'] };
  let tone = WOOD; // いま描いている船の色
  function pole(ctx, a, b, t) {
    if (tone === WOOD) { cloths.pole(ctx, a, b, t); return; }
    const up = a[0] === b[0];
    [[1, tone.edge], [0.74, null]].forEach(function (q) {
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      ctx.lineWidth = t * q[0];
      ctx.strokeStyle = q[1] || (up ? art.lin(ctx, a[0] - t / 2, 0, a[0] + t / 2, 0, GOLD.hull) : art.lin(ctx, 0, a[1] - t / 2, 0, a[1] + t / 2, GOLD.hull));
      ctx.stroke();
    });
  }

  function drawSail(ctx, s, hoist) {
    const side = s * SHIP.SAIL, yard = s * mix(SHIP.YARD_DOWN, SHIP.YARD_UP, hoist), foot = s * SHIP.YARD_DOWN;
    if (hoist > 0.01) {
      ctx.save();
      ctx.beginPath(); ctx.rect(-side, yard - 4, side * 2, foot + s * 0.03 - yard + 4); ctx.clip();
      patchSail(ctx, 0, yard, side);
      ctx.restore();
    }
    if (hoist < 0.99) { // まだ上がっていない分は、たたまれて船べりにある
      const left = 1 - hoist, roll = function (x, y, rx, ry, c) {
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
        ctx.fillStyle = art.lin(ctx, 0, y - ry, 0, y + ry, c.slice(0, 3)); ctx.fill();
        ctx.strokeStyle = c[3]; ctx.lineWidth = Math.max(0.8, s * 0.014); ctx.stroke();
      };
      roll(0, foot + s * 0.1, side * 0.52, s * (0.11 * left + 0.01), ['#ffc582', cloths.ORANGE.fill, '#cf7428', cloths.ORANGE.edge]);
      roll(-side * 0.2, foot + s * 0.09, side * 0.24, s * (0.085 * left + 0.005), ['#9fd0f5', cloths.BLUE.fill, '#3579b4', cloths.BLUE.edge]);
      ctx.strokeStyle = 'rgba(110, 56, 14, 0.4)'; ctx.lineWidth = Math.max(0.6, s * 0.012); // 布のしわ
      ctx.beginPath(); [[0.06, 0.2, 0.05], [0.26, 0.42, 0.02], [0.14, 0.33, -0.03]].forEach(function (q) { ctx.moveTo(side * q[0], foot + s * (0.1 + q[2] * left)); ctx.quadraticCurveTo(side * (q[0] + q[1]) / 2, foot + s * (0.1 + (q[2] + 0.03) * left), side * q[1], foot + s * (0.1 + q[2] * left)); }); ctx.stroke();
    }
    pole(ctx, [-side * 0.56, yard], [side * 0.56, yard], s * 0.055);
  }

  // はたのロープと、11本のはた
  function drawFlags(ctx, b) {
    const s = b.s, n = data.KEYS.length;
    ctx.beginPath();
    ctx.moveTo(-s * 1.02, -s * 0.2);
    for (let i = 0; i < n; i++) { const p = data.flagSpot(i); ctx.lineTo(p[0] * s, p[1] * s); }
    ctx.lineTo(s * 1.02, -s * 0.2);
    ctx.strokeStyle = tone.rope[0];
    ctx.lineWidth = Math.max(1, s * 0.022);
    ctx.stroke();
    ctx.strokeStyle = tone.rope[1];
    ctx.lineWidth = s * 0.01;
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const p = data.flagSpot(i), k = b.flag(i), hot = b.hot ? b.hot(i) : 0;
      glow(ctx, p[0] * s, (p[1] + 0.09) * s, s * 0.36 * hot, '255,244,170', hot > 0 ? 0.95 : 0);
      if (k > 0) flag(ctx, p[0] * s, p[1] * s, s * 0.185 * k, Math.sin(b.time * 3 + i) * 0.12, !!b.star && b.star(i));
    }
  }

  // つなを引く子ども。つなのしまもようは、引いた長さだけ下へ動く
  function drawPuller(ctx, b) {
    const s = b.s, x = s * 0.46, hh = s * 0.74;
    const rx = s * SHIP.ROPE_X, hy = s * (SHIP.GRIP + b.pull), top = s * (SHIP.MAST + 0.06), dash = s * 0.07;
    const rope = function () { ctx.beginPath(); ctx.moveTo(s * 0.03, top); ctx.lineTo(rx, hy); ctx.lineTo(rx, -s * 0.15); ctx.stroke(); };
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = Math.max(3.5, s * 0.05);
    rope();
    ctx.lineCap = 'butt';
    [['#f2e2b8', 0], ['#a9803f', dash]].forEach(function (q) {
      ctx.strokeStyle = q[0];
      ctx.lineWidth = Math.max(2.5, s * 0.034);
      ctx.setLineDash([dash, dash]);
      ctx.lineDashOffset = q[1] - b.hoist * SHIP.RISE * s;
      rope();
    });
    ctx.setLineDash([]);
    ctx.lineCap = 'round';
    ctx.save();
    ctx.translate(x, -s * 0.02);
    const lx = (rx - x) / hh, ly = (hy + s * 0.02) / hh;
    Euclid.games.shadow.drawKid(ctx, hh, '#e8743b', -b.pull * 3, {
      left: { x: lx, y: ly }, leftElbow: { x: (lx - 0.12) / 2, y: (ly - 0.46) / 2 },
      right: { x: lx, y: Math.min(-0.42, ly + 0.3) }, rightElbow: { x: -0.06, y: -0.36 }, // 顔にかからないように、胸の前を通す
    });
    ctx.restore();
  }

  // 船の体（子どもの足は、この向こうにかくれる）
  function hull(ctx, s) {
    const body = function () {
      ctx.beginPath();
      ctx.moveTo(-s * 1.05, -s * 0.26);
      ctx.quadraticCurveTo(0, -s * 0.18, s * 1.12, -s * 0.26);
      ctx.quadraticCurveTo(s * 0.92, s * 0.3, s * 0.58, s * 0.32);
      ctx.lineTo(-s * 0.65, s * 0.32);
      ctx.quadraticCurveTo(-s * 0.95, s * 0.26, -s * 1.05, -s * 0.26);
      ctx.closePath();
    };
    const plank = function (y) { ctx.beginPath(); ctx.moveTo(-s * 1.1, y * s); ctx.quadraticCurveTo(0, (y + 0.07) * s, s * 1.15, y * s); };
    body();
    ctx.fillStyle = art.lin(ctx, 0, -s * 0.24, 0, s * 0.32, tone.hull);
    ctx.fill();
    ctx.save();
    ctx.clip();
    plank(-0.1); ctx.strokeStyle = tone.band[0]; ctx.lineWidth = s * 0.11; ctx.stroke(); // 赤い帯
    ctx.strokeStyle = tone.band[1]; ctx.lineWidth = s * 0.075; ctx.stroke();
    ctx.strokeStyle = tone.seam; ctx.lineWidth = Math.max(0.7, s * 0.018);
    plank(0.04); ctx.stroke();
    plank(0.17); ctx.stroke();
    ctx.beginPath(); // 板のつぎ目（場所は ばらばら）
    [[-0.58, 0.07, 0.2], [0.16, 0.1, 0.23], [0.62, 0.06, 0.19], [-0.17, 0.23, 0.32], [0.41, 0.21, 0.32]].forEach(function (p) { ctx.moveTo(s * p[0], s * p[1]); ctx.lineTo(s * p[0], s * p[2]); });
    ctx.stroke();
    ctx.fillStyle = art.lin(ctx, -s * 1.05, 0, s * 1.12, 0, [tone.shine[0], 'rgba(255, 236, 190, 0)', tone.shine[1]]);
    ctx.fillRect(-s * 1.1, -s * 0.3, s * 2.3, s * 0.7);
    ctx.restore();
    body();
    ctx.strokeStyle = tone.edge; ctx.lineWidth = Math.max(1, s * 0.03); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 1.07, -s * 0.255); ctx.quadraticCurveTo(0, -s * 0.175, s * 1.14, -s * 0.255); // 船べり
    ctx.lineWidth = s * 0.085; ctx.stroke();
    ctx.strokeStyle = tone.rail; ctx.lineWidth = s * 0.048; ctx.stroke();
  }

  // へさきのランタン
  function lantern(ctx, s) {
    const x = s * 0.92, w = s * 0.075, y0 = -s * 0.63, y1 = -s * 0.42;
    pole(ctx, [x + s * 0.12, -s * 0.24], [x + s * 0.12, -s * 0.74], s * 0.03);
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = Math.max(1, s * 0.022);
    ctx.beginPath(); ctx.moveTo(x + s * 0.12, -s * 0.72); ctx.quadraticCurveTo(x, -s * 0.76, x, y0 - s * 0.03); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(x - w, y0, w * 2, y1 - y0, s * 0.03);
    ctx.fillStyle = art.rad(ctx, x, (y0 + y1) / 2, 0, s * 0.14, ['#fffef0', '#ffe98c', '#ffc648']); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8a5a2b';
    [[y0 - s * 0.035, 1.25], [y1 - s * 0.005, 1.2]].forEach(function (q) { ctx.beginPath(); ctx.roundRect(x - w * q[1], q[0], w * 2 * q[1], s * 0.045, s * 0.015); ctx.fill(); ctx.stroke(); });
  }

  // 船。b: { x, y, s: 半分のはば, tilt: かたむき, time, hoist: 帆の上がり（0〜1）,
  //   flag(i): はたの大きさ（0〜1。無ければ、ロープも出さない）, star(i): 特別なはたか（無ければ、どれも金）, hot(i): はたの光（0〜1）,
  //   pull: 引いている長さ（s の割合。無ければ、子どもは手をふる）, wave: 大きく手をふる, cheer: ばんざいする, jump: 子どもがはねた高さ（s の割合）, lantern: ランタンをともす,
  //   gold: 金の船（0〜1。途中の数なら、ともから へさきへ そこまでが金） }
  function ship(ctx, b) {
    const s = b.s, gold = b.gold || 0;
    if (gold > 0) glow(ctx, b.x, b.y - s * 0.75, s * 2.1, '255,226,120', 0.5 * gold);
    if (gold < 1) paintShip(ctx, b, WOOD);
    if (gold > 0) {
      ctx.save();
      if (gold < 1) { ctx.beginPath(); ctx.rect(b.x - s * 1.7, b.y - s * 2.8, s * 3.4 * gold, s * 3.4); ctx.clip(); }
      paintShip(ctx, b, GOLD);
      ctx.restore();
      const k = Math.max(0, Math.min(1, (gold - 0.5) / 0.4)), pop = k * (1 + 0.5 * Math.sin(Math.PI * k)); // ほばしらの先の星。はずんで出る
      if (pop > 0) {
        ctx.save();
        ctx.translate(b.x, b.y); ctx.rotate(b.tilt || 0); ctx.translate(0, s * SHIP.STAR[0]); ctx.rotate(0.12 * Math.sin(b.time * 2.2));
        glow(ctx, 0, 0, s * 0.55 * pop, '255,240,160', 0.8);
        art.star(ctx, s * SHIP.STAR[1] * pop);
        ctx.restore();
      }
    }
    foams(ctx, b);
  }
  function paintShip(ctx, b, colors) {
    const s = b.s;
    tone = colors;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.tilt || 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (b.lantern) glow(ctx, s * 0.92, -s * 0.52, s * 0.95, '255,220,120', 0.7);
    pole(ctx, [0, 0], [0, s * SHIP.MAST], s * 0.07);
    drawSail(ctx, s, b.hoist);
    if (tone === GOLD) { // 帆をなでる光
      if (b.hoist > 0.99) {
        const side = s * SHIP.SAIL, u = ((b.time * 0.3) % 1) * 2.4 - 0.7;
        ctx.save();
        ctx.beginPath(); ctx.rect(-side / 2, s * SHIP.YARD_UP, side, side); ctx.clip();
        ctx.translate(-side / 2 + u * side, s * SHIP.YARD_UP); ctx.transform(1, 0, -0.35, 1, 0, 0);
        ctx.fillStyle = art.lin(ctx, -side * 0.2, 0, side * 0.2, 0, ['rgba(255,255,235,0)', 'rgba(255,255,235,0.6)', 'rgba(255,255,235,0)']);
        ctx.fillRect(-side * 0.2, 0, side * 0.4, side);
        ctx.restore();
      }
    }
    if (b.flag) drawFlags(ctx, b);
    if (b.pull !== undefined) drawPuller(ctx, b);
    else {
      ctx.save();
      ctx.translate(s * 0.52, -s * (b.jump || 0));
      const up = 0.33 + 0.03 * Math.sin(b.time * 22); // ばんざいの、手のひらき
      Euclid.games.shadow.drawKid(ctx, s * 0.7, '#e8743b', b.time * (b.wave ? 4 : 2), b.cheer ? {
        left: { x: -up, y: -1.02 }, leftElbow: { x: -0.33, y: -0.66 }, right: { x: up, y: -1.02 }, rightElbow: { x: 0.33, y: -0.66 },
      } : undefined);
      ctx.restore();
    }
    hull(ctx, s);
    if (b.lantern) lantern(ctx, s);
    ctx.restore();
    tone = WOOD;
  }
  // 船の下の波
  function foams(ctx, b) {
    const s = b.s;
    const foam = function (y, l, r, w, a) {
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + a + ')';
      ctx.lineWidth = s * w;
      ctx.beginPath(); ctx.moveTo(b.x - s * l, b.y + s * (y - 0.03)); ctx.quadraticCurveTo(b.x - s * 0.5, b.y + s * (y + 0.08), b.x, b.y + s * (y + 0.05)); ctx.quadraticCurveTo(b.x + s * 0.6, b.y + s * (y + 0.05), b.x + s * r, b.y + s * (y - 0.05)); ctx.stroke();
    };
    const m = Math.sin(b.time * 2) * 0.03;
    ctx.lineCap = 'round';
    foam(0.32, 1.22 + m, 1.18 - m, 0.05, 0.92);
    foam(0.43, 1.45 - m, 1.36 + m, 0.026, 0.5);
  }

  // ---- 灯台（「ふたつの灯台」と同じ絵） ----

  // x: まんなか、base: 根もとの高さ、lh: 塔の高さ（屋根の先まで lh * 1.29）。TOWER: 塔の胴の高さ、LAMP: あかりの高さ（lh の割合）
  const TOWER = 0.935, LAMP = TOWER * 1.11;
  function lighthouse(ctx, x, base, lh, time) {
    ctx.save();
    ctx.translate(x, base);
    glow(ctx, 0, -lh * LAMP, lh * (0.62 + 0.04 * Math.sin(time * 3)), '255,238,150', 0.9);
    put(ctx, 'tower', lh, [-0.26, -1.34, 0.52, 1.42], function (g, k) {
      art.oval(g, 0, k * 0.012, k * 0.2, k * 0.045, '#3b4560');
      art.oval(g, 0, 0, k * 0.18, k * 0.036, '#7d89a8');
      Euclid.shootArt.tower(g, k * TOWER, k * 0.125, k * 0.08, true);
    });
    glow(ctx, 0, -lh * LAMP, lh * 0.2, '255,252,226', 0.85);
    ctx.restore();
  }

  // ---- 石像のじいさん ----

  const STONE = { dark: '#7d766a', line: '#4c463d', eye: '#f6f1e2' };
  // 石の明るさ（左上から光）
  function stone(ctx, light, mid, dark) { return art.lin(ctx, -0.3, -0.9, 0.28, -0.1, [light, mid, dark]); }

  // 目のほかの、動かない所。tint: まわりの光の色（うすく重ねる）
  // mood: 0 いつもの顔、1 びっくり（まゆが上がり、口が まるい）、2 へんな顔（口をあけて、したを出す）
  function carve(ctx, u, tint, mood) {
    const fs = function () { ctx.fill(); ctx.stroke(); };
    const both = function (f) { [-1, 1].forEach(f); };
    const beard = '#d2cbbd', face = stone(ctx, '#c9c1b3', '#a59d90', '#7f776b');
    ctx.save();
    ctx.scale(u, u);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(0.8 / u, 0.016);
    ctx.strokeStyle = STONE.line;
    // 肩・長い耳・頭
    ctx.fillStyle = stone(ctx, '#a39b8d', '#7d766a', '#5f594f');
    ctx.beginPath(); ctx.moveTo(-0.33, 0.02); ctx.quadraticCurveTo(-0.32, -0.2, -0.2, -0.26); ctx.lineTo(0.2, -0.26); ctx.quadraticCurveTo(0.32, -0.2, 0.33, 0.02); ctx.closePath(); fs();
    both(function (m) { ctx.beginPath(); ctx.ellipse(m * 0.27, -0.55, 0.045, 0.15, 0, 0, TAU); fs(); });
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.moveTo(-0.24, -0.2);
    ctx.quadraticCurveTo(-0.27, -0.55, -0.24, -0.78); ctx.quadraticCurveTo(-0.18, -1, 0, -1);
    ctx.quadraticCurveTo(0.18, -1, 0.24, -0.78); ctx.quadraticCurveTo(0.27, -0.55, 0.24, -0.2);
    ctx.closePath(); fs();
    ctx.save(); ctx.clip(); // 石のつぶ
    const q = art.rng(5);
    for (let i = 0; i < 90; i++) art.disc(ctx, (q() - 0.5) * 0.5, -0.98 + q() * 0.75, 0.003 + q() * 0.006, q() < 0.5 ? 'rgba(60, 54, 46, 0.3)' : 'rgba(255, 252, 240, 0.35)');
    art.oval(ctx, -0.12, -0.93, 0.09, 0.035, 'rgba(255, 252, 238, 0.4)');
    ctx.restore();
    // 横の髪（上は、はげている）と、おでこのしわ
    ctx.fillStyle = beard;
    both(function (m) { [[0.235, -0.82, 0.05], [0.275, -0.745, 0.055], [0.29, -0.66, 0.045]].forEach(function (q) { ctx.beginPath(); ctx.arc(m * q[0], q[1], q[2], 0, TAU); fs(); }); });
    ctx.beginPath();
    ctx.moveTo(-0.1, -0.845); ctx.quadraticCurveTo(0, -0.875, 0.1, -0.845);
    ctx.moveTo(-0.075, -0.795); ctx.quadraticCurveTo(0, -0.82, 0.075, -0.795);
    ctx.stroke();
    // 目
    both(function (m) {
      const x = m * 0.11, y = -0.635;
      ctx.fillStyle = STONE.dark;
      ctx.beginPath(); ctx.ellipse(x, y, 0.078, 0.062, 0, 0, TAU); ctx.fill();
    });
    // まゆ
    ctx.fillStyle = beard;
    ctx.save();
    ctx.translate(0, mood ? -0.05 : 0);
    both(function (m) {
      ctx.beginPath(); ctx.moveTo(m * 0.03, -0.69);
      ctx.quadraticCurveTo(m * 0.11, -0.775, m * 0.215, -0.7); ctx.quadraticCurveTo(m * 0.235, -0.655, m * 0.2, -0.665); ctx.quadraticCurveTo(m * 0.11, -0.715, m * 0.03, -0.69);
      ctx.closePath(); fs();
    });
    ctx.restore();
    // 長いひげと口
    ctx.fillStyle = stone(ctx, '#e2dccf', '#c3bcae', '#958d80');
    ctx.beginPath();
    ctx.moveTo(-0.25, -0.5); ctx.quadraticCurveTo(-0.2, -0.42, -0.13, -0.42); ctx.lineTo(0.13, -0.42); ctx.quadraticCurveTo(0.2, -0.42, 0.25, -0.5);
    [[0.3, -0.36, 0.235, -0.28], [0.27, -0.17, 0.17, -0.13], [0.17, -0.03, 0.065, -0.04], [0, 0.05, -0.065, -0.04], [-0.17, -0.03, -0.17, -0.13], [-0.27, -0.17, -0.235, -0.28], [-0.3, -0.36, -0.25, -0.5]].forEach(function (q) { ctx.quadraticCurveTo(q[0], q[1], q[2], q[3]); });
    ctx.closePath(); fs();
    ctx.beginPath();
    [-0.13, 0, 0.13].forEach(function (x) { ctx.moveTo(x, -0.3); ctx.bezierCurveTo(x + 0.035, -0.25, x - 0.035, -0.2, x * 0.8, -0.13); });
    ctx.stroke();
    ctx.fillStyle = STONE.line;
    ctx.beginPath(); ctx.ellipse(0, mood === 1 ? -0.335 : mood ? -0.33 : -0.365, mood === 1 ? 0.036 : mood ? 0.075 : 0.04, mood === 1 ? 0.042 : mood ? 0.05 : 0.012, 0, 0, TAU); ctx.fill();
    if (mood === 2) { // した
      ctx.fillStyle = '#ef7f86';
      ctx.beginPath(); ctx.moveTo(-0.045, -0.33); ctx.lineTo(-0.045, -0.22); ctx.quadraticCurveTo(-0.04, -0.165, 0, -0.165); ctx.quadraticCurveTo(0.04, -0.165, 0.045, -0.22); ctx.lineTo(0.045, -0.33); ctx.closePath(); fs();
      ctx.beginPath(); ctx.moveTo(0, -0.31); ctx.lineTo(0, -0.23); ctx.stroke();
      ctx.fillStyle = beard;
    }
    ctx.fillStyle = beard;
    both(function (m) { ctx.beginPath(); ctx.moveTo(0, -0.455); ctx.quadraticCurveTo(m * 0.1, -0.47, m * 0.185, -0.375); ctx.quadraticCurveTo(m * 0.08, -0.36, 0, -0.41); ctx.closePath(); fs(); });
    // 長い鼻
    const nose = function (top) {
      ctx.beginPath(); ctx.moveTo(-0.03, top);
      ctx.quadraticCurveTo(-0.04, -0.54, -0.072, -0.475); ctx.quadraticCurveTo(-0.06, -0.425, 0, -0.43);
      ctx.quadraticCurveTo(0.06, -0.425, 0.072, -0.475); ctx.quadraticCurveTo(0.04, -0.54, 0.03, top);
    };
    ctx.fillStyle = art.lin(ctx, -0.07, 0, 0.07, 0, ['#c9c1b3', '#a89f92', '#837b6f']);
    nose(-0.68); ctx.fill();
    nose(-0.66); ctx.stroke();
    // こけと、まわりの光
    [[-0.3, -0.03, 0.06], [-0.24, -0.09, 0.035], [0.29, -0.02, 0.05], [0.24, -0.23, 0.03]].forEach(function (p) { art.oval(ctx, p[0], p[1], p[2], p[2] * 0.5, 'rgba(96, 150, 78, 0.75)'); });
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = tint;
    ctx.fillRect(-0.4, -1.1, 0.8, 1.2);
    ctx.restore();
  }

  // 足もとのまんなかが原点、高さは u。look: 目の向き { x, y }（-1〜1）、shut: [左, 右] の目をとじているか、tint: まわりの光の色
  // face: carve の mood と同じ（省くと、いつもの顔）
  // gold: 金になった こさ（0〜1）
  function statue(ctx, u, look, shut, tint, face, gold) {
    face = face || 0;
    const box = [-0.38, -1.04, 0.76, 1.1];
    if (!(gold >= 1)) put(ctx, 'statue' + tint + face, u, box, function (g, k) { carve(g, k, tint, face); });
    if (gold > 0) {
      ctx.save(); ctx.globalAlpha *= gold;
      put(ctx, 'goldstatue' + face, u, box, function (g, k) {
        const w = Math.ceil(box[2] * k), h = Math.ceil(box[3] * k), one = art.sheet(w, h, 1, function (c) { c.translate(-box[0] * k, -box[1] * k); carve(c, k, '#ffe9a0', face); });
        const two = art.sheet(w, h, 1, function (c) { // 石の明るさはそのまま、色だけ金にかえる
          c.drawImage(one, 0, 0);
          c.globalCompositeOperation = 'color-dodge'; c.fillStyle = '#4a4030'; c.fillRect(0, 0, w, h);
          c.globalCompositeOperation = 'multiply'; c.fillStyle = '#ffd23a'; c.fillRect(0, 0, w, h);
          c.globalCompositeOperation = 'destination-in'; c.drawImage(one, 0, 0);
        });
        g.drawImage(two, box[0] * k, box[1] * k);
      });
      ctx.restore();
    }
    ctx.save();
    ctx.scale(u, u);
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(0.8 / u, 0.018);
    ctx.strokeStyle = STONE.line;
    [-1, 1].forEach(function (m) {
      const x = m * 0.11, y = -0.635;
      if (shut[m < 0 ? 0 : 1]) { ctx.beginPath(); ctx.arc(x, y - 0.02, 0.05, 0.35, Math.PI - 0.35); ctx.stroke(); return; }
      const px = x + (face === 2 ? -m * 0.034 : look.x * 0.032), py = y + (face === 2 ? 0.006 : look.y * 0.018); // へんな顔は、より目
      if (face) { art.oval(ctx, x, y, 0.082, 0.076, STONE.eye); ctx.beginPath(); ctx.ellipse(x, y, 0.082, 0.076, 0, 0, TAU); ctx.stroke(); } else art.oval(ctx, x, y, 0.06, 0.047, STONE.eye);
      art.disc(ctx, px, py, face === 1 ? 0.02 : 0.024, '#2b241c');
      art.disc(ctx, px - 0.008, py - 0.009, 0.007, '#ffffff');
    });
    ctx.restore();
  }

  Euclid.endingArt = { glow: glow, put: put, ship: ship, lighthouse: lighthouse, LAMP: LAMP, statue: statue };
})(typeof self !== 'undefined' ? self : this);
