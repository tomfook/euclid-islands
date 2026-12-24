// 「まつりの切り紙」の紙の計算と問題を、数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/fold-levels.js');

const P = (x, y) => ({ x, y });
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const SETS = Array.from({ length: 300 }, (_, i) => L.build(rng(i + 1)));

// 判定とは別のやり方: 細かい点（どの線の上にも乗らない）が紙の上にあるかを数える
const inPoly = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
const K = 6;
function bitmap(polys) {
  const out = [];
  for (let i = 0; i < L.N * K; i++) for (let j = 0; j < L.N * K; j++) {
    const x = (i + 0.5013) / K, y = (j + 0.4979) / K;
    out.push(polys.some((p) => inPoly(p, x, y)) ? 1 : 0);
  }
  return out;
}
// 穴（紙のない所）のかたまりの数
function holes(polys) {
  const m = bitmap(polys), W = L.N * K, seen = new Set();
  let n = 0;
  for (let s = 0; s < m.length; s++) {
    if (m[s] || seen.has(s)) continue;
    n++;
    const st = [s]; seen.add(s);
    while (st.length) {
      const q = st.pop(), i = Math.floor(q / W), j = q % W;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const u = i + a, v = j + b, k = u * W + v; if (u >= 0 && v >= 0 && u < W && v < W && !m[k] && !seen.has(k)) { seen.add(k); st.push(k); } });
    }
  }
  return n;
}
// 紙のかたまりの数
const pieces = (polys) => { const m = bitmap(polys), W = L.N * K, seen = new Set(); let n = 0;
  for (let s = 0; s < m.length; s++) { if (!m[s] || seen.has(s)) continue; n++; const st = [s]; seen.add(s);
    while (st.length) { const q = st.pop(), i = Math.floor(q / W), j = q % W; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const u = i + a, v = j + b, k = u * W + v; if (u >= 0 && v >= 0 && u < W && v < W && m[k] && !seen.has(k)) { seen.add(k); st.push(k); } }); } }
  return n; };

test('切っていない紙を開くと、もとの正方形にもどる（折り目はふちに残らない）', () => {
  for (const s of L.SIDES) assert.equal(L.keyOf(L.unfold(s, L.half(s))), L.keyOf([[P(0, 0), P(8, 0), P(8, 8), P(0, 8)]]));
});

test('同じ切り方でも、折り目の側なら穴は1つ、開く側なら2つ', () => {
  for (const s of L.SIDES) for (const c of L.NOTCH) {
    const crease = L.cutAll(s, [c.map(([u, v]) => L.at(s, u, v))]);
    const edge = L.cutAll(s, [c.map(([u, v]) => L.at(s, 4 - u, v))]);
    assert.equal(holes(L.unfold(s, crease)), 1);
    assert.equal(holes(L.unfold(s, edge)), 2);
    assert.ok(!L.samePaper(L.unfold(s, crease), L.unfold(s, edge)));
  }
});

test('折り目で四角く切ると、折り目をまたぐ向きが2倍の長四角になる', () => {
  for (const s of L.SIDES) {
    const keep = L.cutAll(s, [[[0, 3], [2, 3], [2, 5], [0, 5]].map(([u, v]) => L.at(s, u, v))]);
    const gone = [];
    const m = bitmap(L.unfold(s, keep));
    m.forEach((v, k) => { if (!v) gone.push([Math.floor(k / 48) / K, (k % 48) / K]); });
    const w = Math.max(...gone.map((g) => g[0])) - Math.min(...gone.map((g) => g[0])) + 1 / K;
    const h = Math.max(...gone.map((g) => g[1])) - Math.min(...gone.map((g) => g[1])) + 1 / K;
    assert.deepEqual([Math.round(w), Math.round(h)], L.vertical(s) ? [4, 2] : [2, 4]);
  }
});

test('切れる線: ふちから始める。紙の外・ふちの上・切った線をまたぐ線は切れない', () => {
  const H = L.half('R'); // x 4〜8
  assert.ok(L.canStart(H, P(4, 3)) && L.canStart(H, P(8, 0)) && !L.canStart(H, P(6, 3)) && !L.canStart(H, P(3, 3)));
  assert.ok(L.canExtend(H, [P(4, 2)], P(6, 4)));
  assert.ok(L.canExtend(H, [P(4, 2)], P(8, 2)), 'ふちからふちへ、まっすぐ');
  assert.ok(!L.canExtend(H, [P(4, 2)], P(4, 5)), 'ふちの上は切れない');
  assert.ok(!L.canExtend(H, [P(4, 2)], P(3, 4)), '紙の外');
  assert.ok(!L.canExtend(H, [P(4, 2), P(6, 4)], P(4, 2)), 'はじめの点にはもどれない');
  assert.ok(!L.canExtend(H, [P(4, 2), P(6, 4)], P(5, 3)), '来た線の上をもどれない');
  assert.ok(!L.canExtend(H, [P(4, 2), P(7, 2), P(7, 4), P(5, 4)], P(5, 1)), '切った線をまたげない');
  const K2 = L.split('R', H, [P(4, 2), P(6, 4), P(4, 6)]).keep; // 折り目の側に三角の穴
  assert.ok(!L.canExtend(K2, [P(4, 1)], P(4, 7)), '穴をまたげない');
  assert.ok(!L.canExtend(K2, [P(5, 0)], P(5, 8)), '穴をまたげない');
  assert.ok(L.canExtend(K2, [P(6, 4)], P(8, 4)), '穴の角からは切れる');
  assert.ok(!L.canExtend(K2, [P(6, 0)], P(6, 8)), '穴の角をかすめない');
});

test('切ると、大きさの合計は変わらず、小さいほうが落ちる', () => {
  const r = rng(7);
  for (let n = 0; n < 400; n++) {
    const side = L.SIDES[n % 4];
    let poly = L.half(side);
    for (let c = 0; c < 4; c++) {
      const starts = L.ring(poly);
      const path = [starts[Math.floor(r() * starts.length)]];
      for (let k = 0; k < 40 && !L.finished(poly, path); k++) {
        const b = P(Math.floor(r() * 9), Math.floor(r() * 9));
        if (L.canExtend(poly, path, b)) path.push(b);
      }
      if (!L.finished(poly, path)) continue;
      const { keep, gone } = L.split(side, poly, path);
      const A = (q) => Math.abs(L.area2(q));
      assert.equal(A(keep) + A(gone), A(poly));
      assert.ok(A(gone) > 0 && A(gone) <= A(keep));
      assert.ok(Math.sign(L.area2(keep)) === Math.sign(L.area2(poly)), '向きが変わらない');
      const back = L.split(side, poly, path.slice().reverse());
      if (A(keep) !== A(gone)) assert.equal(L.keyOf(L.unfold(side, back.keep)), L.keyOf(L.unfold(side, keep)), '逆から切っても同じ');
      // 開いた紙は、折り目で折り返しても同じ。細かい点で見ても、ふちの判定と合う
      const open = L.unfold(side, keep);
      assert.ok(L.samePaper(open, open.map((q) => L.flip(L.CREASES[side][0], q))));
      poly = keep;
    }
  }
});

test('ふちの判定は、細かい点で数えた形と合う（同じ紙は同じ、ちがう紙はちがう）', () => {
  const papers = [];
  for (const set of SETS.slice(0, 12)) for (const r of set) if (r.target) papers.push(r.target);
  const keys = papers.map(L.keyOf), maps = papers.map((p) => bitmap(p).join(''));
  for (let i = 0; i < papers.length; i++) for (let j = i + 1; j < papers.length; j++) assert.equal(keys[i] === keys[j], maps[i] === maps[j]);
});

test('どの問題も、遊びの決まりのままで切れる。切る順番を変えても正解になる', () => {
  for (const set of SETS) for (const r of set) {
    if (!r.target) continue;
    for (const cuts of [r.cuts, r.cuts.slice().reverse()]) {
      let poly = L.half(r.side);
      for (const c of cuts) {
        assert.ok(L.canStart(poly, c[0]));
        for (let k = 1; k < c.length; k++) {
          assert.ok(L.canExtend(poly, c.slice(0, k), c[k]), `${r.kind} ${JSON.stringify(c)}`);
          assert.equal(L.finished(poly, c.slice(0, k + 1)), k === c.length - 1);
        }
        poly = L.split(r.side, poly, c).keep;
      }
      assert.ok(L.samePaper(L.unfold(r.side, poly), r.target));
    }
  }
});

test('見本は1まいの紙のまま（ばらばらにならない）で、折り目はどこかに残る', () => {
  for (const set of SETS.slice(0, 60)) for (const r of set) {
    if (!r.target) continue;
    assert.equal(pieces(r.target), 1, r.kind);
    assert.ok(L.creaseLength(r.side, L.cutAll(r.side, r.cuts)) >= 2, r.kind);
  }
});

test('問題の並び: 1問めと2問めは同じ折り方で同じ切り方。折り方は4つとも出て、ほかはとなりとちがう', () => {
  for (const set of SETS) {
    assert.deepEqual(set.map((r) => r.kind), ['free', 'crease', 'edge', 'box', 'picture', 'both', 'corner']);
    assert.equal(set[1].side, set[2].side);
    assert.equal(set[1].pick, set[2].pick);
    for (const i of [1, 3, 4, 5, 6]) assert.notEqual(set[i].side, set[i - 1].side);
    assert.equal(new Set(set.map((r) => r.side)).size, 4);
    assert.ok(L.vertical(set[4].side));
  }
});

test('続けて遊ぶと、同じ場所に同じ切り方は出ない', () => {
  for (let i = 1; i < 100; i++) {
    const r = rng(i), a = L.build(r), b = L.build(r, a);
    for (const k of [1, 3, 4, 5, 6]) assert.notEqual(a[k].pick, b[k].pick);
  }
});

test('穴の数はいつも2つ、とはならない（1つの問題と、2つの問題がどの回にもある）', () => {
  for (const set of SETS.slice(0, 40)) {
    const n = set.filter((r) => r.target).map((r) => holes(r.target));
    assert.equal(n[0], 1); assert.equal(n[1], 2); assert.ok(n.some((x) => x >= 3));
  }
});

// ---- 面2「どこで おる？」 ----

const ALL_SIDES = Object.keys(L.CREASES);
const SETS2 = Array.from({ length: 300 }, (_, i) => L.buildWays(rng(i + 1)));
const symmetric = (polys, c) => L.samePaper(polys, polys.map((p) => L.flip(c, p)));

// 折り方 side で、limit 回までに作れるか（必要な条件を、細かい点で数える）:
// 折り目で折り返して同じ・折った紙の上の穴のかたまりが limit 以下・どの穴も折った紙のふちに届く
function feasible(target, side, limit) {
  if (!L.CREASES[side].every((c) => symmetric(target, c))) return false;
  const W = L.N * K, paper = bitmap([L.half(side)]), m = bitmap(target), seen = new Set();
  let n = 0, reach = true;
  for (let s = 0; s < m.length; s++) {
    if (!paper[s] || m[s] || seen.has(s)) continue;
    n++;
    let edge = false;
    const st = [s]; seen.add(s);
    while (st.length) {
      const q = st.pop(), i = Math.floor(q / W), j = q % W;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const u = i + a, v = j + b, k = u * W + v;
        if (u < 0 || v < 0 || u >= W || v >= W || !paper[k]) { edge = true; continue; }
        if (!m[k] && !seen.has(k)) { seen.add(k); st.push(k); }
      }
    }
    reach = reach && edge;
  }
  return n <= limit && reach;
}

test('どの折り方でも、切らずに開くともとの正方形。切って開いた形は、その折り目で折り返しても同じ', () => {
  const r = rng(3);
  const square = L.keyOf([[P(0, 0), P(8, 0), P(8, 8), P(0, 8)]]);
  for (const side of ALL_SIDES) {
    assert.equal(L.keyOf(L.unfold(side, L.half(side))), square, side);
    for (let n = 0; n < 40; n++) {
      const H = L.half(side), starts = L.ring(H), path = [starts[Math.floor(r() * starts.length)]];
      for (let k = 0; k < 60 && !L.finished(H, path); k++) { const b = P(Math.floor(r() * 9), Math.floor(r() * 9)); if (L.canExtend(H, path, b)) path.push(b); }
      if (!L.finished(H, path)) continue;
      const open = L.unfold(side, L.split(side, H, path).keep);
      for (const c of L.lines(side)) assert.ok(symmetric(open, c), side);
      // 開いた紙の広さは、折った紙 × 重なりの数
      const area = open.reduce((s, p) => s + L.area2(p), 0);
      assert.equal(area, L.area2(L.split(side, H, path).keep) * 2 ** L.CREASES[side].length);
    }
  }
});

test('面2: どの問題も、決まった回数で切れる。切る順番を変えても正解になる', () => {
  for (const set of SETS2) for (const r of set) {
    assert.equal(r.limit, r.cuts.length);
    for (const cuts of [r.cuts, r.cuts.slice().reverse()]) {
      let poly = L.half(r.side);
      for (const c of cuts) {
        assert.ok(L.canStart(poly, c[0]), r.kind);
        for (let k = 1; k < c.length; k++) {
          assert.ok(L.canExtend(poly, c.slice(0, k), c[k]), `${r.kind} ${r.side} ${JSON.stringify(c)} ${k}`);
          assert.equal(L.finished(poly, c.slice(0, k + 1)), k === c.length - 1);
        }
        poly = L.split(r.side, poly, c).keep;
      }
      assert.ok(L.samePaper(L.unfold(r.side, poly), r.target), r.kind);
    }
    assert.equal(pieces(r.target), 1, r.kind);
  }
});

test('面2: 決まった回数で作れる折り方は、どの問題も1つだけ', () => {
  const done = new Set();
  for (const set of SETS2) for (const r of set) {
    const key = r.kind + r.pick + r.side + L.keyOf(r.target);
    if (done.has(key)) continue;
    done.add(key);
    const ok = Object.keys(L.WAYS).filter((w) => feasible(r.target, L.WAYS[w][0], r.limit));
    assert.deepEqual(ok, [r.way], `${r.kind} ${r.pick}`);
  }
  assert.ok(done.size > 30);
});

test('面2: たて・よこ・ななめ・4つ折り・おらない、のどれもが答えになる。切れる回数から折り方は分からない', () => {
  const where = new Set();
  for (const set of SETS2) {
    const ways = set.map((r) => r.way);
    assert.equal(set.length, 6);
    for (const w of ['V', 'H', 'Q', 'N']) assert.ok(ways.includes(w));
    assert.ok(ways.includes('A') || ways.includes('Z'));
    where.add(ways.indexOf('N'));
    // 2回切れる問題に、折る答えも、折らない答えもある
    const two = set.filter((r) => r.limit === 2).map((r) => r.way);
    assert.ok(two.includes('N') && two.some((w) => w === 'V' || w === 'H') && two.includes('Q'));
  }
  assert.ok(where.size === 3, '「おらない」の問題は、出る場所が変わる');
  for (const w of Object.keys(L.WAYS)) for (const side of L.WAYS[w]) assert.ok(SETS2.some((s) => s.some((r) => r.sides[w] === side)), side);
});

test('面2: 続けて遊ぶと、同じ種類の問題に同じ絵は出ない', () => {
  for (let i = 1; i < 100; i++) {
    const r = rng(i), a = L.buildWays(r), b = L.buildWays(r, a);
    for (const x of a) assert.notEqual(x.pick, b.find((y) => y.kind === x.kind).pick);
  }
});

test('面2: 4つ折りの2問で、同じ切り方は出ない。どの絵も出る', () => {
  const seen = {};
  const form = (r, c) => r.cuts[c].map((p) => Math.abs(p.x - 4) + ',' + Math.abs(p.y - 4)).join(' ');
  for (const set of SETS2) {
    const a = set.find((r) => r.kind === 'four'), b = set.find((r) => r.kind === 'four2');
    assert.ok(b.cuts.every((_, c) => form(b, c) !== form(a, 0)));
    for (const r of set) (seen[r.kind] = seen[r.kind] || new Set()).add(r.pick);
  }
  for (const [k, n] of [['one', 3], ['two', 3], ['diagonal', 4], ['four', 4], ['four2', 4], ['none', 4]]) assert.equal(seen[k].size, n, k);
});

test('面3: 6まい。折り方は面2の6つと8つ折り。どの折り方の紙も、ふちから切りはじめられる', () => {
  const seen = new Set();
  for (let i = 1; i < 60; i++) {
    const set = L.buildFree(rng(i));
    assert.equal(set.length, 6);
    for (const r of set) {
      assert.equal(r.target, null);
      assert.deepEqual(Object.keys(r.sides).sort(), ['A', 'E', 'H', 'N', 'Q', 'V', 'Z']);
      Object.values(r.sides).forEach((s) => seen.add(s));
    }
  }
  assert.deepEqual([...seen].sort(), ALL_SIDES.slice().sort());
  for (const side of ['E1', 'E2']) assert.equal(L.area2(L.half(side)), 16); // 紙（128）の8分の1
});
