// 「水かがみの入り江」の問題と道の計算が、誤った理解を招かない配置かを数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const geo = require('../js/geometry.js');
const L = require('../js/water-levels.js');

// 場所を選ぶ問題（れんしゅう・面1）。面2は別に見る
const all = L.DEFS.slice(0, 2).flatMap((def, fi) => def.questions.map((q) => ({ q, fi })));
const perch = L.DEFS[2].questions.flat();
const heights = Array.from({ length: L.MAX_PERCH }, (_, i) => i + 1);
const pname = (q) => `面2 (${q.a}, ${q.b}, ${q.d})`;
const deg = (r) => r * 180 / Math.PI;
const [PRACTICE, MIRROR, PERCH] = L.DEFS; // れんしゅう・面1・面2
const label = (fi) => (fi ? `面${fi}` : 'れんしゅう');
const name = ({ q, fi }) => `${label(fi)} (${q.a}, ${q.b}, ${q.d})`;
// 決まった並びの乱数（回ごとに変える）
const seeded = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

test('れんしゅう1問と、面が2つ（6・5問）。高さは半分きざみで、画面に収まる', () => {
  assert.deepEqual(L.DEFS.map((d) => d.questions.length), [1, 6, 5]);
  assert.deepEqual(L.DEFS.map((d) => !!d.practice), [true, false, false]);
  assert.equal(L.FACES, 2);
  for (const it of all.concat(perch.map((q) => ({ q, fi: 2 })))) {
    for (const h of [it.q.a, it.q.b]) {
      assert.ok(Number.isInteger(h * 2) && h >= 1 && h <= L.MAX_HEIGHT, name(it));
    }
    assert.ok(Number.isInteger(it.q.d), name(it));
  }
});

test('いちばん短い場所は1つだけで、整数で決めた答えと、長さでくらべた答えが同じ', () => {
  for (const it of all) {
    const best = L.spots(it.q).filter((x) => L.isBest(it.q, x));
    assert.equal(best.length, 1, name(it));
    const lens = L.spots(it.q).map((x) => L.route(it.q, x).len);
    assert.equal(lens.indexOf(Math.min(...lens)), best[0], name(it));
    assert.equal(L.bestSpot(it.q), best[0]);
  }
});

test('となりの場所との長さの差は、横の距離の1.4%以上（ひものはしで見分けられる）', () => {
  for (const it of all) assert.ok(L.neighborGap(it.q) / it.q.d >= 0.014, `${name(it)}: ${(L.neighborGap(it.q) / it.q.d * 100).toFixed(2)}%`);
});

test('どの場所にタッチした道も、裏返すと同じ1か所（映った巣）に着く', () => {
  const p = { x: 0, y: 0 }, r = { x: 1, y: 0 };
  for (const it of all) {
    if (it.q.fish) continue;
    for (const x of L.spots(it.q)) {
      const rt = L.route(it.q, x);
      const m = geo.reflectAcrossLine(rt.goal, p, r);
      assert.deepEqual([m.x, m.y], [it.q.d, -it.q.b]);
      assert.deepEqual(rt.mirror, { x: it.q.d, y: -it.q.b });
      // 裏返しても長さは変わらない
      assert.ok(Math.abs(geo.dist(rt.touch, rt.mirror) - rt.len2) < 1e-12);
    }
  }
});

test('魚は水の中にあり、裏返さない（届け先がそのままの場所）', () => {
  const fish = all.filter((it) => it.q.fish);
  assert.equal(fish.length, 1);
  const rt = L.route(fish[0].q, 1);
  assert.ok(rt.goal.y < 0);
  assert.deepEqual(rt.goal, rt.mirror);
});

test('裏返した道が一直線になるのと、左右の角が同じになるのは、いちばん短い場所だけ', () => {
  for (const it of all) {
    for (const x of L.spots(it.q)) {
      const rt = L.route(it.q, x);
      const off = geo.distToLine(rt.touch, rt.start, rt.mirror);
      const diff = Math.abs(rt.alphaIn - rt.alphaOut) * 180 / Math.PI;
      if (L.isBest(it.q, x)) {
        assert.ok(off < 1e-9 && diff < 1e-9, `${name(it)} x=${x}`);
      } else {
        // 折れていることと、角のちがいが、目で見える
        assert.ok(off > 0.4, `${name(it)} x=${x}: 折れ目のずれ ${off.toFixed(2)}`);
        assert.ok(diff > 10, `${name(it)} x=${x}: 角の差 ${diff.toFixed(1)} 度`);
      }
    }
  }
});

test('かんたんな決めつけでは、面を通せない（各面で当たるのは1問まで）', () => {
  const rules = {
    'カモメの高さと同じだけ横へ': (q) => q.a,
    '巣の高さと同じだけ手前': (q) => q.d - q.b,
    'まんなか': (q) => q.d / 2,
    'カモメの真下': () => 0,
    '巣の真下': (q) => q.d,
  };
  L.DEFS.slice(0, 2).forEach((def, fi) => {
    for (const [rule, f] of Object.entries(rules)) {
      const n = def.questions.filter((q) => f(q) === L.bestSpot(q)).length;
      assert.ok(n <= 1, `${label(fi)}: 「${rule}」で ${n} 問当たる`);
    }
    // カモメから数えた番号も、同じ番号ばかりにしない
    const count = {};
    def.questions.forEach((q) => { const x = L.bestSpot(q); count[x] = (count[x] || 0) + 1; });
    assert.ok(Math.max(...Object.values(count)) <= 2, `${label(fi)}: 答えの番号 ${JSON.stringify(count)}`);
  });
});

test('高さがちがう問題では、低いほうの近くが答え。同じ高さの問題は、まんなか', () => {
  for (const it of all) {
    const x = L.bestSpot(it.q);
    if (it.q.a === it.q.b) assert.equal(x * 2, it.q.d);
    else assert.ok(it.q.a < it.q.b ? x * 2 < it.q.d : x * 2 > it.q.d, name(it));
  }
  // れんしゅうは高さがちがう。面1に、同じ高さ（まんなかが答え）が1問だけある
  assert.notEqual(PRACTICE.questions[0].a, PRACTICE.questions[0].b);
  assert.equal(MIRROR.questions.filter((q) => q.a === q.b).length, 1);
});

test('面1は、カモメのほうが高い問題と、巣のほうが高い問題が、2問ずつ', () => {
  const qs = MIRROR.questions.filter((q) => !q.fish);
  assert.equal(qs.filter((q) => q.a > q.b).length, 2);
  assert.equal(qs.filter((q) => q.a < q.b).length, 2);
});

test('れんしゅう: いちばん短い道だけでは裏返さない。ほかに2本そろってから', () => {
  const q = PRACTICE.questions[0];
  const b = L.bestSpot(q);
  assert.equal(L.revealReady(q, [b]), false);
  assert.equal(L.revealReady(q, [b, b, b]), false);
  assert.equal(L.revealReady(q, [b, 0]), false);
  assert.equal(L.revealReady(q, [b, 0, 0]), false);
  assert.equal(L.revealReady(q, [0, 1, 2]), false);
  assert.equal(L.revealReady(q, [b, 0, 1]), true);
  assert.equal(L.revealReady(q, [0, 1, b]), true);
});

// 面2で1回に出る、問題の組み合わせ（段ごとに2つのうちどちらか）
const plays = PERCH.questions.reduce((acc, alts) => acc.flatMap((p) => alts.map((q) => p.concat([q]))), [[]]);

test('面2: 答えの岩だなから飛ぶと、いちばん短い道がちょうど魚の所を通る。ほかの岩だなからだと、見て分かるだけ外れる', () => {
  for (const q of perch) {
    assert.ok(Number.isInteger(q.a) && heights.includes(q.a), pname(q));
    const fish = L.touchFrom(q, q.a);
    assert.ok(fish >= 1 && fish <= q.d - 1, `${pname(q)}: 魚が岩だなか巣の真下に近い`);
    for (const h of heights) {
      const x = L.touchFrom(q, h);
      if (h === q.a) continue;
      // 外れは、魚の体のはばから、さらに体の半分以上はなれる
      assert.ok(Math.abs(x - fish) >= L.CATCH_R * 1.9, `${pname(q)} 高さ${h}: ずれ ${Math.abs(x - fish).toFixed(2)}`);
    }
  }
});

test('面2: カモメが飛ぶのは、どの高さからでも本当にいちばん短い道で、裏返すと一直線（左右の角も同じ）', () => {
  for (const q of perch) {
    for (const h of heights) {
      const x = L.touchFrom(q, h);
      const rt = L.route(q, x, h);
      assert.equal(rt.start.y, h);
      assert.ok(geo.distToLine(rt.touch, rt.start, rt.mirror) < 1e-9 && Math.abs(rt.alphaIn - rt.alphaOut) < 1e-9);
      for (let t = 0; t <= q.d; t += 0.05) assert.ok(L.route(q, t, h).len >= rt.len - 1e-9, `${pname(q)} 高さ${h}`);
      // 浅すぎる道は、線を目でのばせない
      if (h === q.a) assert.ok(deg(rt.alphaIn) >= 25 && deg(rt.alphaIn) <= 60, `${pname(q)}: ${deg(rt.alphaIn).toFixed(0)} 度`);
    }
  }
});

test('面2: 道のりだけなら、いちばん低い岩だながいつも短い（だから「どの高さがいちばん短いか」とは聞かない）', () => {
  for (const q of perch) {
    const lens = heights.map((h) => L.route(q, L.touchFrom(q, h), h).len);
    assert.equal(lens.indexOf(Math.min(...lens)), 0);
  }
});

test('面2: かんたんな決めつけでは、5問のうち1問しか当たらない。答えの高さもかたよらない', () => {
  assert.equal(plays.length, 32);
  for (const p of plays) {
    const same = p.filter((q) => q.a === q.b).length;
    const diag = p.filter((q) => q.a + q.b === q.d).length; // 魚までの横の距離と同じ高さ
    assert.ok(same <= 1 && diag <= 1, `巣と同じ高さ ${same}、45度 ${diag}`);
    for (const h of heights) assert.ok(p.filter((q) => q.a === h).length <= 2, `高さ${h}の答えが多い`);
    // カモメが巣より低い問題と高い問題の、両方が出る
    assert.ok(p.some((q) => q.a < q.b) && p.some((q) => q.a > q.b));
  }
  // カモメはいちばん上から始まるので、いちばん上が答えの問題は無い（動かさずに当たってしまう）。ほかの高さは、全部答えになる
  assert.deepEqual([...new Set(perch.map((q) => q.a))].sort(), heights.slice(0, -1));
});

test('面2: 段が進むほど、魚からがけまでを長くのばす（むずかしくなる）', () => {
  const stretch = PERCH.questions.map((alts) => alts.map((q) => q.a / q.b));
  for (let i = 1; i < stretch.length; i++) assert.ok(Math.min(...stretch[i]) >= Math.max(...stretch[i - 1]) - 1e-9, `${i + 1}段め`);
});

test('組み立て: 問題はそろっていて、どの面にも左右の両方の向きが出る（1問だけのれんしゅうは、回ごとに変わる）。魚は1問めに出ない', () => {
  const practice = new Set();
  const seenPerch = new Set();
  const fishAt = new Set();
  let flips = 0, total = 0;
  for (let s = 0; s < 400; s++) {
    const rnd = seeded(s);
    L.DEFS.forEach((def, fi) => {
      const lv = L.build(def, rnd);
      assert.equal(lv.kind, def.kind);
      const key = (q) => [q.a, q.b, q.d, !!q.fish].join();
      if (fi === 2) {
        // 段の順のまま、どちらかが選ばれる。はじめの岩だなは、いつもいちばん上で、答えではない
        lv.questions.forEach((q, i) => {
          assert.ok(def.questions[i].map(key).includes(key(q)));
          assert.equal(q.start, L.MAX_PERCH);
          assert.notEqual(q.start, q.a);
          assert.equal(q.catchX, L.touchFrom(q, q.a));
          seenPerch.add(key(q));
        });
      } else assert.deepEqual(lv.questions.map(key).sort(), def.questions.map(key).sort());
      if (def.practice) practice.add(lv.questions[0].flip);
      else assert.equal(new Set(lv.questions.map((q) => q.flip)).size, 2);
      assert.equal(lv.practice, !!def.practice);
      lv.questions.forEach((q) => { total++; if (q.flip) flips++; });
      if (fi === 1) { const k = lv.questions.findIndex((q) => q.fish); assert.ok(k >= 1); fishAt.add(k); }
    });
  }
  assert.equal(practice.size, 2);
  assert.equal(seenPerch.size, perch.length);
  assert.equal(fishAt.size, 5);
  assert.ok(flips / total > 0.45 && flips / total < 0.55, `裏返しの割合 ${(flips / total).toFixed(2)}`);
  // もとの面データは変わらない
  assert.equal(L.DEFS[0].questions[0].flip, undefined);
});

test('組み立て: どの乱数でも例外にならない（0 と、1 のすぐ手前）', () => {
  for (const r of [0, 0.5, 1 - 1e-12]) for (const def of L.DEFS) assert.equal(L.build(def, () => r).questions.length, def.questions.length);
});

test('面2: 外れた道の等しい角のしるしは、魚にかくれない所に出る', () => {
  const perch = L.DEFS.find((d) => d.kind === 'perch');
  for (const q of perch.questions.flat()) {
    assert.equal(L.dotPlace(q, q.a), L.DOT_PLACES[0]);
    for (let h = 1; h <= L.MAX_PERCH; h++) {
      if (h === q.a) continue;
      const r = L.route(q, L.touchFrom(q, h), h);
      assert.ok(Math.abs(r.alphaIn - r.alphaOut) < 1e-9, '外れた道も、左右の角は等しい');
      // カモメのほう（-1）と、巣のほう（1。水の上と下で同じ横の場所）の、どちらのしるしも。ふちがふれるくらいまで
      for (const side of [-1, 1]) {
        const dotX = r.x + side * L.FAN_R * L.dotPlace(q, h) * Math.cos(r.alphaIn / 2);
        const gap = Math.abs(dotX - L.touchFrom(q, q.a)) - L.CATCH_R - L.DOT_R;
        assert.ok(gap > -0.02, `${JSON.stringify(q)} 高さ${h} ${side < 0 ? 'カモメのほう' : '巣のほう'}（${gap}）`);
      }
    }
  }
});
