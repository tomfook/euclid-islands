// 「大きな帆」の切り方・問題・判定を、数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/pythagoras-levels.js');

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const SEEDS = Array.from({ length: 600 }, (_, i) => rng(i + 1));
const rot = (q, pv, a) => { const dx = q[0] - pv[0], dy = q[1] - pv[1]; return [pv[0] + dx * Math.cos(a) - dy * Math.sin(a), pv[1] + dx * Math.sin(a) + dy * Math.cos(a)]; };
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9;
const area = (poly) => Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const ALL_PAIRS = L.FACE1_GROUPS.flat().concat(L.FACE2_GROUPS.flat().map(([c, a]) => [a, Math.round(Math.sqrt(c * c - a * a))])).concat([[3, 4], [4, 3], [6, 8], [8, 6]]);

test('切ったかけらの広さを合わせると、2まいの布の広さ', () => {
  for (const [a, b] of ALL_PAIRS) {
    for (let p = 1; p < a + b; p++) {
      const sum = L.pieces(a, b, p).reduce((s, pc) => s + area(pc.poly), 0);
      assert.ok(Math.abs(sum - (a * a + b * b)) < 1e-9, `${a}・${b} を ${p} で切る`);
    }
  }
});

test('回したかけらの先の高さは tips のとおり。そろうのは p = b のときだけ', () => {
  for (const [a, b] of ALL_PAIRS) {
    for (let p = 1; p < a + b; p++) {
      const [, left, right] = L.pieces(a, b, p);
      const lt = rot([p, 0], left.pivot, left.turn), rt = rot([p, 0], right.pivot, right.turn);
      const t = L.tips(a, b, p);
      assert.ok(near(lt, [a, t.left]) && near(rt, [a, t.right]), `${a}・${b} を ${p} で切る`);
      assert.equal(t.left === t.right, p === b);
    }
  }
});

test('p = b で切って回すと、かけらの角が正方形の4つの角にそろう', () => {
  for (const [a, b] of ALL_PAIRS) {
    const sq = L.square(a, b);
    const [mid, left, right] = L.pieces(a, b, b);
    const pts = mid.poly.concat(left.poly.map((q) => rot(q, left.pivot, left.turn)), right.poly.map((q) => rot(q, right.pivot, right.turn)));
    // 正方形の角は、どれかのかけらの角
    for (const c of sq) assert.ok(pts.some((q) => near(q, c)), `${a}・${b} の角 ${c}`);
    // かけらの角は、どれも正方形の中かふち（はみ出さない）
    const side = Math.hypot(a, b);
    assert.ok(Math.abs(Math.hypot(sq[1][0] - sq[0][0], sq[1][1] - sq[0][1]) - side) < 1e-9);
    const inside = (q) => sq.every((p, i) => { const r = sq[(i + 1) % 4]; return (r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0]) >= -1e-9; });
    for (const q of pts) assert.ok(inside(q), `${a}・${b} の ${q}`);
  }
});

test('面1: 4問は、組ごとに1つずつ。正解は「左はしから右の布の1辺ぶん」の1点だけ', () => {
  const seen = new Set(), firsts = new Set(), answers = new Set();
  for (const r of SEEDS) {
    const set = L.buildFace1(r);
    assert.equal(set.length, 4);
    L.FACE1_GROUPS.forEach((g) => assert.equal(set.filter((q) => g.some(([a, b]) => a === q.a && b === q.b)).length, 1));
    set.forEach((q) => {
      seen.add(q.a + '・' + q.b);
      const ok = L.face1Points(q).filter((p) => L.face1Ok(q, p));
      assert.deepEqual(ok, [q.b]);
      answers.add(q.b);
      // 外れの点で回しても、先が face1Height に収まる
      for (const p of L.face1Points(q)) { const t = L.tips(q.a, q.b, p); assert.ok(Math.max(t.left, t.right) <= L.face1Height(q)); }
    });
    firsts.add(set[0].a + '・' + set[0].b);
  }
  assert.equal(seen.size, 8, 'どの組の布も出る');
  assert.ok(firsts.size >= 6, '1問めが毎回同じではない');
  assert.ok(answers.size >= 4, '正解の場所がいろいろ');
});

test('面2: 選ぶ布は4まいで、答えと「1辺の差」の布が入る。ぴったりは答えだけ', () => {
  for (const r of SEEDS) {
    const set = L.buildFace2(r);
    assert.equal(set.length, L.FACE2_GROUPS.flat().length);
    for (const q of set) {
      assert.equal(q.a * q.a + q.b * q.b, q.c * q.c);
      assert.equal(new Set(q.options).size, 4);
      assert.deepEqual(q.options.slice().sort((x, y) => x - y), q.options, '小さい順');
      assert.ok(q.options.includes(q.b) && q.options.includes(q.c - q.a));
      assert.equal(L.face2Fit(q, q.c - q.a), -1, '差の布は足りない');
      assert.deepEqual(q.options.filter((n) => L.face2Fit(q, n) === 0), [q.b]);
      assert.ok(Math.max(...q.options) <= q.b + 2);
      assert.ok(Math.min(...q.options) >= 1);
    }
  }
});

test('面2: 帆が5の2問、帆が10の2問、帆が13の1問の順。組の中の順番は変わる', () => {
  const orders = new Set();
  for (const r of SEEDS) {
    const set = L.buildFace2(r);
    assert.deepEqual(set.map((q) => q.c), [5, 5, 10, 10, 13]);
    assert.deepEqual(set.slice(0, 2).map((q) => q.a).sort(), [3, 4]);
    assert.deepEqual(set.slice(2, 4).map((q) => q.a).sort(), [6, 8]);
    assert.deepEqual(set[4], { c: 13, a: 12, b: 5, diff: 1, options: [1, 4, 5, 6] });
    orders.add(set.map((q) => q.a).join());
  }
  assert.equal(orders.size, 4);
});

test('面2: 答えが並びの何番めかが、かたよらない（布を決めてある、さいごの問題は除く）', () => {
  const count = [0, 0, 0, 0];
  let n = 0;
  for (const r of SEEDS) for (const q of L.buildFace2(r).slice(0, 4)) { count[q.options.indexOf(q.b)]++; n++; }
  assert.equal(count[0], 0, 'いちばん小さいのは、いつも差の布');
  for (let i = 1; i < 4; i++) assert.ok(count[i] / n > 0.1, `${i + 1}番め: ${count[i]} / ${n}`);
  for (let i = 1; i < 4; i++) assert.ok(count[i] / n < 0.48, `${i + 1}番め: ${count[i]} / ${n}`);
});

test('面3: 止まり場所のうち、布がぴったりなのは直角の1か所だけ', () => {
  for (const [a, b] of [[3, 4], [4, 3], [6, 8], [8, 6]]) {
    const s = L.snaps(a, b);
    const ok = s.filter((q) => L.face3Fit({ a, b }, q.c) === 0);
    assert.equal(ok.length, 1);
    assert.ok(Math.abs(ok[0].th - Math.PI / 2) < 1e-9);
    // 角が小さいほど布があまり、大きいほど足りない
    s.forEach((q) => assert.equal(L.face3Fit({ a, b }, q.c), q.th < Math.PI / 2 - 1e-9 ? 1 : q.th > Math.PI / 2 + 1e-9 ? -1 : 0));
  }
});

test('面3: 1問めだけ平ら。傾いた問題では、ほばしらをたてにしても合わず、あまる問題と足りない問題が両方ある', () => {
  for (const r of SEEDS) {
    const set = L.buildFace3(r);
    assert.equal(set.length, 4);
    assert.equal(set[0].beta, 0);
    const ans = (q) => Math.round(Math.hypot(q.a, q.b));
    assert.equal(L.verticalSnap(set[0]).c, ans(set[0]));
    for (const q of set.slice(1)) {
      assert.notEqual(q.beta, 0);
      assert.notEqual(L.verticalSnap(q).c, ans(q), `傾き ${q.beta} 度`);
    }
    const fits = [1, 2].map((i) => L.face3Fit(set[i], L.verticalSnap(set[i]).c)).sort();
    assert.deepEqual(fits, [-1, 1]);
    for (const q of set) {
      assert.notEqual(q.c0, ans(q), 'はじめは答えの場所ではない');
      assert.ok(L.snaps(q.a, q.b).some((s) => s.c === q.c0));
    }
    assert.deepEqual([set[3].a, set[3].b].sort((x, y) => x - y), [6, 8]);
  }
});

test('面3の形: 帆のわくの1辺はロープの長さ。3つの正方形は三角の外がわ', () => {
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1];
  for (const beta of [0, 25, -30]) {
    for (const [a, b] of [[3, 4], [4, 3], [6, 8]]) {
      for (const s of L.snaps(a, b)) {
        const f = L.rig({ a, b, beta }, s.th);
        assert.ok(Math.abs(f.c - s.c) < 1e-9);
        assert.equal(f.base.n, a); assert.equal(f.mast.n, b); assert.ok(Math.abs(f.sail.n - s.c) < 1e-9);
        assert.ok(dot(f.base.e2, f.M) < 0, '甲板の布は、ほばしらと反対がわ');
        assert.ok(dot(f.mast.e2, f.E) < 0, 'ほばしらの布は、甲板の棒の先と反対がわ');
        assert.ok(dot(f.sail.e2, [(f.E[0] + f.M[0]) / 2, (f.E[1] + f.M[1]) / 2]) > 0, '帆は、ちょうつがいと反対がわ');
        for (const sq of [f.base, f.mast, f.sail]) {
          const c = L.corners(sq);
          assert.ok(Math.abs(Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) - sq.n) < 1e-9);
          assert.ok(Math.abs(dot(sq.e1, sq.e2)) < 1e-9, '直角の4つの角');
        }
      }
    }
  }
});

test('説明は1行か2行で、答えを書かない', () => {
  const texts = [];
  for (const face of [0, 1, 2]) {
    for (const phase of ['pick', 'move']) texts.push(L.hintText({ face, phase }));
    for (const fit of [-1, 0, 1]) for (const first of [true, false]) texts.push(L.hintText({ face, phase: 'result', fit, first }));
  }
  for (const t of texts) {
    assert.ok(t.length >= 1 && t.length <= 2);
    assert.doesNotMatch(t.join(''), /まっすぐ|たてに|かど|ちょっかく|直角|おなじ ながさ|はば|みぎの ぬの|ひだりの ぬの|かず|たす|ひく/);
  }
  // 選ぶ前の説明は、問題によって変わらない（答えの手がかりにならない）
  assert.deepEqual(L.hintText({ face: 0, phase: 'pick', fit: 1 }), L.hintText({ face: 0, phase: 'pick' }));
});
