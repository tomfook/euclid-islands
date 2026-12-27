// 「宝石の神殿」の「ゆかを つくろう」（面2のつづき）の計算を確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../js/tile-floor-levels.js');
const L = require('../js/tile-levels.js');

const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), a | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const WAYS = L.freeWays([3, 4, 6, 12]).filter((w) => w.floor);
const inside = (c) => Math.hypot(c.x, c.y) < 4;
const one = (list, r) => list[Math.floor(r() * list.length)];
const area = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y; }, 0) / 2);

// くいのまわりの並べ方から始めて、n まい置く。think: うまりかけのかどを、ぴったりにする宝石をさがす子
function board(seed, n, think) {
  const r = seeded(seed);
  let tiles = F.start(one(WAYS, r).seq);
  for (let i = 0; i < n; i++) {
    let pick = null;
    if (think) {
      const all = F.TRAY.flatMap((s) => F.places(tiles, s, inside)).filter((t) => !t.over);
      for (const o of F.corners(tiles).filter((c) => c.sum < 360).sort((a, b) => b.sum - a.sum)) {
        const fit = all.filter((t) => t.v.some((p, j) => F.key(p) === o.key && F.SHAPES[t.s][j] === 360 - o.sum));
        if (fit.length) { pick = one(fit, r); break; }
      }
      pick = pick || one(all, r);
    } else {
      const ok = F.places(tiles, one(F.TRAY, r), inside).filter((t) => !t.over);
      if (ok.length) pick = one(ok, r);
    }
    if (pick) tiles = tiles.concat(pick);
  }
  return tiles;
}
const BOARDS = Array.from({ length: 24 }, (_, i) => board(i + 1, 24, false));

test('形: 閉じていて、かどは30度の倍数。辺の長さは1', () => {
  for (const s of F.TRAY) {
    const a = F.SHAPES[s], t = F.pose(s, 0, [0, 0, 0, 0], 0), q = F.points(t);
    assert.ok(a.every((d) => d % 30 === 0), `${s}`);
    assert.equal(a.reduce((x, y) => x + y, 0), 180 * (a.length - 2), `${s}: 角の和`);
    q.forEach((p, i) => { const b = q[(i + 1) % q.length]; assert.ok(Math.abs(Math.hypot(p.x - b.x, p.y - b.y) - 1) < 1e-9, `${s}: 辺の長さ`); });
    assert.ok(F.NAME[s]);
  }
  assert.equal(F.NAME.rhomb, 'ほそい ひし形', 'ひし形が、いつも細いとは思わせない');
});

test('符号: p + q√3 の符号を、整数だけで決める', () => {
  for (let p = -30; p <= 30; p++) for (let q = -30; q <= 30; q++) assert.equal(F.sign(p, q), p || q ? Math.sign(p + q * Math.sqrt(3)) : 0, `${p}, ${q}`);
});

test('はじめ: 面2の10の並べ方は、どれも、くいのまわりがうまっていて、かさならない', () => {
  assert.equal(WAYS.length, 10);
  for (const w of WAYS) {
    const t = F.start(w.seq);
    assert.ok(t.every((a, i) => t.every((b, j) => i === j || !F.overlap(a, b))), w.key);
    assert.deepEqual(F.full(t).map((o) => o.key), ['0,0,0,0'], `${w.key}: うまっているのは、くいのまわりだけ`);
    const at = { x: 0, y: 0 };
    t.forEach((p, i) => { // 面2の絵と同じ場所
      const a = w.seq.slice(0, i).reduce((s, n) => s + L.angle(n), 0) * Math.PI / 180, c = L.center(w.seq[i], a, 1);
      assert.ok(Math.hypot(p.c.x - c.x, p.c.y - c.y) < 1e-9 && at.x === 0, `${w.key}: ${i}`);
    });
  }
});

test('でたらめに並べても: かさならず、かどのすきまは30度以上（「うまった」に見えるすきまができない）', () => {
  let gaps = 0;
  BOARDS.forEach((tiles, n) => {
    tiles.forEach((a, i) => tiles.slice(0, i).forEach((b) => {
      const x = area(F.common(a, b)); // 小数で切り取った広さと、整数の判定がくいちがわない
      assert.ok(x < 1e-6 && !F.overlap(a, b), `${n}: ${a.s} と ${b.s} (${x})`);
    }));
    F.corners(tiles).forEach((o) => { assert.ok(o.sum % 30 === 0 && o.sum > 0 && o.sum <= 360, `${n}: ${o.sum}度`); if (o.sum === 330) gaps++; });
  });
  assert.ok(gaps > 0, '30度のこるかどもできる（いつでも全部うまる、とは思わせない）');
});

test('うめきれないかど: 30度のすきまに、ほそい ひし形も入らない所ができることがある', () => {
  let shut = 0, all = 0;
  BOARDS.forEach((tiles) => {
    const fit = F.places(tiles, 'rhomb', null).filter((t) => !t.over);
    F.corners(tiles).filter((o) => o.sum === 330).forEach((o) => { all++; if (!fit.some((t) => t.v.some((p, i) => F.key(p) === o.key && F.SHAPES.rhomb[i] === 30))) shut++; });
  });
  assert.ok(shut > 0 && shut < all, `${shut} / ${all}`);
  if (process.env.SHOW) console.log('SHUT', shut, all);
});

test('かさなる所: 整数の判定が、切り取った広さと合う', () => {
  let over = 0, fit = 0, thin = 0;
  BOARDS.slice(0, 8).forEach((tiles) => F.TRAY.forEach((s) => F.places(tiles, s, inside).forEach((t) => {
    const x = tiles.reduce((m, o) => Math.max(m, area(F.common(o, t))), 0);
    assert.equal(t.over, x > 1e-6, `${s}: ${x}`);
    if (t.over) { over++; if (x < 0.02) thin++; } else fit++;
  })));
  assert.ok(over > 100 && fit > 100);
  assert.ok(thin / over < 0.02, `見えにくい、細いかさなりは、まれ（${thin} / ${over}）`);
});

test('うまったかど: まわりを細かく調べても、すきまが無い。うまっていないかどには、すきまがある', () => {
  const inTile = (t, p) => { const q = F.points(t); return q.every((a, i) => { const b = q[(i + 1) % q.length]; return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > -1e-9; }); };
  BOARDS.slice(0, 10).forEach((tiles, n) => F.corners(tiles).forEach((o) => {
    const c = F.xy(o.p);
    let open = 0;
    for (let d = 5; d < 360; d += 10) { const p = { x: c.x + Math.cos(d * Math.PI / 180) * 1e-3, y: c.y + Math.sin(d * Math.PI / 180) * 1e-3 }; if (!tiles.some((t) => inTile(t, p))) open += 10; }
    assert.equal(open, 360 - o.sum, `${n}: ${o.key}`);
  }));
});

test('入る所: どの宝石にも、いつでも続きがある。1つも無いときは、くいのまわりに置ける', () => {
  BOARDS.slice(0, 8).forEach((tiles) => F.TRAY.forEach((s) => assert.ok(F.places(tiles, s, (c) => Math.hypot(c.x, c.y) < 8).some((t) => !t.over), String(s))));
  for (const s of F.TRAY) {
    const list = F.places([], s, null);
    assert.ok(list.length && list.every((t) => !t.over && t.v.some((p) => F.key(p) === '0,0,0,0')), String(s));
  }
});

test('行き先: 入らない所をねらうと「かさなる」になり、入る所をねらえば、うっかり「かさなる」にはならない', () => {
  const r = seeded(7), g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  let red = 0, tries = 0, slip = 0, n = 0;
  BOARDS.slice(0, 12).forEach((tiles) => F.TRAY.forEach((s) => {
    const list = F.places(tiles, s, inside), aim = (t, k) => F.nearest(list, { x: t.c.x + k * g(), y: t.c.y + k * g() }, null).over;
    list.forEach((t) => { if (t.over) { tries++; if (aim(t, 0.1)) red++; } else { n++; if (aim(t, 0.2)) slip++; } });
  }));
  assert.ok(red / tries > 0.8, `入らない所 ${(red / tries * 100).toFixed(1)}%`);
  assert.ok(slip / n < 0.01, `うっかり ${(slip / n * 100).toFixed(2)}%`);
});

test('考えて置く子は、でたらめに置く子より、うまったかどがずっと多い', () => {
  const mean = (think) => { let s = 0; for (let i = 0; i < 6; i++) s += F.full(board(100 + i, 20, think)).length; return s / 6; };
  const wild = mean(false), wise = mean(true);
  assert.ok(wise > wild * 2.5, `でたらめ ${wild.toFixed(1)}、考える ${wise.toFixed(1)}`);
});
