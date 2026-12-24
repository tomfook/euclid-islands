// 星の数え方。どのゲームも同じ: 1問（または1面）を、失敗なしで解いたら星1つ。DOM に触れないので Node でも検証できる。
//
// 決まり:
//   - 題名の画面のはじめるボタンで begin。そこから さいごの問題まで、通しで全部の星を取ると完璧（perfect）。地図のはたが、特別なはたになる
//   - 途中の面から始めた（?face=）ときは、前の面の星が無いので、完璧にはならない
//   - れんしゅう・見本の無い問題・好きに遊ぶ面は、星を数えない（COUNTS に入れない）
//   - 何を失敗とするかは、ゲームごとに決める。「宝の地図」と「カニのなわばり」だけは、少しのはずれまで星を残す（*-levels.js の STAR_AT など）
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.starRun = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 星を数える面ごとの、星の数（key は js/main.js の GAMES と同じ）
  const COUNTS = {
    treasure: [2, 3, 1],
    pizza: [1, 1, 1],
    triangle: [5, 6, 6],
    laser: [4, 4], // 面2・面3（面1は、光を見ながら当てる）
    tile: [6], // 面1（面2は、全部見つけるまで終わらない）
    fold: [6, 6], // 面1・面2（面1のはじめの1まいと、面3は、見本が無い）
    water: [6, 5], // 面1・面2（れんしゅうは数えない）
    shadow: [4, 2, 4],
    pythagoras: [4, 4, 4],
    shoot: [1, 1, 3], // 面1〜面3（れんしゅうは数えない）
    rail: [3, 2, 1],
  };

  function create(key) {
    const counts = COUNTS[key];
    const all = counts.reduce(function (a, n) { return a + n; }, 0);
    let marks = []; // 面ごとの、問題ごとの星（true / false。まだなら undefined）

    function begin() { marks = counts.map(function () { return []; }); }

    // f: 何番めの面か（COUNTS の並び。0 から）、i: その面の何問めか（0 から）
    function set(f, i, ok) {
      if (!(i >= 0 && i < counts[f])) throw new Error(key + ': 星の席が無い ' + f + '-' + i);
      marks[f][i] = !!ok;
    }
    function got(f, i) { return marks[f][i]; }
    // 面ごとの星の数。まだ1問も解いていない面は null
    function faces() { return marks.map(function (m) { return m.length ? m.filter(Boolean).length : null; }); }
    function total() { return faces().reduce(function (a, n) { return a + (n || 0); }, 0); }
    function played() { return marks.some(function (m) { return m.length > 0; }); }
    function perfect() { return total() === all; }

    begin();
    return { all: all, begin: begin, set: set, got: got, faces: faces, total: total, played: played, perfect: perfect };
  }

  return { COUNTS: COUNTS, create: create };
});
