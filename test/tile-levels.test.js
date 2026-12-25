// 「宝石の神殿」の判定と面データが、山場を起こし、誤った理解を招かないかを数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/tile-levels.js');

// 面1に出してよい組ぜんぶ（遊ぶたびに、ここから6問を引く）
const pool = L.pickPool();
const name = (r) => `[${r.start}] + 盆[${r.tray}]`;
const seeded = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const SETS = Array.from({ length: 500 }, (_, i) => L.build(L.DEFS[0], seeded(i + 1)));
const fits = (r, n) => r.solutions.some((s) => s.includes(n));
const kinds = (sol) => new Set(sol).size;

test('角: 正 n 角形の角は 180 − 360/n（どれも整数の度）', () => {
  for (const n of Object.keys(L.ANGLE).map(Number)) {
    assert.equal(L.angle(n), 180 - 360 / n, `${n}角形`);
    assert.ok(Number.isInteger(L.angle(n)));
  }
  assert.ok(!(10 in L.ANGLE) && !(5 in L.ANGLE), '五角形と十角形は入れない（「五角形があれば絶対うまらない」を作らない）');
});

test('絵: 石の頂点は、くいから出て、角の大きさだけ開いた向きから帰ってくる。辺の長さはどれも同じ', () => {
  for (const n of Object.keys(L.ANGLE).map(Number)) {
    const a = 0.7;
    const p = L.polygon(n, a, 1);
    assert.equal(p.length, n);
    for (let i = 0; i < n; i++) {
      const q = p[(i + 1) % n];
      assert.ok(Math.abs(Math.hypot(q.x - p[i].x, q.y - p[i].y) - 1) < 1e-9, `${n}角形の辺${i}`);
    }
    const last = p[n - 1];
    const back = Math.atan2(last.y, last.x);
    const want = a + (L.angle(n) * Math.PI) / 180;
    assert.ok(Math.abs(Math.cos(back) - Math.cos(want)) < 1e-9 && Math.abs(Math.sin(back) - Math.sin(want)) < 1e-9, `${n}角形の開き`);
    assert.ok(Math.max(...p.map((v) => Math.hypot(v.x, v.y))) <= L.reach(n) + 1e-9, `${n}角形はくいから reach より遠くへ出ない`);
  }
});

test('面は2つ: すきまにはまる石、好きに並べる', () => {
  assert.deepEqual(L.DEFS.map((d) => d.mode), ['pick', 'free']);
});

test('面1の組ぜんぶ: すきまもかさなりも30度以上。必ずうめられる。盆には、はまる石と、はまらない石がある', () => {
  assert.ok(pool.length >= 60, `組の数 ${pool.length}`);
  assert.equal(new Set(pool.map(L.roundKey)).size, pool.length, '同じ組は2回入っていない');
  for (const r of pool) {
    // 力まかせ（順番を変えたすべての置き方）で確かめる
    const closes = new Set();
    (function walk(added, sum) {
      if (sum === 360) { closes.add(L.keyOf(added)); return; }
      assert.ok(360 - sum >= L.MIN_GAP, `${name(r)}: すきま ${360 - sum}`);
      for (const n of r.tray) {
        const t = sum + L.angle(n);
        if (t > 360) assert.ok(t - 360 >= L.MIN_GAP, `${name(r)}: かさなり ${t - 360}`);
        else walk(added.concat(n), t);
      }
    })([], L.total(r.start));
    assert.ok(closes.size > 0, name(r));
    assert.deepEqual([...closes].sort(), r.solutions.map(L.keyOf).sort(), `${name(r)}: うめ方`);
    assert.ok(r.tray.some((n) => !fits(r, n)), `${name(r)}: はまらない石がある`);
    assert.equal(r.tray.length, 3);
  }
});

test('面1: 盆に出る石は、どれも、はまる組と、はまらない組がある（「この石はいつも外れ」を作らない）', () => {
  const tray = [...new Set(pool.flatMap((r) => r.tray))].sort((a, b) => a - b);
  assert.deepEqual(tray, [3, 4, 6, 12], '八角は盆に出ない（はまる組を作れない）');
  for (const n of tray) {
    const seen = SETS.flat().filter((r) => r.tray.includes(n));
    const k = seen.filter((r) => fits(r, n)).length / seen.length;
    assert.ok(k > 0.15 && k < 0.85, `${n}角形がはまる割合 ${k.toFixed(2)}`);
  }
  assert.ok(pool.some((r) => r.start.includes(8)), '八角は、はじめの石には出る');
});

test('面1の6問: はじめの3問は石1まいでうまる。4問めは同じ石を2まい以上。5・6問めは2しゅるいの石を合わせないとうまらない', () => {
  for (const set of SETS) {
    assert.equal(set.length, 6);
    assert.ok(set.slice(0, 3).every((r) => r.solutions.some((s) => s.length === 1)));
    assert.ok(set[3].solutions.every((s) => s.length >= 2) && set[3].solutions.some((s) => kinds(s) === 1));
    assert.ok(set.slice(4).every((r) => r.solutions.every((s) => kinds(s) === 2)));
    for (const r of set) {
      assert.ok(pool.some((p) => L.roundKey(p) === L.roundKey(r)), `${name(r)}: 確かめた組から出ている`);
      assert.deepEqual(r.solutions, L.analyze(r).solutions);
      assert.equal(r.turn % 15, 0);
    }
  }
});

test('面1の6問: どの回にも、偽の法則をこわす問題がある', () => {
  for (const set of SETS) {
    assert.equal(new Set(set.map((r) => L.keyOf(r.start))).size, 6, 'はじめの石は、6問ともちがう');
    assert.ok(set.some((r) => r.solutions.length >= 2), 'うめ方が2通りある問題（答えは1つではない）');
    assert.notEqual(L.keyOf(set[4].solutions[0]), L.keyOf(set[5].solutions[0]), '2しゅるいを合わせる2問は、答えがちがう');
    const gaps = set.map((r) => 360 - L.total(r.start));
    assert.ok(new Set(gaps).size < 6, '同じ大きさのすきまが、ちがう石の組から出る');
    for (const n of [3, 4, 6]) {
      assert.ok(set.some((r) => r.tray.includes(n) && fits(r, n)), `${n}角形がはまる問題`);
      assert.ok(set.some((r) => r.tray.includes(n) && !fits(r, n)), `${n}角形がはまらない問題`);
    }
  }
});

test('面1の問題は遊ぶたびにちがう。前の回と同じ問題は出ない。同じ乱数なら同じ問題', () => {
  const key = (set) => set.map(L.roundKey).join(' ');
  assert.ok(new Set(SETS.map(key)).size > 480, '500回で、ほとんどが別の6問');
  assert.deepEqual(L.build(L.DEFS[0], seeded(7)), L.build(L.DEFS[0], seeded(7)));
  const rnd = seeded(99);
  let last = [];
  for (let i = 0; i < 300; i++) {
    const now = L.build(L.DEFS[0], rnd, last).map(L.roundKey);
    assert.ok(now.every((k) => !last.includes(k)), `${i}回め`);
    last = now;
  }
  // 1問めの答えが、三角と四角のどちらかにかたよらない。2問めは四角・六角・十二角
  const count = (i, n) => SETS.filter((s) => s[i].solutions[0][0] === n).length;
  // 2しゅるいを合わせる問題の答えも、いつも同じ組にならない
  const mixes = new Set(SETS.flatMap((s) => [s[4], s[5]].map((r) => L.keyOf(r.solutions[0]))));
  assert.deepEqual([...mixes].sort(), ['3.12', '3.4', '4.6']);
  for (const i of [4, 5]) for (const m of mixes) assert.ok(SETS.filter((s) => L.keyOf(s[i].solutions[0]) === m).length > 60, `${i + 1}問め ${m}`);
  for (const n of [3, 4]) assert.ok(count(0, n) > 150, `1問め ${n}角形 ${count(0, n)}`);
  for (const n of [4, 6, 12]) assert.ok(count(1, n) > 60, `2問め ${n}角形 ${count(1, n)}`);
});

test('文字: どの石にも形の名前がある', () => {
  for (const n of Object.keys(L.ANGLE)) assert.ok(L.NAME[n], `${n}角形の名前`);
  assert.equal(L.NAME[4], '正方形');
});

test('build: 面2は1組だけで、くいのまわりは空', () => {
  const f = L.build(L.DEFS[1], () => 0.4);
  assert.equal(f.length, 1);
  assert.deepEqual([f[0].start, f[0].tray, f[0].turn % 15], [[], [3, 4, 6, 12], 0]);
});

// ---- 床（面2） ----

const K = (p) => Math.round(p.x * 1e4) + ',' + Math.round(p.y * 1e4);
const sameP = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 1e-6;
const sides = (c) => c.pts.forEach((p, k) => assert.ok(Math.abs(Math.hypot(c.pts[(k + 1) % c.n].x - p.x, c.pts[(k + 1) % c.n].y - p.y) - 1) < 1e-9, '辺の長さは 1'));
// 床の石をならべて、辺とかどを数える
function survey(config, turn) {
  const f = L.floorCells(config, turn, 11);
  const all = f.vertex.concat(f.cells);
  const edges = new Map();
  const verts = new Map();
  for (const c of all) {
    sides(c);
    c.pts.forEach((p, i) => {
      const q = c.pts[(i + 1) % c.n];
      const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      edges.set(K(m), (edges.get(K(m)) || []).concat([m]));
      if (!verts.has(K(p))) verts.set(K(p), { p, cells: [] });
      verts.get(K(p)).cells.push(c);
    });
  }
  return { f, all, edges, verts };
}
const around = (v) => v.cells.slice().sort((a, b) => Math.atan2(a.c.y - v.p.y, a.c.x - v.p.x) - Math.atan2(b.c.y - v.p.y, b.c.x - v.p.x)).map((c) => c.n);
const TILING_KEYS = ['3.12.12', '3.3.3.3.3.3', '3.3.3.3.6', '3.3.3.4.4', '3.3.4.3.4', '3.4.6.4', '3.6.3.6', '4.4.4.4', '4.6.12', '4.8.8', '6.6.6'];

test('床: 確かめた並びは11（どのかども同じ並びの床は、正多角形ではこの11だけ）。どれも、石が重ならず、すきまもない', () => {
  assert.deepEqual(Object.keys(L.TILINGS).sort(), TILING_KEYS);
  for (const key of TILING_KEYS) {
    const { edges, all } = survey(key.split('.').map(Number), 0.4);
    let n = 0;
    for (const ms of edges.values()) {
      if (Math.hypot(ms[0].x, ms[0].y) > 7) continue;
      n++;
      assert.equal(ms.length, 2, `${key}: 内がわの辺は、ちょうど2まいの石が共有する`);
    }
    assert.ok(n > 50 && all.length > 90, `${key}: 数えた辺 ${n}`);
    // 面積でも確かめる: 半径 6 の円の中にまんなかがある石の面積の和は、円の面積に近い
    const area = (c) => (c.n / 4) / Math.tan(Math.PI / c.n);
    const inside = all.filter((c) => Math.hypot(c.c.x, c.c.y) < 6).reduce((s, c) => s + area(c), 0);
    assert.ok(Math.abs(inside / (Math.PI * 36) - 1) < 0.12, `${key}: 面積の比 ${(inside / (Math.PI * 36)).toFixed(3)}`);
    // 同じ石を2回ならべていない
    assert.equal(new Set(all.map((c) => K(c.c))).size, all.length, `${key}: 石のまんなかは、どれもちがう場所`);
  }
});

test('床: 内がわのどのかども、角の和が360で、くいのまわりと同じ並び（順番も同じ。裏返しは同じとみなす）', () => {
  for (const key of TILING_KEYS) {
    const { f, verts } = survey(key.split('.').map(Number), 1.1);
    assert.equal(L.canon(f.vertex.map((c) => c.n)), key, `${key}: くいのまわり`);
    assert.equal(f.vertex.reduce((s, c) => s + L.angle(c.n), 0), 360);
    let n = 0;
    for (const v of verts.values()) {
      if (Math.hypot(v.p.x, v.p.y) > 7) continue;
      n++;
      assert.equal(v.cells.reduce((s, c) => s + L.angle(c.n), 0), 360, `${key}: かどの角の和`);
      assert.equal(L.canon(around(v)), key, `${key}: かどの並び`);
    }
    assert.ok(n > 40, `${key}: 数えたかど ${n}`);
  }
});

test('床: 並びは順番で決まる（6・6・3・3 は 3・6・3・6 と別物で、確かめた並びに入っていない）', () => {
  assert.equal(L.canon([8, 4, 8]), '4.8.8');
  assert.equal(L.canon([12, 6, 4]), '4.6.12');
  assert.equal(L.canon([4, 3, 4, 6]), '3.4.6.4');
  assert.notEqual(L.canon([3, 3, 6, 6]), L.canon([3, 6, 3, 6]));
  assert.notEqual(L.canon([3, 3, 3, 4, 4]), L.canon([3, 3, 4, 3, 4]));
  assert.equal(L.canFloor([6, 3, 6, 3]), true);
  for (const c of [[3, 3, 6, 6], [3, 4, 4, 6], [3, 3, 4, 12], [3, 4, 3, 12]]) {
    assert.equal(L.canFloor(c), false, c.join('.'));
    assert.equal(L.floorCells(c, 0, 5), null);
  }
});

// 面2の盆の石で、くいのまわりをぴったりうめる置き方（置く順番つき）を、ぜんぶ数え上げる
const FREE = L.DEFS[1].tray;
const orders = (() => {
  const out = [];
  (function walk(seq, sum) {
    if (sum === 360) { out.push(seq.slice()); return; }
    for (const n of FREE) if (sum + L.angle(n) <= 360) { seq.push(n); walk(seq, sum + L.angle(n)); seq.pop(); }
  })([], 0);
  return out;
})();
const NO_KEYS = ['3.3.4.12', '3.3.6.6', '3.4.3.12', '3.4.4.6'];

test('面2: 盆は 3・4・6・12 角形。どう置いても、すきま・かさなりは30度以上（角がどれも30度の倍数）', () => {
  assert.deepEqual(FREE, [3, 4, 6, 12]);
  for (const n of FREE) assert.equal(L.angle(n) % 30, 0);
});

test('面2: ぴったりうまる置き方は57通りで、並べ方は14種類。しきつめられるのが10、できないのが4', () => {
  assert.equal(orders.length, 57);
  const keys = [...new Set(orders.map(L.canon))].sort();
  assert.equal(keys.length, 14);
  assert.deepEqual(keys.filter((k) => !L.canFloor(k.split('.').map(Number))), NO_KEYS);
  assert.equal(keys.filter((k) => L.canFloor(k.split('.').map(Number))).length, 10);
  // 4・8・8 は確かめた床だが、面2の盆では作れない（八角を入れると15度のすきまができるため）
  assert.ok(!keys.includes('4.8.8'));
  // 数え上げの関数も同じ14種類（しきつめられる10が先。画面の枠は、この10）
  const ways = L.freeWays(FREE);
  assert.deepEqual(ways.map((w) => w.key).sort(), keys);
  assert.deepEqual(ways.map((w) => w.floor), Array(10).fill(true).concat(Array(4).fill(false)));
  for (const w of ways) assert.equal(L.canon(w.seq), w.key);
});

test('面2: どの順番・どの向きで置いても、床のくいのまわりの石は、置いた石とぴったり重なる', () => {
  let n = 0;
  for (const seq of orders) {
    if (!L.canFloor(seq)) continue;
    for (const deg of [0, 75, 210]) {
      const turn = (deg * Math.PI) / 180;
      const placed = L.chain(seq, turn);
      const f = L.floorCells(seq, turn, 5);
      assert.ok(f, seq.join('.'));
      assert.equal(f.vertex.length, seq.length);
      f.vertex.forEach((c, i) => {
        assert.equal(c.n, seq[i], `${seq.join('.')} ${i}まいめ`);
        assert.ok(sameP(c.c, placed[i].c), `${seq.join('.')} ${deg}度 ${i}まいめの場所`);
        assert.ok(c.pts.every((p) => placed[i].pts.some((q) => sameP(p, q))), `${seq.join('.')} ${i}まいめの形`);
      });
      // くいのまわりの石は、ほかの石の中に二重に入っていない
      assert.ok(f.cells.every((c) => !f.vertex.some((v) => sameP(c.c, v.c))));
      n++;
    }
  }
  assert.equal(n, orders.filter((q) => L.canFloor(q)).length * 3);
  assert.ok(n >= 60, `確かめた置き方 ${n}`);
});

// 「どのかども並び seq」の床があるとして、三角形1まいの3つの辺のとなりに来る石 a・b・c をえらべるか。
// 三角形のどのかどでも、三角形の両どなりの2まいは、seq の中で三角形の両どなりにある組でなければならない。
// 3つのかどで (a,b)・(b,c)・(c,a) のどれもがその組になるえらび方がなければ、そんな床はない
const triangleOk = (seq) => {
  const m = seq.length;
  const pairs = new Set();
  seq.forEach((n, i) => {
    if (n !== 3) return;
    const l = seq[(i + m - 1) % m], r = seq[(i + 1) % m];
    pairs.add(l + '-' + r).add(r + '-' + l);
  });
  return FREE.some((a) => FREE.some((b) => FREE.some((c) => pairs.has(a + '-' + b) && pairs.has(b + '-' + c) && pairs.has(c + '-' + a))));
};

test('面2: もようは、横に長い画面でも、床のはしまで届く', () => {
  const inside = (p, q) => {
    const z = q.map((a, i) => { const b = q[(i + 1) % q.length]; return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x); });
    return z.every((v) => v > -1e-9) || z.every((v) => v < 1e-9);
  };
  // 床の [幅, 高さ, 1辺のピクセル]。タブレットの横・縦、1280x720、1440x700、1366x650、1440x600 の窓
  for (const [w, h, scale] of [[1180, 452, 32.7], [820, 669, 48.6], [1280, 380, 27.4], [1440, 366, 26.3], [1366, 324, 23.2], [1440, 278, 19.8]]) {
    const far = L.floorFar(w / 2, h / 2, scale);
    for (const way of L.freeWays([3, 4, 6, 12]).filter((x) => x.floor)) {
      for (const turn of [0, 0.4, 1.1]) {
        const cells = L.floorCells(way.seq, turn, far).cells;
        for (let k = -20; k <= 20; k++) {
          const x = w / 2 / scale, y = h / 2 / scale;
          for (const p of [{ x: -x, y: (y * k) / 20 }, { x: x, y: (y * k) / 20 }, { x: (x * k) / 20, y: -y }, { x: (x * k) / 20, y: y }]) {
            assert.ok(cells.some((c) => Math.hypot(c.c.x - p.x, c.c.y - p.y) < 2 && inside(p, c.pts)), `${way.key} ${w}x${h}: (${p.x}, ${p.y}) に石がない`);
          }
        }
      }
    }
  }
});

test('面2: とても横長で低い窓でも、床の石をならべすぎない', () => {
  assert.equal(L.floorFar(422, 34, 4.4), 40);
});

test('面2のできない4つ: 三角形の3つのかどを、どれも同じ並びにすることができない（だから、どのかども同じ並びの床はない）', () => {
  for (const key of NO_KEYS) assert.equal(triangleOk(key.split('.').map(Number)), false, key);
  // 同じ数え方で、しきつめられる並べ方（三角形をふくむもの）は、どれも通る
  for (const key of TILING_KEYS.filter((k) => k.includes('3') )) assert.equal(triangleOk(key.split('.').map(Number)), true, key);
});

test('面2の「できない」の文に「この ならべかたの ままでは」が要るわけ: 同じ石でも、順番を変えるとしきつめられる並べ方がある', () => {
  assert.equal(L.canFloor([3, 3, 6, 6]), false);
  assert.equal(L.canFloor([3, 6, 3, 6]), true);
  assert.equal(L.canFloor([3, 4, 4, 6]), false);
  assert.equal(L.canFloor([3, 4, 6, 4]), true);
});
