// 「レーザー」の光の道すじと面データが、本当の反射で描かれ、誤った理解を招かない配置かを数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const geo = require('../js/geometry.js');
const L = require('../js/laser-levels.js');

const DEG = Math.PI / 180;
const builds = []; // 鏡を回す面（面1・面3）
const asks = []; // 面2「はねる先」の問題。1問ごとに、レーザーと鏡を入れた面の形にする
L.DEFS.forEach((def, fi) => {
  for (const r of [0.1, 0.9]) { // 0.1: 裏返す / 0.9: そのまま
    const lv = L.build(def, () => r);
    if (!lv.predict) builds.push({ fi, lv });
    else lv.questions.forEach((q) => asks.push({ lv: { laser: q.laser, mirror: q.mirror }, q }));
  }
});
const railSamples = [];
for (let x = L.RAIL.x0; x <= L.RAIL.x1 + 1e-9; x += 0.1) railSamples.push({ x, y: L.RAIL.y0 }, { x, y: L.RAIL.y1 });
for (let y = L.RAIL.y0; y <= L.RAIL.y1 + 1e-9; y += 0.1) railSamples.push({ x: L.RAIL.x0, y }, { x: L.RAIL.x1, y });

test('はね返った光は、入る角と出る角がいつも等しい（鏡のどの向きでも）', () => {
  for (const { lv } of builds) {
    for (let k = 0; k < 720; k++) {
      const tr = L.trace(lv, (k / 720) * Math.PI * 2, null);
      if (!tr.bounce) continue; // 光と鏡が平行のとき
      assert.ok(Math.abs(tr.bounce.alphaIn - tr.bounce.alphaOut) < 1e-9);
      // 光は鏡の支点に当たる
      assert.ok(geo.dist(tr.bounce.at, lv.mirror) < 1e-9);
    }
  }
});

test('鏡の裏に当たった光も、表と同じようにはね返る', () => {
  for (const { lv } of builds) {
    const d = L.laserDir(lv);
    // 表の向きが光と同じ向き（裏がレーザーを向く）
    const theta = Math.atan2(-d.x, d.y) + 0.3;
    const n = L.mirrorNormal(theta);
    assert.ok(d.x * n.x + d.y * n.y > 0);
    const tr = L.trace(lv, theta, null);
    assert.ok(tr.bounce);
    assert.ok(Math.abs(tr.bounce.alphaIn - tr.bounce.alphaOut) < 1e-9);
    // 鏡を半回転させて表で受けたときと、同じ道すじになる
    const front = L.trace(lv, theta + Math.PI, null);
    assert.equal(tr.stop, front.stop);
    assert.ok(geo.dist(tr.end, front.end) < 1e-9);
    // 裏で受けても、的に当たる
    for (const t of lv.targets) assert.ok(L.trace(lv, L.aim(lv, t) + Math.PI, t).hit);
  }
});

test('どの的にも、当たる鏡の向きがあり、その幅は 4 度以上（指で合わせられる）', () => {
  for (const { lv } of builds) {
    for (const t of lv.targets) {
      assert.ok(L.trace(lv, L.aim(lv, t), t).hit, `的 (${t.x}, ${t.y})`);
      const w = L.hitWidth(lv, t) / DEG;
      assert.ok(w >= 4, `的 (${t.x}, ${t.y}) の幅 ${w.toFixed(1)} 度`);
    }
  }
});

test('どの的も、光が鏡に12度以上の角で当たって返る場所にある（かすめる反射は素通りに見える）', () => {
  for (const { lv } of builds) {
    for (const t of lv.targets) {
      const tr = L.trace(lv, L.aim(lv, t), t);
      assert.ok(tr.bounce.alphaIn >= 12 * DEG, `的 (${t.x}, ${t.y}): ${(tr.bounce.alphaIn / DEG).toFixed(1)} 度`);
    }
  }
});

test('レーザーから鏡までの光は、どの的にもかからない（はね返る前に当たらない）', () => {
  for (const { lv } of builds) {
    for (const t of lv.targets) {
      const a = lv.laser, b = lv.mirror;
      const len = geo.dist(a, b);
      const u = ((t.x - a.x) * (b.x - a.x) + (t.y - a.y) * (b.y - a.y)) / (len * len);
      const c = { x: a.x + (b.x - a.x) * geo.clamp(u, 0, 1), y: a.y + (b.y - a.y) * geo.clamp(u, 0, 1) };
      assert.ok(geo.dist(c, t) > L.HIT_R + 1.0);
    }
  }
});

test('的は部屋の中にあり、鏡やレーザーから離れている', () => {
  for (const { lv } of builds) {
    for (const t of lv.targets) {
      assert.ok(t.x - L.TARGET_R > L.ROOM.x0 && t.x + L.TARGET_R < L.ROOM.x1 && t.y - L.TARGET_R > L.ROOM.y0 && t.y + L.TARGET_R < L.ROOM.y1);
      assert.ok(geo.dist(t, lv.mirror) > L.MIRROR_HALF + L.TARGET_R + 1.2);
      assert.ok(geo.dist(t, lv.laser) > L.LASER_R + L.TARGET_R + 1.5);
    }
  }
});

test('面のはじめの鏡は、表がレーザーを向き、最初の的には当たらない', () => {
  for (const { lv } of builds) {
    const tr = L.trace(lv, lv.start, lv.targets[0]);
    assert.ok(tr.bounce, '表に当たる');
    assert.ok(!tr.hit);
  }
});

test('面3: 鏡の表を的に向けても、レーザーと的のまんなかに向けても、当たらない', () => {
  for (const { fi, lv } of builds) {
    if (fi !== 2) continue;
    for (const t of lv.targets) {
      assert.ok(!L.trace(lv, L.facing(lv, t), t).hit, `表を的に向ける (${t.x}, ${t.y})`);
      const mid = { x: (lv.laser.x + t.x) / 2, y: (lv.laser.y + t.y) / 2 };
      assert.ok(!L.trace(lv, L.facing(lv, mid), t).hit, `表をまんなかに向ける (${t.x}, ${t.y})`);
      // 鏡からの距離が、レーザーと的とでそろっていない
      assert.ok(Math.abs(geo.dist(t, lv.mirror) - geo.dist(lv.laser, lv.mirror)) > 1.5);
    }
  }
});

test('面3: 的の向きはいろいろ（光を来た方へ返す的も、前へ送る的もある）', () => {
  for (const { fi, lv } of builds) {
    if (fi !== 2) continue;
    const c = lv.mirror;
    const u = { x: lv.laser.x - c.x, y: lv.laser.y - c.y };
    const turns = lv.targets.map((t) => {
      const v = { x: t.x - c.x, y: t.y - c.y };
      return Math.acos((u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y))) / DEG;
    });
    assert.ok(turns.some((a) => a < 60), `来た方へ近い的 ${turns.map((a) => a.toFixed(0))}`);
    assert.ok(turns.some((a) => a > 120), `前へ送る的 ${turns.map((a) => a.toFixed(0))}`);
  }
});

test('面3の的の順番は遊ぶたびに変わる。面ごとに左右が裏返る', () => {
  const keys = new Set();
  for (const r of [0.05, 0.3, 0.55, 0.8]) {
    let k = r;
    keys.add(JSON.stringify(L.build(L.DEFS[2], () => { k = (k * 9301 + 0.49297) % 1; return k; }).targets));
  }
  assert.ok(keys.size >= 2);
  assert.notEqual(L.build(L.DEFS[0], () => 0.1).laser.x, L.build(L.DEFS[0], () => 0.9).laser.x);
});

test('面2: どの問題も、光は鏡の表ではね返り、その光がレールを横切る場所に的を置くと当たる', () => {
  assert.equal(asks.length, 8);
  for (const { lv, q } of asks) {
    const tr = L.trace(lv, q.theta, null);
    assert.ok(tr.bounce && tr.stop === 'wall', 'はね返って壁まで届く（レーザーに戻らない）');
    assert.ok(Math.abs(tr.bounce.alphaIn - tr.bounce.alphaOut) < 1e-9);
    const ans = L.railAnswer(lv, q.theta);
    assert.ok(geo.dist(L.railPoint(ans), ans) < 1e-9, '答えはレールの上');
    assert.ok(L.trace(lv, q.theta, ans).hit);
  }
});

test('面2: レールのどこに的を置いても、はね返る前の光やレーザーの機械・鏡にかからない', () => {
  for (const { lv, q } of asks) {
    for (const p of railSamples) {
      assert.ok(geo.dist(p, lv.laser) > L.TARGET_R + L.LASER_R + 0.2, `レーザーに近い (${p.x.toFixed(1)}, ${p.y.toFixed(1)})`);
      assert.ok(geo.dist(p, lv.mirror) > L.MIRROR_HALF + L.TARGET_R + 1.0);
      const tr = L.trace(lv, q.theta, p);
      if (tr.hit) assert.ok(tr.bounce, `はね返る前に当たる (${p.x.toFixed(1)}, ${p.y.toFixed(1)})`);
    }
  }
});

test('面2: 当たる場所はレールの上のひとつづきで、的をはじめの場所に置いたままでは当たらない', () => {
  for (const { lv, q } of asks) {
    const ans = L.railAnswer(lv, q.theta);
    assert.ok(!L.trace(lv, q.theta, q.start).hit);
    assert.ok(geo.dist(L.railPoint(q.start), q.start) < 1e-9, 'はじめの場所はレールの上');
    assert.ok(geo.dist(q.start, ans) > 3);
    const n = L.mirrorNormal(q.theta);
    assert.ok((q.start.x - lv.mirror.x) * n.x + (q.start.y - lv.mirror.y) * n.y > 1, 'はじめの場所は鏡の表がわ');
    for (const p of railSamples) {
      if (L.trace(lv, q.theta, p).hit) assert.ok(geo.dist(p, ans) < 2 * L.HIT_R + 1.5, `答えから遠い場所で当たる (${p.x.toFixed(1)}, ${p.y.toFixed(1)})`);
    }
  }
});

test('面2: 的のはじめの場所は、的への角が入る角より広すぎるものも、せますぎるものもある（ずれの大きさもいろいろ）', () => {
  const diffs = asks.slice(0, 4).map(({ lv, q }) => {
    const b = L.trace(lv, q.theta, null).bounce;
    const u = { x: q.start.x - b.at.x, y: q.start.y - b.at.y };
    const guess = Math.acos((u.x * b.mOut.x + u.y * b.mOut.y) / Math.hypot(u.x, u.y));
    return (guess - b.alphaIn) / DEG;
  });
  assert.ok(diffs.filter((d) => d > 15).length >= 2 && diffs.filter((d) => d < -15).length >= 2, diffs.map((d) => d.toFixed(0)).join(','));
  assert.ok(Math.max(...diffs.map(Math.abs)) - Math.min(...diffs.map(Math.abs)) > 15);
});

test('面2: 鏡の表が向いているほうに置いても、光が来たほうに置いても、当たらない', () => {
  for (const { lv, q } of asks) {
    const tr = L.trace(lv, q.theta, null);
    const n = L.mirrorNormal(q.theta);
    const along = (d) => { // 鏡から向き d へ進んでレールに着く場所
      let p = { x: lv.mirror.x, y: lv.mirror.y };
      for (let k = 0; k < 400; k++) {
        const nx = { x: p.x + d.x * 0.05, y: p.y + d.y * 0.05 };
        if (nx.x < L.RAIL.x0 || nx.x > L.RAIL.x1 || nx.y < L.RAIL.y0 || nx.y > L.RAIL.y1) break;
        p = nx;
      }
      return L.railPoint(p);
    };
    assert.ok(!L.trace(lv, q.theta, along(n)).hit, '表が向いているほう');
    assert.ok(!L.trace(lv, q.theta, along(tr.bounce.inDir)).hit, '光が来たほう');
  }
});

test('面2: 入る角は浅いものから深いものまである。問題の順番は遊ぶたびに変わる', () => {
  const al = asks.slice(0, 4).map((a) => L.trace(a.lv, a.q.theta, null).bounce.alphaIn / DEG);
  assert.ok(Math.min(...al) < 30 && Math.max(...al) > 60, al.map((a) => a.toFixed(0)).join(','));
  assert.ok(al.every((a) => a >= 12));
  const keys = new Set();
  for (const r of [0.05, 0.3, 0.55, 0.8]) {
    let k = r;
    keys.add(JSON.stringify(L.build(L.DEFS[1], () => { k = (k * 9301 + 0.49297) % 1; return k; }).questions));
  }
  assert.ok(keys.size >= 2);
});

test('どまんなか: 光の線が的のしんにかかったときだけ。当たっても、しんを外れていれば数えない', () => {
  for (const { lv } of builds) {
    for (const t of lv.targets) {
      const a = L.aim(lv, t);
      const tr = L.trace(lv, a, t);
      assert.ok(L.centerOffset(tr, t) < 1e-6 && L.bullseye(tr, t), 'まんなかへ送る向きは、どまんなか');
      // 当たる幅のはしのほうは、当たるが、どまんなかではない
      let found = false;
      for (let k = 1; k < 400 && !found; k++) {
        const e = L.trace(lv, a + k * 0.05 * DEG, t);
        if (!e.hit) break;
        if (!L.bullseye(e, t)) {
          found = true;
          assert.ok(L.centerOffset(e, t) > L.CORE_R + L.BEAM_HALF && L.centerOffset(e, t) <= L.HIT_R + 1e-9);
        }
      }
      assert.ok(found, 'どまんなかでない当たりがある');
      assert.ok(!L.bullseye(L.trace(lv, a + 40 * DEG, t), t), '外れは、どまんなかではない');
    }
  }
  for (const { lv, q } of asks) {
    const ans = L.railAnswer(lv, q.theta);
    assert.ok(L.bullseye(L.trace(lv, q.theta, ans), ans), '面2: 光がレールを横切る場所ちょうどは、どまんなか');
    const edge = railSamples.filter((p) => L.trace(lv, q.theta, p).hit && !L.bullseye(L.trace(lv, q.theta, p), p));
    assert.ok(edge.length >= 2, '面2: どまんなかでない当たりの場所がある');
  }
  assert.ok(L.CORE_R + L.BEAM_HALF < L.HIT_R / 2);
});

test('レールの上の点: 部屋のどこを指しても、いちばん近いレールの上へ寄る', () => {
  assert.deepEqual(L.railPoint({ x: 0, y: 3.9 }), { x: 0, y: L.RAIL.y1 });
  assert.deepEqual(L.railPoint({ x: -9, y: 1 }), { x: L.RAIL.x0, y: 1 });
  assert.deepEqual(L.railPoint({ x: 6.9, y: 0 }), { x: L.RAIL.x1, y: 0 });
  assert.deepEqual(L.railPoint({ x: 20, y: -20 }), { x: L.RAIL.x1, y: L.RAIL.y0 });
});

test('鏡は、指をゆっくり動かすと細かく、さっと動かすと指と同じだけ回る', () => {
  assert.equal(L.turnGain(0), 0.2);
  assert.equal(L.turnGain(40), 0.2);
  assert.equal(L.turnGain(400), 1);
  for (let v = 0; v < 300; v += 5) assert.ok(L.turnGain(v + 5) >= L.turnGain(v));
});

test('ゆっくりなら、どまんなかの幅が、いちばん小さい画面でも指の4ピクセル以上ある', () => {
  const unit = (390 - 24) / (L.ROOM.x1 - L.ROOM.x0); // 390x844 の1目もり
  for (const def of L.DEFS.filter((d) => !d.predict)) {
    const lv = L.build(def, () => 0.9);
    for (const t of lv.targets) {
      const mid = L.aim(lv, t);
      let w = 0;
      for (const s of [-1, 1]) for (let k = 0; L.bullseye(L.trace(lv, mid + s * k, t), t); k += 0.0005) w += 0.0005;
      assert.ok((w * L.MIRROR_HALF * unit) / L.turnGain(0) > 4, `${JSON.stringify(t)}`);
    }
  }
});

test('指をはなす瞬間のぶれは、速い動きに数えない', () => {
  let v = 0;
  for (let i = 0; i < 30; i++) v = L.smoothSpeed(v, 0.5, 16); // ゆっくり（約31ピクセル／秒）
  assert.equal(L.turnGain(v), 0.2);
  assert.ok(L.turnGain(L.smoothSpeed(v, 4, 8)) < 0.5); // 4ピクセルのぶれ
  // さっと動かしつづければ、0.2秒で指と同じになる
  v = 0;
  for (let i = 0; i < 12; i++) v = L.smoothSpeed(v, 6, 16);
  assert.equal(L.turnGain(v), 1);
});
