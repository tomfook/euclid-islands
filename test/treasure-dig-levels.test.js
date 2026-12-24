// 「宝の地図」の面3（海ぞくと きょうそう）: 輪の手がかりがうそにならないことと、考えて掘るほど勝てることを数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const geo = require('../js/geometry.js');
const L = require('../js/treasure-dig-levels.js');

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 子どもの掘り方
const KIDS = {
  think: (digs, land, rnd) => L.pirateSpot(digs, land, rnd, 1), // 輪のまじわる場所を掘る
  ring: (digs, land, rnd) => (digs.length && L.onRing(digs[digs.length - 1], digs, land, rnd)) || L.randomSpot(land, rnd), // さいごの輪の上を、どこでも
  wild: (digs, land, rnd) => L.randomSpot(land, rnd), // でたらめ
};

// 1つの島を掘る。players: 番ごとの掘り方。返り値は { by: 見つけた番（-1 は見つからず）, count: 掘った数 }
function play(rnd, players, first, limit) {
  const island = L.build(rnd);
  const digs = [];
  for (let n = 1; n <= limit; n++) {
    const who = (first + n - 1) % players.length;
    const p = players[who](digs, island.land, rnd);
    const r = geo.dist(p, island.treasure);
    if (r < L.HIT) return { by: who, count: n };
    digs.push({ p, r });
  }
  return { by: -1, count: limit };
}

function rate(n, f) {
  const rnd = seeded(20261218);
  let hit = 0;
  for (let i = 0; i < n; i++) if (f(rnd, i)) hit++;
  return hit / n;
}

test('宝は、いつも岸から内側の、掘れる場所にある', () => {
  const rnd = seeded(1);
  for (let i = 0; i < 2000; i++) {
    const { treasure: t, land, phase } = L.build(rnd);
    assert.ok(land(t));
    assert.ok(Math.hypot(t.x, t.y) <= L.shoreRadius(Math.atan2(t.y, t.x), phase) - L.SHORE + 1e-9);
  }
});

test('はじめの、宝が見える島: 宝は陸にあり、掘れる場所が、宝のまわりのどちら側にもある', () => {
  const rnd = seeded(5);
  for (let i = 0; i < 500; i++) {
    const { treasure: t, land } = L.buildTry(rnd);
    assert.ok(land(t));
    for (let k = 0; k < 12; k++) {
      const p = L.polar(t, (k / 12) * Math.PI * 2, L.TRY_CLEAR + 0.05);
      assert.ok(land(p), `島 ${i}`);
    }
  }
});

test('はじめの、宝が見える島: 掘れる場所の輪は、はっきり広がってから宝に届く（当たりにはならない）', () => {
  assert.ok(L.TRY_CLEAR > L.HIT * 2);
  assert.equal(L.TRY_DIGS, 2); // 1回では、輪の大きさが掘った所でかわることが見えない
});

test('はじめの、宝が見える島: 2回めは、前の穴のそばも、輪が前と同じくらいの大きさになる所も掘らせない。掘れる所は、いつも十分にのこる', () => {
  const rnd = seeded(6);
  for (let i = 0; i < 300; i++) {
    const { treasure: t, land } = L.buildTry(rnd);
    const spot = () => { for (;;) { const p = L.randomSpot(land, rnd); if (L.tryRefusal([], t, p) === null) return p; } };
    assert.equal(L.tryRefusal([], t, t), 'chest');
    const p = spot();
    const digs = [{ p, r: geo.dist(p, t) }];
    assert.equal(L.tryRefusal(digs, t, p), 'hole');
    assert.equal(L.tryRefusal(digs, t, t), 'chest');
    let ok = 0;
    for (let k = 0; k < 200; k++) {
      const q = spot();
      if (L.tryRefusal(digs, t, q) !== null) continue;
      ok++;
      assert.ok(geo.dist(q, p) >= L.TRY_APART && Math.abs(geo.dist(q, t) - digs[0].r) >= L.TRY_DIFFER);
    }
    assert.ok(ok > 100, `島 ${i}: ${ok}/200`);
  }
});

test('輪が2本以上なら、宝はいつも、まじわる場所の中にある。まじわる場所は2つまで', () => {
  const rnd = seeded(2);
  for (let i = 0; i < 3000; i++) {
    const { treasure: t, land } = L.build(rnd);
    const digs = [];
    while (digs.length < 2 + (i % 3)) {
      const p = L.randomSpot(land, rnd);
      const r = geo.dist(p, t);
      if (r >= L.HIT && digs.every((d) => geo.dist(d.p, p) > 0.5)) digs.push({ p, r });
    }
    const left = L.spotsLeft(digs, land);
    assert.ok(left.length >= 1 && left.length <= 2);
    assert.ok(left.some((c) => geo.dist(c, t) < 0.05), `島 ${i}`);
  }
});

test('輪が1本では決まらない（宝のほかにも、同じ遠さの場所がたくさんある）', () => {
  const rnd = seeded(3);
  for (let i = 0; i < 300; i++) {
    const { treasure: t, land } = L.build(rnd);
    const p = L.randomSpot(land, rnd);
    const r = geo.dist(p, t);
    if (r < L.HIT) continue;
    const dig = { p, r };
    assert.deepEqual(L.spotsLeft([dig], land), []);
    let away = 0;
    for (let k = 0; k < 40; k++) {
      const q = L.onRing(dig, [dig], land, rnd);
      assert.ok(q && land(q) && Math.abs(geo.dist(q, p) - r) < 1e-9);
      if (geo.dist(q, t) > L.HIT) away++;
    }
    assert.ok(away > 0, `島 ${i}`);
  }
});

test('海ぞくは、陸だけを掘り、空だと分かっている穴のそばは掘らない', () => {
  const rnd = seeded(4);
  for (let i = 0; i < 1000; i++) {
    const { treasure: t, land } = L.build(rnd);
    const digs = [];
    for (let n = 0; n < 6; n++) {
      const p = L.pirateSpot(digs, land, rnd);
      assert.ok(land(p));
      const r = geo.dist(p, t);
      if (r < L.HIT) break;
      if (digs.length) assert.ok(digs.every((d) => geo.dist(d.p, p) >= L.HIT), `島 ${i}`);
      digs.push({ p, r });
    }
  }
});

test('面3: 考えて掘る子は海ぞくに勝ちこせる（いつも勝つわけではない）。でたらめでは勝てない', () => {
  const race = (kid) => rate(4000, (rnd, i) => play(rnd, [KIDS[kid], L.pirateSpot], i % 2, 80).by === 0);
  const think = race('think');
  assert.ok(think > 0.6 && think < 0.85, `考えて掘る: ${think}`);
  const ring = race('ring');
  assert.ok(ring > 0.1 && ring < 0.4, `輪の上ならどこでも: ${ring}`);
  assert.ok(race('wild') < 0.1);
});
