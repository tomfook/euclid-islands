// 「ふたつの灯台」の面3「いわの あいだを とおれ」の問題を、数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/shoot-levels.js');
const V = require('../js/shoot-voyage-levels.js');

const BOX = { xmax: 6.5, ymax: 10.5 }; // 縦長の画面でいちばんせまい広さ（shoot-levels.test.js と同じ）
const N = 200; // 問題ごとに作る数

function seeded(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const made = [0, 1, 2].map((q) => Array.from({ length: N }, (_, i) => {
  const random = seeded(i * 11 + q + 1), cfg = L.rescueConfig(random);
  return { q, cfg, w: V.build(q, cfg, random) };
}));
const all = made.flat();

// ロープ leg の s から、灯台をともしたまま進む。until: 次のロープで止まるか（false なら港まで）。返す値: { road, t0, t1, hit: 当たった向き | null }
function sail(cfg, w, leg, s, until = true) {
  const p = V.onRay(s, w.ropes[leg].deg), road = V.roadThrough(cfg, p), next = until && w.ropes[leg + 1];
  const t0 = L.roadParam(road, p), t1 = next ? V.crossing(cfg, road, next.deg) : L.roadRange(road)[1];
  for (let t = t0; t <= t1; t += 0.01) if (V.touching(L.roadAt(road, t), w.rocks)) return { road, t0, t1, hit: t };
  return { road, t0, t1, hit: null };
}
const goal = (cfg, w, leg) => V.rayDistance(cfg, w.answers[leg], w.ropes[leg].deg);
const alongRope = (rope, n) => Array.from({ length: n }, (_, i) => rope.s0 + ((rope.s1 - rope.s0) * (i + 0.5)) / n);

test('ロープの上のどこから出ても、道はその場所と2つの灯台を通り、いちばん沖は決めたはんいの中', () => {
  for (const { cfg, w } of all.slice(0, 60)) for (const rope of w.ropes) for (const s of alongRope(rope, 9)) {
    const p = V.onRay(s, rope.deg), road = V.roadThrough(cfg, p);
    assert.ok(L.offRoad(road, p) < 1e-9);
    for (const l of L.lights(cfg)) assert.ok(L.offRoad(road, l) < 1e-9);
    assert.ok(V.farOf(road) > V.FAR[0] && V.farOf(road) < V.FAR[1]);
    assert.ok(Math.abs(V.rayDistance(cfg, V.farOf(road), rope.deg) - s) < 1e-9, '遠さと道を、行き来できる');
  }
});

test('どの問題も、答えの道は岩に当たらず、進む先に次のロープか港がある', () => {
  for (const { cfg, w } of all) {
    assert.equal(w.answers.length, w.ropes.length);
    w.ropes.forEach((rope, leg) => {
      const r = sail(cfg, w, leg, goal(cfg, w, leg));
      assert.equal(r.hit, null);
      assert.ok(r.t1 - r.t0 > 0.3, 'すぐには着かない');
    });
  }
});

test('ロープや岩の列のそばで、出るまえから当たっていることはない。3問めの船も、着いた所では当たっていない', () => {
  for (const { cfg, w } of all) for (const rope of w.ropes) for (const s of alongRope(rope, 40)) assert.equal(V.touching(V.onRay(s, rope.deg), w.rocks), null);
});

test('でたらめに出ると、たいてい岩に当たる（1問めは3回に1回より少なく、2・3問めは4回に1回より少なく通れる）', () => {
  made.forEach((list, q) => list.slice(0, 80).forEach(({ cfg, w }) => w.ropes.forEach((rope, leg) => {
    const ss = alongRope(rope, 60), rate = ss.filter((s) => sail(cfg, w, leg, s).hit === null).length / ss.length;
    assert.ok(rate > 0.1 && rate < (q === 0 ? 1 / 3 : 1 / 4), `${q + 1}問め ${rate.toFixed(3)}`);
  })));
});

test('2問め: 1つめの列にすきまが2つあり、どちらもぬけられるが、答えでないほうの道は、2つめの列に当たる', () => {
  let inner = 0;
  for (const { cfg, w } of made[1]) {
    const [first, second] = w.reefs;
    assert.equal(first.centers.length, 2); assert.equal(second.centers.length, 1);
    const [right, other] = first.centers;
    assert.ok(Math.abs(right - V.rayDistance(cfg, w.answers[0], first.deg)) < 1e-9 && Math.abs(right - other) > 1.2, 'すきまどうしは、はなれている');
    if (other < right) inner++;
    // すきまのまんなかからずれて通っても、同じ（船が通れる幅は GATE）
    for (const off of [-0.45, -0.2, 0, 0.2, 0.45]) {
      const road = V.roadThrough(cfg, V.onRay(other + off * V.GATE[1], first.deg));
      const r = sail(cfg, w, 0, V.rayDistance(cfg, V.farOf(road), w.ropes[0].deg));
      assert.ok(r.hit !== null && r.hit > V.crossing(cfg, road, first.deg) + 0.2, '1つめの列はぬけて、2つめの列に当たる');
    }
  }
  assert.ok(inner > N * 0.25 && inner < N * 0.75, `答えでないすきまは、岸の側にも沖の側にも出る（${inner}/${N}）`);
});

test('3問め: 1本の道では、2つの列の両方をぬけられない（なかつぎのロープで、かならず乗りかえる）', () => {
  let widen = 0;
  for (const { cfg, w } of made[2]) {
    for (const s of alongRope(w.ropes[0], 120)) assert.notEqual(sail(cfg, w, 0, s, false).hit, null);
    const angles = w.answers.map((far) => L.roadByFar(cfg, far).a);
    assert.ok(Math.abs(angles[0] - angles[1]) > 0.2, '乗りかえるとき、扇の開きがはっきり変わる');
    if (angles[1] > angles[0]) widen++;
  }
  assert.ok(widen > N * 0.35 && widen < N * 0.65, `ひろげる問題とせばめる問題の両方が出る（${widen}/${N}）`);
});

test('3問め: すきまをぬけた船は、どの道でも、小船をかならず拾える。小船は岩に重ならず、画面の中', () => {
  for (const { cfg, w } of made[2]) {
    assert.deepEqual(w.kids.map((k) => k.leg), [0, 1]);
    for (const k of w.kids) {
      assert.ok(Math.abs(k.x) < BOX.xmax && k.y > 1 && k.y < BOX.ymax);
      for (const r of w.rocks) assert.ok(Math.hypot(r.x - k.x, r.y - k.y) > r.r + 0.6);
      for (const s of alongRope(w.ropes[k.leg], 60)) {
        const r = sail(cfg, w, k.leg, s), t = L.roadParam(r.road, k);
        if (r.hit === null) assert.ok(t > r.t0 && t < r.t1 && L.offRoad(r.road, k) < V.PICK);
      }
    }
  }
});

test('ロープ・岩は画面の中。船は答えからはなれた所で始まる。左右の両方の向きが出る', () => {
  for (const list of made) assert.equal(new Set(list.map(({ w }) => w.side)).size, 2);
  for (const { cfg, w } of all) {
    for (const rope of w.ropes) for (const s of [rope.s0, rope.s1]) { const p = V.onRay(s, rope.deg); assert.ok(Math.abs(p.x) < BOX.xmax && p.y > L.YMIN + 1 && p.y < BOX.ymax); }
    for (const r of w.rocks) assert.ok(Math.abs(r.x) + r.r < BOX.xmax + 0.6 && r.y + r.r < BOX.ymax + 0.3, JSON.stringify(r));
    assert.ok(w.s >= w.ropes[0].s0 && w.s <= w.ropes[0].s1 && Math.abs(w.s - goal(cfg, w, 0)) >= 0.9);
    assert.notEqual(sail(cfg, w, 0, w.s).hit, null, 'はじめの場所のまま出ると、岩に当たる');
  }
});

test('説明は2行までで、答え（どの道か・輪・中心・角度・広げるかせばめるか）を書かない', () => {
  for (const q of [0, 1, 2]) for (const clear of [false, true]) for (const kids of [0, 2]) for (const note of [null, 'hit', 'lost', 'moor']) {
    for (const sailing of [false, true]) for (const launched of [false, true]) for (const lit of [false, true]) {
      const t = V.hintText({ q, clear, kids, note, sailing, launched, lit });
      assert.ok(t.length <= 2);
      assert.doesNotMatch(t.join(''), /(?<!い)わ[がのをにへ]|まる|えん|ちゅうしん|まんなか|かくど|ひろげ|せばめ|ひろい|せまい|のりかえ|おなじ/);
    }
  }
});
