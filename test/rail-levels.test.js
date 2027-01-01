// 「合わせ鏡と 三つ子の竜」の問題・判定・置き場所を数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/rail-levels.js');

const RAD = Math.PI / 180;
// 画面の大きさと、説明のふだの下のはし（js/hint-plate.js の bottom と同じ計算）
const SIZES = [[1280, 800], [1024, 768], [1180, 820], [820, 1180], [768, 1024], [390, 844], [844, 390]];
const hintBottom = (w, h) => { const fs = Math.max(14, Math.min(22, Math.min(w, h) * 0.03)); return 42 + fs * 1.45 * 2 + fs * 0.7 + 8; };
const layout = (w, h, step) => L.layout(w, h, hintBottom(w, h), step);

function seeded(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const RUNS = 2000;
const games = [];
for (let i = 0; i < RUNS; i++) { const r = seeded(i + 1); games.push([0, 1, 2].map((f) => L.build(f, r))); }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// 角が angs の三角を、画面の中に、竜が近づきすぎない大きさで置けるか（向きと大きさを変えてさがす）
function poseFor(g, angs) {
  const [A, B] = angs.map((a) => a * RAD);
  const c = 1, b = Math.sin(B) / Math.sin(A + B); // 辺AB = 1、辺AC = b
  const base = [{ x: 0, y: 0 }, { x: c, y: 0 }, { x: b * Math.cos(A), y: b * Math.sin(A) }];
  const short = Math.min(dist(base[0], base[1]), dist(base[1], base[2]), dist(base[2], base[0]));
  const size = (g.R * L.APART * 1.02) / short;
  const lo = L.room(g, { x: -1e9, y: -1e9 }), hi = L.room(g, { x: 1e9, y: 1e9 });
  for (let t = 0; t < 360; t += 2) {
    const p = base.map((q) => ({ x: (q.x * Math.cos(t * RAD) - q.y * Math.sin(t * RAD)) * size, y: (q.x * Math.sin(t * RAD) + q.y * Math.cos(t * RAD)) * size }));
    const x0 = Math.min(...p.map((q) => q.x)), x1 = Math.max(...p.map((q) => q.x)), y0 = Math.min(...p.map((q) => q.y)), y1 = Math.max(...p.map((q) => q.y));
    if (x1 - x0 <= hi.x - lo.x && y1 - y0 <= hi.y - lo.y) return p.map((q) => ({ x: q.x - x0 + lo.x, y: q.y - y0 + lo.y }));
  }
  return null;
}

test('まっすぐになる組の表は、15度きざみの全部の組', () => {
  const all = [];
  for (const a of L.SLICES) for (const b of L.SLICES) for (const c of L.SLICES) if (a <= b && b <= c && a + b + c === 180) all.push(L.key([a, b, c]));
  assert.deepEqual(L.TRIPLES.map(L.key).sort(), all.sort());
});

test('口の開きは、どんな三角でも、合わせて180度', () => {
  const r = seeded(3);
  for (let i = 0; i < 500; i++) {
    const v = [0, 1, 2].map(() => ({ x: r() * 1000, y: r() * 700 }));
    assert.ok(Math.abs(L.sum(L.mouths(v).map((m) => m.ang)) - 180) < 1e-6);
  }
});

test('合わせて180度をこえる3切れは、おまけ（TOL）を入れても、3びきとも食べることはない', () => {
  assert.ok(3 * L.TOL < 15, 'おまけ3つ分は、スイカの1きざみより小さい');
  for (const a of L.SLICES) for (const b of L.SLICES) for (const c of L.SLICES) {
    if (a + b + c > 180) assert.ok(a + b + c - 3 * L.TOL > 180, `${a},${b},${c}`);
  }
});

test('どの組も、どの画面でも、3びきとも食べられる置き方がある', () => {
  for (const [w, h] of SIZES) {
    for (const step of games[0].flat().filter((s) => s.need === 3)) {
      const g = layout(w, h, step);
      for (const t of L.TRIPLES) {
        const v = poseFor(g, t);
        assert.ok(v, `${w}x${h} ${step.kind}: ${t} の三角が置けない`);
        assert.ok(L.margin(v, t) > -0.01, `${w}x${h} ${t}`);
      }
    }
  }
});

test('面の形: 面1は3問、面2は2問、面3は1問。1切れから始まり、だんだん増える', () => {
  for (const g of games) {
    assert.deepEqual(g.map((f) => f.map((s) => s.kind)), [['one', 'given', 'third'], ['choose', 'feast'], ['feast']]);
    assert.deepEqual(g.map((f) => f.map((s) => s.stock.length)), [[1, 3, 6], [5, 6], [9]]);
    for (const s of g.flat()) assert.ok(s.stock.every((a) => L.SLICES.includes(a)));
  }
});

test('1-1 と 1-2 は、竜を動かさないと食べられない', () => {
  for (const [w, h] of SIZES) {
    for (const g of games.slice(0, 200)) {
      for (const s of g[0].slice(0, 2)) {
        const lay = layout(w, h, s);
        assert.ok(L.margin(lay.home, s.fix.map((i) => (i === null ? null : s.stock[i]))) < -L.TOL - 2, `${w}x${h} ${s.kind} ${s.stock}`);
      }
    }
  }
});

test('1-3 は、答えが1つ。小さすぎるのも大きすぎるのもあり、答えの大きさの順番はかたよらない', () => {
  const rank = [0, 0, 0, 0], ans = {};
  for (const g of games) {
    const s = g[0][2], a = s.stock[0] + s.stock[1], c = s.stock.slice(2);
    assert.equal(new Set(c).size, 4);
    const sums = c.map((x) => a + x);
    assert.equal(sums.filter((x) => x === 180).length, 1);
    assert.ok(sums.some((x) => x < 180) && sums.some((x) => x > 180), `${s.stock}`);
    const want = 180 - a;
    rank[c.slice().sort((x, y) => x - y).indexOf(want)]++;
    ans[want] = (ans[want] || 0) + 1;
  }
  assert.ok(rank[1] / RUNS > 0.4 && rank[2] / RUNS > 0.4, `小さいほうから何番めか: ${rank}`);
  assert.ok(Object.values(ans).every((n) => n / RUNS > 0.2), JSON.stringify(ans));
});

test('2-1 は、答えの組が1つか2つ。どの大きさも、正解に入ることがある。でたらめでは、めったに当たらない', () => {
  const inStock = {}, inAns = {};
  let luck = 0;
  for (const g of games) {
    const st = g[1][0].stock, sets = L.fullSets(st);
    assert.ok(sets.length >= 1 && sets.length <= 2, `${st}`);
    for (const a of new Set(st)) { inStock[a] = (inStock[a] || 0) + 1; if (sets.some((k) => k.split(',').includes(String(a)))) inAns[a] = (inAns[a] || 0) + 1; }
    luck += L.threes(5).filter((t) => L.sum(t.map((i) => st[i])) === 180).length / 10;
  }
  for (const a of L.SLICES) assert.ok(inStock[a] > RUNS * 0.1 && inAns[a] / inStock[a] > 0.25 && inAns[a] / inStock[a] < 0.95, `${a}度: 出た ${inStock[a]}、正解に入る ${inAns[a]}`);
  assert.ok(luck / RUNS < 0.25, `でたらめで当たる割合 ${luck / RUNS}`);
});

test('2-2 と面3は、全部食べられる分け方があり、小さい組を先に食べさせると行きづまる', () => {
  for (const g of games) {
    for (const [s, n] of [[g[1][1], 2], [g[2][0], 3]]) {
      const ways = L.partitions(s.stock);
      assert.ok(ways.length >= 1 && ways.length < n, `${s.stock}: ${ways.length}通り`);
      assert.equal(L.sum(s.stock), 180 * n);
      assert.ok(L.threes(s.stock.length).some((t) => L.sum(t.map((i) => s.stock[i])) < 180), '食べられるけれど、あとで行きづまる組がある');
    }
  }
});

test('問題は、遊ぶたびに変わる', () => {
  for (const [f, i, n] of [[0, 0, 3], [0, 1, 10], [0, 2, 50], [1, 0, 300], [1, 1, 300], [2, 0, 300]]) {
    const kinds = new Set(games.map((g) => g[f][i].stock.join()));
    assert.ok(kinds.size >= n, `面${f + 1}の${i + 1}問め: ${kinds.size}通り`);
  }
});

test('置き場所は、どの画面でも画面の中にあり、台・発射台・ボタンが重ならない', () => {
  const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  for (const [w, h] of SIZES) {
    for (const s of games[0].flat()) {
      const g = layout(w, h, s), tag = `${w}x${h} ${s.kind}`;
      const boxes = [g.throwBtn, { x: g.seats[0].x - g.pitch / 2, y: g.board.y - 56 * g.s, w: g.seats[2].x - g.seats[0].x + g.pitch, h: 82 * g.s }];
      if (!g.wide) boxes.push(g.undoBtn);
      for (const p of g.slots.filter(Boolean)) { const r = Math.min(g.sliceR, 30 * g.s); boxes.push({ x: p.x - r, y: p.y - g.sliceR, w: r * 2, h: g.sliceR }); }
      boxes.forEach((b, i) => {
        assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= w + 0.5 && b.y + b.h <= h, `${tag}: ${i} が画面の外 ${JSON.stringify(b)}`);
        for (let j = i + 1; j < boxes.length; j++) assert.ok(apart(b, boxes[j]), `${tag}: ${i} と ${j} が重なる`);
      });
      g.home.forEach((p, i) => {
        assert.deepEqual(L.room(g, p), p, `${tag}: はじめの竜${i}が、動ける所の外`);
        for (let j = i + 1; j < 3; j++) assert.ok(dist(p, g.home[j]) >= g.R * L.APART, `${tag}: はじめの竜が近い`);
      });
    }
  }
});

test('次へ進む▶は、画面の中にあり、竜がどこにいても、しっぽの先まで重ならない', () => {
  const r = seeded(11);
  let moved = 0;
  for (const [w, h] of SIZES) {
    for (const s of games[0].flat()) {
      const g = layout(w, h, s);
      for (let n = 0; n < 400; n++) {
        const low = n % 2; // 半分は、竜を下のはしにならべる
        const v = [0, 1, 2].map(() => L.room(g, { x: r() * w, y: low ? h : r() * h })), b = L.nextButton(g, v), tag = `${w}x${h} ${JSON.stringify(v)}`;
        if (b.x !== w / 2) moved++;
        assert.ok(b.r >= 30 && b.x - b.r >= 0 && b.x + b.r <= w && b.y + b.r * 1.1 <= h, `${tag}: 画面の外 ${JSON.stringify(b)}`);
        for (const q of v) assert.ok(dist(q, b) >= g.R * 1.97 + b.r, `${tag}: 竜に重なる`);
      }
    }
  }
  assert.ok(moved > 0, 'よける場面を試していない');
});

test('かえられない席として見せるのは、面1の3問めの緑とオレンジだけ。そのスイカは、台にならべない', () => {
  for (const s of games.slice(0, 50).flat(2)) {
    const third = s.kind === 'third';
    assert.deepEqual(L.pinned(s), third ? [true, true, false] : [false, false, false], s.kind);
    for (const [w, h] of SIZES) {
      const g = layout(w, h, s), hidden = g.slots.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
      assert.deepEqual(hidden, third ? [0, 1] : [], `${w}x${h} ${s.kind}`);
      if (!third) continue;
      const xs = g.slots.filter(Boolean).map((p) => p.x), left = xs[0], right = g.trayW - xs[xs.length - 1];
      assert.ok(Math.abs(left - right) < 0.01, `${w}x${h}: えらべる4切れが、台のまん中にない`);
    }
  }
});

test('竜は、画面の外へ出ず、ほかの竜に近づきすぎない。食べられる形がそばにあれば吸いつく', () => {
  const s = games[0][0][1], g = layout(1280, 800, s), r = seeded(5);
  for (let i = 0; i < 400; i++) {
    const v = g.home.slice(), k = i % 3;
    v[k] = L.move(g, v, k, { x: r() * 1500 - 100, y: r() * 1000 - 100 }, null);
    assert.deepEqual(L.room(g, v[k]), v[k]);
  }
  const t = [45, 60, 75], v = poseFor(g, t), off = v.map((q) => ({ ...q }));
  const want = { x: v[0].x + 20, y: v[0].y + 20 };
  off[0] = L.move(g, v, 0, want, t);
  assert.ok(L.margin(off, t) >= -L.TOL, 'すぐそばなら、食べられる形になる');
  assert.ok(dist(off[0], want) <= 52, '遠くへは飛ばない');
});

test('画面の大きさが変わっても、三角の形（口の開き）は変わらない', () => {
  const s = games[0][1][0];
  for (const [a, b] of [[0, 3], [3, 0], [1, 5], [5, 6]]) {
    const from = layout(...SIZES[a], s), to = layout(...SIZES[b], s);
    for (const t of L.TRIPLES) {
      const v = poseFor(from, t), u = L.refit(from, to, v);
      L.mouths(u).forEach((m, i) => assert.ok(Math.abs(m.ang - L.mouths(v)[i].ang) < 1e-6));
      u.forEach((q) => assert.ok(dist(L.room(to, q), q) < 1e-6, `${SIZES[a]} → ${SIZES[b]} ${t}`));
    }
  }
});

test('合わせ鏡: 2枚は平行。移した2つの光が、残りの竜の光とすきまなく並んで、鏡にそってまっすぐになる', () => {
  const g = layout(1280, 800, games[0][1][0]), r = seeded(8);
  const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  for (let i = 0; i < 500; i++) {
    const v = [0, 1, 2].map(() => L.room(g, { x: r() * 1280, y: r() * 800 }));
    if (L.mouths(v).some((m) => m.ang < 8)) continue;
    const p = L.mirrorPlan(g, v), ms = L.mouths(v);
    // 鏡のかたむきは、辺 l-m と同じ
    assert.ok(Math.abs(Math.sin(p.t - Math.atan2(v[p.m].y - v[p.l].y, v[p.m].x - v[p.l].x))) < 1e-9);
    // k の光の両はしに、反対向きにした l と m の光の片はしがぴったり合い、もう片はしは鏡の向き
    const ends = (dir, a) => [dir - (a * RAD) / 2, dir + (a * RAD) / 2];
    const K = ends(ms[p.k].dir, ms[p.k].ang);
    for (const [j, n] of [[p.l, 0], [p.m, 1]]) {
      assert.ok(Math.abs(norm(L.lightDir(p, j, ms[j].ang, ms[j].dir) - ms[j].dir)) < 1e-6, 'はじめは、その竜の口の開きに重なる');
      const e = ends(L.lightDir(p, j, ms[j].ang, ms[j].dir) + Math.PI, ms[j].ang);
      const touch = Math.min(...e.map((a) => Math.min(Math.abs(norm(a - K[0])), Math.abs(norm(a - K[1])))));
      const flat = Math.min(...e.map((a) => Math.abs(Math.sin(a - p.t))));
      assert.ok(touch < 1e-6 && flat < 1e-6, `${n}: すきま ${touch}、鏡とのずれ ${flat}`);
    }
  }
});

test('たねは、どの大きさも15度に1つで、切り口からはみ出さず、重ならない', () => {
  for (const a of L.SLICES) {
    const marks = L.seedMarks(a);
    assert.equal(marks.length, a / 15, `${a}度`);
    for (const [d, t] of marks) assert.ok(d > 0.3 && d < 0.8 && Math.abs(t) < (a * RAD) / 2, `${a}度`);
    const at = marks.map(([d, t]) => [d * Math.cos(t), d * Math.sin(t)]);
    at.forEach((p, i) => at.slice(i + 1).forEach((q) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.14, `${a}度`)));
  }
});

test('説明は1行か2行で、答え（まっすぐ・半分・180・合わせる・たす）を書かない', () => {
  for (const kind of ['one', 'given', 'third', 'choose', 'feast']) {
    for (const s of [{}, { msg: 'more' }, { msg: 'miss' }, { msg: 'miss', stuck: true }, { flying: true }, { over: true, good: true }, { over: true }, { clear: true }]) {
      const t = L.hintText({ kind, ...s });
      assert.ok(t.length >= 1 && t.length <= 2 && t.every((l) => l.length > 0));
      assert.doesNotMatch(t.join(''), /まっすぐ|はんぶん|半分|180|あわせ|合わせ|たす|かくど|度|ぴったり/);
    }
  }
});
