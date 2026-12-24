// 「夕日のトーテム」の夜の面（かげえの とびら）の問題と影の計算を、数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/shadow-night-levels.js');
const near = (a, b) => Math.abs(a - b) < 1e-9;
const [PICK, BUILD] = L.FACES;
const name = (s) => s.map((p) => `${p.b}/${p.t}x${p.h}`).join(' + ');
const area = (p) => ((p.b + p.t) / 2) * p.h;

// 板を1まいずつ使う、すべての積み方
function stacks(pieces) {
  const out = [];
  const go = (used) => {
    if (used.length) out.push(used);
    if (used.length < L.MAX_STACK) pieces.forEach((p) => { if (!used.includes(p)) go(used.concat([p])); });
  };
  go([]);
  return out;
}
const answers = (q) => stacks(q.pieces).filter((s) => L.solves(s, q.hole));

test('影は、火を中心に大きくした形。火・板の角・影の角が一直線', () => {
  for (const d of [0, 7, 19, 27]) {
    const k = L.magnify(d);
    assert.ok(near(10 / (L.FIRE - d), (10 * k) / L.FIRE));
    assert.ok(near(L.placeFor(k), d));
  }
});

// どの問題も、候補のすべてを確かめる
const [OBLONGS, SPIKES] = PICK.questions;
const [HOUSES, MUSHROOMS, TOWERS, MOUNTAINS] = BUILD.questions;
const PICKS = SPIKES.concat(OBLONGS);
const BUILDS = BUILD.questions.flat();
const right = (q) => q.pieces.find((p) => L.same([p], q.hole));
const label = (q) => `${name(q.hole)} ← ${q.pieces.map((p) => name([p])).join(' , ')}`;

test('候補は、問題ごとに8とおり以上ある。同じ候補は無い', () => {
  for (const list of PICK.questions.concat(BUILD.questions)) {
    assert.ok(list.length >= 8, `${list.length}とおり`);
    assert.equal(new Set(list.map(label)).size, list.length);
  }
});

test('選ぶ面: 合う板はちょうど1まい。合わない板は、高さを合わせると横が4分の1以上ずれる', () => {
  for (const q of PICKS) {
    assert.equal(q.pieces.filter((p) => L.same([p], q.hole)).length, 1, label(q));
    for (const p of q.pieces) {
      assert.ok(p.b <= q.hole[0].b && p.h < q.hole[0].h, label(q));
      const s = L.stops([p], q.hole);
      if (p === right(q)) assert.ok(s.length === 1 && s[0].kind === 'both' && near(p.b * s[0].k, q.hole[0].b), label(q));
      else {
        assert.ok(s.some((x) => x.kind === 'height'), label(q));
        assert.ok(Math.abs((p.b * q.hole[0].h) / p.h - q.hole[0].b) / q.hole[0].b >= 0.25, label(q));
      }
    }
    // 外れの2まいのどちらかは、横の合う所と、高さの合う所が、別々に見える
    assert.ok(q.pieces.some((p) => L.stops([p], q.hole).length === 2), label(q));
  }
});

test('選ぶ面: 答えの板の大きさの順位は、小・中・大のどれにもなる。1回の中では、問題ごとにちがう', () => {
  for (const list of [SPIKES, OBLONGS]) for (const r of [0, 1, 2]) assert.ok(list.filter((q) => L.rank(q) === r).length >= 2);
  for (const q of PICKS) assert.equal(L.rank(q), q.pieces.slice().sort((a, b) => area(a) - area(b)).indexOf(right(q)), label(q));
  for (let i = 0; i < 300; i++) {
    const [a, b] = L.build(PICK).questions;
    assert.notEqual(L.rank(a), L.rank(b));
  }
});

// ますの数
const cells = (p) => [p.b / L.CELL, p.h / L.CELL];

test('選ぶ面: 板も石も、よこと たてが、ますの数ちょうど', () => {
  for (const q of PICKS) q.hole.concat(q.pieces).forEach((p) => assert.ok(cells(p).every(Number.isInteger), label(q)));
});

test('選ぶ面: 合う板は、よこも たても、石のちょうど2分の1か3分の1。2ばいの問題も、3ばいの問題もある', () => {
  for (const list of [OBLONGS, SPIKES]) {
    const ks = list.map((q) => {
      const k = q.hole[0].b / right(q).b;
      assert.ok((k === 2 || k === 3) && q.hole[0].h / right(q).h === k, label(q));
      return k;
    });
    assert.equal(new Set(ks).size, 2);
  }
});

test('選ぶ面: 1問めは長四角。外れに、答えの よこと たてを、1ますずつ ふやした（へらした）板がある', () => {
  const signs = new Set();
  for (const q of OBLONGS) {
    assert.ok(q.hole.concat(q.pieces).every((p) => p.t === p.b), label(q)); // 角はどれも直角
    const step = q.pieces.filter((p) => p !== right(q)).map((p) => [p.b - right(q).b, p.h - right(q).h]).find(([x, y]) => x === y && Math.abs(x) === L.CELL);
    assert.ok(step, label(q));
    signs.add(Math.sign(step[0]));
  }
  assert.equal(signs.size, 2);
});

test('選ぶ面: 2問めは三角。よこだけ・たてだけが答えと同じ板も、外れになる。たてより よこが長い石もある', () => {
  for (const q of SPIKES) assert.ok(q.hole.concat(q.pieces).every((p) => p.t === 0), label(q));
  const wrong = (f) => SPIKES.filter((q) => q.pieces.some((p) => p !== right(q) && p[f] === right(q)[f])).length;
  assert.ok(wrong('b') >= 3 && wrong('h') >= 3);
  assert.ok(SPIKES.some((q) => q.hole[0].b > q.hole[0].h) && SPIKES.some((q) => q.hole[0].b < q.hole[0].h));
});

test('板は、置き場（縦長の画面でも）に入る大きさ', () => {
  for (const q of PICKS) assert.ok(q.pieces.reduce((a, p) => a + p.b, 0) <= 54 && q.pieces.every((p) => p.h <= 20 && p.b >= 4), label(q));
  for (const q of BUILDS) {
    const w = q.pieces.map((p) => p.b).sort((a, b) => b - a);
    assert.ok(w[0] + w[1] + w[2] <= 54 && q.pieces.every((p) => p.h <= 12), label(q)); // 1列に3まいまで
    assert.ok(q.pieces.every((p) => p.b * p.h >= 2 * L.BUILD_CELL ** 2), label(q)); // 1ますだけの板は、小さくて つまめない
  }
  for (const q of PICKS) assert.ok(q.hole[0].h >= 24 && q.hole[0].h <= 36, label(q));
  for (const q of BUILDS) assert.ok(L.heightOf(q.hole) >= 18 && L.heightOf(q.hole) <= 36, label(q));
  for (const q of PICKS.concat(BUILDS)) assert.ok(Math.max(...q.hole.map((l) => l.b)) <= 42, label(q));
});

test('積む面: すべての積み方のうち、合うのは 2・1・1・2 とおり', () => {
  BUILD.questions.forEach((list, i) => list.forEach((q) => assert.equal(answers(q).length, [2, 1, 1, 2][i], label(q))));
});

test('積む面: 合う積み方は、火の前のとどく所で、石にぴったり重なる', () => {
  for (const q of BUILDS) {
    for (const s of answers(q)) {
      const [at, ...rest] = L.stops(s, q.hole);
      assert.ok(!rest.length && at.kind === 'both' && at.k <= L.KMAX, name(s));
      const g = L.gap(s, q.hole, at.k);
      assert.ok(g.over < 1e-6 && g.under < 1e-6, name(s));
    }
  }
});

test('積む面: 合わない積み方は、どこに置いても、石から目に見えてずれる', () => {
  const LIMIT = 1.2;
  // 片がわのずれが LIMIT 以上になる高さがあるか（L.gap と同じはかり方。見つけたら、そこで終わる）
  const apart = (s, hole, k) => {
    const top = Math.max(L.heightOf(hole), L.heightOf(s) * k);
    for (let i = 0; i < 400; i++) {
      const y = ((((i * 149) % 400) + 0.5) / 400) * top;
      if (Math.abs(L.widthAt(s, y / k) * k - L.widthAt(hole, y)) / 2 >= LIMIT) return true;
    }
    return false;
  };
  for (const q of BUILDS) {
    for (const s of stacks(q.pieces)) {
      if (L.same(s, q.hole)) continue;
      for (let k = 1; k <= L.KMAX; k += 0.02) if (!apart(s, q.hole, k)) assert.fail(`${label(q)}: ${name(s)} が、${k.toFixed(2)}倍で ${LIMIT} 未満のずれ`);
    }
  }
});

test('積む面: 1問めは、大きいどうしでも小さいどうしでも合い、まぜると合わない。外れの屋根は、広いものも、せまいものもある', () => {
  const sides = new Set();
  for (const q of HOUSES) {
    const [a, b] = answers(q);
    assert.ok(near(a[0].b * b[1].b, b[0].b * a[1].b) && a[0].b !== b[0].b, label(q));
    assert.ok(!L.same([a[0], b[1]], q.hole) && !L.same([b[0], a[1]], q.hole), label(q));
    const roof = q.hole[1];
    const odd = q.pieces.find((p) => !p.t && !L.same([p], [roof]));
    sides.add(odd.b / odd.h > roof.b / roof.h);
  }
  assert.equal(sides.size, 2);
});

// 積む面の ますの数
const inCells = (l, cell) => [l.b / cell, l.t / cell, l.h / cell];
const whole = (v) => Math.abs(v - Math.round(v)) < 1e-9;

test('積む面: 板は、どの長さも ますの数ちょうど', () => {
  for (const q of BUILDS) for (const p of q.pieces) assert.ok(inCells(p, L.BUILD_CELL).every(Number.isInteger), label(q));
});

test('積む面: 石の となりあう段の はばは、同じか、2ばいか、3ばい。どれも出る', () => {
  for (const [list, want] of [[HOUSES, [1]], [MUSHROOMS, [2, 3]], [TOWERS, [1, 2, 3]]]) {
    const seen = new Set();
    for (const q of list) {
      q.hole.slice(1).forEach((l, i) => {
        const r = Math.max(l.b, q.hole[i].b) / Math.min(l.b, q.hole[i].b);
        assert.ok(want.includes(r), label(q));
        seen.add(r);
      });
    }
    assert.equal(seen.size, want.length);
  }
});

test('積む面: 外れたら、いちばん下の はばが合う所で止まる。そこでは、影の ますで、石のどの段も ますの数ちょうどにはかれる', () => {
  let n = 0;
  for (const q of HOUSES.concat(MUSHROOMS, TOWERS)) {
    for (const s of stacks(q.pieces)) {
      const at = L.firstStop(s, q.hole);
      if (L.solves(s, q.hole)) assert.equal(at.kind, 'both', label(q));
      else if (L.same([s[0]], [q.hole[0]])) {
        // いちばん下の板が、石のいちばん下の段と同じ形なら、かならずここで止まる
        assert.equal(at.kind, 'foot', label(q));
        assert.ok(near(s[0].b * at.k, q.hole[0].b) && near(s[0].h * at.k, q.hole[0].h), label(q));
        for (const l of q.hole) assert.ok(inCells(l, L.BUILD_CELL * at.k).every(whole), `${label(q)}: ${name(s)}`);
        n += 1;
      }
    }
  }
  assert.ok(n > 500);
});

test('積む面: 2問めは、合うあしが小・中・大のどれにもなる。石と同じ形のあしは2まいで、あと1まいは形がちがう。外れのかさは、広いものも、せまいものもある', () => {
  const legs = new Set();
  const sides = new Set();
  for (const q of MUSHROOMS) {
    const all = q.pieces.filter((p) => p.t).sort((a, b) => area(a) - area(b));
    assert.deepEqual([all.length, all.filter((p) => L.same([p], [q.hole[0]])).length], [3, 2], label(q));
    legs.add(all.indexOf(answers(q)[0][0]));
    const cap = q.hole[1];
    const odd = q.pieces.find((p) => !p.t && !L.same([p], [cap]));
    sides.add(odd.b / odd.h > cap.b / cap.h);
  }
  assert.ok(legs.size === 3 && sides.size === 2);
});

test('積む面: 3問めは、どの段にも石と同じ形の板が2まいあるが、ぜんぶ小さいほう・ぜんぶ大きいほうでは合わない', () => {
  for (const q of TOWERS) {
    const rows = q.hole.map((l) => q.pieces.filter((p) => L.same([p], [l])).sort((a, b) => a.h - b.h));
    assert.deepEqual(rows.map((r) => r.length), [2, 2, 2], label(q));
    assert.ok(!L.same(rows.map((r) => r[0]), q.hole) && !L.same(rows.map((r) => r[1]), q.hole), label(q));
  }
});

test('積む面: 3問めは、「同じ高さの板を3まい」で、いつも当たるわけではない', () => {
  const even = TOWERS.filter((q) => new Set(answers(q)[0].map((p) => p.h)).size === 1).length;
  assert.ok(even >= 8 && TOWERS.length - even >= 8, `${even} / ${TOWERS.length}`);
});

test('積む面: 4問めは、合う積み方に1まい足しても、また合う。三角1まいは同じ形だが、小さすぎてとどかない', () => {
  for (const q of MOUNTAINS) {
    const [a, b] = answers(q).sort((x, y) => x.length - y.length);
    assert.deepEqual([a.length, b.length], [2, 3], label(q));
    assert.ok(a.every((p) => b.includes(p)), label(q));
    const top = q.pieces.find((p) => p.t === 0);
    assert.ok(L.same([top], q.hole) && !L.solves([top], q.hole), label(q));
    assert.equal(L.stops([top], q.hole)[0].kind, 'small', label(q));
  }
});

test('合う形は、影になっても、角も、たてと横の比も変わらない', () => {
  for (const q of PICKS.concat(BUILDS)) {
    for (const s of PICKS.includes(q) ? [[right(q)]] : answers(q)) {
      const [a, b] = [L.outline(s), L.outline(q.hole)];
      const k = L.stops(s, q.hole)[0].k;
      assert.equal(a.length, b.length, label(q));
      // どの角も同じ倍率で動く（だから、角の大きさも、長さの比も変わらない）
      a.forEach((p, i) => assert.ok(near(p[0] * k, b[i][0]) && near(p[1] * k, b[i][1]), label(q)));
    }
  }
});

test('積む面: 外れたわけを、正しく見分ける', () => {
  const reasons = (q) => new Set(stacks(q.pieces).filter((s) => !L.solves(s, q.hole)).map((s) => L.why(s, q.hole)));
  // 大きさのふぞろいは1〜3問め、横の線の折れと、小さすぎは4問め
  for (const q of HOUSES.concat(MUSHROOMS, TOWERS)) {
    const s = reasons(q);
    assert.ok(s.has('size') && s.has('shape') && !s.has('small') && !s.has('bend'), label(q));
  }
  for (const q of MOUNTAINS) {
    const s = reasons(q);
    assert.ok(s.has('bend') && s.has('small') && !s.has('size'), label(q));
  }
  // 3問めで、石と同じ順に同じ形の板を積めば、外れるのは大きさのふぞろいだけ
  for (const q of TOWERS) {
    stacks(q.pieces).filter((s) => s.length === 3 && s.every((p, i) => L.same([p], [q.hole[i]])) && !L.solves(s, q.hole))
      .forEach((s) => assert.equal(L.why(s, q.hole), 'size', label(q)));
  }
});

test('組み立て: 問題は候補のどれかで、遊ぶたびに変わる。板は減らず、並びも変わる', () => {
  const first = new Set();
  L.FACES.forEach((face, f) => {
    const seen = face.questions.map(() => new Set());
    for (let i = 0; i < 400; i++) {
      L.build(face).questions.forEach((q, k) => {
        const from = face.questions[k].findIndex((v) => v.hole === q.hole);
        assert.ok(from >= 0 && q.free === !!face.questions[k][from].free);
        assert.deepEqual(new Set(q.pieces), new Set(face.questions[k][from].pieces));
        seen[k].add(from);
        if (!f && !k) first.add(q.pieces.indexOf(right(q)));
      });
    }
    seen.forEach((s, k) => assert.ok(s.size >= 8, `${k + 1}問め: ${s.size}とおり`));
  });
  assert.equal(first.size, 3);
});

test('組み立て: どの乱数でも例外にならない（0 と、1 のすぐ手前）', () => {
  for (const r of [0, 1 - 1e-12]) L.FACES.forEach((face) => assert.equal(L.build(face, () => r).questions.length, face.questions.length));
});
