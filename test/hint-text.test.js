// 「流木の三角」と「ひかりの洞窟」の説明が、どの場面でも出て、答えを書いていないことを確かめる。
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const tri = require('../js/triangle-levels.js');
const laser = require('../js/laser-levels.js');

const triTexts = [];
for (const rearrange of [true, false]) {
  for (const phase of ['predict', 'build']) triTexts.push(tri.hintText({ phase, result: null, comparing: false, rearrange }));
  for (const result of ['tri', 'flat', 'short', 'long']) {
    for (const comparing of [false, true]) triTexts.push(tri.hintText({ phase: 'build', result, comparing, rearrange }));
  }
}
const laserTexts = [];
for (const face of [0, 1, 2]) {
  for (const hit of [false, true]) for (const missed of [false, true]) laserTexts.push(laser.hintText({ face, hit, missed, done: false }));
}

test('説明は、どの場面でも1行か2行', () => {
  for (const t of triTexts.concat(laserTexts)) {
    assert.ok(t.length >= 1 && t.length <= 2);
    t.forEach((l) => assert.ok(typeof l === 'string' && l.length > 0));
  }
});

test('説明に答えを書かない', () => {
  for (const t of triTexts) assert.doesNotMatch(t.join(''), /より|おなじ|ぴったり|みじかい|あまる|たりない|たすと|ながければ/);
  for (const t of laserTexts) assert.doesNotMatch(t.join(''), /おなじ|かくど|おうぎ|ひとしい|はんたい/);
});

test('予想と組む前の説明は、組ごとに変わらない（答えの手がかりにならない）', () => {
  // 結果の種類を渡さないかぎり、文を決めるのは場面だけ。棒の長さや、できるかどうかは渡していない
  assert.deepEqual(tri.hintText({ phase: 'predict', rearrange: true }), tri.hintText({ phase: 'predict', rearrange: false }));
  assert.deepEqual(tri.hintText({ phase: 'build', rearrange: true }), tri.hintText({ phase: 'build', rearrange: false }));
});

test('つなぎかえの案内は、つなぎかえられる面だけ', () => {
  const at = (rearrange) => tri.hintText({ phase: 'build', result: 'short', rearrange }).join('');
  assert.match(at(true), /つなぎかえる/);
  assert.doesNotMatch(at(false), /つなぎかえる/);
});
