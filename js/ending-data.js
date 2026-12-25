// エンディング「はたの船出」の置き場所と時間。DOM に触れないので Node でも検証できる。本体は ending.js、絵は ending-art.js。
//
// 守ること（原則6）:
//   - つなを引いた長さと、帆の上がる長さは同じ（SHIP.STROKE と SHIP.RISE。どちらも船の大きさ s の割合）
//   - 遠くの船と島は、近くの形のまま、同じ割合で小さくなる（夜の船は、水平線からの下がりに比例させる。nightShip）
//   - 「水かがみの入り江」の花火は、水ぎわの線で上下に同じ大きさに返す（wing）
//   - 花火が開く時刻は、どれも曲の拍の上（BEAT）
//   - 金の船出（golden）でも、長さ・拍・花火の数は変えない
//   - 花火は、はたと同じ11発。さいごに11発が同じ所でもう一度開くだけで、12発めは出さない（12本めのゲームがあると思わせない）
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./island-map-data.js') : root.Euclid.islandMapData, node ? require('./lang.js') : root.Euclid.lang);
  if (node) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.endingData = api;
  }
})(typeof self !== 'undefined' ? self : this, function (map, lang) {
  'use strict';

  const TAU = Math.PI * 2;

  // 時間（秒）。どれも、その場面が始まってから
  const LIFT = { FIRST: 0.2, STEP: 0.12, FLY: 0.8, END: 3 }; // はたの光が、地図から船へ1つずつ飛ぶ
  const PORT = { GO: 0.9, END: 3.2 }; // 帆が上がりきってから、船が動きだす・場面が変わる
  const SHORE = 11; // 3つの島の前を通りすぎる
  // 花火。STEP: つぎが上がるまで、BOSS: ボスの1発め、RISE: 上がって開くまで、ALL〜ALL_END: 11発がいっせいに光る、LEAVE〜GONE: 船が灯台のあいだへ去る
  const FIRE = { FIRST: 1, STEP: 0.6, BOSS: 5.8, BOSS_STEP: 1.2, RISE: 0.85, ALL: 11.45, ALL_END: 13.8, LEAVE: 11.6, GONE: 16.6, END: 17 };
  const DAWN = { TEXT: 1.65, LETTER: 0.15, BUTTON: 2.6, GUARD: 0.5 }; // GUARD: ボタンが出てから、押せるようになるまで（海を続けてたたいている子が、うっかり押さないように）
  // 音楽の拍（秒）。見送りは6小節で場面の長さにぴったり。夜は、花火が開く時刻がどれも拍の上に来る（FIRE の数字を変えるときは、ここも合わせる）
  const BEAT = { SHORE: SHORE / 24, NIGHT: FIRE.STEP, FIRST_OPEN: FIRE.FIRST + FIRE.RISE };
  const FADE = 0.9; // 場面の変わりめ

  // 場所の名前。KEYS: 地図の順（船に飾るはたの並びも同じ）、ORDER: 花火の順（ボス3つがさいご）
  const SLOTS = map.ISLANDS.flatMap(function (i) { return i.slots; });
  const KEYS = SLOTS.map(function (s) { return s.key; });
  const ORDER = SLOTS.filter(function (s) { return !s.boss; }).concat(SLOTS.filter(function (s) { return s.boss; })).map(function (s) { return s.key; });
  const SMALL = SLOTS.filter(function (s) { return !s.boss; }).length;

  // 金の船出になるか。perfect: 特別なはたの立ったゲームの列（progress.js の perfects）。11本ともそろったときだけ
  function golden(perfect) { return KEYS.every(function (k) { return perfect.indexOf(k) >= 0; }); }

  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function smooth(v) { v = clamp01(v); return v * v * (3 - 2 * v); }
  function mix(a, b, k) { return a + (b - a) * k; }

  // ---- 船。長さは、船の半分のはば s を1とした割合。原点は水ぎわの少し上 ----

  const SHIP = {
    MAST: -2.05, YARD_UP: -1.72, YARD_DOWN: -0.42, SAIL: 1.25,
    ROPE_X: 0.2, GRIP: -0.86, // つなを持つ所
    STROKE: 0.435, // 1回で引ける長さ（3回で上がりきる）
  };
  SHIP.RISE = SHIP.YARD_DOWN - SHIP.YARD_UP; // 帆の上がる長さ
  SHIP.STAR = [SHIP.MAST - 0.17, 0.21]; // 金の船の、ほばしらの先の星の [高さ, 大きさ]
  const FULL = 0.985; // ここまで上がれば、上がりきったことにする

  // i 本めのはたの、船の中での場所（とも → ほばしらの先 → へさき）
  function flagSpot(i) {
    const P = [[-1.02, -0.2], [0, SHIP.MAST], [1.02, -0.2]];
    const u = (i + 0.5) / KEYS.length;
    const j = u < 0.5 ? 0 : 1;
    const k = (u - j * 0.5) * 2;
    return [mix(P[j][0], P[j + 1][0], k), mix(P[j][1], P[j + 1][1], k) + Math.sin(Math.PI * k) * 0.1];
  }

  // 画面での、i 本めのはたの場所。b: 船 { x, y, s, tilt }
  function flagAt(b, i) {
    const p = flagSpot(i);
    const t = b.tilt || 0;
    return {
      x: b.x + (p[0] * Math.cos(t) - p[1] * Math.sin(t)) * b.s,
      y: b.y + (p[0] * Math.sin(t) + p[1] * Math.cos(t)) * b.s,
    };
  }

  // つなの引き方。r: { hoist: 帆の上がり 0〜1, pull: いま引いている長さ }、grab: { y: 指の高さ, pull: そのときの引いた長さ }
  // 下へ動かしたぶんだけ引き、同じ長さだけ帆が上がる。上へもどす動きでは手だけが動く（はなさずに、上下に動かし続けてもよい）
  function pullTo(r, grab, y, s) {
    const want = (y - grab.y) / s + grab.pull;
    const pull = Math.max(0, Math.min(SHIP.STROKE, want));
    const g = want === pull ? grab : { y: y, pull: pull }; // はしに着いたら、そこから数え直す
    const hoist = pull > r.pull ? Math.min(1, r.hoist + (pull - r.pull) / SHIP.RISE) : r.hoist;
    return { hoist: hoist >= FULL ? 1 : hoist, pull: pull, grab: g };
  }

  // ---- 置き場所 ----

  function portShip(w, h) { return { x: w * (w >= h ? 0.56 : 0.6), y: h * 0.8, s: Math.min(h * 0.225, w * 0.24) }; }

  // 地図の左上の船が、港の船になるまで
  function liftShip(w, h, t) {
    const a = map.ship(w, h);
    const b = portShip(w, h);
    const k = smooth((t - 0.5) / 1.8);
    return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), s: mix(a.s, b.s, k) };
  }

  // 見送り。world: 島の並ぶはば（縦長の画面では、画面より広い）、cam: 画面の左はし
  function shore(w, h, t) {
    const world = Math.max(w, h * 1.3);
    const ss = Math.min(h * 0.135, world * 0.1);
    const x = mix(-ss * 1.5, world + ss * 1.6, t / SHORE);
    return {
      world: world, s: Math.min(world * 0.145, h * 0.26), y: h * 0.545, horizon: h * 0.5,
      islands: [0.17, 0.5, 0.83].map(function (q) { return q * world; }),
      ship: { x: x, y: h * 0.87, s: ss },
      cam: Math.max(0, Math.min(world - w, x - w * 0.5)),
    };
  }

  // 石像。x: 立つ所のまんなか、half: はばの半分、feet: 足もと（島の大きさ s の割合）、tall: 高さ（同じ）
  const STATUE = { x: -0.02, half: 0.19, feet: -0.745, tall: 0.56 };
  const WINK = 0.4; // 片目をつぶっている長さ（秒）

  // 石像が片目をつぶりはじめる時刻。船が通りすぎたあと。縦長の画面では、石像が画面の左へ出てしまう前にする
  function winkAt(w, h) {
    const late = SHORE * 0.8;
    for (let t = 0; t < late; t += 0.05) {
      const S = shore(w, h, t + WINK + 0.4);
      if (S.islands[0] + (STATUE.x - STATUE.half) * S.s < S.cam) return t;
    }
    return late;
  }

  // 夜の海。灯台は左右に1つずつ、あいだが開いている
  function night(w, h) {
    const hz = h * 0.6;
    return { horizon: hz, lights: [0.2 * w, 0.8 * w], base: hz - h * 0.02, tall: Math.min(h * 0.21, w * 0.2) };
  }

  function nightShip(w, h, t) {
    const s0 = Math.min(h * 0.15, w * 0.17);
    const k = smooth((t - FIRE.LEAVE) / (FIRE.GONE - FIRE.LEAVE));
    const s = s0 * Math.pow(0.13, k);
    const hz = h * 0.6;
    return { x: mix(w * (0.36 + 0.08 * clamp01(t / FIRE.LEAVE)), w * 0.5, k), y: hz + (h * 0.83 - hz) * (s / s0), s: s };
  }

  // 花火の、上がる時刻
  function fireAt(i) { return i < SMALL ? FIRE.FIRST + i * FIRE.STEP : FIRE.BOSS + (i - SMALL) * FIRE.BOSS_STEP; }

  // 花火の場所。i: ORDER の番号。左から地図の島の順（円・鏡・形）。ボスは大きく出す（横長では、灯台のあいだ。縦長では、灯台の上）
  function fireSpot(w, h, i) {
    const boss = i - SMALL;
    const clear = function (y, r) { return Math.max(y, 46 + r * 0.72); }; // 左上の「ちず」ボタンと、右上の音のボタンにかからない
    if (w >= h * 0.9) {
      if (boss >= 0) return { x: w * [0.335, 0.5, 0.665][boss], y: h * (boss === 1 ? 0.33 : 0.36), r: Math.min(h * 0.092, w * 0.075) };
      const r = Math.min(h * 0.062, w * 0.05);
      return { x: w * (0.07 + i * 0.1229), y: i === 7 ? clear(h * 0.1, r * 1.35) : i % 2 ? h * 0.1 : clear(h * 0.14, r), r: r };
    }
    // 縦長: 4つずつ2段と、その下にボス
    const r = Math.min(h * 0.05, w * 0.085), R = Math.min(h * 0.065, w * 0.115);
    const y1 = Math.max(h * 0.065, 46 + r * (w * 0.86 + r > w - 52 ? 0.95 : 0.72)), y2 = Math.max(h * 0.175, y1 + r * 2.15);
    if (boss >= 0) return { x: w * [0.19, 0.5, 0.81][boss], y: Math.max(h * 0.31, y2 + (r + R) * 1.08) - (boss === 1 ? h * 0.01 : 0), r: R };
    return { x: w * (0.14 + (i % 4) * 0.24), y: i < 4 ? y1 : y2, r: r };
  }

  // 花火が、大きく開く所。開いたあと、小さくなって fireSpot にならぶ
  function fireBloom(w, h, i) {
    const p = fireSpot(w, h, i), boss = i >= SMALL, sky = h * 0.6 - h * 0.03;
    const r = Math.min(p.r * (boss ? 2.5 : 2.3), w * (boss ? 0.3 : 0.24), sky * 0.42);
    const pad = r * 1.12;
    return { x: Math.max(pad, Math.min(w - pad, p.x)), y: Math.max(Math.max(pad, 50 + r * 0.8), Math.min(sky - pad, p.y)), r: r };
  }

  // 船が、i 番めの島の前を通る時刻
  function passAt(w, h, i) {
    const a = shore(w, h, 0), b = shore(w, h, SHORE);
    return (SHORE * (a.islands[i] - a.ship.x)) / (b.ship.x - a.ship.x);
  }

  // 夜明けに遠ざかる島。大きさ s と、島の間は、同じ割合で縮む
  function dawnIslands(w, h, t) {
    const far = 1 / (1 + 0.45 * Math.min(t, 9));
    const s = Math.min(w * 0.1, h * 0.15) * (0.25 + 0.75 * far);
    return { y: h * 0.55, s: s, xs: [-1, 0, 1].map(function (k) { return w * 0.5 + k * s * 2.75; }) };
  }

  function dawnShip(w, h, t) {
    const s = Math.min(h * 0.15, w * 0.17);
    return { x: mix(-s * 1.5, w * 0.28, 1 - Math.pow(1 - clamp01(t / 4), 2)), y: h * 0.85, s: s };
  }

  // さいごの字。gold: 金の船出のとき。英語にすると字の数が変わるので、音の列は ending-score.js の tones が字の数に合わせる
  const WORDS = { usual: 'また あそぼう', gold: 'ありがとう' };
  // さいごの字の場所（空白はのぞく）。gold: 金の船出か。c: 字、x, y: まんなか、F: 字の大きさ、half: さわれるはばの半分。描くのも、さわった字を見つけるのも、これを使う
  function letters(w, h, gold) {
    const en = lang.now() === 'en', F = Math.min(h * 0.125, w * 0.135), text = lang.say(WORDS[gold ? 'gold' : 'usual']).split(''), step = function (c) { return c === ' ' ? 0.45 : en ? 0.78 : 1; }, out = [];
    let x = w * 0.5 - (text.reduce(function (a, c) { return a + step(c); }, 0) * F) / 2;
    text.forEach(function (c) {
      if (c !== ' ') out.push({ c: c, x: x + (step(c) * F) / 2, y: h * 0.18, F: F, half: (step(c) * F) / 2 });
      x += step(c) * F;
    });
    return out;
  }

  function button(w, h) {
    const r = Math.max(34, Math.min(46, h * 0.055));
    return { x: w - r - 26, y: h - r - 26, r: r };
  }

  // ---- 花火のしるし。半径1の中の、点の集まり。形は、地図の札の絵（ボスは、とびらの中の景色）から ----

  function ring(cx, cy, r, a0, a1, n) {
    return Array.from({ length: n + 1 }, function (_, i) {
      const a = a0 + ((a1 - a0) * i) / n;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });
  }

  const WATER = 0.15; // 水ぎわの高さ
  // カモメのつばさ。m: 1 なら空、-1 なら水に映った姿
  function wing(m) {
    return [[-1, -0.15], [-0.6, -0.5], [-0.25, -0.4], [0, -0.05], [0.25, -0.4], [0.6, -0.5], [1, -0.15]].map(function (p) {
      return [p[0], WATER + m * (p[1] - WATER)];
    });
  }

  function tower(x) {
    return [
      [[x - 0.25, 0.9], [x - 0.1, -0.4], [x + 0.1, -0.4], [x + 0.25, 0.9], [x - 0.25, 0.9]],
      [[x - 0.2, -0.5], [x + 0.2, -0.5]],
      [[x - 0.18, -0.66], [x, -1], [x + 0.18, -0.66]],
    ];
  }

  function crab() {
    const out = [
      ring(0, 0, 1, 0, TAU, 24).map(function (p) { return [p[0] * 0.6, 0.25 + p[1] * 0.4]; }),
      ring(-0.8, -0.6, 0.26, -0.9, 3.9, 10), ring(0.8, -0.6, 0.26, -0.76, 4.04, 10),
    ];
    [-1, 1].forEach(function (m) {
      out.push([[m * 0.55, 0], [m * 0.75, -0.34]], [[m * 0.5, 0.55], [m * 0.85, 0.9]], [[m * 0.62, 0.35], [m * 1.05, 0.5]], [[m * 0.18, 0.15], [m * 0.19, 0.15]]);
    });
    return out;
  }

  const LINES = {
    treasure: [[[-0.7, -0.7], [0.7, 0.7]], [[0.7, -0.7], [-0.7, 0.7]]],
    pizza: crab(),
    triangle: [ring(0, 0, 0.95, -TAU / 4, (TAU * 3) / 4, 3)],
    laser: [0, 1, 2, 3, 4].map(function (k) { const a = -TAU / 4 + (k * TAU) / 5; return ring(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.34, 0, TAU, 12); }),
    water: [wing(1), wing(-1), [[-0.95, WATER], [0.95, WATER]]],
    shadow: [[[-0.45, 1], [0.45, 1], [0.45, -0.35], [0, -1], [-0.45, -0.35], [-0.45, 1]], [[-0.45, 0.33], [0.45, 0.33]], [[-0.45, -0.35], [0.45, -0.35]]],
    tile: [ring(0, 0, 0.95, 0, TAU, 6), ring(0, 0, 0.5, 0, TAU, 6)],
    fold: [Array.from({ length: 33 }, function (_, i) { // ハート
      const t = (i / 32) * TAU;
      return [Math.pow(Math.sin(t), 3) * 0.95, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17];
    })],
    shoot: tower(-0.5).concat(tower(0.5)),
    rail: [-TAU / 4, TAU / 12, (TAU * 5) / 12].map(function (a) { // 口をあけて向き合う、三つ子の竜
      const x = Math.cos(a) * 0.68, y = Math.sin(a) * 0.68, d = a + TAU / 2;
      return [[x, y]].concat(ring(x, y, 0.36, d + 0.5, d + TAU - 0.5, 12), [[x, y]]);
    }),
    pythagoras: [[[-0.6, -0.95], [0.6, -0.95], [0.6, 0.25], [-0.6, 0.25], [-0.6, -0.95]], [[-0.9, 0.5], [0.9, 0.5], [0.5, 0.95], [-0.5, 0.95], [-0.9, 0.5]]],
  };

  // 線の上に、step ごとに点を打つ
  function dots(line, step) {
    const out = [];
    let carry = 0;
    for (let i = 1; i < line.length; i++) {
      const p = line[i - 1], q = line[i];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      let t = carry;
      while (t < d) {
        out.push([p[0] + ((q[0] - p[0]) * t) / d, p[1] + ((q[1] - p[1]) * t) / d]);
        t += step;
      }
      carry = t - d;
    }
    return out;
  }

  const MARKS = {};
  Object.keys(LINES).forEach(function (k) { MARKS[k] = LINES[k].flatMap(function (l) { return dots(l, 0.13); }); });

  return {
    LIFT: LIFT, PORT: PORT, SHORE: SHORE, FIRE: FIRE, DAWN: DAWN, BEAT: BEAT, FADE: FADE,
    KEYS: KEYS, ORDER: ORDER, SMALL: SMALL, SHIP: SHIP, MARKS: MARKS,
    golden: golden, clamp01: clamp01, smooth: smooth, mix: mix,
    flagSpot: flagSpot, flagAt: flagAt, pullTo: pullTo,
    portShip: portShip, liftShip: liftShip, shore: shore, STATUE: STATUE, WINK: WINK, winkAt: winkAt, night: night, nightShip: nightShip,
    fireAt: fireAt, fireSpot: fireSpot, fireBloom: fireBloom, passAt: passAt, dawnIslands: dawnIslands, dawnShip: dawnShip, letters: letters, button: button,
  };
});
