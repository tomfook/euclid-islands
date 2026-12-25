// エンディング「はたの船出」の置き場所と、絵の決まりを数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../js/ending-data.js');
const M = require('../js/island-map-data.js');

const SIZES = [[1280, 800], [1180, 820], [820, 1180], [1024, 768], [768, 1024], [1366, 1024], [390, 844], [844, 390], [1920, 1080], [360, 640], [667, 375], [932, 430], [801, 800], [800, 801]];
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

test('花火は、はたと同じ11発。どのゲームも1回ずつで、ボスがさいご。しるしと色がある', () => {
  assert.equal(D.KEYS.length, 11);
  assert.deepEqual(D.ORDER.slice().sort(), M.builtKeys().sort());
  const boss = M.ISLANDS.flatMap((i) => i.slots).filter((s) => s.boss).map((s) => s.key);
  assert.deepEqual(D.ORDER.slice(-3), boss);
  const colors = fs.readFileSync(path.join(__dirname, '../js/ending.js'), 'utf8').match(/const RGB = \{([\s\S]*?)\};/)[1];
  for (const k of D.ORDER) {
    assert.ok(D.MARKS[k] && D.MARKS[k].length >= 12, `${k}: しるしが無い`);
    assert.ok(D.MARKS[k].every((p) => Math.hypot(p[0], p[1]) <= 1.45), `${k}: しるしが大きすぎる`);
    assert.match(colors, new RegExp(`\\b${k}: '`), `${k}: 色が無い`);
  }
});

test('花火は1発ずつ順に開き、全部開いてから、いっせいに光る。船が去るのは、そのあと', () => {
  const at = D.ORDER.map((_, i) => D.fireAt(i));
  for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1] + 0.3, `${i} 発め`);
  assert.ok(at[at.length - 1] + D.FIRE.RISE + 1 < D.FIRE.ALL);
  assert.ok(D.FIRE.ALL < D.FIRE.LEAVE && D.FIRE.LEAVE < D.FIRE.GONE && D.FIRE.GONE < D.FIRE.END && D.FIRE.ALL_END + 1.2 < D.FIRE.END);
});

test('水かがみの入り江の花火は、水ぎわの線で、上下に同じ大きさに返る', () => {
  const water = 0.15, pts = D.MARKS.water.filter((p) => Math.abs(p[1] - water) > 1e-6);
  const up = pts.filter((p) => p[1] < water), down = pts.filter((p) => p[1] > water);
  assert.ok(up.length > 5 && up.length === down.length);
  for (const p of up) assert.ok(down.some((q) => near(q[0], p[0], 1e-6) && near(q[1] - water, water - p[1], 1e-6)));
});

test('つなを引いた長さだけ帆が上がる。ちょうど3回で上がりきる。もどす動きでは下がらない', () => {
  const s = 180;
  let r = { hoist: 0, pull: 0 }, pulls = 0;
  while (r.hoist < 1 && pulls < 10) {
    let grab = { y: 500, pull: 0 };
    r = { hoist: r.hoist, pull: 0 };
    const before = r.hoist;
    for (let y = 500; y <= 500 + s; y += 7) {
      const q = D.pullTo(r, grab, y, s);
      if (q.hoist < 1) assert.ok(near((q.hoist - before) * D.SHIP.RISE, q.pull), '引いた長さと、上がった長さ');
      r = { hoist: q.hoist, pull: q.pull };
      grab = q.grab;
    }
    pulls++;
  }
  assert.equal(pulls, 3);
  assert.equal(r.hoist, 1);
  // はなさずに、上下に動かし続ける
  let q = { hoist: 0, pull: 0, grab: { y: 0, pull: 0 } };
  for (let i = 0; i < 6; i++) {
    const h = q.hoist;
    q = D.pullTo(q, q.grab, i % 2 ? 0 : s, s);
    assert.ok(i % 2 ? q.hoist === h : q.hoist > h, `${i} 回めの動き`);
  }
  assert.equal(q.hoist, 1);
});

test('遠くへ行く船は、水平線からの下がりと同じ割合で小さくなる。灯台のあいだを通る', () => {
  for (const [w, h] of SIZES) {
    const N = D.night(w, h), a = D.nightShip(w, h, 0);
    let last = Infinity;
    for (let t = 0; t <= D.FIRE.GONE; t += 0.5) {
      const b = D.nightShip(w, h, t);
      assert.ok(near((b.y - N.horizon) / b.s, (a.y - N.horizon) / a.s, 1e-6), `${w}x${h} ${t}秒: 大きさと高さが合わない`);
      assert.ok(b.s <= last + 1e-9);
      last = b.s;
    }
    const end = D.nightShip(w, h, D.FIRE.GONE);
    assert.ok(end.x - end.s * 1.2 > N.lights[0] && end.x + end.s * 1.2 < N.lights[1], `${w}x${h}: 灯台のあいだ`);
    assert.ok(end.s < a.s * 0.2);
  }
});

test('遠ざかる島は、大きさも島の間も、同じ割合で縮む', () => {
  for (const [w, h] of SIZES) {
    const a = D.dawnIslands(w, h, 0), b = D.dawnIslands(w, h, 6);
    assert.ok(b.s < a.s * 0.7);
    assert.ok(near((b.xs[1] - b.xs[0]) / b.s, (a.xs[1] - a.xs[0]) / a.s, 1e-6));
    assert.ok(a.xs[0] - a.s * 1.15 >= 0 && a.xs[2] + a.s * 1.15 <= w, `${w}x${h}: 島が画面の外`);
  }
});

for (const [w, h] of SIZES) {
  test(`${w}x${h}: 花火は画面の中にあり、「ちず」ボタン・灯台・ほかの花火と重ならない`, () => {
    const N = D.night(w, h);
    const fires = D.ORDER.map((k, i) => { const p = D.fireSpot(w, h, i); return { k, dot: p.r * 0.052 + 0.7, pts: D.MARKS[k].map((q) => [p.x + q[0] * p.r, p.y + q[1] * p.r]) }; });
    for (const f of fires) {
      for (const [x, y] of f.pts) {
        assert.ok(x - f.dot >= 0 && x + f.dot <= w && y - f.dot >= 0 && y + f.dot < N.horizon, `${f.k}: 画面の外`);
        assert.ok(!(x - f.dot < 82 && y - f.dot < 42), `${f.k}:「ちず」ボタンにかかる`);
        for (const lx of N.lights) assert.ok(Math.abs(x - lx) - f.dot > N.tall * 0.13 || y + f.dot < N.base - N.tall * 1.29, `${f.k}: 灯台にかかる`);
      }
    }
    for (const f of fires) for (const [x, y] of f.pts) assert.ok(!(x + f.dot > w - 52 && y - f.dot < 44), `${f.k}: 音のボタンにかかる`);
    for (let i = 0; i < D.ORDER.length; i++) { const B = D.fireBloom(w, h, i); for (const q of D.MARKS[D.ORDER[i]]) { const x = B.x + q[0] * B.r, y = B.y + q[1] * B.r; assert.ok(x > 0 && x < w && y > 0 && y < N.horizon, `${D.ORDER[i]}: 大きく開いた形が画面の外 ${x.toFixed(0)},${y.toFixed(0)}`); assert.ok(!(x < 82 && y < 40) && !(x > w - 50 && y < 42), `${D.ORDER[i]}: 大きく開いた形がボタンにかかる`); } }
    for (let i = 0; i < fires.length; i++) for (let j = i + 1; j < fires.length; j++) {
      const a = fires[i], b = fires[j];
      const gap = Math.min(...a.pts.map((p) => Math.min(...b.pts.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))));
      assert.ok(gap > a.dot + b.dot + 2, `${a.k} と ${b.k} が近い（${gap.toFixed(1)}）`);
    }
  });

  test(`${w}x${h}: 港の船・つな・矢印と、さいごのボタンが、画面の中にある`, () => {
    const p = D.portShip(w, h), S = D.SHIP;
    assert.ok(p.x - p.s * 1.4 >= 0 && p.x + p.s * (1.32 + 0.15) <= w, '船と矢印');
    assert.ok(p.y + p.s * S.MAST >= 42 && p.y + p.s * 0.5 <= h, 'ほばしらと船の底');
    assert.ok(S.GRIP + S.STROKE < -0.24, '引ききっても、手は船べりより上');
    const b = D.button(w, h);
    assert.ok(b.r >= 30 && b.x + b.r <= w && b.y + b.r <= h);
    const d = D.dawnShip(w, h, 9);
    assert.ok(d.x + d.s * 1.4 < b.x - b.r, '夜明けの船が、ボタンにかからない');
    // lift の終わりは、港の始まりと同じ
    const l = D.liftShip(w, h, D.LIFT.END);
    assert.ok(near(l.x, p.x) && near(l.y, p.y) && near(l.s, p.s));
  });

  test(`${w}x${h}: 見送りでは、船が左の外から右の外へ通り、いつも画面に入る。どの島も1回は見える`, () => {
    const seen = [false, false, false];
    for (let t = 0; t <= D.SHORE; t += 0.25) {
      const S = D.shore(w, h, t), x = S.ship.x - S.cam;
      if (t > 1.5 && t < D.SHORE - 1.5) assert.ok(x > -S.ship.s && x < w + S.ship.s, `${t}秒`);
      S.islands.forEach((q, i) => { if (q - S.s * 0.9 >= S.cam && q + S.s * 0.9 <= S.cam + w) seen[i] = true; });
    }
    assert.deepEqual(seen, [true, true, true]);
    // 石像が片目をつぶるのは、船が前を通りすぎてからで、つぶりおわるまで画面の中にいる
    const t0 = D.winkAt(w, h), G = D.STATUE;
    for (const t of [t0, t0 + D.WINK]) {
      const S = D.shore(w, h, t), x = S.islands[0] + G.x * S.s - S.cam;
      assert.ok(S.ship.x > S.islands[0], '船は、もう通りすぎた');
      assert.ok(x - G.half * S.s >= 0 && x + G.half * S.s <= w && S.y + (G.feet - G.tall) * S.s > 42, `石像が画面の外（${t.toFixed(2)}秒）`);
    }
    assert.ok(D.shore(w, h, 0).ship.x < 0 && D.shore(w, h, D.SHORE).ship.x > D.shore(w, h, 0).world);
  });
}

test('花火が開く時刻は、どれも曲の拍の上。見送りは、ちょうど6小節', () => {
  const beat = (t) => (t - D.BEAT.FIRST_OPEN) / D.BEAT.NIGHT;
  const opens = D.ORDER.map((_, i) => beat(D.fireAt(i) + D.FIRE.RISE)).concat(beat(D.FIRE.ALL));
  for (const b of opens) assert.ok(near(b, Math.round(b), 1e-6), `拍からずれた: ${b}`);
  assert.ok(near(D.BEAT.SHORE * 24, D.SHORE));
});

test('金の船出になるのは、11本とも特別なはたのときだけ', () => {
  assert.equal(D.golden([]), false);
  for (const k of D.KEYS) assert.equal(D.golden(D.KEYS.filter((q) => q !== k)), false, `${k} が足りない`);
  assert.equal(D.golden(D.KEYS.slice().reverse()), true);
});

test('金の船の、ほばしらの先の星が、どの画面でも上に切れず、さいごの字と「ちず」ボタンにかからない', () => {
  const [up, r] = D.SHIP.STAR, big = r * 1.17; // 白いふちまで
  for (const [w, h] of SIZES) {
    const at = `${w}x${h}`, map = M.ship(w, h);
    assert.ok(map.y + (up - big) * map.s >= 0, `${at}: 地図`);
    for (const [name, p] of [['港', D.portShip(w, h)], ['見送り', D.shore(w, h, 5).ship], ['花火', D.nightShip(w, h, 0)]]) assert.ok(p.y + (up - big) * p.s > 46, `${at}: ${name}`);
    const p = D.dawnShip(w, h, 9), F = D.letters(w, h)[0].F;
    assert.ok(p.y + (up - big) * p.s > h * 0.18 + F * 0.8, `${at}: 夜明けの字`);
  }
});
