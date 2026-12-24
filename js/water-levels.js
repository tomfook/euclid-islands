// 「水かがみの入り江」の問題と、道の計算。DOM に触れないので Node でも検証できる。
//
// 入り江を真横から見る。カモメ（水面からの高さ a）が水面に1回タッチして、巣（高さ b）へ飛ぶ。
// 単位は、水面でタッチできる場所の間かく。座標は、カモメの真下の水面が原点で、巣のほうが x の正、上が y の正。
// 左右の向き（flip）は絵だけのことで、ここの計算には出てこない（本体が画面へ移すときに裏返す）。
//
// 正解は整数で決める: いちばん短いのは x × (a + b) = d × a のとき（高さは2倍して整数にしてから、かけ算でくらべる）。
// 道の長さの小数では決めない。
//
// 問題を選ぶときの決まり（test/water-levels.test.js で確かめる）:
//   - いちばん短い場所が、タッチできる場所にちょうど乗る
//   - となりの場所との長さの差が、横の距離の1.4%以上ある（ひものはしで見分けられる）
//   - d = a + b の問題（道がちょうど45度になり、答えがカモメの高さと同じ数になる）は、各面1問まで。
//     多いと「カモメの高さと同じだけ横へ行けばよい」という、偽の決まりで解けてしまう
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.waterLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_PERCH = 6; // 面2: カモメが止まれる岩だなの数（高さ 1 〜 6）
  const CATCH_R = 0.15; // 面2: 水面から顔を出す魚の、体のはばの半分（ここにふれれば、つかまえられる）
  const FAN_R = 1.05; // 面1・面2: 水面の扇の半径
  const DOT_R = 0.1; // 等しい角のしるし（○）の半径
  const DOT_PLACES = [0.66, 0.4, 0.85]; // しるしを置く所（扇の半径の何倍か）。ふだんは、はじめのもの
  const COMPARE_MIN = 3; // れんしゅう: 裏返すまでに飛ばす道の数（いちばん短い道をふくむ）
  const MAX_HEIGHT = 6;

  // れんしゅう「とんで くらべよう」（practice。面には数えない）: 1問だけ。波があって映らない。何度でも飛ばして、ひもの長さをくらべる。
  // 面1「水かがみ」: 巣が水に映っている。1問だけ、届け先が水の中の魚（fish。b は深さ）。魚は1問めには出さない。
  //   1問だけ、高さが同じ（まんなかが答え。「まんなかは、いつも外れ」にしない）。
  // 面2「どこから とぶ？」: カモメは、いつもいちばん短い道を飛ぶ。子どもは出発する岩だな（高さ）を選び、水面に顔を出した魚を
  //   ちょうどつかまえて、巣へ運ばせる。a が答えの高さ（整数）。魚は、a から飛んだときにタッチする場所にいる（整数とはかぎらない）。
  //   「どの高さからの道がいちばん短いか」とは聞かない（低いほど短いので、いつも、いちばん低い岩だなが答えになってしまう）。
  //   やさしい順に並べる。映った巣と魚を結ぶ線を、目でがけまでのばすので、a ÷ b が大きいほどむずかしい。
  //   1つの段に2つの問題があり、遊ぶたびにどちらかが出る。
  //   カモメは、いつもいちばん上の岩だなから始まる。だから、答えがいちばん上の問題は入れない（動かさずに当たってしまう）。
  const DEFS = [
    {
      kind: 'compare',
      practice: true,
      questions: [{ a: 6, b: 3, d: 6 }],
    },
    {
      kind: 'mirror',
      questions: [
        { a: 4, b: 6, d: 5 },
        { a: 1.5, b: 3, d: 6 },
        { a: 5, b: 2, d: 7 },
        { a: 6, b: 4.5, d: 7 },
        { a: 4, b: 4, d: 6 },
        { a: 5, b: 2.5, d: 6, fish: true },
      ],
    },
    {
      kind: 'perch',
      questions: [
        [{ a: 2, b: 4.5, d: 7 }, { a: 1, b: 3, d: 6 }],
        [{ a: 3, b: 5, d: 7 }, { a: 3, b: 6, d: 8 }],
        [{ a: 4, b: 4, d: 7 }, { a: 4, b: 3, d: 8 }],
        [{ a: 2, b: 1.5, d: 7 }, { a: 3, b: 2, d: 8 }],
        [{ a: 5, b: 2, d: 8 }, { a: 4, b: 1.5, d: 8 }],
      ],
    },
  ];

  // 面の数（れんしゅうは数えない）。DEFS の 0 番めがれんしゅうで、1 番めからが面1・面2…
  const FACES = DEFS.filter(function (d) { return !d.practice; }).length;

  // いちばん短い場所か（整数のかけ算だけ）
  function isBest(q, x) {
    const a = Math.round(q.a * 2);
    const b = Math.round(q.b * 2);
    return x * (a + b) === q.d * a;
  }

  // いちばん短い場所の番号（カモメの真下が 0）
  function bestSpot(q) {
    for (let x = 0; x <= q.d; x++) if (isBest(q, x)) return x;
    return -1;
  }

  function spots(q) {
    const out = [];
    for (let x = 0; x <= q.d; x++) out.push(x);
    return out;
  }

  // 高さ h から、いちばん短い道で巣（高さ b）へ飛ぶとき、水面にふれる場所
  function touchFrom(q, h) { return (q.d * h) / (h + q.b); }

  // 場所 x にタッチする道。h: 出発する高さ（省くと q.a）
  //   goal    届け先（巣、または魚）
  //   mirror  水に映った巣の場所（魚のときは、魚そのもの）。どの x の道も、裏返すとここに着く
  //   alphaIn / alphaOut  水面から測った、来る道と行く道の角
  function route(q, x, h) {
    const a = h === undefined ? q.a : h;
    const len1 = Math.hypot(a, x);
    const len2 = Math.hypot(q.b, q.d - x);
    return {
      x: x,
      start: { x: 0, y: a },
      touch: { x: x, y: 0 },
      goal: { x: q.d, y: q.fish ? -q.b : q.b },
      mirror: { x: q.d, y: -q.b },
      len1: len1,
      len2: len2,
      len: len1 + len2,
      alphaIn: Math.atan2(a, x),
      alphaOut: Math.atan2(q.b, q.d - x),
    };
  }

  // 面2: 高さ h から飛んで外れた道の、扇のしるし（k: 扇の半径の何倍か）と、魚の体との、横のすきま（重なれば負）。
  // 高すぎる所からだと魚はカモメのほうの扇に、低すぎる所からだと巣のほうの扇（水の上と下）に入るので、左右の近いほうを返す
  function dotGap(q, h, k) {
    const x = touchFrom(q, h);
    const fish = touchFrom(q, q.a);
    const dx = FAN_R * k * Math.cos(Math.atan2(h, x) / 2);
    return Math.min(Math.abs(x - dx - fish), Math.abs(x + dx - fish)) - CATCH_R - DOT_R;
  }

  // 面2: しるしを置く所。魚がまだ水面にいるとき（外れ）は、魚にかくれない所を選ぶ
  function dotPlace(q, h) {
    if (h === q.a || dotGap(q, h, DOT_PLACES[0]) >= 0) return DOT_PLACES[0];
    return DOT_PLACES.reduce(function (m, k) { return dotGap(q, h, k) > dotGap(q, h, m) ? k : m; });
  }

  // となりの場所との長さの差（いちばん短い場所で、小さいほう）
  function neighborGap(q) {
    const x = bestSpot(q);
    const m = route(q, x).len;
    let g = Infinity;
    if (x > 0) g = Math.min(g, route(q, x - 1).len - m);
    if (x < q.d) g = Math.min(g, route(q, x + 1).len - m);
    return g;
  }

  // れんしゅう: 道を裏返してよいか。いちばん短い道と、ほかの道が2本以上そろってから
  // （短い道だけを裏返すと、「裏返せば、いつも一直線」に見える）
  function revealReady(q, flown) {
    const best = bestSpot(q);
    const seen = flown.filter(function (x, i) { return flown.indexOf(x) === i; });
    return seen.indexOf(best) >= 0 && seen.length >= COMPARE_MIN;
  }

  // 面を組み立てる。問題の順番と、左右の向きは、遊ぶたびに変わる
  function build(def, random) {
    const rnd = random || Math.random;
    const pick = function (n) { return Math.floor(rnd() * n); };
    // 面2は、やさしい順のまま、段ごとに1つ選ぶ。ほかは順番をまぜる
    const list = def.questions.map(function (q) { return Array.isArray(q) ? q[pick(q.length)] : q; });
    if (def.kind !== 'perch') {
      for (let i = list.length - 1; i > 0; i--) {
        const j = pick(i + 1);
        const t = list[i];
        list[i] = list[j];
        list[j] = t;
      }
      // 魚は1問めに出さない（まず、映った巣で考える）
      if (list[0].fish) {
        const k = 1 + pick(list.length - 1);
        const t = list[0];
        list[0] = list[k];
        list[k] = t;
      }
    }
    const flips = list.map(function () { return rnd() < 0.5; });
    // 片方の向きだけの面にしない
    if (flips.length > 1 && flips.every(function (f) { return f === flips[0]; })) {
      const k = Math.floor(rnd() * flips.length);
      flips[k] = !flips[k];
    }
    return {
      kind: def.kind,
      practice: !!def.practice,
      questions: list.map(function (q, i) {
        const out = { a: q.a, b: q.b, d: q.d, fish: !!q.fish, flip: flips[i] };
        if (def.kind === 'perch') {
          out.start = MAX_PERCH; // はじめに止まっている岩だなは、いつもいちばん上
          out.catchX = touchFrom(q, q.a);
        }
        return out;
      }),
    };
  }

  return {
    DEFS: DEFS, FACES: FACES, MAX_PERCH: MAX_PERCH, CATCH_R: CATCH_R, FAN_R: FAN_R, DOT_R: DOT_R, DOT_PLACES: DOT_PLACES, MAX_HEIGHT: MAX_HEIGHT, COMPARE_MIN: COMPARE_MIN,
    isBest: isBest, bestSpot: bestSpot, spots: spots, touchFrom: touchFrom, route: route,
    dotGap: dotGap, dotPlace: dotPlace, neighborGap: neighborGap, revealReady: revealReady, build: build,
  };
});
