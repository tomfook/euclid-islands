// エンディングの楽譜と、音の部品のつながりを確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../js/ending-data.js');
const S = require('../js/ending-score.js');

const SOUND = fs.readFileSync(path.join(__dirname, '../js/ending-sound.js'), 'utf8');
const sheet = S.build(1180, 820);
const gilded = S.build(1180, 820, true); // 金の船出

test('楽譜の音色は、どれも ending-sound.js にある。時刻・長さ・強さが正しい', () => {
  for (const [scene, list] of Object.entries(sheet).concat(Object.entries(gilded))) {
    let last = 0;
    for (const e of list) {
      assert.match(SOUND, new RegExp(`\\n      ${e.v}: function`), `${scene}: 音色 ${e.v} が無い`);
      assert.ok(e.t >= last && e.d > 0 && e.g > 0 && e.g <= 1, `${scene}: ${JSON.stringify(e)}`);
      last = e.t;
    }
  }
});

test('歌と和音の長さが、場面の長さと合う', () => {
  const len = (text) => { const l = S.line(text), e = l[l.length - 1]; return e.b + e.d; };
  assert.equal(len(S.MARCH), 24);
  assert.equal(len(S.NIGHT), 28);
  assert.equal(len(S.DAWN), 16);
  for (const q of [sheet, gilded]) {
    for (const e of q.lift) assert.ok(e.t < D.LIFT.END);
    for (const e of q.up) assert.ok(e.t < D.PORT.END);
    for (const e of q.shore) assert.ok(e.t < D.SHORE);
    for (const e of q.night) assert.ok(e.t < D.FIRE.END);
  }
});

test('花火の音は、11発ぶんがその開く時刻に鳴る', () => {
  const booms = sheet.night.filter((e) => /^boom/.test(e.v)).map((e) => e.t);
  D.ORDER.forEach((k, i) => assert.ok(booms.some((t) => Math.abs(t - D.fireAt(i) - D.FIRE.RISE) < 1e-9), k));
  assert.equal(sheet.night.filter((e) => e.v === 'whistle').length, 11);
});

test('港と夜明けの曲は、待っていても終わらない。くり返しは、長く作った楽譜と同じ', () => {
  const key = (e) => [e.t.toFixed(6), e.v, e.n, e.d.toFixed(6), e.g].join(' ');
  for (const [name, long] of [['port', S.port(64)], ['dawn', S.dawn(24)]]) {
    assert.ok(long.length > sheet[name].length * 10, `${name}: くらべる楽譜が短い`);
    assert.deepEqual(long.map((_, i) => key(S.event(sheet, name, i))).sort(), long.map(key).sort(), name);
    let i = 0, e = S.event(sheet, name, 0);
    while (e.t < 600) { const f = S.event(sheet, name, ++i); assert.ok(f.t >= e.t - 1e-6 && f.t - e.t < 3, `${name}: ${e.t} 秒のあとが、とぎれる`); e = f; }
  }
  for (const name of ['lift', 'up', 'shore', 'night']) assert.equal(S.event(sheet, name, sheet[name].length), null, `${name}: くり返さない`);
  assert.equal(S.event(sheet, 'none', 0), null);
});

test('帆が上がるほど、音が高くなる', () => {
  for (let i = 1; i < S.LADDER.length; i++) assert.ok(S.LADDER[i] > S.LADDER[i - 1]);
  assert.equal(S.rung(0), 0);
  assert.equal(S.rung(1), S.LADDER.length - 1);
});

test('金の船出は、いつもの曲に音を足すだけ（さいごの字の音だけは、字に合わせて変わる）。花火の音は11発のままで、夜明けのくり返しは変わらない', () => {
  const key = (e) => [e.t.toFixed(6), e.v, e.n, e.d.toFixed(6), e.g].join(' ');
  for (const name of Object.keys(sheet)) {
    const rest = gilded[name].map(key);
    const spelled = (e) => name === 'dawn' && (e.v === 'bell' || e.v === 'marimba'); // さいごの字の音（ending-tap.test.js で見る）
    for (const k of sheet[name].filter((e) => !spelled(e)).map(key)) { const i = rest.indexOf(k); assert.ok(i >= 0, `${name}: ${k} が無い`); rest.splice(i, 1); }
    assert.equal(rest.length > 0, name !== 'port', name);
    for (const k of rest) assert.doesNotMatch(k, / (boom|boomBig|whistle) /, `${name}: 花火の音がふえた`);
    for (const e of gilded[name]) if (e.n !== null && rest.includes(key(e))) assert.ok([0, 2, 4, 5, 7, 9, 11].includes(e.n % 12), `${name}: ハ長調の外の音 ${e.n}`);
  }
  const loop = (q) => q.dawn.filter((e) => e.t >= S.LOOP.dawn.start - 1e-6).map(key);
  assert.deepEqual(loop(gilded), loop(sheet));
});
