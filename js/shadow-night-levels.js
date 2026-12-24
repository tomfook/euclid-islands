// 「夕日のトーテム」の夜の面（面2・面3「かげえの とびら」）の問題と、影の計算。DOM に触れないので Node でも検証できる。
//
// たき火・板・岩のかべがこの順に並び、板はかべと平行。だから影は、板を火を中心に大きくした、同じ形になる。
// 長さの単位は、いちばん高い白い石の高さを 36 とする。d は、かべから板までの長さ。FIRE は、かべから火までの長さ。
//
// 板は、下のはば b・上のはば t・高さ h の形（t が 0 なら三角、b と同じなら長四角、ほかは台形）。
// トーテムは、板を下から順に積んだもの。どの板も、まんなかをそろえて積む。白い石も、同じ書き方で持つ。
// 合うかは、整数のかけ算で決める（same）。輪郭だけを見るので、同じ輪郭なら、積み方がちがっても合う。
//
// 面2「pick」: 板を1まい選ぶ。面3「build」: 板を積んで、白い石と同じ形の小さいトーテムを作る。
//
// 問題は、遊ぶたびに変わる。1問ごとに候補の表（FACES の questions）があり、どれか1つが出る。
//
// 面2の板には、同じ大きさの ます（1つの辺が CELL）が、はじめから付いている。どの長さも、ますの数ちょうど。
// 石には ますを かかないが、石の長さも ますの数ちょうどにしてある（合う板が、ちょうど2ばいか3ばいで重なる）。
//
// 面2の問題を選ぶときの決まり（test/shadow-night-levels.test.js で、すべての候補を確かめる）:
//   - ちがうのは、ほそながさ（よこと たての長さの比）。1問めは長四角、2問めは三角。合う板は1まい
//   - 合う板は、よこも たても、石のちょうど2分の1か3分の1（当たったとき「よこも たても 2ばい」と言える）
//   - 合う板の大きさの順位は、1問めと2問めでちがう。どの順位も、答えになることがある
//   - 1問めの外れには、合う板の よこと たてを、1ますずつ ふやした（へらした）板がある
//
// 面3の板にも、同じ大きさの ます（1つの辺が BUILD_CELL）が付いている。石には ますを かかない。
// 外れたときは、いちばん下の はばを石に合わせて止める（firstStop）。そのとき、影の ますで石をはかると、石の段が よこ なんます分かが分かる。
//
// 面3の問題を選ぶときの決まり（同じテストで、すべての候補の、すべての積み方を調べて確かめる）:
//   - 板の長さは、どれも ますの数ちょうど。1ますだけの板は無い（小さくて つまめない）
//   - 石の段どうしの はばは、同じか、2ばいか、3ばい（目で読める）
//   - 1問め: 大きい板どうし・小さい板どうしの、どちらでも合う。まぜると合わない
//   - 2・3問め: 合う積み方は1つだけ。3問めは「ぜんぶ小さい板」でも「ぜんぶ大きい板」でもない
//   - 2問め: 合うあしは、小・中・大のどれにもなる
//   - 4問め: 同じ傾きの板なら、2まいでも3まいでも合う（三角は、底と平行に切り足しても、同じ形の三角）
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.shadowNightLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FIRE = 38; // かべから火まで
  const KMAX = 4; // 板をいちばん火に近づけたときの、影の大きさ（倍）
  const MAX_STACK = 4; // 積める板の数

  function tri(w, h) { return { b: w, t: 0, h: h }; }
  function rect(w, h) { return { b: w, t: w, h: h }; }
  function trap(b, t, h) { return { b: b, t: t, h: h }; }

  const CELL = 4; // 面2の ますの、1つの辺
  const BUILD_CELL = 3; // 面3の ますの、1つの辺

  // 面2の候補を、ますの数（[よこ, たて]）から作る。石、合う板、外れの板、外れの板の順
  function inCells(shape, list) {
    return list.map(function (v) {
      const all = v.map(function (c) { return shape(c[0] * CELL, c[1] * CELL); });
      return { hole: [all[0]], pieces: all.slice(1) };
    });
  }

  // 面2の1問め: 長四角。はじめの外れは、合う板の よこと たてを、1ますずつ ふやした（へらした）板
  const OBLONGS = inCells(rect, [
    [[3, 6], [1, 2], [2, 3], [1, 3]], [[3, 6], [1, 2], [2, 3], [2, 2]],
    [[4, 8], [2, 4], [1, 3], [3, 3]], [[4, 8], [2, 4], [1, 3], [3, 4]], [[4, 8], [2, 4], [1, 3], [2, 3]],
    [[2, 6], [1, 3], [2, 4], [1, 2]], [[2, 6], [1, 3], [2, 4], [2, 3]],
    [[3, 9], [1, 3], [2, 4], [2, 3]], [[3, 9], [1, 3], [2, 4], [1, 4]],
    [[4, 6], [2, 3], [1, 2], [3, 3]], [[4, 6], [2, 3], [1, 2], [2, 2]],
    [[2, 8], [1, 4], [2, 5], [1, 3]], [[2, 8], [1, 4], [2, 5], [2, 3]],
  ]);

  // 面2の2問め: 三角。よこだけ・たてだけが、合う板と同じ外れもまざる
  const SPIKES = inCells(tri, [
    [[6, 6], [3, 3], [2, 3], [4, 3]], [[6, 6], [2, 2], [2, 3], [3, 2]], [[8, 8], [4, 4], [2, 4], [4, 3]],
    [[4, 6], [2, 3], [3, 3], [2, 4]], [[4, 6], [2, 3], [2, 2], [3, 3]], [[6, 9], [2, 3], [3, 3], [4, 4]],
    [[4, 8], [2, 4], [4, 4], [2, 3]], [[4, 8], [2, 4], [2, 3], [3, 3]],
    [[8, 6], [4, 3], [3, 3], [4, 2]], [[9, 6], [3, 2], [3, 3], [4, 2]], [[9, 6], [3, 2], [2, 2], [4, 2]],
    [[6, 8], [3, 4], [4, 4], [2, 4]], [[6, 8], [3, 4], [3, 3], [2, 4]],
  ]);

  // 面3の長さは、ますの数で書く。k: 何ばいの形にするか
  function triC(w, h, k) { return tri(w * k * BUILD_CELL, h * k * BUILD_CELL); }
  function rectC(w, h, k) { return rect(w * k * BUILD_CELL, h * k * BUILD_CELL); }
  function trapC(b, t, h) { return trap(b * BUILD_CELL, t * BUILD_CELL, h * BUILD_CELL); }

  // 外れの三角: もとの形（w, h）の、よこだけを2ばいにした ひくい形か、たてだけを2ばいにした とがった形
  function oddTri(w, h, low) { return low ? triC(w * 2, h, 1) : triC(w, h * 2, 1); }

  // 面3の1問め「いえ」: 大きいどうしでも、小さいどうしでも合う。石は、小さいほうの3ばい
  // w: はば、h: かべの高さ、up: 屋根の高さ（どれも、小さいほうの板の ますの数）
  function house(w, h, up, low) {
    return {
      hole: [rectC(w, h, 3), triC(w, up, 3)],
      pieces: [rectC(w, h, 1), rectC(w, h, 2), triC(w, up, 1), triC(w, up, 2), oddTri(w, up, low)],
    };
  }

  // 面3の2問め「きのこ」: かさの大きさに合う、あしの大きさを選ぶ。石と同じ形のあしは、大小の2まい。あと1まいは、形がちがう
  // leg・cap: もとの大きさの [よこ, たて]、k: 石は もとの何ばいか、fit: 合う板は もとの何ばいか（1 か 2）、odd: 形のちがう あし
  function mushroom(leg, cap, k, fit, odd, low) {
    return {
      hole: [rectC(leg[0], leg[1], k), triC(cap[0], cap[1], k)],
      pieces: [rectC(leg[0], leg[1], 1), rectC(leg[0], leg[1], 2), rectC(odd[0], odd[1], 1), triC(cap[0], cap[1], fit), oddTri(cap[0], cap[1], low)],
    };
  }

  // 面3の3問め「3だん」: どの段も、石と同じ形の板が2まいずつ。合うのは、もとの2ばいの板でそろえたときだけ
  // widths・heights: 下から順の、もとの大きさ。other: 段ごとの、外れの板は もとの何ばいか（1 か 3）
  //   1 と 3 がまざるので、ぜんぶ小さい板でも、ぜんぶ大きい板でも合わない
  function tower(widths, heights, other) {
    const layer = function (i, k) { return (i < 2 ? rectC : triC)(widths[i], heights[i], k); };
    const pieces = [];
    other.forEach(function (k, i) { pieces.push(layer(i, 2), layer(i, k)); });
    const k = heights[0] + heights[1] + heights[2] > 3 ? 3 : 4;
    return { hole: [layer(0, k), layer(1, k), layer(2, k)], pieces: pieces };
  }

  // 3問めの候補。'はば 外れの板' を、下の段から順に1けたずつ。高さの組ごとに分ける
  //   段の高さがちがう石もまぜる（「高さ2ますの板を3まい」で、いつも当たることが無いように）
  const TOWERS = [
    ['111', '121 313,122 311,122 331,122 313,131 313,133 311,211 133,212 131,212 331,212 133,213 131,213 331,311 133,312 131,312 133,313 131'],
    ['211', '121 113,121 133,122 113,122 131,122 133,131 113,131 133,311 133,312 131,312 133,313 131'],
    ['121', '211 113,212 113,311 113,312 113'],
    ['112', '212 131,213 131,311 131,312 131,313 131'],
  ].reduce(function (out, g) {
    const digits = function (v) { return v.split('').map(Number); };
    return out.concat(g[1].split(',').map(function (v) { return tower(digits(v.slice(0, 3)), digits(g[0]), digits(v.slice(4))); }));
  }, []);

  // 面3の4問め「大きな山」: 同じ傾きの板を積むと、2まいでも3まいでも同じ形の三角になる
  // m: はばは、高さの何ばいか、height: 石の高さ（ます）、a・b・c: 上から順の、板の高さ
  // 外れは2まい: まんなかの板と同じ高さで、下のはばが wide の板と、上下のはばが同じで、高さが tall の板
  function mountain(m, height, a, b, c, wide, tall) {
    const x = m * a;
    const y = m * (a + b);
    return {
      hole: [triC(m * height, height, 1)],
      free: true,
      pieces: [triC(x, a, 1), trapC(y, x, b), trapC(m * (a + b + c), y, c), trapC(wide, x, b), trapC(y, x, tall)],
    };
  }

  // 問題ごとの候補。どれか1つが出る
  const FACES = [
    { kind: 'pick', questions: [OBLONGS, SPIKES] },
    {
      kind: 'build',
      questions: [
        [[2, 1, 2], [2, 2, 1], [2, 2, 2], [3, 1, 2], [3, 2, 1], [3, 2, 2]]
          .reduce(function (out, v) { return out.concat([house(v[0], v[1], v[2], true), house(v[0], v[1], v[2], false)]); }, []),
        [
          [[1, 2], [3, 2], 3, 1, [2, 2], false], [[1, 2], [2, 1], 3, 1, [1, 4], true], [[1, 2], [3, 1], 3, 1, [1, 3], false],
          [[2, 2], [4, 2], 3, 1, [2, 1], true], [[2, 2], [4, 1], 3, 1, [2, 1], false], [[2, 1], [4, 2], 3, 1, [2, 2], true],
          [[1, 2], [3, 2], 3, 2, [2, 2], true], [[1, 2], [2, 2], 3, 2, [1, 4], false], [[2, 1], [4, 1], 3, 2, [4, 4], false],
          [[2, 1], [4, 2], 3, 2, [4, 3], false], [[1, 2], [3, 1], 4, 2, [2, 2], true], [[1, 2], [2, 1], 4, 2, [2, 3], false],
          [[1, 2], [3, 1], 4, 2, [1, 4], false],
        ].map(function (v) { return mushroom(v[0], v[1], v[2], v[3], v[4], v[5]); }),
        TOWERS,
        [
          [1, 12, 2, 2, 1, 3, 1], [1, 12, 2, 2, 2, 3, 1], [1, 12, 2, 2, 2, 6, 3], [1, 12, 2, 2, 3, 3, 3], [1, 12, 2, 2, 4, 6, 1],
          [1, 12, 2, 3, 1, 4, 2], [1, 12, 2, 3, 2, 3, 1], [1, 12, 2, 3, 3, 4, 2], [0.5, 12, 2, 2, 2, 3, 4], [0.5, 12, 2, 4, 2, 2, 2],
          [0.5, 12, 2, 4, 2, 5, 2], [2, 6, 1, 1, 1, 3, 2], [2, 6, 1, 1, 2, 3, 3], [2, 6, 1, 1, 2, 6, 2],
        ].map(function (v) { return mountain(v[0], v[1], v[2], v[3], v[4], v[5], v[6]); }),
      ],
    },
  ];

  // かべから d の所に置いた板の影は、板の何倍か
  function magnify(d) { return FIRE / (FIRE - d); }

  // 影が k 倍になる、板の場所
  function placeFor(k) { return FIRE * (1 - 1 / k); }

  function heightOf(layers) { return layers.reduce(function (a, l) { return a + l.h; }, 0); }

  // 輪郭だけにする: 段差が無く、傾きも同じままつながる板どうしは、1つの形とみなす
  function merge(layers) {
    const out = [];
    layers.forEach(function (l) {
      const p = out[out.length - 1];
      if (p && p.t === l.b && (p.b - p.t) * l.h === (l.b - l.t) * p.h) out[out.length - 1] = { b: p.b, t: l.t, h: p.h + l.h };
      else out.push({ b: l.b, t: l.t, h: l.h });
    });
    return out;
  }

  // 積んだ形が、白い石と同じ形か（大きさはちがってよい）
  function same(layers, hole) {
    const a = merge(layers);
    const b = merge(hole);
    const ha = heightOf(a);
    const hb = heightOf(b);
    return a.length === b.length && a.every(function (l, i) {
      return l.b * hb === b[i].b * ha && l.t * hb === b[i].t * ha && l.h * hb === b[i].h * ha;
    });
  }

  // 高さ y での、はば
  function widthAt(layers, y) {
    let y0 = 0;
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i];
      if (y <= y0 + l.h) return l.b + ((l.t - l.b) * (y - y0)) / l.h;
      y0 += l.h;
    }
    return 0;
  }

  // 影（layers を k 倍した形）の、石からはみ出す長さと、足りない長さ（いちばん大きい所。片がわの分）
  function gap(layers, hole, k) {
    let over = 0;
    let under = 0;
    const top = Math.max(heightOf(hole), heightOf(layers) * k);
    for (let i = 0; i < 400; i++) {
      const y = ((i + 0.5) / 400) * top;
      const d = (widthAt(layers, y / k) * k - widthAt(hole, y)) / 2;
      over = Math.max(over, d);
      under = Math.max(under, -d);
    }
    return { over: over, under: under };
  }

  // 火に近づけたり遠ざけたりして、石に合わせて見せる所。近い順。
  //   both: ぴったり重なる所 / foot: いちばん下のはばが合う所 / height: 高さが合う所
  //   small: 小さすぎて、いちばん火に近づけても足りない / big: 大きすぎる
  function stops(layers, hole) {
    const kh = heightOf(hole) / heightOf(layers);
    const kf = hole[0].b / layers[0].b;
    const list = (same(layers, hole) ? [{ kind: 'both', k: kh }] : kh === kf ? [{ kind: 'height', k: kh }] : [{ kind: 'foot', k: kf }, { kind: 'height', k: kh }])
      .filter(function (s) { return s.k <= KMAX && s.k >= 1; })
      .sort(function (a, b) { return a.k - b.k; });
    if (!list.length) list.push(kh > 1 ? { kind: 'small', k: KMAX } : { kind: 'big', k: 1 });
    return list.map(function (s) { return { kind: s.kind, k: s.k, d: placeFor(s.k) }; });
  }

  // 積む面で止まる所は、1つだけ。いちばん下の はばが合う所があれば、そこ（下の段から順に、影の ますで石をはかれる）
  function firstStop(layers, hole) {
    const k = hole[0].b / layers[0].b;
    if (!same(layers, hole) && k >= 1 && k <= KMAX) return { kind: 'foot', k: k, d: placeFor(k) };
    return stops(layers, hole)[0];
  }

  // 火の前のどこかで、影が石にぴったり重なるか（同じ形でも、小さすぎるととどかない）
  function solves(layers, hole) { return stops(layers, hole)[0].kind === 'both'; }

  // 合わない積み方の、わけ。
  //   size: どの板も、石の同じ段と同じ形。でも、大きさ（倍率）がそろっていない
  //   bend: とがった先まで積めているが、横の線が折れている（まっすぐな三角の石のとき）
  //   small: 形は合っているが、小さすぎる / shape: そのほか
  function why(layers, hole) {
    if (same(layers, hole)) return 'small';
    if (layers.length === hole.length && layers.length > 1 && layers.every(function (l, i) { return same([l], [hole[i]]); })) return 'size';
    if (hole.length === 1 && layers.length > 1 && layers[layers.length - 1].t === 0) return 'bend';
    return 'shape';
  }

  // 輪郭の角。底のまんなかが原点で、上が y の正。左の下から、上を回って、右の下まで
  function outline(layers) {
    const left = [];
    const right = [];
    let y = 0;
    merge(layers).forEach(function (l) {
      left.push([-l.b / 2, y], [-l.t / 2, y + l.h]);
      right.push([l.b / 2, y], [l.t / 2, y + l.h]);
      y += l.h;
    });
    return left.concat(right.reverse()).filter(function (p, i, a) {
      const q = a[i - 1];
      return !q || Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 1e-9;
    });
  }

  // 選ぶ面: 合う板は、小さいほうから何番めか（0 から。広さでくらべる）
  function rank(q) {
    const size = function (p) { return (p.b + p.t) * p.h; };
    const right = q.pieces.find(function (p) { return same([p], q.hole); });
    return q.pieces.filter(function (p) { return size(p) < size(right); }).length;
  }

  // 面を組み立てる。問題と、板の並びは、遊ぶたびに変わる
  function build(face, random) {
    const rnd = random || Math.random;
    const ranks = []; // 選ぶ面で、もう出た順位
    return {
      kind: face.kind,
      questions: face.questions.map(function (all) {
        const list = face.kind === 'pick' ? all.filter(function (q) { return ranks.indexOf(rank(q)) < 0; }) : all;
        const q = list[Math.floor(rnd() * list.length)];
        if (face.kind === 'pick') ranks.push(rank(q));
        const pieces = q.pieces.slice();
        for (let i = pieces.length - 1; i > 0; i--) {
          const j = Math.floor(rnd() * (i + 1));
          const t = pieces[i];
          pieces[i] = pieces[j];
          pieces[j] = t;
        }
        return { hole: q.hole, free: !!q.free, pieces: pieces };
      }),
    };
  }

  return {
    FACES: FACES, CELL: CELL, BUILD_CELL: BUILD_CELL, FIRE: FIRE, KMAX: KMAX, MAX_STACK: MAX_STACK,
    magnify: magnify, placeFor: placeFor, heightOf: heightOf, merge: merge, same: same, widthAt: widthAt, gap: gap,
    stops: stops, firstStop: firstStop, solves: solves, why: why, outline: outline, rank: rank, build: build,
  };
});
