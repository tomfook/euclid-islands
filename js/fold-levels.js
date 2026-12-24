// 「まつりの切り紙」の紙の計算と問題づくり。DOM に触れないので Node でも検証できる。
//
// 紙は 1辺 N の正方形で、左上が (0, 0)、右下が (N, N)。切る線は、点（整数の座標）と点をまっすぐつなぐ。
// 折り方は、折ったあとに紙が残る側で呼ぶ: R = 右半分が残る（折り目は紙の左がわ）、L、B（下半分）、T（上半分）。
// 面2では、ほかに A1・A2（＼で折る）、Z1・Z2（／で折る）、Q1〜Q4（たて・よこの順に2回折る）、N（折らない）。
// 面3には、E1・E2（Q1・Q4 を、さらに＼で折る8つ折り）もある。
// 折り目の線（CREASES）は V（たて）、H（よこ）、A（＼）、Z（／）の4本。
// 折った紙は1つの多角形（P）で持つ。切ると P が2つに分かれ、小さいほうが落ちる。
// 開いた紙は、P と、P を折り目で折り返したもの（2回折った紙は、あとの折り目から順に2回折り返す）。
//
// 判定は整数だけで行う: 開いた紙のふちを「となりの点までの短い線」に分け、その集まりが見本と同じかを見る。
// 切る順番・向き・回数がちがっても、できた紙が同じなら同じと判定する。
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.foldLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const N = 8;
  const C = N / 2;
  const SIDES = ['R', 'L', 'B', 'T'];

  // ---- 点と線 ----

  function same(a, b) { return a.x === b.x && a.y === b.y; }
  function orient(a, b, c) { return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a; }

  // p が線分 ab の上（はしを含む）にあるか
  function onSegment(p, a, b) {
    return orient(a, b, p) === 0 && (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
  }

  function onBoundary(P, p) {
    return P.some(function (a, i) { return onSegment(p, a, P[(i + 1) % P.length]); });
  }

  // p が P の中（ふちは含まない）にあるか
  function inside(P, p) {
    if (onBoundary(P, p)) return false;
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const a = P[i], b = P[j];
      if ((a.y > p.y) !== (b.y > p.y)) {
        // x の交点と p.x をくらべる（割り算をしない）
        const d = b.y - a.y;
        const v = (p.x - a.x) * d - (b.x - a.x) * (p.y - a.y);
        if (d > 0 ? v < 0 : v > 0) c = !c;
      }
    }
    return c;
  }

  // 線分 ab の途中（a と b は含まない）が、線分 cd にふれるか
  function hits(a, b, c, d) {
    const oa = orient(c, d, a), ob = orient(c, d, b);
    if (oa === 0 && ob === 0) {
      // 同じ直線の上: 長さのある重なりがあるか
      const k = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? 'x' : 'y';
      const lo = Math.max(Math.min(a[k], b[k]), Math.min(c[k], d[k]));
      const hi = Math.min(Math.max(a[k], b[k]), Math.max(c[k], d[k]));
      return hi > lo;
    }
    if ((oa > 0 && ob < 0) || (oa < 0 && ob > 0)) {
      const oc = orient(a, b, c), od = orient(a, b, d);
      return !((oc > 0 && od > 0) || (oc < 0 && od < 0));
    }
    return false;
  }

  function area2(P) {
    let s = 0;
    P.forEach(function (a, i) { const b = P[(i + 1) % P.length]; s += a.x * b.y - b.x * a.y; });
    return s;
  }

  // ふちの上の点を、ぜんぶ順に並べる
  function ring(P) {
    const out = [];
    P.forEach(function (a, i) {
      const b = P[(i + 1) % P.length];
      const g = gcd(b.x - a.x, b.y - a.y);
      for (let k = 0; k < g; k++) out.push({ x: a.x + (b.x - a.x) / g * k, y: a.y + (b.y - a.y) / g * k });
    });
    return out;
  }

  // まっすぐな所の、いらない頂点を取る
  function simplify(P) {
    return P.filter(function (p, i) { return orient(P[(i + P.length - 1) % P.length], p, P[(i + 1) % P.length]) !== 0; });
  }

  // ---- 折る・開く ----

  // 折った順の、折り目の線
  const CREASES = {
    R: ['V'], L: ['V'], B: ['H'], T: ['H'], A1: ['A'], A2: ['A'], Z1: ['Z'], Z2: ['Z'],
    Q1: ['V', 'H'], Q2: ['V', 'H'], Q3: ['V', 'H'], Q4: ['V', 'H'],
    E1: ['V', 'H', 'A'], E2: ['V', 'H', 'A'], N: [],
  };
  // 面2の折り方のボタンと、折ったあとに残る側（どれになるかは問題ごとに変わる）
  const WAYS = { V: ['R', 'L'], H: ['B', 'T'], A: ['A1', 'A2'], Z: ['Z1', 'Z2'], Q: ['Q1', 'Q2', 'Q3', 'Q4'], N: ['N'] };

  const WAYS_MAKE = { V: WAYS.V, H: WAYS.H, A: WAYS.A, Z: WAYS.Z, Q: WAYS.Q, E: ['E1', 'E2'], N: WAYS.N }; // 面3だけ、8つ折りを足す

  // 開いた紙に残る折り目の線。8つ折りの3回めは、重なった4まいをいっしょに折るので、＼と／の両方になる
  function lines(side) { return CREASES[side].length === 3 ? ['V', 'H', 'A', 'Z'] : CREASES[side]; }

  // 折り方ごとの、紙の上の点。u・v の意味:
  //   R・L・B・T … u は折り目からの長さ（0〜4）、v は折り目にそった長さ（0〜8）
  //   A・Z       … A1 の紙（x が y 以上の三角）での x・y。ほかは、それを折り返した場所
  //   Q          … u はたての折り目から、v はよこの折り目からの長さ（0〜4）
  //   E          … Q と同じ（v は u 以下）
  //   N          … そのままの x・y
  function at(side, u, v) {
    switch (side) {
      case 'R': return { x: C + u, y: v };
      case 'L': return { x: C - u, y: v };
      case 'B': return { x: v, y: C + u };
      case 'T': return { x: v, y: C - u };
      case 'A2': return { x: v, y: u };
      case 'Z1': return { x: N - u, y: v };
      case 'Z2': return { x: u, y: N - v };
      case 'Q1': case 'E1': return { x: C + u, y: C + v };
      case 'Q2': return { x: C - u, y: C + v };
      case 'Q3': return { x: C + u, y: C - v };
      case 'Q4': case 'E2': return { x: C - u, y: C - v };
      default: return { x: u, y: v }; // A1 と N
    }
  }

  // 折った紙の形（切る前）
  function half(side) {
    const way = CREASES[side].length === 3 ? [[0, 0], [C, 0], [C, C]] : CREASES[side].length === 2 ? [[0, 0], [C, 0], [C, C], [0, C]]
      : /^[AZ]/.test(side) ? [[0, 0], [N, 0], [N, N]]
        : side === 'N' ? [[0, 0], [N, 0], [N, N], [0, N]]
          : [[0, 0], [C, 0], [C, N], [0, N]];
    const P = way.map(function (q) { return at(side, q[0], q[1]); });
    return area2(P) > 0 ? P : P.reverse();
  }

  function vertical(side) { return side === 'R' || side === 'L'; } // 折り目がたて1本か

  // 折り目の線で折り返した点
  function reflect(crease, p) {
    if (crease === 'V') return { x: N - p.x, y: p.y };
    if (crease === 'H') return { x: p.x, y: N - p.y };
    if (crease === 'A') return { x: p.y, y: p.x };
    return { x: N - p.y, y: N - p.x };
  }

  // となりの点までの線 ab が、折り目の上にあるか
  function creaseEdge(side, a, b) {
    return CREASES[side].some(function (c) { return same(reflect(c, a), a) && same(reflect(c, b), b); });
  }

  function flip(crease, P) { return P.map(function (p) { return reflect(crease, p); }).reverse(); }

  // 開いた紙（多角形の集まり。向きはそろえてある）。from: はじめの from 本の折り目は、折ったままにする
  function unfold(side, P, from) {
    return CREASES[side].slice(from || 0).reverse().reduce(function (polys, c) {
      return polys.concat(polys.map(function (q) { return flip(c, q); }));
    }, [P]);
  }

  // 開いた紙のふち。「となりの点までの短い線」の集まり。2つの多角形がくっついている所（折り目）は消える
  function outline(polys) {
    const set = new Set();
    polys.forEach(function (P) {
      const r = ring(P);
      r.forEach(function (a, i) {
        const b = r[(i + 1) % r.length];
        const key = a.x + ',' + a.y + '>' + b.x + ',' + b.y;
        const back = b.x + ',' + b.y + '>' + a.x + ',' + a.y;
        if (set.has(back)) set.delete(back);
        else set.add(key);
      });
    });
    return set;
  }

  function keyOf(polys) { return Array.from(outline(polys)).sort().join(' '); }

  function samePaper(a, b) { return keyOf(a) === keyOf(b); }

  // ---- 切る ----

  // 切りはじめられるか（紙のふちの点だけ）
  function canStart(P, p) { return onBoundary(P, p); }

  // path（切っている途中の点の列）の先へ、点 b までまっすぐ切れるか
  function canExtend(P, path, b) {
    const a = path[path.length - 1];
    if (same(a, b)) return false;
    const edge = onBoundary(P, b);
    if (!edge && !inside(P, b)) return false;
    if (same(b, path[0])) return false;
    for (let i = 0; i < P.length; i++) if (hits(a, b, P[i], P[(i + 1) % P.length])) return false;
    // 2倍にした紙で、線のまんなかが紙の中にあるか（紙の外や、ふちの上を通らない）
    const P2 = P.map(function (p) { return { x: p.x * 2, y: p.y * 2 }; });
    if (!inside(P2, { x: a.x + b.x, y: a.y + b.y })) return false;
    for (let i = 0; i + 1 < path.length; i++) {
      if (hits(a, b, path[i], path[i + 1]) || onSegment(b, path[i], path[i + 1])) return false;
    }
    return true;
  }

  function finished(P, path) { return path.length >= 2 && onBoundary(P, path[path.length - 1]); }

  function creaseLength(side, P) {
    const r = ring(P);
    return r.filter(function (a, i) { return creaseEdge(side, a, r[(i + 1) % r.length]); }).length;
  }

  // ふちからふちまでの path で切る。小さいほうが落ちる（同じ大きさなら、折り目の短いほう）
  function split(side, P, path) {
    const r = ring(P);
    const s = r.findIndex(function (p) { return same(p, path[0]); });
    const e = r.findIndex(function (p) { return same(p, path[path.length - 1]); });
    const mid = path.slice(1, -1);
    function walk(i, j) {
      const out = [r[i]];
      while (i !== j) { i = (i + 1) % r.length; out.push(r[i]); }
      return out;
    }
    const A = simplify(walk(s, e).concat(mid.slice().reverse()));
    const B = simplify(walk(e, s).concat(mid));
    const a = Math.abs(area2(A)), b = Math.abs(area2(B));
    const goneA = a !== b ? a < b : creaseLength(side, A) <= creaseLength(side, B);
    return goneA ? { keep: B, gone: A } : { keep: A, gone: B };
  }

  function cutAll(side, cuts) {
    return cuts.reduce(function (P, c) { return split(side, P, c).keep; }, half(side));
  }

  // ---- 問題 ----
  // 切り方は [折り目からの長さ u, 折り目にそった長さ v] の列で書く。

  // 1問めと2問めは、同じ切り方を、折り目の側と、反対の（開く）側で使う。
  // 折り目の側ならまんなかに1つ、開く側なら両はしに半分ずつ2つ。ここが山場なので、折る向きも同じにする。
  const NOTCH = [
    [[0, 2], [2, 4], [0, 6]],
    [[0, 2], [3, 4], [0, 6]],
    [[0, 2], [2, 3], [0, 6]],
    [[0, 3], [3, 5], [0, 6]],
  ];
  // 折り目で四角く切ると、はばが2倍の長四角になる（切った形がそのまま出るわけではない）
  const BOX = [
    [[0, 3], [2, 3], [2, 5], [0, 5]],
    [[0, 2], [2, 2], [2, 4], [0, 4]],
    [[0, 3], [3, 3], [3, 6], [0, 6]],
  ];
  // 開くと、知っている形になる（折り目がたての紙で出す）
  const PICTURE = [
    { name: 'heart', cut: [[0, 3], [2, 1], [3, 3], [0, 7]] },
    { name: 'arrow', cut: [[0, 1], [3, 4], [1, 4], [1, 7], [0, 7]] },
    { name: 'ribbon', cut: [[0, 3], [3, 1], [3, 7], [0, 5]] },
    { name: 'fish', cut: [[0, 1], [2, 3], [0, 5]], more: [[0, 6], [2, 7], [0, 7]] },
  ];
  // 折り目の側と、開く側の両方を切る
  const BOTH = [
    [[[0, 3], [1, 4], [0, 5]], [[4, 2], [2, 4], [4, 6]]],
    [[[0, 2], [2, 2], [2, 3], [0, 3]], [[4, 4], [2, 5], [4, 6]]],
    [[[0, 2], [2, 4], [0, 6]], [[2, 0], [4, 2]]],
  ];
  // 紙の角も切る。折り目のはしをまっすぐ切ると、開いたときに谷の形になる
  const CORNER = [
    [[[0, 2], [2, 0]], [[0, 4], [1, 5], [0, 6]], [[2, 8], [4, 6]]],
    [[[0, 1], [2, 0]], [[0, 3], [2, 5], [0, 7]], [[4, 3], [3, 4], [4, 5]]],
    [[[0, 3], [2, 0]], [[0, 5], [2, 5], [2, 6], [0, 6]], [[3, 0], [4, 2]]],
  ];

  function shuffle(a, random) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // last: 前の回の問題（同じ場所に、同じ切り方を続けて出さない）
  function build(random, last) {
    function pick(n, slot) {
      const prev = last && last[slot] ? last[slot].pick : -1;
      const all = [];
      for (let i = 0; i < n; i++) if (i !== prev) all.push(i);
      return all[Math.floor(random() * all.length)];
    }
    // 折り目の側: 4つの折り方がどれも1回は出て、となりの問題とちがう（1問めと2問めだけは、わざと同じ）
    const four = random() < 0.5 ? 'R' : 'L';
    const rest = shuffle(SIDES.filter(function (s) { return s !== four; }), random);
    const five = shuffle(SIDES.filter(function (s) { return s !== four; }), random)[0];
    const six = shuffle(SIDES.filter(function (s) { return s !== five; }), random)[0];
    const flips = [0, 1, 2, 3, 4].map(function () { return random() < 0.5; });

    function round(kind, side, cuts, i, flip) {
      const paths = cuts.map(function (c) { return c.map(function (q) { return at(side, q[0], flip ? N - q[1] : q[1]); }); });
      return { kind: kind, side: side, cuts: paths, target: unfold(side, cutAll(side, paths)), pick: i };
    }
    const a = pick(NOTCH.length, 1);
    const b = pick(BOX.length, 3);
    const c = pick(PICTURE.length, 4);
    const d = pick(BOTH.length, 5);
    const e = pick(CORNER.length, 6);
    const pic = PICTURE[c];
    return [
      { kind: 'free', side: rest[0], cuts: [], target: null, pick: -1 }, // はじめは、好きに切って開く
      round('crease', rest[1], [NOTCH[a]], a, flips[0]),
      round('edge', rest[1], [NOTCH[a].map(function (q) { return [C - q[0], q[1]]; })], a, flips[0]),
      round('box', rest[2], [BOX[b]], b, flips[1]),
      round('picture', four, pic.more ? [pic.cut, pic.more] : [pic.cut], c, false),
      round('both', five, BOTH[d], d, flips[3]),
      round('corner', six, CORNER[e], e, flips[4]),
    ];
  }

  // ---- 面2「どこで おる？」の問題 ----
  // 見本ごとに、切れる回数（切り方の数と同じ）が決まっている。その回数で作れる折り方は1つだけ（test/fold-levels.test.js）。

  // 1つの折り目（たて・よこ）だけで左右が合う絵。1回で切れるもの
  const ONE = [
    [[[0, 3], [2, 1], [3, 3], [0, 7]]], // ハート
    [[[0, 1], [3, 4], [1, 4], [1, 7], [0, 7]]], // やじるし
    [[[0, 1], [3, 3], [1, 5], [2, 7], [0, 7]]], // つぼ
  ];
  // 同じく、2回で切るもの
  const TWO = [
    [[[0, 1], [2, 3], [0, 5]], [[0, 6], [2, 7], [0, 7]]], // さかな
    [[[0, 1], [3, 4], [0, 4]], [[0, 5], [1, 5], [1, 7], [0, 7]]], // 木
    [[[0, 2], [2, 4], [0, 5]], [[4, 5], [3, 6], [4, 7]]],
  ];
  // ななめの折り目だけで合う絵
  const DIAGONAL = [
    [[[3, 3], [4, 1], [6, 2], [6, 6]]], // ななめのハート
    [[[6, 6], [6, 2], [5, 3], [3, 1], [2, 2]]], // ななめのやじるし
    [[[3, 0], [4, 2], [5, 0]]], // となりどうしの2つのふち
    [[[2, 2], [6, 3], [6, 6]]], // たこ
  ];
  // 4つ折り。1回で、四すみや4か所が切れる
  const FOUR = [
    [[[4, 2], [2, 4]]],
    [[[4, 2], [2, 2], [2, 4]]],
    [[[4, 1], [2, 2], [1, 4]]],
    [[[4, 1], [3, 2], [4, 3]]],
  ];
  const FOUR_TWO = [
    [[[0, 2], [2, 0]], [[4, 2], [2, 4]]],
    [[[0, 1], [1, 1], [1, 0]], [[4, 1], [2, 2], [1, 4]]],
    [[[0, 2], [1, 0]], [[4, 1], [3, 2], [4, 3]]],
    [[[0, 1], [2, 0]], [[4, 2], [2, 2], [2, 4]]],
  ];
  // どこで折っても合わない。半分回すと重なるので、折れそうに見える。折らずに2回切る
  const NONE = [
    [[[0, 1], [2, 2], [0, 3]], [[8, 5], [6, 6], [8, 7]]],
    [[[0, 3], [2, 0]], [[8, 5], [6, 8]]],
    [[[1, 0], [1, 2], [3, 2], [3, 0]], [[5, 8], [5, 6], [7, 6], [7, 8]]],
    [[[0, 2], [5, 2], [5, 3], [0, 3]], [[8, 5], [3, 5], [3, 6], [8, 6]]], // S の字
  ];

  function buildWays(random, last) {
    const POOL = { one: ONE, two: TWO, diagonal: DIAGONAL, four: FOUR, four2: FOUR_TWO, none: NONE };
    function make(kind, way, avoid) {
      const prev = (last || []).filter(function (r) { return r.kind === kind; }).map(function (r) { return r.pick; })[0];
      const all = POOL[kind].map(function (_, i) { return i; }).filter(function (i) { return i !== prev && i !== avoid; });
      const pick = all[Math.floor(random() * all.length)];
      // 折ったあとに残る側は、問題ごとにくじで決める（どのボタンも）
      const sides = {};
      Object.keys(WAYS).forEach(function (k) { sides[k] = WAYS[k][Math.floor(random() * WAYS[k].length)]; });
      const turn = kind === 'none' && random() < 0.5; // うら返しの形（S と Z）も出す
      const cuts = POOL[kind][pick].map(function (c) { return c.map(function (q) { return at(sides[way], turn ? N - q[0] : q[0], q[1]); }); });
      return { kind: kind, way: way, side: sides[way], sides: sides, cuts: cuts, limit: cuts.length, target: unfold(sides[way], cutAll(sides[way], cuts)), pick: pick };
    }
    const first = random() < 0.5;
    const four = make('four', 'Q');
    // 4つ折りの2問で、外がわの切り方を同じにしない（FOUR の絵と同じ切り方が入る FOUR_TWO の番号）
    const alike = [0, 3, 1, 2][four.pick];
    return [make('one', first ? 'V' : 'H'), make('two', first ? 'H' : 'V')]
      .concat(shuffle([make('diagonal', random() < 0.5 ? 'A' : 'Z'), four, make('none', 'N')], random))
      .concat([make('four2', 'Q', alike)]);
  }

  // ---- 面3「じゆうに つくろう」 ----
  // 見本はない。折ったあとに残る側だけを、くじで決める
  const MAKE = 6; // 何まいかざるか
  function buildFree(random) {
    return Array.from({ length: MAKE }, function (_, i) {
      const sides = {};
      Object.keys(WAYS_MAKE).forEach(function (k) { sides[k] = WAYS_MAKE[k][Math.floor(random() * WAYS_MAKE[k].length)]; });
      return { kind: 'make', sides: sides, cuts: [], target: null, pick: -1, paint: i };
    });
  }

  const FACES = 3; // 面の数

  return {
    N: N, C: C, SIDES: SIDES, FACES: FACES,
    NOTCH: NOTCH, BOX: BOX, PICTURE: PICTURE, BOTH: BOTH, CORNER: CORNER,
    same: same, onBoundary: onBoundary, inside: inside, area2: area2, ring: ring,
    half: half, vertical: vertical, at: at, CREASES: CREASES, WAYS: WAYS, WAYS_MAKE: WAYS_MAKE, lines: lines, reflect: reflect, creaseEdge: creaseEdge, flip: flip,
    unfold: unfold, outline: outline, samePaper: samePaper, keyOf: keyOf,
    canStart: canStart, canExtend: canExtend, finished: finished, split: split, cutAll: cutAll, creaseLength: creaseLength,
    build: build, buildWays: buildWays, buildFree: buildFree,
  };
});
