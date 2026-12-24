// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const geo = require('../js/geometry.js');

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('dist: 3-4-5', () => {
  assert.equal(geo.dist({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
});

test('circleIntersections: 2点でまじわる', () => {
  const hits = geo.circleIntersections({ x: 0, y: 0 }, 3, { x: 5, y: 0 }, 4);
  assert.equal(hits.length, 2);
  for (const p of hits) {
    assert.ok(near(geo.dist(p, { x: 0, y: 0 }), 3));
    assert.ok(near(geo.dist(p, { x: 5, y: 0 }), 4));
    assert.ok(near(p.x, 1.8));
    assert.ok(near(Math.abs(p.y), 2.4));
  }
  assert.ok(hits[0].y * hits[1].y < 0, '2点は中心を結ぶ線の両側にある');
});

test('circleIntersections: 外で接すると1点', () => {
  const hits = geo.circleIntersections({ x: 0, y: 0 }, 2, { x: 5, y: 0 }, 3);
  assert.equal(hits.length, 1);
  assert.ok(near(hits[0].x, 2) && near(hits[0].y, 0));
});

test('circleIntersections: 中で接すると1点', () => {
  const hits = geo.circleIntersections({ x: 0, y: 0 }, 5, { x: 2, y: 0 }, 3);
  assert.equal(hits.length, 1);
  assert.ok(near(hits[0].x, 5) && near(hits[0].y, 0));
});

test('circleIntersections: 届かない・中に入っている・中心が同じは0点', () => {
  assert.deepEqual(geo.circleIntersections({ x: 0, y: 0 }, 1, { x: 5, y: 0 }, 2), []);
  assert.deepEqual(geo.circleIntersections({ x: 0, y: 0 }, 9, { x: 1, y: 0 }, 2), []);
  assert.deepEqual(geo.circleIntersections({ x: 0, y: 0 }, 3, { x: 0, y: 0 }, 3), []);
});

test('circleIntersections: どの歩数の組でも NaN を返さない', () => {
  const c1 = { x: 0.3, y: -1.7 };
  const c2 = { x: 4.1, y: 2.2 };
  for (let r1 = 1; r1 <= 9; r1++) {
    for (let r2 = 1; r2 <= 9; r2++) {
      for (const p of geo.circleIntersections(c1, r1, c2, r2)) {
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
      }
    }
  }
});

test('reflectAcrossLine / distToLine', () => {
  const p = geo.reflectAcrossLine({ x: 2, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 });
  assert.ok(near(p.x, 2) && near(p.y, -3));
  assert.ok(near(geo.distToLine({ x: 2, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 }), 3));
});

test('snapSteps: 整数の歩にそろえる', () => {
  assert.equal(geo.snapSteps(0.49, 9), 0);
  assert.equal(geo.snapSteps(0.5, 9), 1);
  assert.equal(geo.snapSteps(3.1, 9), 3);
  assert.equal(geo.snapSteps(3.9, 9), 4);
  assert.equal(geo.snapSteps(42, 9), 9);
  assert.equal(geo.snapSteps(NaN, 9), 0);
});

test('reflectDir: 入る角と出る角は等しく、面にそった成分は変わらない', () => {
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2;
    const d = { x: Math.cos(a), y: Math.sin(a) };
    const n = { x: Math.cos(1.1), y: Math.sin(1.1) };
    const m = { x: -n.y, y: n.x };
    const r = geo.reflectDir(d, n);
    assert.ok(near(Math.hypot(r.x, r.y), 1));
    assert.ok(near(r.x * m.x + r.y * m.y, d.x * m.x + d.y * m.y), '面にそった成分');
    assert.ok(near(r.x * n.x + r.y * n.y, -(d.x * n.x + d.y * n.y)), '面に垂直な成分は逆向き');
  }
});

test('raySegment / rayCircle: 当たる・当たらない', () => {
  const o = { x: 0, y: 0 };
  const d = { x: 1, y: 0 };
  assert.ok(near(geo.raySegment(o, d, { x: 3, y: -1 }, { x: 3, y: 1 }), 3));
  assert.equal(geo.raySegment(o, d, { x: 3, y: 0.5 }, { x: 3, y: 1 }), null, '線分の外');
  assert.equal(geo.raySegment(o, d, { x: -3, y: -1 }, { x: -3, y: 1 }), null, 'うしろ');
  assert.equal(geo.raySegment(o, d, { x: 1, y: 0 }, { x: 5, y: 0 }), null, '平行');
  assert.ok(near(geo.rayCircle(o, d, { x: 5, y: 0.6 }, 1), 5 - 0.8));
  assert.equal(geo.rayCircle(o, d, { x: 5, y: 1.2 }, 1), null);
  assert.equal(geo.rayCircle(o, d, { x: -5, y: 0 }, 1), null, 'うしろの円');
});
