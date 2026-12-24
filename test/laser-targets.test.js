// 「ひかりの洞窟」の的が、面ごとに1つずつ決まっているかを確かめる。
// 絵が当たりの丸をうめているかは、絵の点を読む必要があるので e2e/laser.play.js で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../js/laser-targets.js');
const L = require('../js/laser-levels.js');

test('面1は水晶の石、面2は光の花、面3は竜のたまご。どの面にも的がある', () => {
  assert.deepEqual(T.FACES, ['geode', 'flower', 'egg']);
  assert.equal(T.FACES.length, L.DEFS.length);
});

test('どの的にも、当たったときの光の色がある', () => {
  for (const k of T.FACES) assert.match(T.LIGHT[k], /^\d+, \d+, \d+$/);
});
