// 「流木の三角」（引き継ぎ書の「三角形できるかな」）の面データと判定。DOM に触れないので Node でも検証できる。
//
// 組み方: 土台の棒を横に置き、左はし A に腕1の根もとをつなぐ。腕1の先に腕2の根もとをつなぐ（鎖）。
// 子どもは腕2の先を引っぱって、土台の右はし B につなごうとする。
//
// 組めるかどうかは、棒の長さ（整数の目もり）だけで決める。浮動小数の交点では決めない
// （ぺちゃんこの組は、2つの円が接する場合にあたり、誤差でゆれる）。
//   - 土台 > 腕1 + 腕2           … 届かない（short）。鎖をまっすぐ伸ばしても、すきまが残る
//   - 土台 = 腕1 + 腕2           … ぺちゃんこ（flat）。まっすぐ伸ばしたときだけ届く。中に何も入らない
//   - 土台 < |腕1 − 腕2|         … はみだす（long）。鎖を折り返しても、右はしを通りすぎる
//   - 土台 = |腕1 − 腕2|         … ぺちゃんこ（flat）。折り返したときだけ届く
//   - それ以外                    … 三角形（tri）
// どれも「いちばん長い1本」と「残り2本の和」をくらべたのと同じ結果になる（テストで確かめる）。
(function (root, factory) {
  'use strict';
  const geo = typeof module === 'object' && module.exports ? require('./geometry.js') : root.Euclid.geo;
  const api = factory(geo);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid.triangleLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function (geo) {
  'use strict';

  // 面1は、腕を3と4のまま土台だけを変える（すきまが 2 → 1 → 0 と縮んで、境目に気づく。山場）。
  // この面だけ、1本だけを変える同じ振り付けを意図して使う。順番は変えない。
  // 面2は、土台・腕の組み合わせを変え、遊ぶたびに順番を変える。
  // rearrange: 「つなぎかえる」を出すか。numbers: 棒の長さやすきまの数字を出すか。
  //   面1: つなぎかえあり・数字あり（つなぎ方を変えても同じ、を確かめられる）
  //   面2: つなぎかえなし・数字あり
  //   面3: つなぎかえなし・数字なし（長さを目でくらべる。棒の目もりのもようは残る）
  const DEFS = [
    {
      shuffle: false,
      rearrange: true,
      numbers: true,
      rounds: [
        { base: 5, arms: [3, 4] },
        { base: 9, arms: [4, 3] },
        { base: 8, arms: [3, 4] },
        { base: 7, arms: [4, 3] },
        { base: 6, arms: [3, 4] },
      ],
    },
    {
      shuffle: true,
      rearrange: false,
      numbers: true,
      rounds: [
        { base: 2, arms: [5, 6] }, // 短い土台でも三角形になる
        { base: 3, arms: [2, 6] }, // 長い棒が腕にあると、折り返して右はしを通りすぎる
        { base: 9, arms: [4, 5] }, // ぺちゃんこ（7 だけが特別ではない）
        { base: 5, arms: [5, 9] }, // 9 があっても三角形になる
        { base: 7, arms: [2, 4] },
        { base: 6, arms: [3, 8] },
      ],
    },
    {
      shuffle: true,
      rearrange: false,
      numbers: false,
      rounds: [
        { base: 4, arms: [6, 7] },
        { base: 8, arms: [2, 5] }, // 1 たりない
        { base: 2, arms: [3, 7] }, // 長い棒が腕にあって、はみだす
        { base: 6, arms: [4, 4] },
        { base: 8, arms: [3, 5] }, // ぺちゃんこ
        { base: 3, arms: [9, 7] }, // 短い土台と長い腕でも三角形になる
      ],
    },
  ];

  // 組めるか。base と arms は整数
  function classify(base, a1, a2) {
    const sum = a1 + a2;
    const diff = Math.abs(a1 - a2);
    if (base > sum) return { kind: 'short', gap: base - sum };
    if (base === sum) return { kind: 'flat', gap: 0, fold: false };
    if (base < diff) return { kind: 'long', gap: diff - base };
    if (base === diff) return { kind: 'flat', gap: 0, fold: true };
    return { kind: 'tri', gap: 0 };
  }

  // 三角形になるか（予想の答え）。ぺちゃんこは三角形ではない
  function makesTriangle(base, a1, a2) {
    return classify(base, a1, a2).kind === 'tri';
  }

  // 結果のあとに見せる「くらべる」の中身: いちばん長い1本と、残り2本をまっすぐつないだもの。
  // 土台にした棒ではなく、いちばん長い棒とくらべる（どこに置いても同じ結果になることを見せるため）
  function compare(lengths) {
    let li = 0;
    for (let i = 1; i < lengths.length; i++) if (lengths[i] > lengths[li]) li = i;
    const rest = [];
    for (let i = 0; i < lengths.length; i++) if (i !== li) rest.push(i);
    const restSum = lengths[rest[0]] + lengths[rest[1]];
    return { longest: li, rest: rest, longLen: lengths[li], restSum: restSum, diff: restSum - lengths[li] };
  }

  // 土台の上の高さ（ヘロンの公式）。三角形にならない組は 0
  function height(base, a1, a2) {
    if (!makesTriangle(base, a1, a2)) return 0;
    const s = (base + a1 + a2) / 2;
    const area = Math.sqrt(s * (s - base) * (s - a1) * (s - a2));
    return (2 * area) / base;
  }

  // 鎖の形。A から腕1（長さ a1）、その先から腕2（長さ a2）。先を target へ向けて引っぱったときの
  // 関節（elbow）と先（end）を返す。棒の長さは変わらない。
  //   - 届く範囲なら、先は target そのもの。関節は2か所ありうるので、前の関節（prev）に近いほう
  //   - 遠すぎるなら、鎖はまっすぐ伸びきって target の向きで止まる（taut: 'out'）
  //   - 近すぎるなら、鎖は折り返しきって target の向きで止まる（taut: 'in'）
  function reach(A, a1, a2, target, prev) {
    const d = geo.dist(A, target);
    let u;
    if (d > geo.EPS) u = { x: (target.x - A.x) / d, y: (target.y - A.y) / d };
    else if (prev) {
      const pl = geo.dist(A, prev) || 1;
      u = { x: (prev.x - A.x) / pl, y: (prev.y - A.y) / pl };
    } else u = { x: 1, y: 0 };
    const at = function (t) { return { x: A.x + u.x * t, y: A.y + u.y * t }; };
    if (d >= a1 + a2) return { elbow: at(a1), end: at(a1 + a2), taut: 'out' };
    if (d <= Math.abs(a1 - a2)) {
      // 長いほうの腕が target の向きに伸び、短いほうが折り返す
      if (a1 >= a2) return { elbow: at(a1), end: at(a1 - a2), taut: 'in' };
      return { elbow: at(-a1), end: at(a2 - a1), taut: 'in' };
    }
    const hits = geo.circleIntersections(A, a1, target, a2);
    if (hits.length === 0) {
      // 境い目の誤差。伸びきり・折り返しのどちらに近いかで決める
      return d > (a1 + a2 + Math.abs(a1 - a2)) / 2
        ? { elbow: at(a1), end: at(a1 + a2), taut: 'out' }
        : reach(A, a1, a2, at(Math.abs(a1 - a2)), prev);
    }
    let elbow = hits[0];
    if (hits.length === 2) {
      // 前の関節に近いほう。前が無ければ、上（y が小さいほう）
      const pick = prev
        ? geo.dist(hits[1], prev) < geo.dist(hits[0], prev)
        : hits[1].y < hits[0].y;
      if (pick) elbow = hits[1];
    }
    return { elbow: elbow, end: { x: target.x, y: target.y }, taut: null };
  }

  // 先を B につないだ形（組める組だけ）。三角形なら、関節は prev に近いほう（無ければ上）。
  // ぺちゃんこなら、関節は A と B を通る直線の上の1か所だけ
  function close(A, B, base, a1, a2, prev) {
    const c = classify(base, a1, a2);
    if (c.kind === 'short' || c.kind === 'long') return null;
    const d = geo.dist(A, B);
    const u = { x: (B.x - A.x) / d, y: (B.y - A.y) / d };
    if (c.kind === 'flat') {
      // 接する場合は交点の計算に任せない（誤差で0個になりうる）。長さから直接置く
      const t = c.fold ? (a1 >= a2 ? a1 : -a1) : a1;
      return { elbow: { x: A.x + u.x * t, y: A.y + u.y * t }, end: { x: B.x, y: B.y }, flat: true };
    }
    const hits = geo.circleIntersections(A, a1, B, a2);
    let elbow = hits[0];
    if (hits.length === 2) {
      const pick = prev ? geo.dist(hits[1], prev) < geo.dist(hits[0], prev) : hits[1].y < hits[0].y;
      if (pick) elbow = hits[1];
    }
    return { elbow: elbow, end: { x: B.x, y: B.y }, flat: false };
  }

  // 届かない組で、先を B へ向けていちばん近づけた形（すきまを見せる）
  function bestTry(A, B, a1, a2, prev) {
    return reach(A, a1, a2, B, prev);
  }

  // つなぎ方。lens は棒の長さ（棒ごと。並びは面データの土台・腕1・腕2）、ids は [土台, 腕1, 腕2] にする棒の番号
  function arrange(lens, ids) {
    const base = lens[ids[0]];
    const a1 = lens[ids[1]];
    const a2 = lens[ids[2]];
    const c = classify(base, a1, a2);
    return {
      ids: ids.slice(),
      base: base,
      arms: [a1, a2],
      A: { x: -base / 2, y: 0 },
      B: { x: base / 2, y: 0 },
      kind: c.kind,
      gap: c.gap,
      fold: !!c.fold,
      triangle: c.kind === 'tri',
    };
  }

  // つなぎかえ: 次の棒を土台にする。腕は残りの2本を短い順に（鎖の最初の腕が短いほうが、組む前の形が低くおさまる）
  function nextIds(lens, ids) {
    const base = (ids[0] + 1) % 3;
    const rest = [0, 1, 2].filter(function (i) { return i !== base; });
    if (lens[rest[1]] < lens[rest[0]]) rest.reverse();
    return [base, rest[0], rest[1]];
  }

  // 面を組み立てる。shuffle の面は random で順番を変える
  function build(def, random) {
    const rounds = def.rounds.map(function (r) {
      const base = r.base;
      const a1 = r.arms[0];
      const a2 = r.arms[1];
      const c = classify(base, a1, a2);
      return {
        base: base,
        arms: [a1, a2],
        A: { x: -base / 2, y: 0 },
        B: { x: base / 2, y: 0 },
        kind: c.kind,
        gap: c.gap,
        fold: !!c.fold,
        triangle: c.kind === 'tri',
      };
    });
    if (def.shuffle) {
      const rnd = random || Math.random;
      for (let i = rounds.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        const t = rounds[i];
        rounds[i] = rounds[j];
        rounds[j] = t;
      }
    }
    return rounds;
  }

  // 画面の上の説明（2行）。答えは書かない（どちらが長いか、どんなときに三角形になるか、予想はどちらが合うか）。
  // s: { phase: 'predict' | 'build', result: 組んだ結果の種類か null, comparing: くらべている最中か, rearrange: つなぎかえられる面か }
  function hintText(s) {
    if (s.comparing) return ['上は いちばん ながい ぼう。下は のこりの 2ほんを まっすぐ つないだよ', 'ながさを くらべて みよう'];
    if (s.result) {
      const what = {
        tri: 'さんかくが できた！',
        flat: 'ぺちゃんこ！ さんかくに ならなかったね',
        short: 'とどかない！ さんかくに ならなかったね',
        long: 'はみだした！ さんかくに ならなかったね',
      }[s.result];
      return [what, s.rearrange ? '「つなぎかえる」で ためすか、きいろい ボタンで ながさを くらべよう' : 'きいろい ボタンで ながさを くらべよう'];
    }
    if (s.phase === 'build') return ['しろい まるを ひっぱって、きいろい しるしに ちかづけよう', 'つながるかな？'];
    return ['この 3ぼんの ぼうで、さんかくが できるかな？', '「できる」か「できない」を えらぼう'];
  }

  return { hintText: hintText, DEFS: DEFS, classify: classify, makesTriangle: makesTriangle, compare: compare, height: height, reach: reach, close: close, bestTry: bestTry, arrange: arrange, nextIds: nextIds, build: build };
});
