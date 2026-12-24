// 面2: 面データが「どの2本の輪から引いても山場が起き、しかも誤った理解を招かない配置」に
// なっているかを数値で確かめる。
// 面1: 貝がらの輪と2つの宝が、いつも陸に入ることなどを確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const geo = require('../js/geometry.js');
const levels = require('../js/treasure-map-levels.js');

// 指で押し分けられる最小の間隔（歩）。掘る当たり判定は約0.55歩なので、その2倍より広く取る
const MIN_GAP = 1.5;

const placements = [];
for (const mirror of [false, true]) {
  for (const angle of [0, 0.7, 2.1, 3.9, 5.5]) placements.push({ angle, mirror });
}

levels.DEFS.forEach((def, index) => {
  test(`面${index + 1}: 輪の道具は、はずれがたまるごとに1つずつ、3つまで出る`, () => {
    assert.equal(def.unlocks.length, 3);
    assert.ok(def.unlocks.every((n) => Number.isInteger(n) && n >= 1));
    assert.ok(def.unlocks[0] < def.unlocks[1] && def.unlocks[1] < def.unlocks[2]);
  });

  for (const placement of placements) {
    const name = `面${index + 1} (angle=${placement.angle}, mirror=${placement.mirror})`;
    const lv = levels.build(def, placement);
    const byId = Object.fromEntries(lv.landmarks.map((m) => [m.id, m]));

    test(`${name}: 手がかりは3つとも、宝からその目印までの歩数`, () => {
      assert.equal(lv.landmarks.length, 3);
      for (const m of lv.landmarks) assert.ok(Math.abs(geo.dist(m.pos, lv.treasure) - m.steps) < 1e-9);
    });

    test(`${name}: どの2つの手がかりでも2か所が残り、残りの1つがはっきり1か所に決める`, () => {
      assert.equal(lv.decoys.length, 3);
      for (const dc of lv.decoys) {
        const [a, b] = dc.pair.map((id) => byId[id]);
        const other = byId[dc.other];
        const hits = geo.circleIntersections(a.pos, a.steps, b.pos, b.steps);
        assert.equal(hits.length, 2, '輪は接するのではなく、2点でまじわる');
        // もう一方の場所も、その2つの手がかりにはちょうど合う
        assert.ok(Math.abs(geo.dist(a.pos, dc.pos) - a.steps) < 1e-9);
        assert.ok(Math.abs(geo.dist(b.pos, dc.pos) - b.steps) < 1e-9);
        assert.ok(geo.dist(lv.treasure, dc.pos) >= MIN_GAP);
        // 残りの手がかりの輪は、もう一方の場所から1歩以上はなれて通る
        const d = geo.dist(other.pos, dc.pos);
        assert.ok(Math.abs(d - other.steps) >= 1);
        // どの歩数で引いても「かすめる」ことがない（通るか通らないかが目で分かる）
        assert.ok(Math.abs(d - Math.round(d)) >= 0.15);
        // 残りの目印が2つを結ぶ線の近くにあると、2か所を区別できない
        assert.ok(geo.distToLine(other.pos, a.pos, b.pos) >= 0.75);
      }
    });

    test(`${name}: 3本の輪でできる×は4か所。3本が通るのは宝だけ`, () => {
      const marks = [lv.treasure].concat(lv.decoys.map((dc) => dc.pos));
      for (let i = 0; i < marks.length; i++) {
        for (let j = i + 1; j < marks.length; j++) assert.ok(geo.dist(marks[i], marks[j]) >= MIN_GAP);
        for (const m of lv.landmarks) assert.ok(geo.dist(marks[i], m.pos) >= MIN_GAP);
        const fits = lv.landmarks.filter((m) => Math.abs(geo.dist(m.pos, marks[i]) - m.steps) < 0.02).length;
        assert.equal(fits, i === 0 ? 3 : 2);
      }
    });

    test(`${name}: 目印どうしが近すぎない`, () => {
      const [p, r, f] = lv.landmarks;
      assert.ok(geo.dist(p.pos, r.pos) >= 2.2);
      assert.ok(geo.dist(p.pos, f.pos) >= 2.2);
      assert.ok(geo.dist(r.pos, f.pos) >= 2.2);
    });
  }
});

// ---- 面1 ----

// 決まった種の乱数（毎回同じ結果にする）
function seeded(a) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const many = (index) => Array.from({ length: 300 }, (_, i) => levels.FIRST[index](seeded(i + 1)));
const SHORE_MIN = 0.94; // 岸のゆらぎで、島がいちばん小さくなる割合（js/treasure-map.js の shoreRadius）
const SHORE_IN = 0.25; // 岸からこれより内側だけ掘れる

test('面1の地図1: ヤシの木から3歩。輪は、岸がどんな形でも全部が陸に入る', () => {
  for (const lv of many(0)) {
    assert.equal(lv.kind, 'shell');
    assert.deepEqual(lv.landmarks.map((m) => [m.id, m.steps]), [['palm', 3]]);
    const off = geo.dist(lv.landmarks[0].pos, lv.center);
    assert.ok(off >= 0.5, '木は、島のまんなかからずれている');
    assert.ok(off + 3 + 0.4 <= lv.radius * SHORE_MIN - SHORE_IN, '輪の少し外がわまで陸');
  }
});

test('面1の地図1: はずれ2回までなら星', () => {
  assert.deepEqual([0, 2, 3, 40].map(levels.shellStar), [true, true, false, false]);
});

test('地図2と面2: 輪を引かず、はずれ5回までなら星', () => {
  assert.deepEqual([0, 5, 6, 99].map((n) => levels.ringStar(0, n)), [true, true, false, false]);
  assert.deepEqual([1, 2, 3].map((n) => levels.ringStar(n, 3)), [false, false, false]);
  // 輪の道具が出てすぐ（はずれ3回・5回）は、まだ星が残っていて、使うかどうかを選べる
  for (const n of [3, 5]) assert.equal(levels.ringStar(0, n), true);
});

test('面1の地図2: 両方の手がかりに合う所がちょうど2か所で、どちらにも宝がある', () => {
  const list = many(1);
  for (const lv of list) {
    assert.equal(lv.kind, 'pair');
    const [a, b] = lv.landmarks;
    const hits = geo.circleIntersections(a.pos, a.steps, b.pos, b.steps);
    assert.equal(hits.length, 2);
    assert.equal(lv.goals.length, 2);
    for (const g of lv.goals) {
      for (const m of lv.landmarks) {
        assert.ok(Math.abs(geo.dist(g, m.pos) - m.steps) < 1e-9);
        assert.ok(geo.dist(g, m.pos) >= MIN_GAP);
      }
    }
    assert.ok(geo.dist(lv.goals[0], lv.goals[1]) >= MIN_GAP);
    assert.deepEqual(lv.unlocks, [3, 5]);
  }
  // どちらが2歩かも、向きも、遊ぶたびに変わる
  const palmTwo = list.filter((lv) => lv.landmarks[0].steps === 2).length;
  assert.ok(palmTwo > 100 && palmTwo < 200);
  const quarters = new Set(list.map((lv) => Math.floor((Math.atan2(lv.landmarks[1].pos.y, lv.landmarks[1].pos.x) + Math.PI) / (Math.PI / 2))));
  assert.ok(quarters.size >= 4);
});

test('問題文: 目印と歩数が手がかりのとおりで、答えを先に言わない', () => {
  const lm = (id, steps) => ({ id, steps });
  const shell = levels.taskText('shell', [lm('palm', 3)], 0).join('／');
  assert.strictEqual(shell, 'ヤシの木から ちょうど 3ぽの ところに かいがらが あるよ／5こ みつけよう！');
  const pair = [lm('palm', 2), lm('rock', 3)];
  const before = levels.taskText('pair', pair, 0).join('／');
  assert.strictEqual(before, 'ヤシの木から 2ほ、いわから 3ぽ。／どちらも ちょうどの ところで たからを みつけよう！');
  assert.ok(!/2つ|もう/.test(before), '宝が2つあることは、1つ見つけるまで言わない');
  assert.match(levels.taskText('pair', pair, 1)[1], /もう 1つ/);
  assert.deepStrictEqual(levels.taskText('map', [lm('palm', 6), lm('rock', 4), lm('flag', 5)], 0),
    ['ヤシの木から 6ぽ、いわから 4ほ、はたから 5ほ。', '3つとも ちょうどの ところで たからを みつけよう！']);
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => levels.stepText(n).slice(-1)).join(''), 'ぽほぽほほぽほぽほ');
});

test('面1の地図2: どの向きでも、2つの輪が画面に収まる', () => {
  const pair = levels.FIRST[1];
  for (const first of [0.1, 0.9]) {
    for (let k = 0; k < 72; k++) {
      const seq = [first, k / 72];
      const lv = pair(() => seq.shift());
      // js/treasure-map.js の layout は、島の中心から上下左右に「島の半径 × 1.06 + 0.5」歩までを、必ず画面に入れる
      const room = lv.radius * 1.06 + 0.5;
      for (const m of lv.landmarks) {
        for (const axis of ['x', 'y']) {
          const reach = Math.abs(m.pos[axis] - lv.center[axis]) + m.steps;
          assert.ok(reach <= room - 0.2, `向き${k * 5}度の ${m.id}: ${reach.toFixed(2)} 歩 > ${room.toFixed(2)} 歩`);
        }
      }
    }
  }
});
