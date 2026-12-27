// 「宝石の神殿」の、面2のつづき「ゆかを つくろう」の計算（宝石の形・置ける所・かさなり・うまったかど）。DOM に触れないので Node でも検証できる。
//
// 決まり（テストで確かめる。くずさないこと）:
//   - どの宝石も、辺の長さは1（台形の長い辺は、1の辺が2つ続いたもの）、かどは30度の倍数。
//     だから、どこにどう くっつけても、かどのすきまは30度以上。15度などの、「うまった」に見えるすきまはできない
//     （とがった二等辺三角形や直角二等辺三角形を入れないのは、15度のすきまができるため）
//   - 置けるのは、まだ何もくっついていない辺へ、辺をぴったり合わせた所だけ。宝石が1つも無いときは、くいのまわり
//   - かさなる所も、入る所と同じように返す（over: true）。かさなる所を黙って飛ばすと、せまいすきまへ運んだとき、
//     行き先が遠くへ飛んで、なぜ入らないかが分からない
//   - かさなるか・同じ辺か・かどがうまったかは、整数だけで決める。小数は、絵の場所と、指からの近さにだけ使う
//
// 点の表し方: 30度きざみの辺をつないだ点は、a + bζ + cζ² + dζ³（ζ は30度の向き、a〜d は整数）と、1とおりに書ける。
// 点は [a, b, c, d]。x と y の2倍は、どちらも p + q√3（p, q は整数）になる。
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.tileFloorLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const S3 = Math.sqrt(3);
  const FULL = 360;
  const FAVOR = 0.4; // 入る所と かさなる所が近いときは、これだけ、入る所をひいきする（辺の長さ1。うっかり「かさなる」が出ないように）
  const STAY = 0.08; // いまの行き先を、これだけひいきする（指が少しゆれただけで、行き先が行き来しないように）

  // 形の、かどの角（度）。辺の長さは、どれも1。180 は、台形の長い辺のまんなか（かどではない）
  const SHAPES = {
    3: [60, 60, 60],
    4: [90, 90, 90, 90],
    6: [120, 120, 120, 120, 120, 120],
    12: [150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150],
    rhomb: [30, 150, 30, 150],
    trap: [60, 180, 60, 120, 120],
  };
  const TRAY = [3, 4, 6, 12, 'rhomb', 'trap']; // 宝石箱の並び
  // ひし形には いろいろな形があるので、「ほそい」を添える（「ひし形 = ほそい形」と思わせない）
  const NAME = { 3: '正三角形', 4: '正方形', 6: '正六角形', 12: '正十二角形', rhomb: 'ほそい ひし形', trap: '台形' };
  const TURN = { 3: 120, 4: 90, 6: 60, 12: 30, rhomb: 180, trap: 360 }; // これだけ回すと、元の形に重なる（度）

  // 向き k（30度きざみ、0〜11）へ1進む
  const UNIT = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1], [-1, 0, 1, 0], [0, -1, 0, 1]];
  for (let k = 0; k < 6; k++) UNIT.push(UNIT[k].map(function (v) { return v ? -v : 0; }));

  function step(p, k) { const u = UNIT[((k % 12) + 12) % 12]; return [p[0] + u[0], p[1] + u[1], p[2] + u[2], p[3] + u[3]]; }
  function key(p) { return p.join(); }
  function xy(p) { return { x: p[0] + (p[1] * S3 + p[2]) / 2, y: p[3] + (p[1] + p[2] * S3) / 2 }; }

  // p + q√3 の符号（整数だけで決める）
  function sign(p, q) {
    if (p >= 0 && q >= 0) return p || q ? 1 : 0;
    if (p <= 0 && q <= 0) return -1;
    const d = p * p - 3 * q * q; // 0 にはならない（√3 は分数で書けない）
    return p > 0 ? Math.sign(d) : -Math.sign(d);
  }
  // a → b と a → c のかけ算（x, y の2倍どうし）。dot: true なら内積、なければ外積。[p, q] で p + q√3
  function times(a, b, c, dot) {
    const x1 = 2 * (b[0] - a[0]) + b[2] - a[2], x2 = b[1] - a[1], y1 = 2 * (b[3] - a[3]) + b[1] - a[1], y2 = b[2] - a[2];
    const u1 = 2 * (c[0] - a[0]) + c[2] - a[2], u2 = c[1] - a[1], v1 = 2 * (c[3] - a[3]) + c[1] - a[1], v2 = c[2] - a[2];
    if (dot) return [x1 * u1 + 3 * x2 * u2 + y1 * v1 + 3 * y2 * v2, x1 * u2 + x2 * u1 + y1 * v2 + y2 * v1];
    return [x1 * v1 + 3 * x2 * v2 - y1 * u1 - 3 * y2 * u2, x1 * v2 + x2 * v1 - y1 * u2 - y2 * u1];
  }
  // 点 c が、辺 a → b のどちらがわか（1: 宝石の内がわ、0: 辺の線の上、-1: 外がわ）
  function sideOf(a, b, c) { const t = times(a, b, c); return sign(t[0], t[1]); }

  // 形 s を、かど j が点 p に来て、そこから向き k へ辺が出るように置く。
  // v: 頂点（かど0から順に）、d: かど0から出る辺の向き、c: まんなか（小数）、r: まんなかから いちばん遠い頂点まで（小数）
  function pose(s, j, p, k) {
    const a = SHAPES[s], n = a.length, v = [];
    let d = k;
    for (let i = 0; i < n; i++) {
      const at = (j + i) % n;
      if (i) k += (180 - a[at]) / 30;
      if (at === 0) d = ((k % 12) + 12) % 12;
      v[at] = p;
      p = step(p, k);
    }
    const q = v.map(xy), c = middle(q);
    return { s: s, v: v, d: d, c: c, r: Math.max.apply(null, q.map(function (o) { return Math.hypot(o.x - c.x, o.y - c.y); })) };
  }

  // 形のまんなか（重心）
  function middle(pts) {
    let x = 0, y = 0, area = 0;
    pts.forEach(function (p, i) {
      const q = pts[(i + 1) % pts.length], z = p.x * q.y - q.x * p.y;
      area += z; x += (p.x + q.x) * z; y += (p.y + q.y) * z;
    });
    return { x: x / (3 * area), y: y / (3 * area) };
  }

  function points(t) { return t.v.map(xy); }

  // 2つの宝石が かさなるか。辺やかどが触れるだけなら、かさならない（どちらも へこみの無い形なので、分ける辺をさがす）
  function overlap(A, B) {
    if (Math.hypot(A.c.x - B.c.x, A.c.y - B.c.y) > A.r + B.r + 1e-6) return false;
    return !splits(A, B) && !splits(B, A);
  }
  function splits(A, B) {
    return A.v.some(function (a, i) {
      const b = A.v[(i + 1) % A.v.length];
      return B.v.every(function (c) { return sideOf(a, b, c) <= 0; });
    });
  }

  // くいのまわりに、面2の並べ方 seq（角の数の列）のとおりに置く
  function start(seq) {
    let k = 0;
    return seq.map(function (n) { const t = pose(n, 0, [0, 0, 0, 0], k); k += SHAPES[n][0] / 30; return t; });
  }

  // 形 s を置いてみる所をぜんぶ。inside(まんなか) が false の所は返さない。over: ほかの宝石に かさなるか
  function places(tiles, s, inside) {
    const out = [], seen = {}, n = SHAPES[s].length;
    const add = function (t) {
      if (inside && !inside(t.c)) return;
      const id = t.v.map(key).sort().join(';');
      if (seen[id]) return;
      seen[id] = true;
      t.over = tiles.some(function (o) { return overlap(o, t); });
      out.push(t);
    };
    if (!tiles.length) {
      for (let j = 0; j < n; j++) for (let k = 0; k < 12; k++) if (SHAPES[s][j] < 180) add(pose(s, j, [0, 0, 0, 0], k));
      return out;
    }
    const count = {}, edges = [];
    tiles.forEach(function (t) {
      let k = t.d;
      t.v.forEach(function (a, i) {
        if (i) k += (180 - SHAPES[t.s][i]) / 30;
        const b = t.v[(i + 1) % t.v.length], id = [key(a), key(b)].sort().join('|');
        count[id] = (count[id] || 0) + 1;
        edges.push({ id: id, b: b, k: k + 6 }); // となりの宝石は、b から a へ、逆向きにたどる
      });
    });
    edges.forEach(function (e) { if (count[e.id] === 1) for (let j = 0; j < n; j++) add(pose(s, j, e.b, e.k)); });
    return out;
  }

  // 指（p）にいちばん近い行き先。list は places の返す列、now はいまの行き先
  function nearest(list, p, now) {
    let best = null, far = Infinity;
    list.forEach(function (t) {
      const d = Math.hypot(t.c.x - p.x, t.c.y - p.y) + (t.over ? FAVOR : 0) - (t === now ? STAY : 0);
      if (d < far) { far = d; best = t; }
    });
    return best;
  }

  // どの頂点についても、まわりの角の和（度）。ほかの宝石の辺の途中に当たる頂点は、その宝石のぶんを180度と数える
  function corners(tiles) {
    const all = {};
    tiles.forEach(function (t) { t.v.forEach(function (p) { all[key(p)] = { key: key(p), p: p, sum: 0 }; }); });
    return Object.keys(all).map(function (id) {
      const o = all[id], q = xy(o.p);
      tiles.forEach(function (t) {
        if (Math.hypot(t.c.x - q.x, t.c.y - q.y) > t.r + 1e-6) return;
        const i = t.v.findIndex(function (p) { return key(p) === id; });
        if (i >= 0) o.sum += SHAPES[t.s][i];
        else if (t.v.some(function (a, j) { return between(a, t.v[(j + 1) % t.v.length], o.p); })) o.sum += 180;
      });
      return o;
    });
  }
  // 点 p が、辺 a → b の途中（はしは入れない）にあるか
  function between(a, b, p) {
    if (sideOf(a, b, p) !== 0) return false;
    const u = times(a, b, p, true), w = times(b, a, p, true);
    return sign(u[0], u[1]) > 0 && sign(w[0], w[1]) > 0;
  }

  // ぐるりが ぴったりうまったかど
  function full(tiles) { return corners(tiles).filter(function (o) { return o.sum === FULL; }); }

  // 2つの宝石の、かさなった所の形（絵のための小数。かさなっていなければ、点が3つより少ない）
  function common(A, B) {
    const q = points(B);
    return q.reduce(function (list, a, i) {
      const b = q[(i + 1) % q.length], out = [];
      const f = function (p) { return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x); };
      list.forEach(function (p, j) {
        const r = list[(j + 1) % list.length], u = f(p), w = f(r);
        if (u >= -1e-9) out.push(p);
        if ((u > 1e-9 && w < -1e-9) || (u < -1e-9 && w > 1e-9)) { const t = u / (u - w); out.push({ x: p.x + (r.x - p.x) * t, y: p.y + (r.y - p.y) * t }); }
      });
      return out;
    }, points(A));
  }

  return {
    SHAPES: SHAPES, TRAY: TRAY, NAME: NAME, TURN: TURN, FAVOR: FAVOR,
    sign: sign, xy: xy, key: key, pose: pose, points: points, middle: middle, overlap: overlap, common: common,
    start: start, places: places, nearest: nearest, corners: corners, full: full,
  };
});
