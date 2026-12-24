// 「島の地図」の並びと置き場所を数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../js/island-map-data.js');
const L = require('../js/island-land-data.js');

// 横長・縦長のタブレット、PC、スマホ（縦・横）
const SIZES = [[1280, 800], [1024, 768], [768, 1024], [1366, 1024], [390, 844], [844, 390], [1920, 1080]];

test('島は3つ、場所は11。遊べる場所は main.js の GAMES と同じ', () => {
  assert.equal(M.ISLANDS.length, 3);
  const slots = M.ISLANDS.flatMap((i) => i.slots);
  assert.equal(slots.length, 11);
  assert.equal(new Set(slots.map((s) => s.key)).size, 11);
  const main = fs.readFileSync(path.join(__dirname, '../js/main.js'), 'utf8');
  const games = [...main.matchAll(/^\s{4}(\w+): \{ mod: /gm)].map((m) => m[1]).sort();
  assert.ok(games.length >= 3);
  assert.deepEqual(M.builtKeys().sort(), games);
});

test('遊べる場所には題名があり、まだの場所には題名が無い（名前を出さない）', () => {
  for (const s of M.ISLANDS.flatMap((i) => i.slots)) {
    if (s.built) assert.ok(Array.isArray(s.title) && s.title.length > 0, s.key);
    else assert.equal(s.title, undefined, s.key);
  }
});

test('鏡の島では、ひかりの洞窟が水くみより前に並ぶ', () => {
  const keys = M.ISLANDS.find((i) => i.key === 'mirror').slots.map((s) => s.key);
  assert.ok(keys.indexOf('laser') >= 0 && keys.indexOf('laser') < keys.indexOf('water'));
});

test('どの画面の大きさでも、場所は画面の中にあり、指で押せる大きさで、重ならない', () => {
  for (const [w, h] of SIZES) {
    const lay = M.layout(w, h);
    assert.equal(lay.spots.length, 11);
    for (const s of lay.spots) {
      assert.ok(s.r >= M.MIN_SPOT_R, `${w}x${h} ${s.key}: 半径 ${s.r.toFixed(1)}`);
      assert.ok(s.x - s.r >= 0 && s.x + s.r <= w && s.y - s.r >= lay.header && s.y + s.r <= h, `${w}x${h} ${s.key}: 画面の外`);
      const hit = M.spotAt(lay, { x: s.x, y: s.y });
      assert.equal(hit.key, s.key);
    }
    for (let i = 0; i < lay.spots.length; i++) {
      for (let j = i + 1; j < lay.spots.length; j++) {
        const a = lay.spots[i], b = lay.spots[j];
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r + 12, `${w}x${h}: ${a.key} と ${b.key} が近い`);
      }
    }
    // 左上の「ちず」ボタンの場所ではなく、何もない海を押しても、どの場所にも当たらない
    assert.equal(M.spotAt(lay, { x: 2, y: 2 }), null);
  }
});

test('横長なら島は横に、縦長なら縦に並ぶ', () => {
  const a = M.layout(1280, 800).islands, b = M.layout(768, 1024).islands;
  assert.ok(a[0].cx < a[1].cx && a[1].cx < a[2].cx && a[0].cy === a[1].cy);
  assert.ok(b[0].cy < b[1].cy && b[1].cy < b[2].cy && b[0].cx === b[1].cx);
});

test('ボスは、どの島にも1つ、さいごの場所にある。まだ作っていない場所は、ボスだけ', () => {
  for (const isl of M.ISLANDS) {
    assert.deepEqual(isl.slots.map((s) => !!s.boss), isl.slots.map((_, i) => i === isl.slots.length - 1), isl.key);
    for (const s of isl.slots) assert.ok(s.built || s.boss, s.key);
  }
});

test('とびらのくぼみは、その島のほかのゲームの数。光るのは、その島で攻略した数だけ', () => {
  for (const isl of M.ISLANDS) {
    const boss = isl.slots.find((s) => s.boss).key;
    const mine = isl.slots.filter((s) => !s.boss).map((s) => s.key);
    const others = M.builtKeys().filter((k) => !mine.includes(k));
    assert.deepEqual(M.door(boss, []), { need: mine.length, lit: 0 });
    assert.deepEqual(M.door(boss, others), { need: mine.length, lit: 0 }, 'ほかの島の攻略では光らない');
    mine.forEach((_, i) => assert.equal(M.door(boss, mine.slice(0, i + 1)).lit, i + 1));
    assert.equal(M.door(boss, M.builtKeys()).lit, mine.length);
  }
});

test('どの画面の大きさでも、題名の札は、画面からはみ出さず、ほかの題名やはたと重ならない', () => {
  const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  for (const [w, h] of SIZES.concat([[1180, 820], [820, 1180], [360, 640], [667, 375], [932, 430]])) {
    const lay = M.layout(w, h);
    const spots = lay.spots;
    const labels = spots.map((s) => ({ key: s.key, box: M.label(lay, s).box }));
    const flags = spots.filter((s) => !s.boss).map((s) => ({ key: s.key, box: M.flagBox({ ...lay, spots }, s) }));
    const stars = spots.map((s) => ({ s, box: M.flagBox({ ...lay, spots }, s, true) })); // 完璧のときの、大きいはた（ボスも）
    for (const a of labels) {
      assert.ok(a.box.x >= 0 && a.box.x + a.box.w <= w, `${w}x${h} ${a.key}: 題名が画面の外`);
      for (const b of labels) if (a.key < b.key) assert.ok(apart(a.box, b.box), `${w}x${h}: ${a.key} と ${b.key} の題名が重なる`);
      for (const f of flags) assert.ok(apart(a.box, f.box), `${w}x${h}: ${f.key} のはたが、${a.key} の題名に重なる`);
    }
    for (const f of flags) assert.ok(f.box.x + f.box.w <= w && f.box.y >= 0, `${w}x${h} ${f.key}: はたが画面の外`);
    for (const f of stars) {
      const at = `${w}x${h} ${f.s.key}: 特別なはた`;
      assert.ok(f.box.x + f.box.w <= w - 3 && f.box.y >= 0, `${at}が画面の外`);
      assert.ok(f.box.w >= f.s.r * 0.57 * 1.1 && f.box.x >= f.s.x + f.s.r * 0.45, `${at}が細すぎるか、札の絵にかかる`);
      if (!f.s.boss) for (const a of labels) assert.ok(apart(a.box, f.box), `${at}が、${a.key} の題名に重なる`);
      assert.ok(f.box.y + f.box.h <= f.s.y + f.s.r * 0.95, `${at}が札から離れる`);
    }
    // はたは、その札の右のふちに立つ（下げても、札から離れない）
    spots.filter((s) => !s.boss).forEach((s, i) => assert.ok(flags[i].box.y + flags[i].box.h <= s.y + s.r * 0.7, `${w}x${h} ${s.key}: はたが札から離れる`));
  }
});

test('どの画面の大きさでも、題名の札は、ほかの場所の丸にかからない（iPad の横長は、ブラウザのバーのぶん縦が縮む）', () => {
  const BARS = [[1180, 745], [1080, 730], [1024, 690], [1133, 670], [1194, 760], [1366, 950], [820, 1100], [768, 950], [390, 664], [844, 340]];
  for (const [w, h] of SIZES.concat([[1180, 820], [820, 1180], [360, 640], [667, 375], [932, 430]], BARS)) {
    const lay = M.layout(w, h);
    for (const a of lay.spots) {
      const t = M.label(lay, a).box;
      assert.ok(t.y + t.h <= h, `${w}x${h} ${a.key}: 題名が画面の下にはみ出す`);
      for (const b of lay.spots) {
        if (a === b) continue;
        const near = Math.hypot(b.x - Math.max(t.x, Math.min(t.x + t.w, b.x)), b.y - Math.max(t.y, Math.min(t.y + t.h, b.y)));
        // 丸は、わくと、ゆっくり大きくなる動きのぶん、半径より少し大きい
        assert.ok(near >= b.r * 1.07 + 2, `${w}x${h}: ${a.key} の題名が、${b.key} の丸にかかる（${(near - b.r).toFixed(1)}）`);
      }
    }
  }
});

test('ボスのとびらが開くのは、作ってあって、その島のほかのゲームを全部攻略したときだけ', () => {
  for (const isl of M.ISLANDS) {
    const boss = isl.slots.find((s) => s.boss);
    const mine = isl.slots.filter((s) => !s.boss).map((s) => s.key);
    assert.equal(M.open(boss.key, []), false);
    assert.equal(M.open(boss.key, mine.slice(0, -1)), false, `${isl.key}: ひとつ足りない`);
    assert.equal(M.open(boss.key, mine), boss.built, `${isl.key}: 全部攻略`);
    assert.equal(M.open(boss.key, M.builtKeys().filter((k) => !mine.includes(k))), false, `${isl.key}: ほかの島だけ`);
  }
  assert.deepEqual(M.openBosses([]), []);
  const all = M.openBosses(M.builtKeys());
  assert.deepEqual(all, M.ISLANDS.flatMap((i) => i.slots).filter((s) => s.boss && s.built).map((s) => s.key));
  assert.deepEqual(all, ['shoot', 'rail', 'pythagoras']);
});

test('エンディングの船は、画面の中にあり、場所・はた・島の名前・作品名と重ならず、指で押せる', () => {
  const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  for (const [w, h] of SIZES.concat([[1180, 820], [820, 1180], [360, 640], [667, 375], [932, 430]])) {
    const lay = M.layout(w, h), b = M.ship(w, h), at = `${w}x${h}`;
    // ほばしらの先から船の底まで。横は船の体（波は、札の下にかくれてもよい）
    const box = { x: b.x - b.s * 1.1, y: b.y - b.s * 2.1, w: b.s * 2.25, h: b.s * 2.45 };
    assert.ok(box.x >= 0 && box.y >= 0, `${at}: 画面の外`);
    for (const isl of lay.islands) {
      const n = L.nameSign(isl);
      assert.ok(apart(box, { x: n.x - n.w / 2, y: n.y - n.h / 2, w: n.w, h: n.h }), `${at}: ${isl.key} の名前と重なる`);
    }
    const t = L.workSign(lay, w);
    assert.ok(box.x + box.w <= w / 2 - t.F * (6 * t.PITCH) / 2, `${at}: 作品名と重なる`);
    for (const s of lay.spots) {
      const near = { x: Math.max(box.x, Math.min(box.x + box.w, s.x)), y: Math.max(box.y, Math.min(box.y + box.h, s.y)) };
      assert.ok(Math.hypot(near.x - s.x, near.y - s.y) > s.r, `${at}: ${s.key} と重なる`);
      assert.ok(apart(box, M.flagBox(lay, s)), `${at}: ${s.key} のはたと重なる`);
      assert.equal(M.onShip(w, h, s), false, `${at}: ${s.key} を押しても、船には当たらない`);
    }
    assert.ok(M.onShip(w, h, { x: b.x + 30, y: b.y - b.s * 0.7 }) && M.onShip(w, h, { x: b.x, y: b.y + b.s * 0.3 }), `${at}: 押せる大きさ`);
  }
});
