// 幾何計算の共通ユーティリティ。
// 単位は「歩」。画面のピクセルは扱わない（変換はゲーム側のビューが持つ）。
// ブラウザでは Euclid.geo、Node（テスト）では module.exports として使う。
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.geo = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const EPS = 1e-9;

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function rotate(p, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
  }

  // 2つの円の交点。0個・1個（接する）・2個のいずれかを配列で返す。
  // 中心が同じ円は、交点なしとして扱う（重なっていても点は決まらない）。
  function circleIntersections(c1, r1, c2, r2) {
    const d = dist(c1, c2);
    if (!(d > EPS)) return [];
    if (d > r1 + r2 + EPS) return [];
    if (d < Math.abs(r1 - r2) - EPS) return [];
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h2 = r1 * r1 - a * a;
    const ux = (c2.x - c1.x) / d;
    const uy = (c2.y - c1.y) / d;
    const mx = c1.x + a * ux;
    const my = c1.y + a * uy;
    if (h2 <= EPS) return [{ x: mx, y: my }];
    const h = Math.sqrt(h2);
    return [
      { x: mx - h * uy, y: my + h * ux },
      { x: mx + h * uy, y: my - h * ux },
    ];
  }

  // 点 p から直線 ab までの距離。
  function distToLine(p, a, b) {
    const len = dist(a, b);
    if (!(len > EPS)) return dist(p, a);
    return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
  }

  // 直線 ab を鏡にして、点 p を映した点。
  function reflectAcrossLine(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (!(len2 > EPS)) return { x: p.x, y: p.y };
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    const fx = a.x + t * dx;
    const fy = a.y + t * dy;
    return { x: 2 * fx - p.x, y: 2 * fy - p.y };
  }

  // 向き d（単位ベクトル）の光が、法線 n（単位ベクトル）の面ではね返った向き。
  // 面にそった成分はそのまま、面に垂直な成分だけが逆向きになる（入る角と出る角が等しい）。
  function reflectDir(d, n) {
    const k = 2 * (d.x * n.x + d.y * n.y);
    return { x: d.x - k * n.x, y: d.y - k * n.y };
  }

  // 点 o から向き d（単位ベクトル）へ進む光が、線分 ab に当たるまでの道のり。当たらなければ null。
  // 線分とほぼ平行な光は当たらないとする。
  function raySegment(o, d, a, b) {
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const den = d.x * ey - d.y * ex;
    if (Math.abs(den) < 1e-12) return null;
    const ax = a.x - o.x;
    const ay = a.y - o.y;
    const t = (ax * ey - ay * ex) / den;
    const u = (ax * d.y - ay * d.x) / den;
    if (t <= EPS || u < -EPS || u > 1 + EPS) return null;
    return t;
  }

  // 点 o から向き d（単位ベクトル）へ進む光が、中心 c・半径 r の円に入るまでの道のり。入らなければ null。
  function rayCircle(o, d, c, r) {
    const fx = o.x - c.x;
    const fy = o.y - c.y;
    const b = fx * d.x + fy * d.y;
    const cc = fx * fx + fy * fy - r * r;
    const disc = b * b - cc;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const t0 = -b - s;
    const t1 = -b + s;
    if (t0 > EPS) return t0;
    if (t1 > EPS) return EPS; // 円の中から出る光は、すぐに当たっているとする
    return null;
  }

  // 引いた長さを「歩」の整数にそろえる。half 歩に満たない長さは 0（描かない）。
  function snapSteps(length, maxSteps) {
    if (!(length >= 0.5)) return 0;
    return clamp(Math.round(length), 1, maxSteps);
  }

  return { EPS, dist, clamp, rotate, circleIntersections, distToLine, reflectAcrossLine, reflectDir, raySegment, rayCircle, snapSteps };
});
