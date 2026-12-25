// 「島の地図」の、島の形と、木・山・貝の置き場所。DOM に触れないので Node でも検証できる。
//
// 決まり:
//   - 島の形は、島ごとに変える: 円の島は丸く、鏡の島は左右が同じ、形の島は六角形
//   - 鏡の島の木・山・石は、左右のまったく同じ所に置く（鏡の島らしさを崩さない）
//   - 木や山は、場所の札・題名・はた・島の名前・小道にかからない所だけに置く
//   - 同じ画面の大きさなら、いつも同じ所に置く（ちらつかない）
// 絵は js/island-land.js。場所の並びは js/island-map-data.js の layout。
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./scenery.js') : root.Euclid.scenery, node ? require('./island-map-data.js') : root.Euclid.islandMapData);
  if (node) {
    module.exports = api;
  } else {
    root.Euclid.islandLandData = api;
  }
})(typeof self !== 'undefined' ? self : this, function (scenery, map) {
  'use strict';

  const TAU = Math.PI * 2;
  const SLIM = 0.965; // となりの島や画面のはしと、くっつかないように、島の枠より少し細く
  const SAND = 0.985; // 砂浜のふち（島の形を1として）
  const PATH_Y = 0.75; // 小道が通る高さ（場所のまんなかから下へ、札の半径を1として）

  // 島のふち（大きさ1の形）。a: まんなかからの向き
  const EDGES = {
    circle: function (a) { return 1 + 0.018 * Math.sin(a * 3 + 0.6) + 0.012 * Math.sin(a * 5); },
    mirror: function (a) { // 左右が同じ。上と下が少しくぼむ
      const c = Math.cos(a);
      return 1 - 0.07 * Math.exp(-c * c * 22) * (Math.sin(a) < 0 ? 1.5 : 1) + 0.028 * Math.cos(a * 4);
    },
    shape: function (a) { // 左右の辺が縦の六角形。角は丸める
      const side = TAU / 6, t = ((a + side / 2) % side + side) % side - side / 2;
      return Math.min(1.1 * Math.cos(side / 2) / Math.cos(t), 1.045);
    },
  };

  // 島のふちの上の点。k: 大きさ（横）、ky: 大きさ（縦。無ければ k と同じ）、dy: 下へずらす
  function edgePoint(isl, a, k, ky, dy) {
    const e = EDGES[isl.key](a);
    return { x: isl.cx + Math.cos(a) * isl.rx * SLIM * e * k, y: isl.cy + (dy || 0) + Math.sin(a) * isl.ry * e * (ky || k) };
  }

  // 点が、大きさ k（横）・ky（縦）の島の中にあるか
  function inside(isl, x, y, k, ky) {
    const X = (x - isl.cx) / (isl.rx * SLIM), Y = (y - isl.cy) / isl.ry;
    return Math.hypot(X / k, Y / (ky || k)) < EDGES[isl.key](Math.atan2(Y, X));
  }

  // 島の名前の札（まんなか x, y、大きさ w, h、文字の大きさ F）
  function nameSign(isl) {
    const n = map.units(isl.name); // 英語の名前は長いので、字を小さくする（左上の、エンディングの船にかからない）
    const F = Math.min(isl.nameH * 0.5, isl.w * 0.075, 30, n > 3 ? isl.w * 0.3 / (1.04 * n + 1) : Infinity);
    return { x: isl.cx, y: isl.y0 + isl.nameH * 0.52, w: F * 1.04 * n + F, h: F * 2.05, F: F };
  }

  // 作品名の文字の大きさと高さ
  function workSign(lay, w) { return { x: w / 2, y: lay.header * 0.5, F: Math.min(lay.header * 0.54, w * 0.07, 50), PITCH: 1.05 }; }

  // 物を置かない四角
  function keepOut(lay, isl, U) {
    const boxes = [];
    lay.spots.forEach(function (s) {
      boxes.push({ x: s.x - s.r - 3, y: s.y - s.r - 3, w: s.r * 2 + 6, h: s.r * 2 + 8 });
      const f = map.flagBox(lay, s), b = map.label(lay, s);
      boxes.push({ x: f.x - 4, y: f.y - 2, w: f.w + 6, h: f.h + s.r * 0.4 });
      if (b) boxes.push({ x: b.box.x - 3, y: b.box.y - 2, w: b.box.w + 6, h: b.box.h + 5 });
    });
    lay.islands.forEach(function (o) {
      const n = nameSign(o);
      boxes.push({ x: n.x - n.w / 2 - 4, y: n.y - n.h / 2 - 4, w: n.w + 8, h: n.h + 10 });
    });
    const mine = lay.spots.filter(function (s) { return s.island === isl.key; });
    for (let k = 1; k < mine.length; k++) { // 小道
      const a = mine[k - 1], b = mine[k], ya = a.y + a.r * PATH_Y, yb = b.y + b.r * PATH_Y;
      for (let t = 0; t <= 1; t += 0.1) boxes.push({ x: a.x + (b.x - a.x) * t - U * 0.35, y: ya + (yb - ya) * t * t * (3 - 2 * t) - U * 0.2, w: U * 0.7, h: U * 0.45 });
    }
    return boxes;
  }

  // 根もとのまんなかが (x, y) で、はば w・高さ h の物が、四角のどれかにかかるか
  function blocked(boxes, x, y, w, h) {
    return boxes.some(function (b) { return x + w / 2 > b.x && x - w / 2 < b.x + b.w && y > b.y && y - h < b.y + b.h; });
  }

  // その島のしるしになる山。いちばん大きく置ける所をさがす（無ければ null）。s: はばの半分、h: 高さ
  function findHill(isl, boxes, U) {
    const N = 12;
    let best = null;
    for (let j = 0; j <= 2 * N; j++) {
      for (let i = 0; i <= 2 * N; i++) {
        if (isl.key === 'mirror' && i !== N) continue; // 左右のまんなかに置く
        const x = isl.cx + (i / N - 1) * isl.rx, y = isl.cy + (j / N - 1) * isl.ry;
        for (let s = Math.min(isl.rx, isl.ry) * 0.9; s > U * 1.1 && !(best && s <= best.s); s *= 0.9) {
          const h = s * (isl.key === 'mirror' ? 1 : 0.95);
          if (blocked(boxes, x, y, s * 2, h)) continue;
          const onLand = [-1, 1].every(function (d) { return inside(isl, x + d * s, y, 0.9, 0.84); })
            && [-0.55, 0, 0.55].every(function (d) { return inside(isl, x + d * s, y - h, 0.9, 1.02); });
          if (onLand) { best = { kind: 'hill', x: x, y: y, s: s, h: h }; break; }
        }
      }
    }
    return best;
  }

  // 島 i の絵に要る数をすべて決める。
  // U: 木の大きさのもと、thick: 島の厚み、gx・gy: 草地の大きさ、dots: 砂のつぶ、patches: 草地のまだら、
  // things: 置く物（奥から順）。kind と、根もと x, y、大きさ s、はば w・高さ h（置き場所を決めるときの大きさ）、flip: 左右を返す
  function plan(lay, i, w, h) {
    const isl = lay.islands[i];
    const q = scenery.rng(21 + i * 7);
    const U = Math.max(15, Math.min(26, Math.min(w, h) * 0.03));
    const gx = 0.86, gy = lay.wide ? 0.86 : 0.82;
    const mirror = isl.key === 'mirror';
    const spread = function (c, r) { return c + (q() * 2 - 1) * r; };
    const dots = [], patches = [];
    for (let k = 0; k < 90; k++) dots.push({ x: spread(isl.cx, isl.rx), y: spread(isl.cy, isl.ry), r: 0.8 + q() * 1.2 });
    for (let k = 0; k < 26; k++) patches.push({ x: spread(isl.cx, isl.rx), y: spread(isl.cy, isl.ry), r: U * (0.8 + q() * 1.8), light: k % 2 === 1 });

    const boxes = keepOut(lay, isl, U);
    const things = [];
    const hill = findHill(isl, boxes, U);
    if (hill) {
      things.push(hill);
      boxes.push({ x: hill.x - hill.s * 0.95, y: hill.y - hill.h, w: hill.s * 1.9, h: hill.h });
    }
    // tries 回ためして、あいている所に置く。make(q, z) が、物の種類と大きさを決める（z: 大きさのめやす）
    const roots = [];
    const put = function (tries, ground, size, make) {
      for (let k = 0; k < tries; k++) {
        const x = spread(isl.cx, isl.rx), y = spread(isl.cy, isl.ry), z = size * (0.8 + q() * 0.45), m = make(q, z);
        const tw = z * 0.9, th = z * 1.05;
        const free = function (X) {
          return ground(X, y) && !blocked(boxes, X, y, tw, th)
            && !roots.some(function (o) { return Math.abs(o.x - X) < (z + o.z) * 0.3 && Math.abs(o.y - y) < (z + o.z) * 0.17; });
        };
        const xs = mirror ? [x, 2 * isl.cx - x] : [x];
        if (mirror && Math.abs(xs[0] - xs[1]) < z) continue; // まんなかで重なる
        if (!xs.every(free)) continue;
        xs.forEach(function (X, n) {
          roots.push({ x: X, y: y, z: z });
          things.push(Object.assign({ x: X, y: y, w: tw, h: th, flip: n === 1 }, m));
        });
      }
    };
    const grass = function (x, y) { return inside(isl, x, y, gx - 0.07, gy - 0.08); };
    const sand = function (x, y) { return inside(isl, x, y, 0.94, 0.93) && !inside(isl, x, y, gx + 0.03, gy + 0.05); };
    const forest = function (x, y) { // 木のかたまりと、あき地（島のまんなかから見た場所で決める）
      const X = (mirror ? Math.abs(x - isl.cx) : x - isl.cx) / U, Y = (y - isl.cy) / U;
      return grass(x, y) && Math.sin(X * 0.42) + Math.sin(Y * 0.5 + X * 0.13 + 1) > -0.35;
    };
    put(420, forest, U * 1.3, function (q, z) {
      const t = q() * 3 | 0, r = q();
      if (isl.key === 'circle') return r < 0.16 ? { kind: 'palm', s: z * 1.25, lean: r < 0.08 ? 0.2 : -0.2 } : { kind: 'roundTree', s: z, tone: t };
      if (mirror) return { kind: 'pointTree', s: z * 1.05, tone: t === 1 ? 0 : t };
      return r < 0.55 ? { kind: 'pointTree', s: z * 1.05, tone: r < 0.3 ? 1 : 0 } : { kind: 'roundTree', s: z, tone: 1 };
    });
    put(60, sand, U * 1.5, function (q, z) {
      const r = q(), a = q() * TAU;
      if (r < 0.34 && !mirror) return { kind: 'palm', s: z * 1.15, lean: a > 3 ? 0.22 : -0.22 };
      if (r < 0.55) return { kind: 'rock', s: z * 0.5 };
      if (r < 0.75) return { kind: 'starfish', s: z * 0.2, turn: a };
      return { kind: 'shell', s: z * 0.24, color: r < 0.87 ? '#ffc2c8' : '#fff3df' };
    });
    put(70, grass, U * 0.7, function (q, z) {
      const r = q();
      if (r < 0.6) return { kind: 'tuft', s: z * 0.6, color: 'rgba(45, 130, 70, 0.6)' };
      return { kind: 'flower', s: z * 0.24, color: ['#ffffff', '#ff9fb0', '#ffd35c'][(r * 50 | 0) % 3] };
    });
    things.sort(function (a, b) { return a.y - b.y; }); // 手前の物を、あとに描く
    return { U: U, thick: thickness(isl), gx: gx, gy: gy, dots: dots, patches: patches, things: things };
  }

  // 島の厚み（手前のがけ）
  function thickness(isl) { return Math.max(6, Math.min(isl.rx, isl.ry) * 0.07); }

  return { SAND: SAND, PATH_Y: PATH_Y, edgePoint: edgePoint, inside: inside, nameSign: nameSign, workSign: workSign, thickness: thickness, plan: plan };
});
