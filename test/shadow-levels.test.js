// 「夕日のトーテム」の面1の問題と影の計算が、誤った理解を招かない配置かを数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/shadow-levels.js');

// 出てくるすべての回（4問の組）。日の高さは、問題ごとにどれでも出る
const make = (H, r) => ({ h: L.STICK, H, s: L.STICK * r, D: L.shadowOf(H, L.STICK, L.STICK * r) });
const ROUNDS = L.LINEUPS.map((set) => set.map((H, i) => L.SLOPES[i].map((r) => make(H, r))));
const each = (f) => ROUNDS.flat(2).forEach((q) => f(q, `影${q.s} トーテム${q.H}`));
const near = (a, b) => Math.abs(a - b) < 1e-9;
const seeded = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// 偽の決まり。段の数を、こう決めてしまうかもしれない
const FALSE_RULES = {
  影と同じ高さ: (q) => q.D,
  影の半分: (q) => q.D / 2,
  影の2倍: (q) => q.D * 2,
  差が同じ: (q) => q.D - (q.s - q.h),
};

test('4問。棒はいつも1段。答えは2段から5段で、1問めは3段か4段', () => {
  assert.equal(L.STICK, 1);
  for (const set of L.LINEUPS) {
    assert.equal(set.length, 4);
    set.forEach((H) => assert.ok(Number.isInteger(H) && H >= 2 && H <= 5, `${set}`));
    assert.ok(set[0] === 3 || set[0] === 4, `${set}`);
  }
});

test('答えは毎回ちがう。1回に3とおり以上出て、同じ数は続かない。どの段の数も、同じくらい答えになる', () => {
  assert.ok(L.LINEUPS.length >= 30, `${L.LINEUPS.length}とおり`);
  for (const set of L.LINEUPS) {
    assert.ok(new Set(set).size >= 3);
    set.forEach((H, i) => assert.ok(!i || H !== set[i - 1]));
  }
  const all = L.LINEUPS.flat();
  for (let H = 2; H <= 5; H++) assert.ok(all.filter((v) => v === H).length / all.length > 0.15, `${H}段`);
  // 同じ順番の問題の答えが、いつも同じにならない（1問めは2とおり、ほかは3とおり以上）
  for (let i = 0; i < 4; i++) assert.ok(new Set(L.LINEUPS.map((set) => set[i])).size >= (i ? 3 : 2), `${i + 1}問め`);
});

test('日は、問題が進むたびに低くなる（どの組み合わせが出ても）。45度の前と後の両方がある', () => {
  let last = L.DAWN;
  L.SLOPES.forEach((list) => {
    assert.ok(Math.min(...list) > last + 0.2, L.SLOPES.join(' / '));
    last = Math.max(...list);
  });
  assert.ok(Math.max(...L.SLOPES[0]) < 1 && Math.min(...L.SLOPES[3]) > 1);
});

test('偽の決まりで当たる問題は、どの回でも、決まり1つにつき1問まで', () => {
  for (const [rule, f] of Object.entries(FALSE_RULES)) {
    for (const round of ROUNDS) assert.ok(round.filter((t) => t.some((q) => near(f(q), q.H))).length <= 1, `「${rule}」`);
  }
});

test('「くぼみが遠いほど高い」では決まらない。どの回にも、そうならない2問がある', () => {
  // 遠いのに低い（遠さが同じくらいで、低い場合も）か、同じ高さで遠さがちがう。日の高さの、すべての組み合わせで確かめる
  const combos = (round) => round.reduce((acc, t) => acc.flatMap((a) => t.map((q) => a.concat(q))), [[]]);
  for (const round of ROUNDS) {
    for (const qs of combos(round)) {
      assert.ok(qs.some((a) => qs.some((b) => a.D >= b.D && (a.H < b.H || (a.H === b.H && a.D > b.D + 0.5)))), qs.map((q) => `${q.H}段/${q.D.toFixed(2)}`).join(' '));
    }
  }
});

test('1段ちがうと、影の先がくぼみから半段分より大きくずれる。答えは、つめる数のはしではない', () => {
  each((q, name) => {
    for (let n = 1; n <= L.MAX; n++) {
      const off = Math.abs(L.shadowOf(n, q.h, q.s) - q.D);
      assert.equal(L.reaches(q, n), near(off, 0), name);
      if (!L.reaches(q, n)) assert.ok(off > 0.5, `${name} ${n}段: ずれ${off}`);
    }
    assert.ok(q.H > q.h && q.H < L.MAX, name);
    assert.ok(q.D <= L.FAR + 1e-9, name);
  });
});

test('棒の影の先がくぼみの先に合っていて、くぼみ・棒の先・トーテムの先が一直線。棒はトーテムにぶつからない', () => {
  each((q, name) => {
    const x = L.stickFor(q);
    assert.ok(x >= L.CLEAR && x > L.HALF + 0.5, `${name}（${x}）`);
    // くぼみの先 (D, 0) と棒の先 (x, h) を結ぶ線が、トーテムの所 (0, y) を通る高さ
    assert.ok(near((q.h / (q.D - x)) * q.D, q.H), name);
  });
});

test('いちばん遠くへ影がのびるのは、とがった先。肩の影は、先の影からはみ出さない', () => {
  each((q, name) => assert.ok(L.HALF + L.shadowOf(q.H - L.PEAK, q.h, q.s) < q.D, name));
});

test('たき火の影は、立つ場所で長さが変わる（太陽の影は変わらない）', () => {
  assert.ok(L.fireShadow(1, 4, 3) > L.fireShadow(1, 2, 3) * 1.9);
  // 火・頭・影の先が一直線
  const [h, x, fire] = [1, 4, 3];
  const tip = x + L.fireShadow(h, x, fire);
  assert.ok(near(fire * (1 - x / tip), h));
});

test('組み立て: 1回の夕方は、ずっと同じ向き。向きと問題は遊ぶたびに変わる。はじめの数は答えから2つ以上はなれている', () => {
  const sides = new Set();
  const rounds = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const lv = L.build(seeded(seed));
    assert.equal(lv.questions.length, 4);
    rounds.add(lv.questions.map((q) => `${q.H}/${q.s}`).join());
    assert.ok(L.LINEUPS.some((set) => set.every((H, i) => H === lv.questions[i].H)) && lv.questions.every((q) => q.h === L.STICK));
    assert.equal(new Set(lv.questions.map((q) => q.flip)).size, 1);
    sides.add(lv.questions[0].flip);
    lv.questions.forEach((q, i) => {
      assert.ok(L.SLOPES[i].some((r) => near(q.s, q.h * r)) && near(q.D, L.shadowOf(q.H, q.h, q.s)));
      assert.ok(Number.isInteger(q.start) && q.start >= 1 && q.start < L.MAX && Math.abs(q.start - q.H) >= 2);
      assert.equal(q.stick, q.D - q.s);
    });
  }
  assert.equal(sides.size, 2);
  assert.ok(rounds.size > 60, `${rounds.size}とおり`);
});

test('組み立て: どの乱数でも例外にならない（0 と、1 のすぐ手前）', () => {
  for (const r of [0, 1 - 1e-12]) assert.equal(L.build(() => r).questions.length, 4);
});
