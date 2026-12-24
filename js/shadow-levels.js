// 「夕日のトーテム」の面1（夕方）の問題と、影の計算。DOM に触れないので Node でも検証できる。
// 夜の面（面2・面3）の問題は js/shadow-night-levels.js。
//
// 島を真横から見る。太陽の光は平行で、地面は平ら。高さ h の棒の影が s のとき、高さ H のトーテムの影は D = H × s ÷ h。
// 長さの単位は、トーテムの1段。座標は、トーテムの立つ所が原点で、影のほうが x の正、上が y の正。
// 左右の向き（flip）は絵だけのことで、ここの計算には出てこない（本体が画面へ移すときに裏返す）。
//
// どの問題も、影の先がくぼみの先（x = D）にちょうどとどくように、トーテムを何段つむかを決める。正解は整数で決める（段の数が H と同じとき）。
// 棒の影の先は、はじめからくぼみの先に合っている。だから、くぼみ・棒の先・トーテムの先が一直線にならぶ。
//
// 棒はいつも1段。問題ごとに変わるのは、日の高さと、くぼみの遠さだけ（棒の長さまで変わると、影がのびたわけが分からない）。
//
// 問題は、遊ぶたびに作る。答えの段の数（LINEUPS）と、日の高さ（SLOPES）を、別々に選ぶ。
//
// 問題を選ぶときの決まり（test/shadow-levels.test.js で、出てくるすべての組を確かめる）:
//   - 答えは2段から5段。6段以上だと、短い棒から線を長くのばすことになり、目で読めない
//   - 1問めの答えは、3段か4段（はじめは、線を長くのばさない）
//   - 答えは、1回の夕方に3とおり以上出て、同じ数は続かない
//   - 1つの夕方なので、問題が進むほど日が低い（1段の影が長い）
//   - 偽の決まり（影と同じ高さ・影の半分・影の2倍・差が同じ）で当たる問題は、決まり1つにつき1問まで
//   - 「くぼみが遠いほど高い」では決まらない（どの回にも、その反対か、同じ高さなのに遠さがちがう2問がある）
//   - 1段ちがうと、影の先がくぼみから目に見えてずれる
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.shadowLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PEAK = 0.75; // トーテムの、いちばん上のとがった所の高さ
  const HALF = 0.36; // トーテムのはばの半分
  const MAX = 7; // つめる段の数
  const DAWN = 0.4; // 1問めで、日が沈みはじめる前の、1段の影の長さ

  const FAR = 10; // 影の先がとどく、いちばん遠い所（画面に入る）
  const CLEAR = 1.3; // 棒は、トーテムからこれより離れて立つ

  // 問題ごとの、日の高さ（1段の影の長さ）。先の問題ほど日が低い。どれかが出る
  const SLOPES = [[0.7, 0.75], [1, 1.1, 1.2], [1.45, 1.6], [1.85, 2]];

  const STICK = 1; // 棒の長さ。いつも、トーテムの1段と同じ
  const ANSWERS = [2, 3, 4, 5]; // 答えの段の数
  const EASY = [3, 4]; // 1問めの答え

  // 1回の夕方の、4問の答えの組のすべて
  const LINEUPS = lineups();

  function lineups() {
    // 問題ごとに、その日の高さのどれでも使える答え
    const fits = SLOPES.map(function (list, i) {
      return (i ? ANSWERS : EASY).filter(function (H) {
        return list.every(function (r) { return (H - STICK) * r >= CLEAR && H * r <= FAR; });
      });
    });
    return fits.reduce(function (sets, list) {
      const out = [];
      sets.forEach(function (set) {
        list.forEach(function (H) { if (set[set.length - 1] !== H) out.push(set.concat([H])); });
      });
      return out;
    }, [[]]).filter(function (set) { return new Set(set).size >= 3; });
  }

  // 棒（高さ h、影 s）と同じ太陽の下で、高さ y のものの影の長さ
  function shadowOf(y, h, s) { return (y * s) / h; }

  // n 段つむと、影の先がくぼみにはまるか
  function reaches(q, n) { return n === q.H; }

  // 棒の影の先が、ちょうどくぼみの先に合う、棒の場所
  function stickFor(q) { return q.D - q.s; }

  // 近い光（高さ L のたき火）で、火から x はなれた所に立つ、高さ h のものの影の長さ。
  // 太陽とちがい、立つ場所で長さが変わる（さいごの場面で使う）
  function fireShadow(h, x, L) { return (h * x) / (L - h); }

  // 面を組み立てる。問題・左右の向き・はじめの段の数は、遊ぶたびに変わる
  function build(random) {
    const rnd = random || Math.random;
    const any = function (list) { return list[Math.floor(rnd() * list.length)]; };
    const flip = rnd() < 0.5; // 1つの夕方なので、太陽はずっと同じほうにある
    return {
      max: MAX,
      questions: any(LINEUPS).map(function (H, i) {
        const s = STICK * any(SLOPES[i]);
        // はじめに見えている段の数: 答えから2つ以上はなれた数
        const from = [];
        for (let n = 1; n < MAX; n++) if (Math.abs(n - H) >= 2) from.push(n);
        const out = { h: STICK, s: s, H: H, D: shadowOf(H, STICK, s), flip: flip, start: any(from) };
        out.stick = stickFor(out); // 棒の場所
        return out;
      }),
    };
  }

  return {
    STICK: STICK, SLOPES: SLOPES, LINEUPS: LINEUPS, FAR: FAR, CLEAR: CLEAR, MAX: MAX, PEAK: PEAK, HALF: HALF, DAWN: DAWN,
    shadowOf: shadowOf, reaches: reaches, stickFor: stickFor, fireShadow: fireShadow, build: build,
  };
});
