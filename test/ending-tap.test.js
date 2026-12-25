// エンディングの見送り・花火・夜明けで、さわった所の返事を確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../js/ending-data.js');
const S = require('../js/ending-score.js');
const T = require('../js/ending-tap.js');

const SOUND = fs.readFileSync(path.join(__dirname, '../js/ending-sound.js'), 'utf8');
const SIZES = [[1280, 800], [1180, 820], [820, 1180], [1024, 768], [768, 1024], [1366, 1024], [390, 844], [844, 390], [1920, 1080], [360, 640], [667, 375], [932, 430], [801, 800], [800, 801]];
const viewAt = (w, h, t, gold) => ({ w, h, t, gold, ship: D.dawnShip(w, h, t), hz: D.dawnIslands(w, h, t).y });
const CASTS = { crab: 3, dragon: 3, gull: 2, friend: 3, totem: 1, statue: 1, balloon: 27, isle: 3, mark: 11, light: 2, boat: 5 }; // 役の数
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

for (const [w, h] of SIZES) {
  for (const [gold, text, tones] of [[false, 'またあそぼう', S.LETTERS], [true, 'ありがとう', S.GOLD_LETTERS]]) test(`${w}x${h}: 「${text}」の字は、画面の中に左から並ぶ。さわると、その字が返事をする`, () => {
    const L = D.letters(w, h, gold), v = viewAt(w, h, 9, gold);
    assert.equal(L.map((q) => q.c).join(''), text);
    assert.equal(L.length, tones.length);
    assert.ok(near((L[0].x + L[L.length - 1].x) / 2, w / 2, 1e-6), '画面のまんなかにそろう');
    L.forEach((q, i) => {
      assert.ok(q.x - q.F / 2 >= 0 && q.x + q.F / 2 <= w);
      if (i) assert.ok(q.x - L[i - 1].x >= q.F * 0.99, '重ならない');
      assert.deepEqual(T.dawnHit(q, v), { kind: 'letter', i });
      assert.equal(T.dawnHit(q, viewAt(w, h, 0.5, gold)).kind, 'sky', 'まだ出ていない字は、空');
    });
  });

  test(`${w}x${h}: どこをさわっても、返事と音がある`, () => {
    const v = viewAt(w, h, 9), seen = new Set();
    for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
      const heard = [], tap = T.create((list) => heard.push(...list), () => 1), p = { x: (w * i) / 20, y: (h * j) / 20 }, hit = T.dawnHit(p, v);
      seen.add(hit.kind);
      tap.answer(hit, p, v, 10);
      assert.ok(heard.length > 0);
      const moved = tap.count('sky') + tap.count('sea') + (tap.ship(10).cheer ? 1 : 0) + (hit.kind === 'letter' && tap.letter(hit.i, 10).v < 0 ? 1 : 0);
      assert.equal(moved, 1, `${hit.kind}: 画面が返事をしない`);
    }
    assert.deepEqual([...seen].sort(), ['letter', 'sea', 'ship', 'sky']);
    assert.equal(T.dawnHit({ x: v.ship.x + v.ship.s * 0.5, y: v.ship.y - v.ship.s * 0.4 }, v).kind, 'ship', '船の子ども');
  });

  test(`${w}x${h}: 海の返事は、水平線からの下がりに比例する。船と同じ所では、いつも船の0.62倍`, () => {
    for (const t of [0.5, 3, 9]) {
      const v = viewAt(w, h, t), a = v.hz + (h - v.hz) * 0.3, b = v.hz + (h - v.hz) * 0.9;
      assert.ok(near(T.seaSize(v.ship.y, v), v.ship.s * 0.62));
      assert.ok(near(T.seaSize(b, v) / T.seaSize(a, v), 3));
      assert.ok(near(T.seaSize(v.hz, v), 0));
    }
  });
}

test('続けてたたいても、いちどに出る数は決まりをこえず、しばらくすると全部片づく', () => {
  const v = viewAt(1180, 820, 9), tap = T.create(() => {}, () => 0);
  let now = 0;
  for (let i = 0; i < 400; i++) {
    const p = i % 2 ? { x: v.ship.x, y: v.ship.y } : { x: (i * 397) % 1180, y: 250 + ((i * 211) % 560) }; // 1つおきに船をたたく
    tap.answer(T.dawnHit(p, v), p, v, now);
    now += 0.02;
    tap.update(now, 0.02);
    for (const k of Object.keys(T.MAX)) assert.ok(tap.count(k) <= T.MAX[k], k);
    const s = tap.ship(now);
    assert.ok(s.jump >= 0 && s.jump < 0.5 && Math.abs(s.dip) < 0.1, '子どもと船が、とんでいかない');
  }
  for (let i = 0; i < 200; i++) { now += 0.02; tap.update(now, 0.02); }
  for (const k of Object.keys(T.MAX)) assert.equal(tap.count(k), 0, k);
  assert.deepEqual([tap.ship(now).jump, tap.ship(now).cheer], [0, false]);
});

test('字は、何回さわっても、画面の外へ出るほどはねない。同じ字は、続けて光らない', () => {
  const v = viewAt(820, 1180, 9), L = D.letters(820, 1180), tap = T.create(() => {});
  let now = 10, shown = 0;
  for (let i = 0; i < 60; i++) { // 1秒に10回（6秒）
    tap.answer({ kind: 'letter', i: 2 }, L[2], v, now);
    if (tap.letter(2, now).lit === 0) shown++;
    for (let k = 0; k < 6; k++) { now += 1 / 60; tap.update(now, 1 / 60); assert.ok(Math.abs(tap.letter(2, now).y) < 0.6); }
  }
  assert.ok(shown >= 6 && shown < 3 * 6, `6秒で${shown}回`);
});

test('イルカは、くじに外れ続けても、4回に1回は出る。水平線の近くでは出ない', () => {
  const v = viewAt(1180, 820, 9), tap = T.create(() => {}, () => 0.99), p = { x: 700, y: 760 }, far = { x: 700, y: v.hz + 5 };
  let now = 0;
  const step = (q) => { now += 2; tap.update(now, 0.02); tap.answer({ kind: 'sea' }, q, v, now); return tap.count('dolphin'); };
  assert.deepEqual([p, p, p, p, p, p, p, p].map(step), [0, 0, 0, 1, 0, 0, 0, 1]);
  assert.deepEqual([far, far, far, far, far].map(step), [0, 0, 0, 0, 0]);
});

test('返事の音は、曲の5つの音（ド・レ・ミ・ソ・ラ）だけ。左から右へ高くなる', () => {
  const five = new Set([0, 2, 4, 7, 9]), heard = [], v = viewAt(1180, 820, 9), tap = T.create((list) => heard.push(...list), () => 0);
  let now = 0;
  for (const kind of ['sky', 'sea', 'ship']) for (let i = 0; i < 8; i++) tap.answer({ kind }, { x: 74 + i * 147, y: 700 }, v, (now += 1));
  for (let i = 0; i < 6; i++) tap.answer({ kind: 'letter', i }, { x: 0, y: 0 }, v, (now += 1));
  const shiny = T.create((list) => heard.push(...list), () => 0, true); // 金の船出
  for (let i = 0; i < S.GOLD_LETTERS.length; i++) shiny.answer({ kind: 'letter', i }, { x: 0, y: 0 }, v, (now += 1));
  assert.deepEqual(heard.filter((q) => q[0] === 'bell').slice(-S.GOLD_LETTERS.length).map((q) => q[2].n), S.GOLD_LETTERS);
  const v2 = Object.assign({ night: true, front: true }, v);
  tap.answer({ kind: 'sky' }, { x: 500, y: 200 }, v2, (now += 1));
  tap.answer({ kind: 'sea' }, { x: 500, y: 700 }, v2, (now += 1));
  for (const kind of Object.keys(T.CAST)) for (let i = 0; i < CASTS[kind]; i++) for (let k = 0; k < 6; k++) tap.answer({ kind, i, x: 400, y: 300, s: 170, top: 100 }, { x: 74 + k * 200, y: 300 }, v, (now += 0.3));
  for (const [voice, after, e] of heard) {
    assert.match(SOUND, new RegExp(`\\n      ${voice}: function`), `音色 ${voice} が無い`);
    assert.ok(after >= 0 && e.g > 0 && e.g <= 1);
    if (e.n !== undefined) assert.ok(five.has(e.n % 12), `${voice} ${e.n}`);
  }
  for (const row of [T.SKY, T.SEA, S.LETTERS, S.GOLD_LETTERS]) for (let i = 1; i < row.length; i++) assert.ok(row[i] > row[i - 1]);
  // 字は、出てくるときと同じ音
  const intro = (gold) => S.build(1180, 820, gold).dawn.filter((e) => e.v === 'bell').map((e) => e.n);
  assert.deepEqual(intro(false), S.LETTERS);
  assert.deepEqual(intro(true), S.GOLD_LETTERS);
});

test('見送りと花火の役は、どれも返事と音がある。続けてたたいても、決まった高さより上へは行かず、しばらくすると止まる', () => {
  assert.deepEqual(Object.keys(CASTS).sort(), Object.keys(T.CAST).sort());
  for (const kind of Object.keys(T.CAST)) for (let i = 0; i < CASTS[kind]; i++) {
    const v = viewAt(1180, 820, 5), heard = [], tap = T.create((list) => heard.push(...list)), hit = { kind, i, x: 400, y: 300, s: 170, top: 100 };
    let now = 10;
    assert.equal(tap.act(kind, i, now).on, false);
    for (let k = 0; k < 80; k++) { // 1秒に20回
      tap.answer(hit, { x: 400, y: 300 }, v, now);
      if (!k) assert.ok(heard.length > 0 && (tap.act(kind, i, now).on || tap.count('leaf') === 1), kind);
      now += 0.05;
      tap.update(now, 0.05);
      assert.ok(tap.act(kind, i, now).y <= T.CAST[kind].leap + 0.02, `${kind}: ${tap.act(kind, i, now).y}`);
      for (const q of Object.keys(T.MAX)) assert.ok(tap.count(q) <= T.MAX[q], `${kind}: ${q}`);
    }
    for (let k = 0; k < 60; k++) { now += 0.05; tap.update(now, 0.05); }
    assert.equal(tap.act(kind, i, now).y, 0);
    for (const q of Object.keys(T.MAX)) assert.equal(tap.count(q), 0, `${kind}: ${q}`);
  }
});

test('石像は、びっくりして、続けて3回さわるとへんな顔になり、ほうっておくといつもの顔に戻る', () => {
  const v = viewAt(1180, 820, 5), tap = T.create(() => {}), face = (now) => tap.act('statue', 0, now).face, poke = (now) => { tap.answer({ kind: 'statue', i: 0 }, { x: 0, y: 0 }, v, now); return face(now + 0.1); };
  assert.equal(face(1), 0);
  assert.deepEqual([poke(1), poke(1.4), poke(1.8), poke(2.2)], [1, 1, 2, 2]);
  assert.equal(face(2.2 + T.BORED + 0.1), 0);
  assert.equal(poke(8), 1, '間があくと、はじめから');
});

test('夜の空をさわっても、紙ふぶきとイルカは出ない。しるしの花火もふえない（形のない小さな火花だけ）', () => {
  const v = Object.assign(viewAt(1180, 820, 5), { night: true, front: true }), tap = T.create(() => {}, () => 0);
  for (let i = 0; i < 10; i++) { tap.answer({ kind: 'sky' }, { x: 100 + i * 100, y: 200 }, v, i); tap.answer({ kind: 'sea' }, { x: 100 + i * 100, y: 780 }, v, i + 0.5); }
  assert.deepEqual([tap.count('sky'), tap.count('dolphin'), tap.count('spark')], [0, 0, T.MAX.spark]);
  D.ORDER.forEach((_, i) => assert.equal(tap.act('mark', i, 20).on, false));
});

test('われた風船の紙と、とばす葉は、石像の顔にとどかない', () => {
  for (const s of [60, 170, 260]) for (let dx = 0.1; dx < 2; dx += 0.05) {
    const p = T.scraps(dx * s, s), reach = p * 1.45;
    assert.ok(p >= 0 && p <= s * 0.42 && (p === 0 || dx * s - reach >= s * 0.2 - 1e-9 || near(p, s * 0.42) && dx * s - reach >= s * 0.2), `${s} ${dx}`);
  }
  assert.ok(D.STATUE.half < 0.2);
});

test('場面が変わると、前の場面の返事は残らない（もう一度見ると、われた風船も戻る）', () => {
  const v = viewAt(1180, 820, 5), tap = T.create(() => {}, () => 0);
  tap.answer({ kind: 'balloon', i: 4, x: 300, y: 200, s: 60 }, { x: 300, y: 200 }, v, 1);
  tap.answer({ kind: 'sea' }, { x: 700, y: 760 }, v, 2);
  tap.answer({ kind: 'ship' }, { x: 0, y: 0 }, v, 3);
  assert.ok(tap.act('balloon', 4, 3).on && tap.count('sea') && tap.ship(3).cheer);
  tap.reset();
  assert.equal(tap.act('balloon', 4, 3).on, false);
  for (const q of Object.keys(T.MAX)) assert.equal(tap.count(q), 0);
  assert.equal(tap.ship(3).cheer, false);
});
