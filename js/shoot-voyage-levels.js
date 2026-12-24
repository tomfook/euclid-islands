// 「ふたつの灯台」の面3「いわの あいだを とおれ」の問題と判定。DOM に触れないので Node でも検証できる。本体は shoot-voyage.js。
//
// 船は、出発のロープの上のどこかで灯台をともし、開きを変えずに港（着く方の灯台のふもと）まで進む。通るのは、いつも
// 2つの灯台を通る輪（道）の一部。ロープの上のどこから出るか（= 扇の開き）で道が1つに決まるので、岩のすきまに合う道を選ぶ遊びになる。
//
// 座標は「歩」（shoot-levels.js と同じ）。問題は、ロープが右、港が左の向きで作る。side = -1 なら、本体が左右を裏返して出す。
// ロープと岩の列は、どれも、2つの灯台のまんなかから沖へのびる直線の上にある（deg: 直線の向き。90 が まっすぐ沖）。
//
// 問題（3問。すきまの場所は遊ぶたびに変わる。どの問題も、答えの道は岩に当たらない。test/shoot-voyage-levels.test.js）:
//   1問め: 岩の列が1つ
//   2問め: 列が2つ。1つめの列にすきまが2つ、2つめの列に1つ。1つめの列はどちらもぬけられるが、答えでないほうの道は、2つめの列で岩に当たる
//     （すきまなら、どれでも道でつながる、と思わせない。2つめの列を先に見て、どちらのすきまにするかを選ぶ。2つめの列に2つあると、
//     余分なほうへは行きようがなく、選ぶことにならなかった。ユーザーの指摘、2026-12-24）
//   3問め: 列が2つで、すきまの場所がずれている。1本の道では両方をぬけられないので、列のあいだの なかつぎのロープで、べつの道に乗りかえる
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./shoot-levels.js') : root.Euclid.shootLevels);
  if (node) {
    module.exports = api;
  } else {
    root.Euclid.shootVoyageLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';

  const RAD = Math.PI / 180;
  const QUESTIONS = 3;
  const FAR = [3.9, 9]; // ロープの両はしを通る道の、いちばん沖の y（歩）
  const GATE = [0.95, 0.72, 0.8]; // 船のまんなかが通れる、すきまの幅（問題ごと）
  const HULL = 0.28; // すきまのふちから岩までの、船の幅の半分
  const HIT = 0.22; // 当たりを決めるときの、船の幅の半分（見た目より少しやさしい）
  const PICK = 0.8; // 小船がこれより近ければ、ついてくる（歩）

  // いちばん沖が far の道が、向き deg の直線と交わる所の、灯台のまんなかからの遠さ
  function rayDistance(cfg, far, deg) {
    const c = (far * far - cfg.h * cfg.h) / (2 * far), k = c * Math.sin(deg * RAD);
    return k + Math.sqrt(k * k + cfg.h * cfg.h);
  }
  function onRay(s, deg) { return { x: s * Math.cos(deg * RAD), y: s * Math.sin(deg * RAD) }; }
  function farOf(road) { return road.c + road.r; }
  // 点 p で灯台をともしたときの道
  function roadThrough(cfg, p) { return L.roadOf(cfg, L.seenAngle(cfg, p)); }
  // 道が、向き deg の直線と交わる所の、道の上の向き
  function crossing(cfg, road, deg) { return L.roadParam(road, onRay(rayDistance(cfg, farOf(road), deg), deg)); }

  // 岩の列。centers: すきまのまんなか（灯台のまんなかからの遠さ）。すきま以外を、すきまなく並ぶ丸い岩でうめる
  function reef(cfg, deg, centers, gate, random) {
    const end = rayDistance(cfg, FAR[1], deg) + 0.9;
    const rocks = [];
    let from = rayDistance(cfg, FAR[0], deg) - 1;
    centers.slice().sort(function (a, b) { return a - b; }).map(function (s) { return [s - gate / 2 - HULL, s + gate / 2 + HULL]; })
      .concat([[end, end]]).forEach(function (hole) {
        const len = hole[0] - from;
        if (len > 0.16) {
          const n = Math.max(1, Math.round(len / 0.86)), r = len / (2 * n);
          for (let i = 0; i < n; i++) {
            const p = onRay(from + r * (2 * i + 1), deg);
            if (p.y > 0.7) rocks.push({ x: p.x, y: p.y, r: r, seed: Math.floor(random() * 9999) });
          }
        }
        from = hole[1];
      });
    return { deg: deg, centers: centers, rocks: rocks };
  }
  // 点 p の船に当たっている岩（なければ null）
  function touching(p, rocks) { return rocks.find(function (k) { return Math.hypot(k.x - p.x, k.y - p.y) < k.r + HIT; }) || null; }

  // q 問め（0 から）。返す値:
  //   side: 左右の向き、ropes: [{ deg, s0, s1 }]（ロープの両はし）、reefs、rocks、kids: [{ x, y, leg }]（leg: 何本めのロープを出てから拾うか）、
  //   answers: ロープごとの答えの道（いちばん沖の y）、s: 船のはじめの場所（ロープの上。答えからはなす）
  function build(q, cfg, random) {
    const rnd = function (a, b) { return a + (b - a) * random(); };
    const at = function (far, deg) { return rayDistance(cfg, far, deg); };
    const rope = function (deg) { return { deg: deg, s0: at(FAR[0], deg), s1: at(FAR[1], deg) }; };
    const row = function (deg, centers) { return reef(cfg, deg, centers, GATE[q], random); };
    const ropes = [rope(rnd(50, 56))], kids = [];
    let reefs, answers;
    if (q === 0) {
      answers = [rnd(5, 8.2)];
      const d = rnd(112, 126);
      reefs = [row(d, [at(answers[0], d)])];
    } else if (q === 1) {
      answers = [rnd(4.9, 8.2)];
      const d1 = rnd(86, 94), d2 = rnd(124, 132), s = at(answers[0], d1), lo = at(FAR[0], d1), hi = at(FAR[1], d1);
      const can = [s - rnd(1.7, 2.1), s + rnd(1.7, 2.1)].filter(function (v) { return v > lo + 0.1 && v < hi; });
      const other = can.length ? can[Math.floor(random() * can.length)] : (s - lo > hi - s ? lo + 0.2 : hi - 0.1);
      reefs = [row(d1, [s, other]), row(d2, [at(answers[0], d2)])];
    } else {
      answers = [rnd(4.7, 5.7), rnd(7.3, 8.3)]; // 開きが、いつも11度より大きく変わる。扇をせばめて乗りかえる問題と、ひろげて乗りかえる問題の、両方が出る
      if (random() < 0.5) answers.reverse();
      reefs = [rnd(77, 81), rnd(124, 129)].map(function (d, i) { return row(d, [at(answers[i], d)]); });
      ropes.push(rope(rnd(100, 103)));
      [90, 142].forEach(function (d, i) { const p = onRay(at(answers[i], d), d); kids.push({ x: p.x, y: p.y, leg: i }); });
    }
    const goal = at(answers[0], ropes[0].deg);
    let s;
    do { s = rnd(ropes[0].s0, ropes[0].s1); } while (Math.abs(s - goal) < 0.9);
    const rocks = reefs.reduce(function (all, r) { return all.concat(r.rocks); }, []);
    return { side: random() < 0.5 ? 1 : -1, ropes: ropes, reefs: reefs, rocks: rocks, kids: kids, answers: answers, s: s };
  }

  // 画面の説明。答え（どの道か・輪・角度）は書かない。書くのは、問いかけ・操作・起きたことだけ
  // s: { q, clear, kids: 小船の数, note: 'hit' | 'lost' | 'moor' | null, sailing, launched: 1回でも出発したか, lit }
  function hintText(s) {
    if (s.clear) return s.kids ? ['みんな みなとに ついた！'] : ['みなとに ついた！'];
    if (s.note === 'hit') return ['いわに ぶつかって、はじめに もどったよ', 'とおった みちが のこってるよ'];
    if (s.note === 'lost') return ['あかりが きえて、ロープに もどったよ'];
    if (s.note === 'moor') return ['ロープに ついた！', 'つぎの すきまは どこかな？'];
    if (s.launched) return [];
    if (s.sailing) return s.q === 0 ? ['あかりを けさずに、はたの みなとまで いこう'] : [];
    if (s.q === 1) return ['いわに ぶつからずに、みなとへ いこう'];
    if (s.q === 2) return ['こぶねを つれて、みなとへ かえろう'];
    if (s.lit) return ['とうだいが ついた！', 'はたの みなとへ すすもう'];
    return ['ロープの うえで ふねを うごかして、', 'ひかりの ふちを とうだいに あわせよう'];
  }

  return {
    QUESTIONS: QUESTIONS, FAR: FAR, GATE: GATE, HIT: HIT, PICK: PICK,
    rayDistance: rayDistance, onRay: onRay, farOf: farOf, roadThrough: roadThrough, crossing: crossing,
    touching: touching, build: build, hintText: hintText,
  };
});
