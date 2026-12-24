// 「島の地図」の、島の形と、木・山・貝の置き場所を数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/island-map-data.js');
const L = require('../js/island-land-data.js');

const SIZES = [[1280, 800], [1024, 768], [768, 1024], [1366, 1024], [390, 844], [844, 390], [1920, 1080], [1180, 820], [820, 1180], [360, 640], [667, 375], [932, 430]];
const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
const boxOf = (t) => (t.kind === 'hill' ? { x: t.x - t.s, y: t.y - t.h, w: t.s * 2, h: t.h } : { x: t.x - t.w / 2, y: t.y - t.h, w: t.w, h: t.h });
const signBox = (isl) => { const n = L.nameSign(isl); return { x: n.x - n.w / 2, y: n.y - n.h / 2, w: n.w, h: n.h }; };

// どの画面の大きさでも、どの島でも確かめる
function eachIsland(check) {
  for (const [w, h] of SIZES) {
    const lay = M.layout(w, h);
    lay.islands.forEach((isl, i) => check(lay, isl, L.plan(lay, i, w, h), `${w}x${h} ${isl.key}`, i, [w, h]));
  }
}

test('木や山は、場所の札・題名・はた・島の名前にかからない', () => {
  eachIsland((lay, isl, plan, at) => {
    assert.ok(plan.things.length > 0, `${at}: 何も置いていない`);
    for (const t of plan.things) {
      const b = boxOf(t);
      for (const s of lay.spots) {
        assert.ok(apart(b, { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 }), `${at}: ${t.kind} が ${s.key} の札にかかる`);
        assert.ok(apart(b, M.label(lay, s).box), `${at}: ${t.kind} が ${s.key} の題名にかかる`);
        assert.ok(apart(b, M.flagBox(lay, s)), `${at}: ${t.kind} が ${s.key} のはたにかかる`);
      }
      for (const o of lay.islands) assert.ok(apart(b, signBox(o)), `${at}: ${t.kind} が ${o.key} の名前にかかる`);
    }
  });
});

test('どの島にも木が生えている。タブレットとPCでは、島ごとに10本より多い', () => {
  eachIsland((lay, isl, plan, at, i, size) => {
    const trees = plan.things.filter((t) => /Tree$|^palm$/.test(t.kind)).length;
    assert.ok(trees >= (Math.min(...size) >= 700 ? 11 : 2), `${at}: 木が ${trees} 本`);
  });
});

test('木や山の根もとは、島の上にある', () => {
  eachIsland((lay, isl, plan, at) => {
    for (const t of plan.things) assert.ok(L.inside(isl, t.x, t.y, L.SAND), `${at}: ${t.kind} が海の中`);
  });
});

test('鏡の島は、形も、置いた物も、左右がまったく同じ', () => {
  eachIsland((lay, isl, plan, at) => {
    if (isl.key !== 'mirror') return;
    for (let a = 0; a < 6.3; a += 0.1) {
      const p = L.edgePoint(isl, a, 1), q = L.edgePoint(isl, Math.PI - a, 1);
      assert.ok(Math.abs(p.x - isl.cx + (q.x - isl.cx)) < 1e-6 && Math.abs(p.y - q.y) < 1e-6, `${at}: 向き ${a.toFixed(1)} の形がちがう`);
    }
    const look = (t) => [t.kind, t.s, t.tone, t.turn, t.color].join();
    for (const t of plan.things) {
      if (t.kind === 'hill') { assert.ok(Math.abs(t.x - isl.cx) < 1e-6, `${at}: 山がまんなかに無い`); continue; }
      const twin = plan.things.filter((o) => Math.abs(o.x + t.x - 2 * isl.cx) < 1e-6 && o.y === t.y && o.flip !== t.flip && look(o) === look(t));
      assert.equal(twin.length, 1, `${at}: ${t.kind} の反対がわに、同じ物が無い`);
    }
  });
});

test('同じ画面の大きさなら、いつも同じ所に置く', () => {
  eachIsland((lay, isl, plan, at, i, size) => assert.deepEqual(L.plan(M.layout(...size), i, ...size), plan, at));
});

test('島の名前の札は、画面の中にあり、場所・題名・はた・作品名と重ならない', () => {
  for (const [w, h] of SIZES) {
    const lay = M.layout(w, h), t = L.workSign(lay, w), at = `${w}x${h}`;
    const work = { x: t.x - t.F * 3 * t.PITCH, y: t.y - t.F * 0.5, w: t.F * 6 * t.PITCH, h: t.F };
    assert.ok(work.x >= 0 && work.y >= 0, `${at}: 作品名が画面の外`);
    for (const isl of lay.islands) {
      const b = signBox(isl);
      assert.ok(b.x >= 0 && b.x + b.w <= w && b.y >= 0 && b.y + b.h <= h, `${at}: ${isl.key} の名前が画面の外`);
      assert.ok(apart(b, work), `${at}: ${isl.key} の名前が作品名と重なる`);
      for (const s of lay.spots) {
        assert.ok(apart(b, { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 }), `${at}: ${isl.key} の名前が ${s.key} の札と重なる`);
        assert.ok(apart(b, M.label(lay, s).box), `${at}: ${isl.key} の名前が ${s.key} の題名と重なる`);
        assert.ok(apart(b, M.flagBox(lay, s)), `${at}: ${isl.key} の名前が ${s.key} のはたと重なる`);
      }
    }
  }
});
