// 「ふたつの灯台」の判定を数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/shoot-levels.js');

const DEG = 180 / Math.PI;
const BOX = { xmax: 6.5, ymax: 10.5 }; // 縦長の画面でいちばんせまい広さ（本体の layout と同じ考え）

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
// 輪の海の側の点（角 t。中心から見た向き）
function ringAt(cfg, t) { return { x: L.R * Math.cos(t), y: cfg.c + L.R * Math.sin(t) }; }
function seaRing(cfg, n) {
  const out = [];
  for (let i = 0; i < n; i++) { const p = ringAt(cfg, (i / n) * Math.PI * 2); if (p.y >= L.YMIN) out.push(p); }
  return out;
}

test('灯台の置き方は、どれも半径5の輪の上（h² + c² = 25）', () => {
  for (const cfg of L.CONFIGS) assert.equal(cfg.h * cfg.h + cfg.c * cfg.c, 25, JSON.stringify(cfg));
});

test('輪の海の側なら、どこから見ても扇と同じ広さ（灯台からの遠さはばらばら）', () => {
  for (const cfg of L.CONFIGS) {
    const fan = L.fanAngle(cfg);
    const dists = [];
    for (const p of seaRing(cfg, 360)) {
      assert.ok(Math.abs(L.seenAngle(cfg, p) - fan) < 1e-9, `${JSON.stringify(cfg)} ${p.x},${p.y}`);
      dists.push(Math.hypot(p.x + cfg.h, p.y));
    }
    assert.ok(Math.max(...dists) - Math.min(...dists) > 3, '左の灯台からの遠さは、場所によって大きくちがう');
  }
  assert.ok(Math.abs(L.fanAngle(L.CONFIGS[1]) * DEG - 90) < 1e-9, '中心が灯台のまんなかなら、直角');
  assert.ok(Math.abs(L.fanAngle(L.CONFIGS[0]) * DEG - 53.13) < 0.01);
  assert.ok(L.fanAngle(L.CONFIGS[3]) * DEG > 90, '中心が陸の側なら、直角より広い');
});

test('輪の内がわ（海の側）では広く、外がわではせまく見える', () => {
  for (const cfg of L.CONFIGS) {
    const fan = L.fanAngle(cfg);
    for (let x = -10; x <= 10; x += 0.25) {
      for (let y = L.YMIN; y <= 12; y += 0.25) {
        const d = L.offRing(cfg, { x, y });
        if (Math.abs(d) < 1e-9) continue;
        const s = L.seenAngle(cfg, { x, y });
        if (d < 0) assert.ok(s > fan, `内 ${JSON.stringify(cfg)} ${x},${y}`);
        else assert.ok(s < fan, `外 ${JSON.stringify(cfg)} ${x},${y}`);
      }
    }
  }
});

test('輪に近ければ輪の上へ寄せてぴったりにし、遠ければ動かさない', () => {
  for (const cfg of L.CONFIGS) {
    const fan = L.fanAngle(cfg);
    let fits = 0;
    for (let x = -6.5; x <= 6.5; x += 0.05) {
      for (let y = L.YMIN; y <= 10.5; y += 0.05) {
        const r = L.place(cfg, { x, y }, BOX);
        const d = L.offRing(cfg, { x, y });
        if (r.fit) {
          fits++;
          assert.ok(Math.abs(d) <= L.SNAP + 1e-12, '寄せるのは近いときだけ');
          assert.ok(Math.abs(L.offRing(cfg, r.p)) < 1e-9, '寄せた先は輪の上');
          assert.ok(Math.abs(L.seenAngle(cfg, r.p) - fan) < 1e-9, '寄せた先では、本当に扇と同じ広さ');
          assert.ok(r.p.y >= L.YMIN && r.p.y <= BOX.ymax && Math.abs(r.p.x) <= BOX.xmax, '寄せた先も、動ける広さの中');
          assert.ok(Math.hypot(r.p.x - x, r.p.y - y) <= L.SNAP + 1e-9, '寄せる量は SNAP まで');
        } else {
          assert.ok(Math.abs(L.seenAngle(cfg, r.p) - fan) > 1e-6, 'ぴったりでないときは、広さもちがう');
          assert.deepEqual(r.p, { x, y }, '遠ければ、指の場所のまま');
        }
      }
    }
    assert.ok(fits > 0);
  }
});

test('船は岸に近づきすぎず、動ける広さの外へ出ない', () => {
  const cfg = L.CONFIGS[0];
  assert.deepEqual(L.place(cfg, { x: 0, y: -3 }, BOX).p, { x: 0, y: L.YMIN });
  assert.deepEqual(L.place(cfg, { x: 40, y: 40 }, BOX).p, { x: BOX.xmax, y: BOX.ymax });
});

test('船のはじめの場所は、輪の外のななめ横で、ぴったりではない', () => {
  for (let s = 1; s <= 300; s++) {
    for (const round of L.buildFace1(seeded(s))) {
      const b = round.boat;
      assert.ok(Math.abs(b.x) >= 5.6 && Math.abs(b.x) <= BOX.xmax, `x ${b.x}`);
      assert.ok(b.y >= L.YMIN && b.y <= BOX.ymax, `y ${b.y}`);
      assert.ok(L.offRing(round.cfg, b) > 0.5, '輪から十分はなれている');
      assert.equal(L.place(round.cfg, b, BOX).fit, false);
    }
  }
});

test('れんしゅうは、直角でも陸の側の中心でもない置き方を、遊ぶたびにくじで選ぶ', () => {
  const seen = new Set(), sides = new Set();
  for (let s = 1; s <= 200; s++) {
    const rounds = L.buildFace1(seeded(s));
    assert.equal(rounds.length, 1);
    const cfg = rounds[0].cfg;
    assert.ok(cfg.c > 0 && cfg.h !== 5, JSON.stringify(cfg));
    seen.add(cfg.h);
    sides.add(Math.sign(rounds[0].boat.x));
  }
  assert.equal(seen.size, 2, '2つの置き方がどちらも出る');
  assert.equal(sides.size, 2, '船は左からも右からも始まる');
});

// 点 p から、a と b を通るまっすぐな線までの遠さ
function lineDistance(a, b, p) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / Math.hypot(dx, dy);
}

test('3つのうきは、まっすぐには並ばない（3つめを置ける所は、2つを通るまっすぐな線から0.6歩以上はなれている）', () => {
  // うき2つ（MIN_GAP 以上はなれた、輪の上の点）を選び、3つめに置ける所（輪の上で、2つから MIN_GAP 以上）と線との遠さを見る
  let least = Infinity;
  for (const cfg of L.CONFIGS) {
    const ring = seaRing(cfg, 120).filter((p) => Math.abs(p.x) <= BOX.xmax && p.y <= BOX.ymax);
    for (let i = 0; i < ring.length; i++) {
      for (let j = i + 1; j < ring.length; j++) {
        const a = ring[i], b = ring[j];
        if (!L.farEnough([a], b)) continue;
        for (const p of ring) {
          if (!L.farEnough([a, b], p)) continue;
          least = Math.min(least, lineDistance(a, b, p));
        }
        // 線の上を船で動かしても、うき2つから MIN_GAP 以上はなれた所では、ぴったりにならないか、なっても線からはなれた所へ寄る
        const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy);
        for (let t = -20; t <= 20; t += 0.1) {
          const q = { x: a.x + (dx / n) * t, y: a.y + (dy / n) * t };
          const r = L.place(cfg, q, BOX);
          if (r.fit && L.farEnough([a, b], r.p)) least = Math.min(least, lineDistance(a, b, r.p));
        }
      }
    }
  }
  assert.ok(least >= 0.6, `いちばん近くても ${least.toFixed(3)} 歩`);
});

test('説明は1行か2行で、答え（輪・中心・角度）を書かない', () => {
  const texts = [];
  for (const done of [false, true]) for (const near of [false, true]) for (let floats = 0; floats <= 3; floats++) texts.push(L.hintText({ done, near, floats }));
  for (const t of texts) {
    assert.ok(t.length >= 1 && t.length <= 2);
    assert.doesNotMatch(t.join(''), /わ[がのをにへ]|まる|えん|ちゅうしん|まんなか|かくど|どの ひろさ/);
  }
});

test('近すぎて置けないとき: 近すぎる うきだけが選ばれ、説明は、うきに近いと言う（灯台に近いと読ませない）', () => {
  const a = { x: 0, y: 5 }, b = { x: 4, y: 5 };
  assert.deepEqual(L.tooClose([a, b], { x: 1, y: 5 }), [a]);
  assert.deepEqual(L.tooClose([a, b], { x: 2, y: 5 }), [a, b]);
  assert.deepEqual(L.tooClose([a, b], { x: -L.MIN_GAP, y: 5 }), []); // ちょうど MIN_GAP なら置ける
  for (const floats of [1, 2]) assert.match(L.hintText({ near: true, floats }).join(''), /うきに ちかすぎる/);
});

// ---- 面1・面2「まいごの こぶね」 ----

function rescues(n, fn) {
  for (const fi of [1, 2]) for (let s = 1; s <= n; s++) {
    const random = seeded(s * 7 + fi), cfg = L.rescueConfig(random);
    fn(fi, cfg, L.buildRescue(fi, cfg, random), s);
  }
}

test('開き a の道の上なら、どこから見ても2つの灯台の広さは a。道の内がわでは広く、外がわではせまい', () => {
  for (const h of [3.6, 4]) for (const a of [0.7, 0.9, 1.2, Math.PI / 2, 1.9]) {
    const cfg = { h, c: 4 }, road = L.roadOf(cfg, a), [t0, t1] = L.roadRange(road);
    for (let i = 0; i <= 60; i++) {
      const t = t0 + ((t1 - t0) * i) / 60, p = L.roadAt(road, t);
      assert.ok(p.y >= L.YMIN - 1e-9, '船が入れる所');
      assert.ok(Math.abs(L.seenAngle(cfg, p) - a) < 1e-9, `a=${a} t=${t}`);
      assert.ok(Math.abs(L.roadParam(road, p) - t) < 1e-9, '点から、道の上の向きへ戻せる');
      const inside = { x: p.x * 0.95, y: road.c + (p.y - road.c) * 0.95 }, outside = { x: p.x * 1.05, y: road.c + (p.y - road.c) * 1.05 };
      if (inside.y > 0.3) assert.ok(L.seenAngle(cfg, inside) > a);
      if (outside.y > 0.3) assert.ok(L.seenAngle(cfg, outside) < a);
    }
  }
});

test('開きが広い道ほど、小さく、岸に近い', () => {
  const cfg = { h: 4, c: 4 };
  const narrow = L.roadByFar(cfg, 8.5), wide = L.roadByFar(cfg, 4.8);
  assert.ok(wide.a > narrow.a && wide.r < narrow.r);
  assert.ok(Math.abs(narrow.c + narrow.r - 8.5) < 1e-9 && Math.abs(wide.c + wide.r - 4.8) < 1e-9);
});

test('面1は小船3せきで道1つ、面2は5せきで道2つ。どの小船も、自分の道の上にいて、画面の中', () => {
  const split = new Set();
  rescues(500, (fi, cfg, w) => {
    assert.equal(w.roads.length, fi);
    assert.equal(w.kids.length, fi === 1 ? 3 : 5);
    const counts = w.roads.map((_, i) => w.kids.filter((k) => k.road === i).length);
    if (fi === 2) split.add(counts.join());
    for (const k of w.kids) {
      assert.ok(Math.abs(L.seenAngle(cfg, k) - w.roads[k.road].a) < 1e-9);
      assert.ok(Math.abs(k.x) < BOX.xmax && k.y >= 1.5 && k.y <= L.farY(cfg));
      w.roads.forEach((r, j) => { if (j !== k.road) assert.ok(L.offRoad(r, k) > 1.35, 'ほかの道からは、船が道にすいつく遠さ（shoot-rescue.js の HOLD、1.3歩）より、はなれている'); });
      w.kids.forEach((q) => { if (q !== k) assert.ok(Math.hypot(q.x - k.x, q.y - k.y) > 1.7); });
      assert.ok(Math.hypot(k.x - w.boat.x, k.y - w.boat.y) > 1.6, '船は、小船のそばから始めない');
    }
  });
  assert.deepEqual([...split].sort(), ['2,3', '3,2'], '3せきの道は、大きいほうにも小さいほうにもなる');
});

test('小船どうしを、まっすぐ結んだ近道では、灯台の広さが変わる（はぐれる）', () => {
  let far = Infinity;
  rescues(300, (fi, cfg, w) => {
    w.kids.forEach((a, i) => w.kids.slice(i + 1).forEach((b) => {
      if (a.road !== b.road) return;
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      assert.ok(L.seenAngle(cfg, m) > w.roads[a.road].a + 1e-3);
    }));
    // 道の両はしの灯台のふもとを結ぶ、いちばん大きな近道
    const r = w.roads[0]; far = Math.min(far, L.offRoad(r, { x: 0, y: L.YMIN }));
  });
  assert.ok(far > 1.3);
});

test('面2の2つの道は、合わせた開きを寄せても、まざらない', () => {
  rescues(500, (fi, cfg, w) => {
    if (fi === 2) assert.ok(Math.abs(w.roads[0].a - w.roads[1].a) > 2 * L.SAME_ROAD + 0.1);
    w.roads.forEach((r) => assert.ok(r.a - w.fan > 0.3 && r.a < L.MAX_FAN, 'はじめの開きは、どの道とも合っていない'));
  });
});

test('小船の面の説明は2行までで、答え（輪・中心・角度）を書かない', () => {
  for (const face of [1, 2]) for (const clear of [false, true]) for (const lost of [false, true]) for (const train of [0, 2]) {
    for (const trips of [0, 1]) for (const lit of [false, true]) for (const beside of [false, true]) {
      const t = L.rescueHint({ face, clear, lost, train, trips, lit, beside });
      assert.ok(t.length <= 2);
      assert.doesNotMatch(t.join(''), /わ[がのをにへ]|まる|えん|ちゅうしん|まんなか|かくど|どの ひろさ|おなじ/);
    }
  }
});
