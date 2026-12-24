// 星の数え方（js/star-run.js）を確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../js/star-run.js');
const M = require('../js/island-map-data.js');

function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
function fill(run, counts) { counts.forEach((n, f) => { for (let i = 0; i < n; i++) run.set(f, i, true); }); }

test('地図にあるゲームは、どれも星を数える', () => {
  assert.deepEqual(Object.keys(S.COUNTS).sort(), M.builtKeys().slice().sort());
});

test('星の数は、問題の数と同じ（くじが変わっても）', () => {
  const L = (n) => require(`../js/${n}-levels.js`);
  for (let seed = 1; seed <= 30; seed++) {
    const r = seeded(seed);
    const targets = (rounds) => rounds.filter((q) => q.target).length;
    assert.deepEqual(S.COUNTS.treasure, [L('treasure-map').FIRST.length, L('treasure-map').DEFS.length, 1]);
    assert.deepEqual(S.COUNTS.triangle, L('triangle').DEFS.map((d) => L('triangle').build(d, r).length));
    assert.deepEqual(S.COUNTS.laser, L('laser').DEFS.map((d) => L('laser').build(d, r)).filter((v) => !v.live).map((v) => v.targets.length));
    assert.deepEqual(S.COUNTS.tile, [L('tile').build(L('tile').DEFS[0], r).length]);
    assert.deepEqual(S.COUNTS.fold, [targets(L('fold').build(r)), targets(L('fold').buildWays(r))]);
    assert.deepEqual(S.COUNTS.water, L('water').DEFS.map((d) => L('water').build(d, r)).filter((v) => !v.practice).map((v) => v.questions.length));
    assert.deepEqual(S.COUNTS.shadow, [L('shadow').build(r).questions.length].concat(L('shadow-night').FACES.map((f) => L('shadow-night').build(f, r).questions.length)));
    assert.deepEqual(S.COUNTS.pythagoras, [1, 2, 3].map((n) => L('pythagoras')[`buildFace${n}`](r).length));
    assert.deepEqual(S.COUNTS.rail, [0, 1, 2].map((f) => L('rail').build(f, r).length));
  }
  assert.equal(S.COUNTS.shoot[2], require('../js/shoot-voyage-levels.js').QUESTIONS);
  assert.equal(S.COUNTS.shoot.length, require('../js/shoot-levels.js').FACES);
});

test('全部の星を取ったときだけ完璧。1つでも落とすか、前の面をとばすと、完璧にならない', () => {
  for (const [key, counts] of Object.entries(S.COUNTS)) {
    const run = S.create(key);
    assert.ok(!run.perfect() && !run.played(), key);
    fill(run, counts);
    assert.ok(run.perfect() && run.total() === run.all, key);
    run.set(counts.length - 1, 0, false);
    assert.ok(!run.perfect() && run.total() === run.all - 1, `${key}: 1つ落とす`);
    run.begin();
    assert.ok(!run.played() && run.total() === 0, `${key}: はじめから`);
    if (counts.length < 2) continue;
    for (let i = 0; i < counts[1]; i++) run.set(1, i, true);
    assert.ok(!run.perfect() && run.faces()[0] === null, `${key}: 途中の面から`);
  }
});

test('前の回の星は、次の回に持ちこせない', () => {
  const run = S.create('rail');
  run.set(0, 0, true); run.set(0, 1, true); run.set(0, 2, true);
  run.begin();
  for (const [f, i] of [[1, 0], [1, 1], [2, 0]]) run.set(f, i, true);
  assert.equal(run.perfect(), false);
});

test('星の席が無い所には、つけられない', () => {
  const run = S.create('tile');
  assert.throws(() => run.set(0, 6, true));
  assert.throws(() => run.set(1, 0, true));
  assert.throws(() => run.set(0, -1, true));
});
