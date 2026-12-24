// 「ふたつの灯台」（引き継ぎ書の「シュート角度」。円の島のボス）の問題と判定。DOM に触れないので Node でも検証できる。
//
// 学びの芯（画面には出さない）: 2つの灯台が同じ広さ（角度）に見える場所は、2つの灯台を通る輪の一部になる（円周角の定理）。
// 輪の内がわでは広く、外がわではせまく見える。
//
// 世界: 灯台は岸の (−h, 0) と (h, 0)。海は y > 0（沖へ向かって y がふえる。画面では下向き）。単位は「歩」。
// 問題ごとに、輪の中心 (0, c) と半径 R = 5 が決まり、h² + c² = 25。合う場所は、その輪の海の側だけ。
//
// 合うかどうかは、角度をくらべずに、輪からの近さだけで決める。近ければ（SNAP 以内）輪の上へ寄せて、ぴったりにする
// （宝の地図と同じ決まり）。寄せた先は本当に輪の上なので、うきはいつも、本当に同じ広さに見える場所にだけ置かれる。
//
// れんしゅう（2026-12-21）: うきを3つ置く。まっすぐな線と輪が交わるのは2か所までなので、3つのうきは、まっすぐには並ばない。
//
// 面1・面2「まいごの こぶね」（2026-12-22）: 扇の開き a を子どもが変える。開き a で2つの灯台がぴったり合う場所は、
// 2つの灯台を通る輪（道）になる。開きが広いほど、道は小さく、岸に近い。小船は、かならずどれかの道の上にいる。本体は shoot-rescue.js
//
// 面3「いわの あいだを とおれ」の問題と判定は、shoot-voyage-levels.js
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.shootLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FACES = 3; // れんしゅうは数えない
  const R = 5;
  const SNAP = 0.25; // 輪からこれより近ければ、輪の上へ寄せる（歩）
  const MIN_GAP = 2.5; // うきどうしは、これより近くに置けない（歩）。近いと、3つがまっすぐ並んだように見える
  const YMIN = 0.8; // 船は、岸からこれより沖にいる（灯台のすぐ前では、扇がつぶれる）
  const FLOATS = 3; // れんしゅうで置く、うきの数

  // 面1・面2
  const RESCUE_KIDS = [null, [3], [3, 2]]; // 面ごとの、道の小船の数（面2は、どちらの道が3せきかをくじで決める）
  const RESCUE_H = [4, 3.6];
  const SNAP_ANGLE = 0.035; // 扇の開きがこれより近ければ、ぴったりに寄せる（ラジアン。約2度）
  const SAME_ROAD = 0.06; // 合わせた開きが小船のいる道とこれより近ければ、その道に乗せる（ラジアン。約3.4度）
  const OTHER_ROAD = 1.4; // 小船は、ほかの道からこれよりはなす（歩）。shoot-rescue.js の HOLD より大きくする（近いと、ともしたまま向かった船が、道にすいついて着けない）
  const MIN_FAN = 0.17, MAX_FAN = 2.9;

  // 灯台の置き方（計算で確かめた。docs/PROJECT_SUMMARY.md の「ふたつの灯台」の表）。right: 扇が直角（中心が2つの灯台のまんなか）
  const CONFIGS = [
    { h: 4, c: 3 }, // 約53度
    { h: 5, c: 0 }, // 90度
    { h: 3, c: 4 }, // 約37度
    { h: 4, c: -3 }, // 約127度（中心が陸の側）
  ];

  function pick(list, random) { return list[Math.floor(random() * list.length)]; }

  function lights(cfg) { return [{ x: -cfg.h, y: 0 }, { x: cfg.h, y: 0 }]; }
  function center(cfg) { return { x: 0, y: cfg.c }; }

  // 点 p から2つの灯台を見る広さ（ラジアン）
  function seenAngle(cfg, p) {
    const ax = -cfg.h - p.x, ay = -p.y, bx = cfg.h - p.x, by = -p.y;
    return Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by);
  }
  // 問題の扇の広さ（輪の海の側の、いちばん沖の点 (0, c + R) から見た広さ）
  function fanAngle(cfg) { return 2 * Math.atan2(cfg.h, cfg.c + R); }

  // 輪からの近さ（+ なら外がわ、− なら内がわ）
  function offRing(cfg, p) { return Math.hypot(p.x, p.y - cfg.c) - R; }

  // 船の動ける広さ（画面の大きさで決まる。本体が渡す）: { xmax, ymax }
  function clamp(p, box) {
    return { x: Math.max(-box.xmax, Math.min(box.xmax, p.x)), y: Math.max(YMIN, Math.min(box.ymax, p.y)) };
  }

  // 指で動かした先 p を、船の場所にする。輪に近ければ輪の上へ寄せる。返す値: { p, fit }
  function place(cfg, want, box) {
    const p = clamp(want, box);
    const d = Math.hypot(p.x, p.y - cfg.c);
    if (Math.abs(d - R) <= SNAP && d > 0) {
      const q = { x: (p.x / d) * R, y: cfg.c + ((p.y - cfg.c) / d) * R };
      if (q.y >= YMIN && q.y <= box.ymax && Math.abs(q.x) <= box.xmax) return { p: q, fit: true };
    }
    return { p: p, fit: false };
  }

  // 近すぎる（MIN_GAP より近い）うき。置けないわけを、画面で見せるのに使う
  function tooClose(floats, p) {
    return floats.filter(function (f) { return Math.hypot(f.x - p.x, f.y - p.y) < MIN_GAP; });
  }
  // ぴったりの場所に、うきを置けるか（近すぎる うきが無いか）
  function farEnough(floats, p) { return tooClose(floats, p).length === 0; }

  // 船のはじめの場所: 輪の外の、ななめ横（灯台のまん前から始めない）。左右はくじ
  function startBoat(cfg, random) {
    const side = random() < 0.5 ? -1 : 1;
    return { x: side * (5.6 + random() * 0.6), y: Math.max(YMIN + 1, cfg.c) + 0.5 + random() * 2 };
  }

  // れんしゅう: 灯台の置き方を1つ（直角と、中心が陸の側のものは、面1から）
  function buildFace1(random) {
    const cfg = pick([CONFIGS[0], CONFIGS[2]], random);
    return [{ cfg: cfg, boat: startBoat(cfg, random) }];
  }

  // 本体が問題の大きさを知るため: 海の側の輪のいちばん沖の y
  function farY(cfg) { return cfg.c + R; }

  // 画面の上に出す説明（js/hint-plate.js）。s: { done, near, floats }。答え（輪・中心・角度）は書かない。書くのは、問いかけ・操作・起きたことだけ
  function hintText(s) {
    if (s.done) return ['うきが 3つ おけた！'];
    if (s.near) return ['まえに おいた うきに ちかすぎるよ。', 'もっと はなれた ところにも あるかな？'];
    if (s.floats === 2) return ['ほかにも、ぴったりの ところは', 'あるかな？'];
    return ['ふたつの とうだいが、ひかりの ふちに', 'ぴったり くる ところに うきを おこう'];
  }

  // ---- 面1・面2「まいごの こぶね」----

  // 開き a で2つの灯台がぴったり合う道: 中心 (0, c)、半径 r の輪の、海の側
  function roadOf(cfg, a) { return { a: a, c: cfg.h / Math.tan(a), r: cfg.h / Math.sin(a) }; }
  // いちばん沖が、岸から far 歩になる道
  function roadByFar(cfg, far) { return roadOf(cfg, 2 * Math.atan2(cfg.h, far)); }
  function roadAt(road, t) { return { x: road.r * Math.cos(t), y: road.c + road.r * Math.sin(t) }; }
  // 船が進める向きのはんい（右の灯台のふもとから、沖を通って、左の灯台のふもとまで）
  function roadRange(road) { const e = Math.asin((YMIN - road.c) / road.r); return [e, Math.PI - e]; }
  // 点 p にいちばん近い道の上の向き（はんいの外にもなる）
  function roadParam(road, p) { const t = Math.atan2(p.y - road.c, p.x); return t < -Math.PI / 2 ? t + 2 * Math.PI : t; }
  function offRoad(road, p) { return Math.abs(Math.hypot(p.x, p.y - road.c) - road.r); }

  // 灯台の置き方。c は、画面の大きさを決めるのに使うだけ（farY。どの道も、これより岸に近い）
  function rescueConfig(random) { return { h: pick(RESCUE_H, random), c: 4 }; }

  // 小船の問題。fi: 1 = 面1、2 = 面2。返す値: { roads, kids: [{ x, y, road }], boat, fan: はじめの開き }
  function buildRescue(fi, cfg, random) {
    const rnd = function (a, b) { return a + (b - a) * random(); };
    const counts = RESCUE_KIDS[fi].slice();
    const roads = [roadByFar(cfg, rnd(7.8, 8.7))];
    if (counts.length === 2) {
      roads.push(roadByFar(cfg, rnd(4.4, 5.2)));
      if (random() < 0.5) counts.reverse();
    }
    for (;;) { // 1000回つくると、かならず見つかる広さにしてある（test/shoot-levels.test.js）
      const kids = [];
      roads.forEach(function (road, i) {
        const e = roadRange(road), n = counts[i];
        for (let k = 0; k < n; k++) {
          const p = roadAt(road, e[0] + ((e[1] - e[0]) * (k + rnd(0.15, 0.85))) / n);
          kids.push({ x: p.x, y: p.y, road: i });
        }
      });
      const ok = kids.every(function (q, i) {
        return q.y >= 1.5 && roads.every(function (road, j) { return j === q.road || offRoad(road, q) > OTHER_ROAD; }) &&
          kids.every(function (z, j) { return j <= i || Math.hypot(z.x - q.x, z.y - q.y) > 1.7; });
      });
      const boat = { x: rnd(-4.5, 4.5), y: rnd(3, 9) };
      if (!ok || kids.some(function (q) { return Math.hypot(q.x - boat.x, q.y - boat.y) <= 1.6; }) ||
        roads.some(function (road) { return offRoad(road, boat) <= 0.8; })) continue;
      for (let i = kids.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)), t = kids[i]; kids[i] = kids[j]; kids[j] = t; } // 色で道が分からないように
      return { roads: roads, kids: kids, boat: boat, fan: 0.45 };
    }
  }

  // 小船の面の説明。はじめての操作と、起きたことだけ。何も出さないときは空
  function rescueHint(s) {
    if (s.clear) return ['みんな かえって これた！'];
    if (s.lost) return ['あかりが きえて、はぐれちゃった！'];
    if (s.face !== 1) return [];
    if (s.train) return ['あかりを けさずに、とうだいまで つれて いこう'];
    if (s.trips || s.lit) return [];
    if (s.beside) return ['ひかりの ふちを うごかして、', 'ふたつの とうだいを てらそう'];
    return ['まいごの こぶねの ところへ いこう'];
  }

  return {
    FACES: FACES, R: R, SNAP: SNAP, MIN_GAP: MIN_GAP, YMIN: YMIN, FLOATS: FLOATS, CONFIGS: CONFIGS,
    lights: lights, center: center, seenAngle: seenAngle, fanAngle: fanAngle, offRing: offRing,
    clamp: clamp, place: place, tooClose: tooClose, farEnough: farEnough,
    startBoat: startBoat, buildFace1: buildFace1, farY: farY, hintText: hintText,
    RESCUE_KIDS: RESCUE_KIDS, SNAP_ANGLE: SNAP_ANGLE, SAME_ROAD: SAME_ROAD, OTHER_ROAD: OTHER_ROAD, MIN_FAN: MIN_FAN, MAX_FAN: MAX_FAN,
    roadOf: roadOf, roadByFar: roadByFar, roadAt: roadAt, roadRange: roadRange, roadParam: roadParam, offRoad: offRoad,
    rescueConfig: rescueConfig, buildRescue: buildRescue, rescueHint: rescueHint,
  };
});
