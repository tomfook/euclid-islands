// 「カニのなわばり」: はんぶんこが本当に同じ遠さの場所でだけ起きること、問題の決まり、
// 子どもが先へ進めなくならないこと、考えて置くほど少ないえさで終わることを、数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/pizza-levels.js');

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rnd) {
  return Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
}

const along = (seg, s) => {
  const L0 = L.dist(seg[0], seg[1]);
  return { x: seg[0].x + ((seg[1].x - seg[0].x) * s) / L0, y: seg[0].y + ((seg[1].y - seg[0].y) * s) / L0 };
};

// 1回ぶん（面1は1回、面2は1問）を遊ぶ。aim(marks, cs, rnd) が指の場所を返す。返す値は置いたえさの数（置けなかったタップは数えない）
function playRound(cs, aim, rnd, limit) {
  const marks = [];
  const roads = new Set();
  let food = 0;
  for (let n = 0; n < limit; n++) {
    const p = aim(marks, cs, rnd, roads);
    if (!L.canTouch(cs, p)) continue;
    const t = L.readTap(cs, p);
    if (L.blockers(cs, marks, p, t.all).length) continue;
    food++;
    const r = L.race(cs, t.p);
    if (r.win.length === cs.length && cs.length === 3) return { food, done: true };
    marks.push({ p: t.p, win: r.win });
    if (r.win.length === 2) {
      const same = marks.filter((m) => m.win.length === 2 && m.win[0] === r.win[0] && m.win[1] === r.win[1]);
      if (cs.length === 2 && same.length === L.GOAL1) return { food, done: true };
      if (cs.length === 3 && L.apart(same, t.p)) roads.add(r.win.join(''));
    }
  }
  return { food, done: false };
}

// 考えて置く子: 道を知っていて、道の上の好きな所をねらう。ただし、指と見当が sigma 歩ずれる。
// 面2では、2ひきの道を2本作ってから、交わる所をねらう
function thinker(sigma) {
  return (marks, cs, rnd, roads) => {
    const jitter = (q) => ({ x: q.x + gauss(rnd) * sigma, y: q.y + gauss(rnd) * sigma });
    if (cs.length === 3 && roads.size >= 2) return jitter(L.circumcenter(cs[0], cs[1], cs[2]));
    const pairs = cs.length === 2 ? [[0, 1]] : [[0, 1], [0, 2], [1, 2]].filter(([i, j]) => !roads.has('' + i + j));
    for (let k = 0; k < 50; k++) {
      const [i, j] = pairs[Math.floor(rnd() * pairs.length)];
      const seg = L.bisectorInBeach(cs[i], cs[j]);
      if (!seg) continue;
      const q = along(seg, rnd() * L.dist(seg[0], seg[1]));
      const r = L.race(cs, q);
      if (r.win.length === 2 && r.win[0] === i && r.win[1] === j) return jitter(q);
    }
    return jitter(L.circumcenter(cs[0], cs[1], cs[2]));
  };
}

// でたらめに置く子
function wild(marks, cs, rnd) {
  return { x: rnd() * L.W, y: L.SEA + rnd() * (L.H - L.SEA) };
}

// 点 q から、a と b のカニの道（同じ遠さの線）までの遠さ
function offRoad(cs, a, b, q) {
  const len = L.dist(cs[a], cs[b]);
  const m = L.mid(cs[a], cs[b]);
  return Math.abs(((q.x - m.x) * (cs[b].x - cs[a].x) + (q.y - m.y) * (cs[b].y - cs[a].y)) / len);
}

function median(a) {
  const s = a.slice().sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
}

// ---- 面1 ----

test('面1の1回目: 2ひきは左右に同じ高さ。道は浜のまんなかの、たての線', () => {
  const cs = L.face1Crabs(1, seeded(1));
  assert.equal(cs[0].y, cs[1].y);
  assert.equal(cs[0].x + cs[1].x, L.W);
  const seg = L.bisectorInBeach(cs[0], cs[1]);
  assert.ok(Math.abs(seg[0].x - L.W / 2) < 1e-9 && Math.abs(seg[1].x - L.W / 2) < 1e-9);
});

test('面1の2・3回目: 浜の上で、ことばの帯にかからない。道は浜の上で7歩以上あり、かたむきは左右どちらにもなる', () => {
  for (const round of [2, 3]) {
    let up = 0;
    let down = 0;
    for (let s = 1; s <= 400; s++) {
      const rnd = seeded(s * 31 + round);
      const cs = L.face1Crabs(round, rnd, L.face1Crabs(round - 1, rnd));
      cs.forEach((c) => assert.ok(L.onBeach(c, 1.4) && c.y <= L.BAND, `回${round} 種${s}: カニが浜のはしか、ことばの帯にかかる`));
      const seg = L.bisectorInBeach(cs[0], cs[1]);
      assert.ok(seg && L.dist(seg[0], seg[1]) >= L.ROAD_MIN, `回${round} 種${s}: 道が短い`);
      const ang = (Math.atan2(cs[1].y - cs[0].y, cs[1].x - cs[0].x) * 180) / Math.PI;
      const tilt = Math.min(Math.abs(ang), 180 - Math.abs(ang));
      if (round === 2) {
        assert.ok(tilt >= 18 - 1e-9 && tilt <= 35 + 1e-9, `回2 種${s}: かたむき ${tilt}`);
        const m = L.mid(cs[0], cs[1]);
        assert.ok(Math.abs(m.x - L.W / 2) >= 1.2 - 1e-9, `回2 種${s}: 道が浜のまんなかを通る`);
      } else {
        assert.ok(tilt >= 40 - 1e-9, `回3 種${s}: 2ひきを結ぶ向きがねている ${tilt}`);
      }
      // 道のかたむき（右下がりか右上がりか）
      if ((cs[1].x - cs[0].x) * (cs[1].y - cs[0].y) > 0) up++;
      else down++;
    }
    assert.ok(up > 100 && down > 100, `回${round}: かたむきの向きがかたよる（${up} / ${down}）`);
  }
});

test('面1の2・3回目: 同じ色のカニは、前の回と同じ側にいる', () => {
  for (let s = 1; s <= 200; s++) {
    const rnd = seeded(s);
    const a = L.face1Crabs(1, rnd);
    const b = L.face1Crabs(2, rnd, a);
    const c = L.face1Crabs(3, rnd, b);
    for (const [prev, next] of [[a, b], [b, c]]) {
      assert.ok(L.dist(prev[0], next[0]) + L.dist(prev[1], next[1]) <= L.dist(prev[0], next[1]) + L.dist(prev[1], next[0]) + 1e-9, `種${s}: 色が入れかわる`);
    }
  }
});

test('面1: 貝がらが3つどこにあっても、4つめを置ける道の場所が残る（先へ進めなくならない）', () => {
  for (let s = 1; s <= 300; s++) {
    const rnd = seeded(s * 7);
    const cs = L.face1Crabs(1 + (s % 3), rnd, L.face1Crabs(1, rnd));
    const seg = L.bisectorInBeach(cs[0], cs[1]);
    const len = L.dist(seg[0], seg[1]);
    // 道の上の点は、どれも指で触れる（カニの上ではない。両はしは浜のはしちょうどなので、少し内がわで見る）
    for (let k = 0; k <= 20; k++) assert.ok(L.canTouch(cs, along(seg, 0.01 + ((len - 0.02) * k) / 20)), `種${s}: 道の上にカニがいる`);
    // いちばんふさぐ並べ方（はしから2歩おき）と、くじの並べ方
    const layouts = [[1, 3, 5].map((t) => t * L.SPACING), [1, 3, 5].map((t) => len - t * L.SPACING)];
    for (let k = 0; k < 30; k++) layouts.push([0, 1, 2].map(() => rnd() * len));
    for (const at of layouts) {
      const shells = at.map((t) => ({ p: along(seg, t), win: [0, 1] }));
      let free = false;
      for (let t = 0.01; t <= len - 0.01 && !free; t += 0.02) {
        const p = along(seg, t);
        free = L.canTouch(cs, p) && L.blockers(cs, shells, p, false).length === 0;
      }
      assert.ok(free, `種${s}: 貝がら3つで道がふさがる`);
    }
  }
});

test('面1: 考えて置く子は、いつも3回を終えられ、えさが星の区切りより少ない。でたらめでは、ずっと多い', () => {
  const run = (aim, seed, limit) => {
    const rnd = seeded(seed);
    let cs = null;
    let food = 0;
    for (let round = 1; round <= L.ROUNDS; round++) {
      cs = L.face1Crabs(round, rnd, cs);
      const r = playRound(cs, aim, rnd, limit);
      if (!r.done) return null;
      food += r.food;
    }
    return food;
  };
  const sharp = [];
  const loose = [];
  for (let s = 1; s <= 120; s++) {
    const a = run(thinker(0.2), s, 400);
    const b = run(thinker(0.35), s + 1000, 400);
    assert.ok(a !== null && b !== null, `種${s}: 考えて置いても終わらない`);
    sharp.push(a);
    loose.push(b);
  }
  assert.ok(median(sharp) <= L.STAR_AT[1], `ずれ0.2歩の子の中央 ${median(sharp)}`);
  assert.ok(median(loose) <= 26, `ずれ0.35歩の子の中央 ${median(loose)}`);
  const wilds = [];
  for (let s = 1; s <= 20; s++) wilds.push(run(wild, s + 5000, 20000));
  assert.ok(wilds.every((n) => n !== null) && median(wilds) > 26 * 4, `でたらめの中央 ${median(wilds)}`);
});

// ---- 面2 ----

test('面2: 1問目は答えが内がわ、2・3問目は外がわ', () => {
  assert.deepEqual([1, 2, 3].map((round) => L.face2Kind(round)), ['in', 'out', 'out']);
});

test('面2の2・3問目: 3びきのまん中（重心）や、いちばん遠い2ひきのまん中を押すだけでは、当たらない', () => {
  for (const round of [2, 3]) {
    for (let s = 1; s <= 300; s++) {
      const cs = L.face2Crabs(L.face2Kind(round), seeded(s * 17 + round));
      const center = { x: (cs[0].x + cs[1].x + cs[2].x) / 3, y: (cs[0].y + cs[1].y + cs[2].y) / 3 };
      const [i, j] = [[0, 1], [0, 2], [1, 2]].sort((a, b) => L.dist(cs[b[0]], cs[b[1]]) - L.dist(cs[a[0]], cs[a[1]]))[0];
      assert.ok(!L.readTap(cs, center).all, `${round}問目 種${s}: 重心で当たる`);
      assert.ok(!L.readTap(cs, L.mid(cs[i], cs[j])).all, `${round}問目 種${s}: 遠い2ひきのまん中で当たる`);
    }
  }
});

test('面2の3問目: 答えの向きが、2問目から60度以上変わる。どの2問目のあとでも作れて、上・下・横のどれも出る', () => {
  const seen = { up: 0, down: 0, side: 0 };
  let bothDown = 0;
  const isDown = (d) => d >= 45 && d <= 135; // y は下が正
  for (let s = 1; s <= 400; s++) {
    const rnd = seeded(s * 19);
    const second = L.face2Crabs('out', rnd, L.face2Crabs('in', rnd));
    const third = L.face2Crabs('out', rnd, second);
    const [a, b] = [L.outward(second), L.outward(third)];
    assert.ok(L.turn(a, b) >= 60, `種${s}: ${a} 度と ${b} 度`);
    // outward は、いちばん遠い2ひきでないカニから、輪の中心への向き
    const m = [0, 1, 2].sort((i, j) => L.dist(third[(j + 1) % 3], third[(j + 2) % 3]) - L.dist(third[(i + 1) % 3], third[(i + 2) % 3]))[0];
    const cc = L.circumcenter(...third);
    const r = L.dist(third[m], cc);
    assert.ok(Math.hypot(third[m].x + r * Math.cos((b * Math.PI) / 180) - cc.x, third[m].y + r * Math.sin((b * Math.PI) / 180) - cc.y) < 1e-9, `種${s}: 向きがちがう`);
    if (isDown(b)) seen.down++;
    else if (isDown(-b)) seen.up++;
    else seen.side++;
    if (isDown(a) && isDown(b)) bothDown++;
  }
  assert.ok(seen.up > 60 && seen.side > 20 && seen.down < 280, JSON.stringify(seen));
  assert.ok(bothDown < 220, `2問とも下が ${bothDown} / 400`);
  assert.equal(L.outward(L.face2Crabs('in', seeded(1))), null);
  assert.equal(L.outward([{ x: 1, y: 2 }, { x: 5, y: 2 }]), null);
});

test('面2: 3びきを通る輪の中心が、内がわ・外がわの決まりどおりで、浜の上の、ことばの帯より上にある', () => {
  for (const kind of ['in', 'out']) {
    for (let s = 1; s <= 150; s++) {
      const cs = L.face2Crabs(kind, seeded(s * 13 + (kind === 'in' ? 0 : 1)));
      const ang = [L.angleAt(cs[1], cs[0], cs[2]), L.angleAt(cs[0], cs[1], cs[2]), L.angleAt(cs[0], cs[2], cs[1])];
      if (kind === 'in') assert.ok(Math.max(...ang) <= 82 && Math.min(...ang) >= 35, `内 種${s}: ${ang}`);
      else assert.ok(Math.max(...ang) >= 110 && Math.max(...ang) <= 140 && Math.min(...ang) >= 15, `外 種${s}: ${ang}`);
      const cc = L.circumcenter(cs[0], cs[1], cs[2]);
      assert.ok(L.onBeach(cc, 1.2) && cc.y <= L.BAND, `${kind} 種${s}: 答えが浜のはしか、ことばの帯にかかる`);
      cs.forEach((c) => assert.ok(c.y <= L.BAND && L.dist(c, cc) >= 1));
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(L.dist(cs[i], cs[j]) >= 3.8);
      // 2組の2ひきは、道が4歩以上浜に出る（貝がらを2つ離して置ける）。のこりも1.8歩以上
      const e = [[0, 1], [0, 2], [1, 2]].map(([i, j]) => L.firstEdgeLength(cs, i, j)).sort((x, y) => x - y);
      assert.ok(e[0] >= 1.8 && e[1] >= 4, `${kind} 種${s}: ${e}`);
    }
  }
});

test('面2: 考えて置く子は、いつも3問を終えられ、えさが星の区切りより少ない', () => {
  const run = (sigma, seed) => {
    const rnd = seeded(seed);
    let food = 0;
    let cs = null;
    for (let round = 1; round <= L.ROUNDS; round++) {
      cs = L.face2Crabs(L.face2Kind(round), rnd, cs);
      const r = playRound(cs, thinker(sigma), rnd, 400);
      if (!r.done) return null;
      food += r.food;
    }
    return food;
  };
  const sharp = [];
  const loose = [];
  for (let s = 1; s <= 60; s++) {
    const a = run(0.2, s);
    const b = run(0.35, s + 1000);
    assert.ok(a !== null && b !== null, `種${s}: 考えて置いても終わらない`);
    sharp.push(a);
    loose.push(b);
  }
  assert.ok(median(sharp) <= L.STAR_AT[2], `ずれ0.2歩の子の中央 ${median(sharp)}`);
  assert.ok(median(loose) <= 32, `ずれ0.35歩の子の中央 ${median(loose)}`);
});

// ---- はんぶんこは、本当に同じ遠さの場所でだけ ----

test('指の読み取り: 3びきの場所から0.35歩より近ければ、3びき同時に着く。0.5歩より遠ければ、3びき同時にはならない', () => {
  for (let s = 1; s <= 100; s++) {
    const cs = L.face2Crabs(s % 2 ? 'in' : 'out', seeded(s));
    const cc = L.circumcenter(cs[0], cs[1], cs[2]);
    const a = (s * 2.39) % (2 * Math.PI);
    const near = { x: cc.x + Math.cos(a) * 0.3, y: cc.y + Math.sin(a) * 0.3 };
    const t = L.readTap(cs, near);
    assert.ok(t.all && L.race(cs, t.p).win.length === 3, `種${s}: 0.3歩で寄らない`);
    // 道へ0.35歩まで寄せた先が、答えから0.35歩以内。指のずれは、合わせても 0.35×√2 ＝ 0.495歩まで
    const far = { x: cc.x + Math.cos(a) * 0.5, y: cc.y + Math.sin(a) * 0.5 };
    const u = L.readTap(cs, far);
    assert.ok(!u.all && L.race(cs, u.p).win.length < 3, `種${s}: 0.5歩でも3びき同時になる`);
  }
});

test('指の読み取り: 2ひきの貝がらが、3びきの場所から0.35歩より近くに乗ることはない（答えの真上で「おくれた」と言わない）', () => {
  let shells = 0;
  for (let s = 1; s <= 100; s++) {
    const cs = L.face2Crabs(s % 2 ? 'in' : 'out', seeded(s));
    const cc = L.circumcenter(cs[0], cs[1], cs[2]);
    for (let k = 0; k < 360; k++) {
      const a = (k * Math.PI) / 180;
      for (const r of [0.351, 0.4, 0.45, 0.5, 0.6]) {
        const t = L.readTap(cs, { x: cc.x + Math.cos(a) * r, y: cc.y + Math.sin(a) * r });
        const win = L.race(cs, t.p).win;
        assert.equal(win.length === 3, t.all);
        if (win.length !== 2) continue;
        shells++;
        assert.ok(L.dist(t.p, cc) >= L.TOL, `種${s}: 貝がらが答えから ${L.dist(t.p, cc)} 歩`);
      }
    }
  }
  assert.ok(shells > 10000, `確かめた貝がら ${shells}`);
});

test('指の読み取り: 道から0.35歩より近ければ、その2ひきが同時に着く。遠ければ1ぴきだけが先に着く', () => {
  for (let s = 1; s <= 100; s++) {
    const rnd = seeded(s);
    const cs = L.face1Crabs(1 + (s % 3), rnd, L.face1Crabs(1, rnd));
    const seg = L.bisectorInBeach(cs[0], cs[1]);
    const q = along(seg, rnd() * L.dist(seg[0], seg[1]));
    const u = { x: (cs[1].x - cs[0].x) / L.dist(cs[0], cs[1]), y: (cs[1].y - cs[0].y) / L.dist(cs[0], cs[1]) };
    const sign = rnd() < 0.5 ? 1 : -1;
    const at = (off) => ({ x: q.x + u.x * off * sign, y: q.y + u.y * off * sign });
    const t = L.readTap(cs, at(0.34));
    assert.deepEqual(L.race(cs, t.p).win, [0, 1], `種${s}: 0.34歩で寄らない`);
    const v = L.readTap(cs, at(0.36));
    assert.equal(L.race(cs, v.p).win.length, 1, `種${s}: 0.36歩でも はんぶんこ`);
  }
});

test('指の読み取り: 2ひきの道の上でも、3びきめのほうが近い所では、3びきめが先に食べる（道へ寄せない）', () => {
  let seen = 0;
  for (let s = 1; s <= 60; s++) {
    const cs = L.face2Crabs(s % 2 ? 'in' : 'out', seeded(s));
    for (const [i, j, k] of [[0, 1, 2], [0, 2, 1], [1, 2, 0]]) {
      const seg = L.bisectorInBeach(cs[i], cs[j]);
      if (!seg) continue;
      const len = L.dist(seg[0], seg[1]);
      for (let t = 0; t <= len; t += 0.25) {
        const q = along(seg, t);
        if (L.dist(q, cs[k]) >= L.dist(q, cs[i]) - 0.5 || !L.canTouch(cs, q)) continue;
        // ほかの組の道からも0.35歩より離れた所だけ（近ければ、その組の道へ寄せるのが正しい）
        if (offRoad(cs, i, k, q) < L.TOL + 0.05 || offRoad(cs, j, k, q) < L.TOL + 0.05) continue;
        const r = L.race(cs, L.readTap(cs, q).p);
        assert.deepEqual(r.win, [k], `種${s}: 3びきめより先に、2ひきが着く`);
        seen++;
      }
    }
  }
  assert.ok(seen > 100);
});

test('指の読み取り: 3びきの場所の近くでも、寄せられる道（その2ひきがいちばん近い所）が0.35歩以内にあれば、はんぶんこになる', () => {
  let seen = 0;
  for (let s = 1; s <= 80; s++) {
    const cs = L.face2Crabs(s % 2 ? 'in' : 'out', seeded(s));
    const cc = L.circumcenter(cs[0], cs[1], cs[2]);
    const rnd = seeded(s + 99);
    for (let n = 0; n < 200; n++) {
      const a = rnd() * 2 * Math.PI;
      const r = L.TOL + 0.01 + rnd() * 0.8;
      const p = { x: cc.x + Math.cos(a) * r, y: cc.y + Math.sin(a) * r };
      // 正しく寄せられる組があるか（道までの遠さが0.35歩未満で、寄せた所でその2ひきがいちばん近い）
      const ok = [[0, 1], [0, 2], [1, 2]].some(([i, j]) => {
        const k = 3 - i - j;
        const len = L.dist(cs[i], cs[j]);
        const u = { x: (cs[j].x - cs[i].x) / len, y: (cs[j].y - cs[i].y) / len };
        const m = L.mid(cs[i], cs[j]);
        const t = (p.x - m.x) * u.x + (p.y - m.y) * u.y;
        const q = { x: p.x - t * u.x, y: p.y - t * u.y };
        return Math.abs(t) < L.TOL - 1e-6 && L.dist(q, cs[k]) > L.dist(q, cs[i]) + 1e-6;
      });
      if (!ok) continue;
      seen++;
      const read = L.readTap(cs, p); // 寄せた先が3びきの場所のすぐそばなら、3びきみんなの はんぶんこ
      assert.equal(L.race(cs, read.p).win.length, read.all ? 3 : 2, `種${s}: 寄せられる道があるのに、はんぶんこにならない`);
    }
  }
  assert.ok(seen > 1000, `確かめた点 ${seen}`);
});

// ---- 置けない場所 ----

test('置けない場所: 面1は、貝がらから1.0歩、外れのしるしから0.3歩より近い所', () => {
  const two = [{ x: 4, y: 8 }, { x: 12, y: 8 }];
  const shell = { p: { x: 8, y: 5 }, win: [0, 1] };
  const miss = { p: { x: 3, y: 5 }, win: [1] };
  const marks = [shell, miss];
  assert.equal(L.blockers(two, marks, { x: 8.99, y: 5 }, false).length, 1);
  assert.equal(L.blockers(two, marks, { x: 9.01, y: 5 }, false).length, 0);
  assert.equal(L.blockers(two, marks, { x: 3.29, y: 5 }, false).length, 1);
  assert.equal(L.blockers(two, marks, { x: 3.31, y: 5 }, false).length, 0);
});

test('置けない場所: 面2は、貝がらからも0.3歩だけ。答えのそばに貝がらがあっても、答えのあたりに置ける', () => {
  const three = [{ x: 4, y: 8 }, { x: 12, y: 8 }, { x: 8, y: 2.5 }];
  const marks = [{ p: { x: 8, y: 5 }, win: [0, 1] }, { p: { x: 3, y: 5 }, win: [1] }];
  for (const m of marks) {
    assert.equal(L.blockers(three, marks, { x: m.p.x + 0.29, y: 5 }, false).length, 1);
    assert.equal(L.blockers(three, marks, { x: m.p.x + 0.31, y: 5 }, false).length, 0);
  }
  assert.equal(L.blockers(three, marks, { x: 8.2, y: 5 }, true).length, 0); // 3びきの場所は、いつでも置ける
  // 答えのまわり1歩に、離して貝がらを置いてから、答えの0.5歩以内を押す。断られるのは、貝がらとほぼ同じ場所だけ
  for (let s = 1; s <= 100; s++) {
    const rnd = seeded(s);
    const cs = L.face2Crabs(s % 2 ? 'in' : 'out', rnd);
    const cc = L.circumcenter(cs[0], cs[1], cs[2]);
    const near = (r) => { const a = rnd() * 2 * Math.PI; const d = rnd() * r; return { x: cc.x + Math.cos(a) * d, y: cc.y + Math.sin(a) * d }; };
    const shells = [];
    for (let k = 0; k < 40; k++) {
      const t = L.readTap(cs, near(1));
      const win = L.race(cs, t.p).win;
      if (win.length === 2) shells.push({ p: t.p, win });
    }
    for (let k = 0; k < 200; k++) {
      const p = near(0.5);
      const t = L.readTap(cs, p);
      const b = L.blockers(cs, shells, p, t.all);
      assert.ok(b.every((m) => L.dist(m.p, p) < 0.3), `種${s}: 離れた貝がらが答えのあたりをふさぐ`);
    }
  }
});

test('面2の道: 1.0歩より近くに並べた貝がらでは出ない。どの2ひきも、貝がらがどこにあっても、離れた2つめを置ける', () => {
  const shell = [{ p: { x: 8, y: 5 }, win: [0, 1] }];
  assert.equal(L.apart([], { x: 8, y: 5 }), false);
  assert.equal(L.apart(shell, { x: 8, y: 5.99 }), false);
  assert.equal(L.apart(shell, { x: 8, y: 6.01 }), true);
  for (let s = 1; s <= 200; s++) {
    const cs = L.face2Crabs(s % 2 ? 'in' : 'out', seeded(s));
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) {
      const seg = L.bisectorInBeach(cs[i], cs[j]);
      const spots = []; // その2ひきの貝がらになる場所（道の上）
      for (let t = 0; t <= L.dist(seg[0], seg[1]); t += 0.05) {
        const q = along(seg, t);
        if (!L.canTouch(cs, q)) continue;
        const read = L.readTap(cs, q);
        const win = L.race(cs, read.p).win;
        if (win.length === 2 && win[0] === i && win[1] === j) spots.push({ p: read.p, win });
      }
      assert.ok(spots.length && spots.every((q) => L.apart(spots, q.p)), `種${s}: ${i}と${j}の貝がらから離れた2つめが置けない`);
    }
  }
});

// ---- 面3: じんとり ----

test('面3: 浜は整数の点で、魚と相手が離れている。考えなくてもできる置き方では勝てず、考えれば勝てる', () => {
  for (const nr of [1, 2]) {
    let share = 0;
    const N = 80;
    for (let s = 1; s <= N; s++) {
      const f = L.makeField(nr, seeded(s * 11 + nr));
      f.rivals.concat(f.fish).forEach((p) => assert.ok(Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 2 && p.x <= 14 && p.y >= 3 && p.y <= 8));
      assert.equal(f.rivals.length, nr);
      assert.equal(f.fish.length, L.NFISH);
      for (let i = 0; i < nr; i++) for (let j = i + 1; j < nr; j++) assert.ok(L.sq(f.rivals[i], f.rivals[j]) >= 9);
      f.fish.forEach((x, i) => {
        f.rivals.forEach((q) => assert.ok(L.sq(x, q) >= 2));
        f.fish.forEach((y, j) => { if (i !== j) assert.ok(L.sq(x, y) >= 1); });
      });
      const easy = L.easySpots(f);
      assert.equal(easy.length, nr + 1);
      easy.forEach((p, k) => assert.ok(!L.winsAt(p, f.rivals, f.fish), `相手${nr} 種${s}: ${k ? '相手のとなり' : '魚のまん中'}で勝てる`));
      const stand = L.SPOTS.filter((p) => L.canStand(f, p));
      const wins = stand.filter((p) => L.winsAt(p, f.rivals, f.fish));
      assert.ok(wins.length >= L.SHARE[0] * stand.length && wins.length <= L.SHARE[1] * stand.length, `相手${nr} 種${s}: 勝てる点が ${wins.length} / ${stand.length}`);
      assert.ok(wins.some((p) => L.steady(f, p)), `相手${nr} 種${s}: 指が少しずれると、どこでも負ける`);
      share += wins.length / stand.length;
    }
    assert.ok(share / N < 0.1, `相手${nr}: でたらめで ${(share / N * 100).toFixed(0)}% 勝つ`);
  }
});

test('面3: 問題づくりの速い数え方は、魚の分け方のとおりに数えたのと同じ', () => {
  let ties = 0;
  for (let s = 1; s <= 12; s++) {
    const f = L.makeField(1 + (s % 2), seeded(s * 7));
    L.SPOTS.forEach((p) => {
      const cs = [p].concat(f.rivals);
      const n = L.tally(cs, f.fish);
      assert.equal(L.winsAt(p, f.rivals, f.fish), n[0] > Math.max(...n.slice(1)));
      if (f.fish.some((q) => L.owners(cs, q).length > 1)) ties++;
    });
  }
  assert.ok(ties > 100, `同じ遠さの魚がある置き方 ${ties}`);
});

test('面3: 置ける点は、遠さの2乗がちょうど表せる。どこで放しても、いちばん近い置ける点に止まる', () => {
  L.SPOTS.forEach((p) => assert.ok(Number.isInteger(p.x * 4) && Number.isInteger(p.y * 4) && L.onBeach(p, L.EDGE)));
  const random = seeded(5);
  for (let s = 1; s <= 12; s++) {
    const f = L.makeField(1 + (s % 2), seeded(s * 13));
    const points = f.rivals.concat(f.fish); // 相手や魚の真上
    for (let k = 0; k < 40; k++) points.push({ x: -2 + random() * (L.W + 4), y: -1 + random() * (L.H + 2) }); // 浜の外も
    points.forEach((p) => {
      const q = L.placeAt(f, p);
      assert.ok(L.canStand(f, q) && L.SPOTS.some((t) => L.sq(t, q) === 0));
      const best = Math.min(...L.SPOTS.filter((t) => L.canStand(f, t)).map((t) => L.dist(t, p)));
      assert.ok(Math.abs(L.dist(p, q) - best) < 1e-9, `種${s}: (${p.x}, ${p.y}) から遠い所に止まる`);
      f.rivals.forEach((c) => assert.ok(L.dist(c, q) >= L.RIVAL_GAP));
      f.fish.forEach((c) => assert.ok(L.dist(c, q) >= L.FISH_GAP));
    });
  }
});

test('面3: 同じ遠さは、ちょうど等しいときだけ。分けた魚は、等しく分ける', () => {
  const cs = [{ x: 4, y: 5 }, { x: 8, y: 5 }, { x: 6, y: 8 }];
  assert.deepEqual(L.owners(cs, { x: 6, y: 3 }), [0, 1]); // 2ひきから2乗で8
  assert.deepEqual(L.owners(cs, { x: 6, y: 4 }), [0, 1]);
  assert.deepEqual(L.owners(cs, { x: 5, y: 3 }), [0]);
  const n = L.tally(cs, [{ x: 6, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 9 }]);
  assert.deepEqual(n, [1.5, 0.5, 1]);
  assert.equal(L.winsAt({ x: 4, y: 5 }, [{ x: 8, y: 5 }, { x: 6, y: 8 }], [{ x: 6, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 9 }]), true);
  // 3びきから同じ遠さの魚は3つに分ける。⅓ を3つ足すと、ちょうど1
  const three = [{ x: 2, y: 3 }, { x: 6, y: 3 }, { x: 5, y: 6 }]; // (4, 4) は、どのカニからも2乗で5
  const c = { x: 4, y: 4 };
  assert.deepEqual(L.owners(three, c), [0, 1, 2]);
  assert.deepEqual(L.tally(three, [c, c, c, { x: 2, y: 2 }]), [2, 1, 1]);
  assert.equal(L.winsAt(three[0], three.slice(1), [c, c, c]), false);
  assert.deepEqual([0, 1 / 3, 0.5, 2 / 3, 1, 1.5, 5 / 6 + 1, 3].map(L.countText), ['0', '⅓', '½', '⅔', '1', '1½', '1⅚', '3']);
});

test('面3: なわばりは浜を分けあう。分かれ目は、2ひきから同じ遠さ', () => {
  for (let s = 1; s <= 30; s++) {
    const f = L.makeField(1 + (s % 2), seeded(s));
    const cs = [L.placeAt(f, { x: 2 + (s % 13), y: 3 + (s % 5) })].concat(f.rivals);
    const area = (poly) => Math.abs(poly.reduce((a, p, k) => { const q = poly[(k + 1) % poly.length]; return a + p.x * q.y - q.x * p.y; }, 0)) / 2;
    const total = cs.reduce((a, _, i) => a + area(L.region(cs, i)), 0);
    assert.ok(Math.abs(total - L.W * (L.H - L.SEA)) < 1e-6, `種${s}: なわばりの広さの合計 ${total}`);
    for (let i = 0; i < cs.length; i++) {
      for (let j = i + 1; j < cs.length; j++) {
        const b = L.border(cs, i, j);
        const listed = L.borders(cs).find((q) => q.i === i && q.j === j);
        assert.deepEqual(listed ? listed.seg : null, b);
        if (!b) continue;
        b.forEach((p) => assert.ok(Math.abs(L.dist(p, cs[i]) - L.dist(p, cs[j])) < 1e-9));
      }
    }
  }
});

test('面3: なわばりを浜の外へ広げても、どの角も自分のカニがいちばん近く、合わせると広げた四角になる', () => {
  const m = 0.25;
  const area = (p) => Math.abs(p.reduce((a, q, k) => { const r = p[(k + 1) % p.length]; return a + q.x * r.y - r.x * q.y; }, 0)) / 2;
  const random = seeded(77);
  for (let n = 0; n < 50; n++) {
    const F = L.makeField(1 + (n % 2), random);
    const cs = [L.placeAt(F, { x: 1 + (n % 14), y: 2 + (n % 7) })].concat(F.rivals);
    const polys = cs.map((_, i) => L.region(cs, i, m));
    const total = polys.reduce((a, p) => a + area(p), 0);
    assert.ok(Math.abs(total - (L.W + 2 * m) * (L.H - L.SEA + m)) < 1e-6);
    polys.forEach((p, i) => p.forEach((q) => cs.forEach((c) => assert.ok(L.dist(q, cs[i]) <= L.dist(q, c) + 1e-6))));
  }
});

test('面3: おてほんの指は、勝てる所と相手のそばへは引っぱらない', () => {
  let diag = 0;
  for (let s = 1; s <= 300; s++) {
    const f = L.makeField(1 + (s % 2), seeded(s * 3));
    const to = L.demoTarget(f);
    assert.ok(!L.winsAt(L.placeAt(f, to), f.rivals, f.fish), `種${s}: おてほんの先で放すと勝てる`);
    f.rivals.forEach((r) => assert.ok(L.dist(r, to) >= L.RIVAL_GAP, `種${s}: 相手まで ${L.dist(r, to).toFixed(2)}`));
    assert.ok(L.dist(L.HOME, to) >= 1.5, `種${s}: 引っぱる長さが短い`);
    if (to.x !== L.HOME.x && to.y !== L.HOME.y) diag++;
  }
  assert.ok(diag > 200, `右下へ引っぱる浜 ${diag}`);
});

// ---- おまけ: 3びきを好きに動かす ----

// おまけの始まり: 面3のさいご（相手2ひき）の浜で、自分のカニを勝てる点のどれかに置いたところ
function freeStart(s) {
  const random = seeded(s * 17);
  const f = L.makeField(2, random);
  const wins = L.SPOTS.filter((p) => L.canStand(f, p) && L.winsAt(p, f.rivals, f.fish));
  return [wins[Math.floor(random() * wins.length)]].concat(f.rivals);
}

test('おまけ: 面3で置ける所なら、カニの場所を変えずに始められる', () => {
  for (let s = 1; s <= 12; s++) {
    const f = L.makeField(2, seeded(s * 19));
    L.SPOTS.concat([L.HOME]).filter((p) => L.canStand(f, p)).forEach((p) => {
      const cs = [p].concat(f.rivals);
      cs.forEach((c, i) => assert.ok(L.freeOk(cs, i, c), `種${s}: (${p.x}, ${p.y}) のとき、${i} のカニが決まりに合わない`));
    });
  }
});

test('おまけ: どこへ運んでも、カニは浜の上の、ほかのカニと重ならない所のうち、いちばん近い所に止まる', () => {
  const random = seeded(31);
  const A = L.FREE_AREA;
  const spot = () => ({ x: A.x0 + random() * (A.x1 - A.x0), y: A.y0 + random() * (A.y1 - A.y0) });
  let pushed = 0;
  let pinched = 0;
  for (let n = 0; n < 1500; n++) {
    // ほかの2ひき。3回に1回は近くに並べ、3回に1回は浜のすみへ寄せる（はさまれる所を多くためす）
    const a = n % 3 === 1 ? { x: random() < 0.5 ? A.x0 + random() : A.x1 - random(), y: random() < 0.5 ? A.y0 + random() : A.y1 - random() } : spot();
    let b = spot();
    const t = random() * Math.PI * 2;
    const d = L.FREE_GAP + random() * 1.4;
    if (n % 3) b = { x: a.x + Math.cos(t) * d, y: a.y + Math.sin(t) * d };
    const cs = [spot(), a, b];
    if (!L.freeOk(cs, 1, a) || !L.freeOk(cs, 2, b) || !L.freeOk(cs, 0, cs[0])) continue;
    const near = random() < 0.5 ? a : b;
    const p = n % 2 ? { x: near.x + (random() - 0.5) * 2.4, y: near.y + (random() - 0.5) * 2.4 } : { x: -3 + random() * (L.W + 6), y: -3 + random() * (L.H + 6) };
    const q = L.freeAt(cs, 0, p);
    assert.ok(L.freeOk(cs, 0, q), `${n}: 決まりに合わない所に止まった`);
    if (L.dist(p, q) > 1e-9) pushed++;
    if (L.dist(q, a) < L.FREE_GAP + 1e-6 && L.dist(q, b) < L.FREE_GAP + 1e-6) pinched++;
    // 0.1歩きざみで全部調べても、もっと近い所は無い
    for (let x = A.x0; x <= A.x1; x += 0.1) {
      for (let y = A.y0; y <= A.y1; y += 0.1) {
        if (Math.hypot(x - p.x, y - p.y) < L.dist(p, q) - 1e-6) assert.ok(!L.freeOk(cs, 0, { x, y }), `${n}: (${x.toFixed(1)}, ${y.toFixed(1)}) のほうが近い`);
      }
    }
  }
  assert.ok(pushed > 300 && pinched > 20, `寄せた回 ${pushed}、2ひきにはさまれた回 ${pinched}`);
});

test('おまけ: おてほんは、ぼうしの無いカニを動かし、もとの所へもどる。途中で重ならず、子ガニの色が変わる', () => {
  const babies = L.babySpots();
  let few = 99;
  for (let s = 1; s <= 120; s++) {
    const cs = freeStart(s);
    const d = L.freeDemo(cs);
    assert.ok(d && d.i > 0 && d.r >= 0.5, `種${s}: おてほんの道すじが無い`);
    const home = babies.map((b) => L.nearest(cs, b));
    const turned = new Set();
    for (let k = 0; k <= 100; k++) {
      const p = L.loopAt(cs[d.i], d.r, d.a, k / 100);
      // 道すじは24か所で確かめているので、その間では、ごくわずかに近づくことがある
      cs.forEach((c, j) => { if (j !== d.i) assert.ok(L.dist(c, p) >= L.FREE_GAP - 0.05, `種${s}: おてほんの途中で、カニが重なる`); });
      const now = cs.map((c, i) => (i === d.i ? p : c));
      babies.forEach((b, m) => { if (L.nearest(now, b) !== home[m]) turned.add(m); });
      if (k === 0 || k === 100) assert.ok(L.dist(p, cs[d.i]) < 1e-9);
    }
    few = Math.min(few, turned.size);
  }
  assert.ok(few >= 5, `おてほんで色が変わる子ガニが、いちばん少ない浜で ${few}`);
});

test('おまけ: 子ガニは浜の上に散らばり、重ならない。カニと貝がらの下には出ない', () => {
  const babies = L.babySpots();
  assert.equal(babies.length, 84);
  babies.forEach((b, i) => {
    assert.ok(L.onBeach(b, L.EDGE), `${i}: 浜の外`);
    babies.forEach((c, j) => { if (j > i) assert.ok(L.dist(b, c) > 0.6, `${i} と ${j} が重なる`); });
  });
  for (let s = 1; s <= 60; s++) {
    const cs = freeStart(s);
    const cc = L.circumcenter(cs[0], cs[1], cs[2]);
    const shell = cc && L.onBeach(cc, 0) ? cc : null;
    const shown = [0, 0, 0];
    babies.forEach((b) => {
      const k = L.nearest(cs, b);
      cs.forEach((c) => assert.ok(L.dist(cs[k], b) <= L.dist(c, b)));
      if (L.babyHidden(cs, shell, b)) return;
      cs.forEach((c) => assert.ok(L.dist(c, b) >= L.BABY_CRAB));
      if (shell) assert.ok(L.dist(shell, b) >= L.BABY_SHELL);
      shown[k]++;
    });
    assert.ok(Math.min(...shown) >= 1, `種${s}: 子ガニが1ぴきもいないカニがいる（${shown}）`);
  }
});

test('おまけ: 3びきが一直線に並ぶと、3びきから同じ遠さの所は無い。分かれ目は交わらない', () => {
  const cs = [{ x: 3, y: 4 }, { x: 8, y: 5.5 }, { x: 13, y: 7 }];
  assert.equal(L.circumcenter(cs[0], cs[1], cs[2]), null);
  assert.deepEqual(L.borders(cs).map((b) => [b.i, b.j]), [[0, 1], [1, 2]]);
});

test('星: 数が区切り以下なら、もらえる', () => {
  assert.deepEqual([12, 18, 19].map((n) => L.starOf(1, n)), [true, true, false]);
  assert.deepEqual([20, 23, 24, 500].map((n) => L.starOf(2, n)), [true, true, false, false]);
  assert.deepEqual([3, 5, 6].map((n) => L.starOf(3, n)), [true, true, false]);
});
