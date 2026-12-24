// 「流木の三角」の判定と面データが、山場を起こし、誤った理解を招かないかを数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const geo = require('../js/geometry.js');
const T = require('../js/triangle-levels.js');

const allRounds = () => T.DEFS.flatMap((def) => T.build(def, () => 0.3));

test('判定: 引き継ぎ書の山場の組（3・4・9 は届かない、3・4・7 はぺちゃんこ）', () => {
  assert.deepEqual(T.classify(9, 3, 4), { kind: 'short', gap: 2 });
  assert.deepEqual(T.classify(8, 3, 4), { kind: 'short', gap: 1 });
  assert.equal(T.classify(7, 3, 4).kind, 'flat');
  assert.equal(T.classify(6, 3, 4).kind, 'tri');
  assert.equal(T.classify(5, 4, 3).kind, 'tri');
  assert.deepEqual(T.classify(3, 2, 6), { kind: 'long', gap: 1 });
  assert.equal(T.classify(2, 5, 7).kind, 'flat');
  assert.equal(T.makesTriangle(7, 3, 4), false, 'ぺちゃんこは三角形ではない');
});

test('判定: どの置き方でも「いちばん長い1本 < 残り2本の和」と同じ結果になる', () => {
  for (let base = 1; base <= 9; base++) {
    for (let a1 = 1; a1 <= 9; a1++) {
      for (let a2 = 1; a2 <= 9; a2++) {
        const c = T.classify(base, a1, a2);
        const cmp = T.compare([base, a1, a2]);
        const expect = cmp.diff > 0 ? 'tri' : cmp.diff === 0 ? 'flat' : 'no';
        const got = c.kind === 'short' || c.kind === 'long' ? 'no' : c.kind;
        assert.equal(got, expect, `${base}-${a1}-${a2}`);
        if (got === 'no') assert.equal(c.gap, -cmp.diff, `すきま ${base}-${a1}-${a2}`);
      }
    }
  }
});

test('面1: 腕は3と4のまま、土台だけが変わり、すきまが 2 → 1 → 0（ぺちゃんこ）と縮む', () => {
  const r = T.build(T.DEFS[0]);
  for (const x of r) assert.deepEqual([...x.arms].sort(), [3, 4]);
  const seq = r.map((x) => x.kind + (x.gap ? x.gap : ''));
  assert.deepEqual(seq, ['tri', 'short2', 'short1', 'flat', 'tri']);
  // 最初の組は三角形（組み方を覚える）
  assert.equal(r[0].kind, 'tri');
});

test('面2: 届かない・はみだす・ぺちゃんこ・三角形がそろい、同じ長さの棒が、できる組とできない組の両方に出る', () => {
  const r = T.build(T.DEFS[1], () => 0.5);
  const kinds = new Set(r.map((x) => x.kind));
  for (const k of ['tri', 'flat', 'short', 'long']) assert.ok(kinds.has(k), k);
  const inTri = new Set(r.filter((x) => x.triangle).flatMap((x) => [x.base, ...x.arms]));
  const inNot = new Set(r.filter((x) => !x.triangle).flatMap((x) => [x.base, ...x.arms]));
  const both = [...inTri].filter((n) => inNot.has(n));
  assert.ok(both.length >= 3, `両方に出る長さ: ${both}`);
  // 土台が、いちばん長い棒ではない組がある（できないのは土台が長いときだけ、に読ませない）
  assert.ok(r.some((x) => x.base < Math.max(...x.arms) && !x.triangle));
  assert.ok(r.some((x) => x.base < Math.max(...x.arms) && x.triangle));
});

test('ぺちゃんこは2つ以上の組で起き、和が同じ数ばかりではない（7 だけが特別に見えない）', () => {
  const flats = allRounds().filter((x) => x.kind === 'flat');
  assert.ok(flats.length >= 2);
  assert.ok(new Set(flats.map((x) => x.base)).size >= 2);
});

test('三角形になる組は、土台の上の高さが1.5目もり以上（ぺちゃんこと見分けられる）', () => {
  for (const x of allRounds().filter((r) => r.triangle)) {
    assert.ok(T.height(x.base, x.arms[0], x.arms[1]) >= 1.5, `${x.base}-${x.arms}`);
  }
});

test('面2の順番は遊ぶたびに変わり、面1は変わらない', () => {
  const key = (r) => r.map((x) => x.base + ':' + x.arms.join(',')).join(' ');
  const seeds = [0.01, 0.37, 0.73, 0.99];
  const orders = new Set(seeds.map((s) => { let k = s; return key(T.build(T.DEFS[1], () => { k = (k * 9301 + 0.49297) % 1; return k; })); }));
  assert.ok(orders.size >= 2);
  assert.equal(key(T.build(T.DEFS[0], () => 0.1)), key(T.build(T.DEFS[0], () => 0.9)));
});

// 島の上のあちこち（土台の左はしから遠い所・近い所）を指でたどる
function targets(A) {
  const out = [];
  for (let r = 0; r <= 16; r += 0.25) {
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * Math.PI * 2;
      out.push({ x: A.x + Math.cos(a) * r, y: A.y + Math.sin(a) * r });
    }
  }
  return out;
}

test('鎖: 棒の長さはいつも変わらない。届く範囲なら、先は指の場所そのもの', () => {
  for (const x of allRounds()) {
    const [a1, a2] = x.arms;
    let prev = null;
    for (const t of targets(x.A)) {
      const s = T.reach(x.A, a1, a2, t, prev);
      assert.ok(Math.abs(geo.dist(x.A, s.elbow) - a1) < 1e-9);
      assert.ok(Math.abs(geo.dist(s.elbow, s.end) - a2) < 1e-9);
      const d = geo.dist(x.A, t);
      if (d > Math.abs(a1 - a2) + 1e-6 && d < a1 + a2 - 1e-6) assert.ok(geo.dist(s.end, t) < 1e-9);
      prev = s.elbow;
    }
  }
});

test('鎖: 届かない組では、指をどこへ動かしても、先と右はしのあいだに、すきまの目もりより近づかない', () => {
  for (const x of allRounds().filter((r) => r.kind === 'short' || r.kind === 'long')) {
    let closest = Infinity;
    for (const t of targets(x.A)) closest = Math.min(closest, geo.dist(T.reach(x.A, x.arms[0], x.arms[1], t, null).end, x.B));
    assert.ok(closest >= x.gap - 1e-9, `${x.base}-${x.arms}: ${closest}`);
    // いちばん近づけた形（右はしへ向けて引いたとき）のすきまは、ちょうど gap
    const best = T.bestTry(x.A, x.B, x.arms[0], x.arms[1], null);
    assert.ok(Math.abs(geo.dist(best.end, x.B) - x.gap) < 1e-9);
    assert.equal(T.close(x.A, x.B, x.base, x.arms[0], x.arms[1], null), null, '届かない組には、つなぐ形が無い');
  }
});

test('つないだ形: 三角形は高さがあり、ぺちゃんこは3本とも土台の線の上', () => {
  for (const x of allRounds().filter((r) => r.kind === 'tri' || r.kind === 'flat')) {
    const s = T.close(x.A, x.B, x.base, x.arms[0], x.arms[1], null);
    assert.ok(Math.abs(geo.dist(x.A, s.elbow) - x.arms[0]) < 1e-9);
    assert.ok(Math.abs(geo.dist(s.elbow, x.B) - x.arms[1]) < 1e-9);
    if (x.kind === 'flat') assert.ok(Math.abs(s.elbow.y) < 1e-12 && s.flat);
    else assert.ok(Math.abs(Math.abs(s.elbow.y) - T.height(x.base, x.arms[0], x.arms[1])) < 1e-9);
  }
  // 折り返したぺちゃんこ（2・5・7）も、長さから直接置ける
  const s = T.close({ x: -1, y: 0 }, { x: 1, y: 0 }, 2, 5, 7, null);
  assert.ok(s.flat && Math.abs(geo.dist({ x: -1, y: 0 }, s.elbow) - 5) < 1e-12 && Math.abs(geo.dist(s.elbow, { x: 1, y: 0 }) - 7) < 1e-12);
});

test('つなぎかえ: どの棒を土台にしても、三角形になるか・ぺちゃんこか・すきまの目もりは変わらない', () => {
  for (const x of allRounds()) {
    const lens = [x.base, ...x.arms];
    let ids = [0, 1, 2];
    const seen = new Set();
    const first = T.arrange(lens, ids);
    for (let k = 0; k < 3; k++) {
      ids = T.nextIds(lens, ids);
      const a = T.arrange(lens, ids);
      seen.add(ids[0]);
      const cat = (r) => (r.kind === 'short' || r.kind === 'long' ? 'no' : r.kind);
      assert.equal(cat(a), cat(first), `${lens}: 土台 ${a.base}`);
      assert.equal(a.gap, first.gap);
      assert.equal(a.triangle, first.triangle);
      assert.ok(a.arms[0] <= a.arms[1], '最初の腕が短いほう');
      // つないだ形も、届かない組のいちばん近い形も、どのつなぎ方でも作れる
      if (a.kind === 'tri' || a.kind === 'flat') assert.ok(T.close(a.A, a.B, a.base, a.arms[0], a.arms[1], null));
      else assert.ok(Math.abs(geo.dist(T.bestTry(a.A, a.B, a.arms[0], a.arms[1], null).end, a.B) - a.gap) < 1e-9);
    }
    assert.equal(seen.size, 3, '3回のつなぎかえで、3本とも土台になる');
  }
});

test('面3: 届かない・はみだす・ぺちゃんこ・三角形がそろい、順番は遊ぶたびに変わる。面1・面2とちがう組', () => {
  const r = T.build(T.DEFS[2], () => 0.5);
  assert.equal(r.length, 6);
  const kinds = new Set(r.map((x) => x.kind));
  for (const k of ['tri', 'flat', 'short', 'long']) assert.ok(kinds.has(k), k);
  const key = (x) => [x.base, ...x.arms].sort((a, b) => a - b).join();
  const earlier = new Set([...T.build(T.DEFS[0]), ...T.build(T.DEFS[1], () => 0.5)].map(key));
  for (const x of r) assert.ok(!earlier.has(key(x)), key(x));
  const order = (q) => q.map((x) => x.base + ':' + x.arms.join(',')).join(' ');
  const orders = new Set([0.01, 0.37, 0.73, 0.99].map((s) => { let k = s; return order(T.build(T.DEFS[2], () => { k = (k * 9301 + 0.49297) % 1; return k; })); }));
  assert.ok(orders.size >= 2);
});

test('つなぎかえが出るのは面1だけ。数字を出さないのは面3だけ', () => {
  assert.deepEqual(T.DEFS.map((d) => d.rearrange), [true, false, false]);
  assert.deepEqual(T.DEFS.map((d) => d.numbers), [true, true, false]);
});
