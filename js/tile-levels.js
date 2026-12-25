// 「宝石の神殿」（引き継ぎ書の「タイル職人」。はじめの題名は「石だたみの広場」）の面データと判定。DOM に触れないので Node でも検証できる。
//
// 遊び: 広場のまんなかの「くい」のまわりに、正多角形の石（タイル）を辺どうしでくっつけて並べ、
// ぐるりをぴったりうめる。うまるかどうかは、くいに集まる角の大きさ（整数の度）の和だけで決める。
//   - 和 = 360   … ぴったりうまる
//   - 和 < 360   … すきまがあく
//   - 和 > 360   … 最後の1まいが、はじめの石にかさなる（置けない）
// 浮動小数では決めない（絵の座標は、決まった結果を描くためだけに使う）。
//
// 面データの決まり（テストで確かめる。くずさないこと）:
//   - 石は 3・4・6・8・12 角形（角がどれも整数の度）。五角形と十角形は入れない: 五角形とほかの石をまぜた組を作ると、
//     五角形のある組がすべてうまらず、「五角形があれば絶対うまらない」という偽の法則を作る（5・5・10 が反例）
//   - 面1（すきまにはまる石）の組は、作れる置き方の和が「360ちょうど」か「360から MIN_GAP 度以上はなれる」のどちらか。
//     小さいすきま（15度など）や小さいかさなりは「うまった」に見えるので、面データの側で起こさない。
//     面2（好きに並べる面）の盆を 3・4・6・12 角形だけにするのも同じ理由（角がどれも30度の倍数）
//   - 面1の組は、どれもうめられる（作者の判断、2026-12-15）。ただし盆には、はまらない石が1つは入っている
//   - 床が広がる絵は、テストで確かめた並び（TILINGS）だけ。どの石も重ならず、内がわのどのかども、
//     くいのまわりと同じ並び（順番も同じ。裏返しは同じとみなす）になっていることを確かめる。
//     並びは順番で決まる（6・6・3・3 と 3・6・3・6 は別物）。順番ちがいの並びを「同じ床」として出さない。
//     子どもが置いた石と、床のくいのまわりの石が、どの順番・どの向きで置いても重なることも確かめる
//   - 面2の盆で作れる並びは14通り。どのかども同じ並びでしきつめられるのが10、できないのが4
//     （3・3・6・6、3・4・4・6、3・3・4・12、3・4・3・12）。できない4つは、三角形の3つのかどを、どれも同じ並びに
//     することができない（となりの石の組み合わせが、辺3本では合わない。テストで数え上げて確かめる）。
//     これは「どのかども同じ並べ方では」できないということで、ちがう並びのかどをまぜた床には現れる。
//     だから画面の文は、かならず「この ならべかたの ままでは」と言う
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.tileLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FULL = 360;
  const MIN_GAP = 30; // すきま・かさなりは、これより小さくならない（度）
  // 正 n 角形の1つの角（度）。180 − 360/n が整数になるものだけ
  const ANGLE = { 3: 60, 4: 90, 6: 120, 8: 135, 12: 150 };
  // 形の名前（盆の石に添える）
  const NAME = { 3: '正三角形', 4: '正方形', 6: '正六角形', 8: '正八角形', 12: '正十二角形' };

  function angle(n) {
    if (!(n in ANGLE)) throw new Error('この石はない: ' + n);
    return ANGLE[n];
  }

  function total(list) {
    return list.reduce(function (s, n) { return s + angle(n); }, 0);
  }

  // いまの和 sum に石 n を足すとどうなるか: 'fit'（まだあく）/ 'close'（ぴったり）/ 'over'（かさなる）
  function addKind(sum, n) {
    const t = sum + angle(n);
    return t < FULL ? 'fit' : t === FULL ? 'close' : 'over';
  }

  // 足した石の組（順番は関係ない）を表すキー
  function keyOf(added) {
    return added.slice().sort(function (a, b) { return a - b; }).join('.');
  }

  // 組を調べつくす。はじめの石（start）に、盆（tray）の石を何まいでも足してよいとして、作れる置き方をすべて数える。
  // 和は順番によらないので、足す石の組（多重集合）で数える。
  // 返す値:
  //   fillable   … ぴったりうまる置き方が1つでもあるか
  //   solutions  … ぴったりうまる、足す石の組
  //   minGap     … 途中や行きどまりで出る、いちばん小さいすきま（度）
  //   minOver    … 置こうとしてかさなるときの、いちばん小さいかさなり（度）
  function analyze(round) {
    const tray = round.tray.slice().sort(function (a, b) { return a - b; });
    const solutions = [];
    let minGap = Infinity;
    let minOver = Infinity;
    (function walk(from, added, sum) {
      if (sum === FULL) {
        solutions.push(added.slice());
        return;
      }
      minGap = Math.min(minGap, FULL - sum);
      tray.forEach(function (n) {
        if (sum + angle(n) > FULL) minOver = Math.min(minOver, sum + angle(n) - FULL);
      });
      for (let i = from; i < tray.length; i++) {
        const t = sum + angle(tray[i]);
        if (t > FULL) continue;
        added.push(tray[i]);
        walk(i, added, t);
        added.pop();
      }
    })(0, [], total(round.start));
    return { fillable: solutions.length > 0, solutions: solutions, minGap: minGap, minOver: minOver };
  }

  // くいを原点に置いた正 n 角形の頂点。1つの辺は向き a（ラジアン）へ出て、もう1つの辺は向き a + 角 から帰ってくる。
  // 辺の長さは s。石は a から a + 角 のあいだ（くいから見た扇）をふさぐ
  function polygon(n, a, s) {
    const ext = (2 * Math.PI) / n;
    const pts = [{ x: 0, y: 0 }];
    let x = 0, y = 0;
    for (let i = 0; i < n - 1; i++) {
      x += s * Math.cos(a + i * ext);
      y += s * Math.sin(a + i * ext);
      pts.push({ x: x, y: y });
    }
    return pts;
  }

  // 石のまんなか（くいから見て、扇のまんなかの向きに、外接円の半径だけ進んだ所）
  function center(n, a, s) {
    const R = s / (2 * Math.sin(Math.PI / n));
    const mid = a + (angle(n) * Math.PI) / 360;
    return { x: R * Math.cos(mid), y: R * Math.sin(mid) };
  }

  // くいから、石のいちばん遠い所までの長さ（辺の長さ 1 のとき）
  function reach(n) {
    return 1 / Math.sin(Math.PI / n);
  }

  // 面1（mode: 'pick'）は「すきまにはまる石はどれ？」。はじめに石が置いてあり、すきまが1つある。
  //   盆から、すきまをぴったりうめる石をえらんで運ぶ。どの組もうめられる。
  //   星は、かさなり・もどす・こたえが一度もなく、うめたときにつく。
  //   ねらい: うまるかどうかは形ではなく、かどの大きさで決まる。ちがう形でも、かどを合わせて1周ぶんになればうまる。
  //   問題は遊ぶたびに作る（作者の指示、2026-12-15）。下の PICK_STEPS の順に、決まりに合う組から6問を引く
  // 面2（mode: 'free'）は「もようさがし」。くいのまわりに、盆の石を好きな組み合わせ・順番で並べる。
  //   ぴったりうまると、「どのかども この並べ方でしきつめられるか」をゲームが判定する（作者の案、2026-12-15）。
  //   集めるのは、できる並べ方（10）だけ。できない並べ方（4）は、作ったときに「この ならべかたの ままでは
  //   しきつめられない」と出るが、数えない（作者の判断、2026-12-15）
  // 1しゅるいの石を順にはめる面（五角形だけうまらないのが山場）は、はじめにあったが、なくした（作者の判断、2026-12-15）
  // 角の数字は、どの面でも出さない。盆の石には形の名前を添える（作者の判断、2026-12-15）
  const DEFS = [
    { mode: 'pick' },
    { mode: 'free', tray: [3, 4, 6, 12] },
  ];

  // 面1の6問。だんだん、合わせる石がふえる。
  //   one  … うめ方は1つで、石1まい（answers は、答えにする石。先に答えを決めてから組を引く。
  //          ぜんぶの組から同じように引くと、答えが三角と四角ばかりになる）
  //   ways … 石1まいでも、ほかの合わせ方でもうまる（答えは1つではない）
  //   more … 石が2まい以上いる。同じ石だけでうめられる
  //   mix  … 2しゅるいの石を合わせないと、うまらない（作者の指示）
  const PICK_STEPS = [
    { kind: 'one', answers: [3, 4] },
    { kind: 'one', answers: [4, 6, 12] },
    { kind: 'ways' },
    { kind: 'more' },
    { kind: 'mix' },
    { kind: 'mix' },
  ];
  // 盆に出す石。八角は出さない: すきま30度以上の決まりの中では、八角がはまる組を1つも作れず、
  // 「八角はいつも外れ」という偽の法則になる（はじめの石としては出す。八角2まいのすきまには正方形がはまる）
  const PICK_TRAY = [3, 4, 6, 12];
  const MAX_GAP = 210; // すきまがこれより大きいと、「すきまをうめる」に見えない（度）

  function kindOf(info) {
    const sols = info.solutions;
    if (sols.some(function (s) { return s.length === 1; })) return sols.length === 1 ? 'one' : 'ways';
    const mixed = function (s) { return s.some(function (n) { return n !== s[0]; }); };
    return sols.every(mixed) ? 'mix' : 'more';
  }

  // 面1に出してよい組を、ぜんぶ数え上げる（はじめの石は、順番を考えない組）
  let pool = null;
  function pickPool() {
    if (pool) return pool;
    pool = [];
    const all = Object.keys(ANGLE).map(Number);
    const starts = [];
    (function walk(from, list, sum) {
      if (sum >= FULL - MAX_GAP && sum < FULL) starts.push(list);
      for (let i = from; i < all.length; i++) {
        if (sum + angle(all[i]) < FULL) walk(i, list.concat(all[i]), sum + angle(all[i]));
      }
    })(0, [], 0);
    starts.forEach(function (start) {
      PICK_TRAY.forEach(function (out) {
        const tray = PICK_TRAY.filter(function (n) { return n !== out; }); // 4しゅるいから3つ
        const info = analyze({ start: start, tray: tray });
        if (!info.fillable || info.minGap < MIN_GAP || info.minOver < MIN_GAP) return;
        if (tray.every(function (n) { return fits(info, n); })) return; // はまらない石が1つは要る
        pool.push({ start: start, tray: tray, solutions: info.solutions, gap: FULL - total(start), kind: kindOf(info) });
      });
    });
    return pool;
  }

  // 石 n を使ううめ方があるか
  function fits(info, n) { return info.solutions.some(function (s) { return s.indexOf(n) >= 0; }); }

  function roundKey(r) { return keyOf(r.start) + '|' + r.tray.join('.'); }

  // 6問の組み合わせの決まり（どの回でも、偽の法則が残らないように）:
  //   - はじめの石の組は、6問ともちがう
  //   - 2しゅるいの石を合わせる問題は、答えの組がたがいにちがう
  //   - 同じ大きさのすきまが、ちがう石の組から出る所がある（大きさを決めるのは形ではない）
  //   - 三角・四角・六角は、どれも、はまる問題にも、はまらない問題にも出る（形だけでは決まらない）
  function goodSet(list) {
    const starts = list.map(function (r) { return keyOf(r.start); });
    if (starts.some(function (k, i) { return starts.indexOf(k) !== i; })) return false;
    const mixes = list.filter(function (r) { return r.kind === 'mix'; }).map(function (r) { return keyOf(r.solutions[0]); });
    if (mixes.some(function (k, i) { return mixes.indexOf(k) !== i; })) return false;
    const gaps = list.map(function (r) { return r.gap; });
    if (!gaps.some(function (g, i) { return gaps.indexOf(g) !== i; })) return false;
    return [3, 4, 6].every(function (n) {
      const seen = list.filter(function (r) { return r.tray.indexOf(n) >= 0; });
      return seen.some(function (r) { return fits(r, n); }) && seen.some(function (r) { return !fits(r, n); });
    });
  }

  // 決まりに合う6問を引く。avoid は、前の回に出した組（roundKey の列）。同じ組は続けて出さない
  function pickSet(rnd, avoid) {
    const one = function (list) { return list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]; };
    const fresh = pickPool().filter(function (r) { return !avoid || avoid.indexOf(roundKey(r)) < 0; });
    // 答えの石は、引き直しの外で先に決める（中で決めると、決まりに合いやすい石が答えになる回ばかり残る）。
    // 決まりに合う6問が無い答えの組もある（1問めが三角で2問めが六角なら、三角がはまらない問題を作れない）。そのときは答えから決め直す
    let choices = null; // 問題ごとの候補。はじめの石の組でまとめてある（盆の組み合わせが多い石ばかりにならないように）
    for (let k = 0; k < 6000; k++) {
      if (k % 100 === 0) {
        choices = PICK_STEPS.map(function (st) {
          const want = st.answers ? one(st.answers) : null;
          const groups = {};
          fresh.forEach(function (r) {
            if (r.kind !== st.kind || (want !== null && r.solutions[0][0] !== want)) return;
            const key = keyOf(r.start);
            (groups[key] = groups[key] || []).push(r);
          });
          return Object.keys(groups).map(function (key) { return groups[key]; });
        });
      }
      const list = choices.map(function (groups) { return one(one(groups)); });
      if (goodSet(list)) return list;
    }
    throw new Error('面1の問題を作れない');
  }

  function shuffled(list, rnd) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  // くいのまわりの石を出す向き（度）。遊ぶたびに変える（いつも同じ向きだと、向きまで覚えられる）
  function randomTurn(rnd) { return Math.floor(rnd() * 24) * 15; }

  // 面データから、遊ぶ組を作る
  function build(def, random, avoid) {
    const rnd = random || Math.random;
    if (def.mode === 'free') return [{ start: [], tray: def.tray.slice(), solutions: [], turn: randomTurn(rnd) }];
    return pickSet(rnd, avoid).map(function (r) {
      return { start: shuffled(r.start, rnd), tray: r.tray.slice(), solutions: r.solutions, turn: randomTurn(rnd) };
    });
  }

  // 面2: 盆の石で、くいのまわりをぴったりうめる並べ方をぜんぶ数え上げる（回したもの・裏返しは同じ1つ）。
  // しきつめられる並べ方を先に返す。floor は、どのかどもその並べ方でしきつめられるか
  function freeWays(tray) {
    const seen = {};
    (function walk(seq, sum) {
      if (sum === FULL) {
        seen[canon(seq)] = true;
        return;
      }
      tray.forEach(function (n) { if (sum + angle(n) <= FULL) walk(seq.concat(n), sum + angle(n)); });
    })([], 0);
    const list = Object.keys(seen).sort().map(function (key) {
      const seq = key.split('.').map(Number);
      return { key: key, seq: seq, floor: canFloor(seq) };
    });
    return list.filter(function (w) { return w.floor; }).concat(list.filter(function (w) { return !w.floor; }));
  }

  // ---- 床（広場ぜんぶへ広がる並び） ----

  const S3 = Math.sqrt(3);
  const PI = Math.PI;

  // 外接円の半径（辺の長さ 1）
  function circumR(n) { return 1 / (2 * Math.sin(PI / n)); }

  // 床の並び。u・v は格子の1歩（同じもようがくり返す向きと長さ）、cells は1ますに入る石
  // （c はまんなか、rot は1つめの頂点の向き）。キーは、かどのまわりの並び（canon の形）。
  // triangles: true の並びは、三角形を書かずにおき、ほかの石の頂点から見つける（fillTriangles）。
  // どの並びも、テストで石の重なり・すきま・かどの並びを確かめる
  const hex = function (L) { return { u: [L, 0], v: [L / 2, (L * S3) / 2] }; };
  const sq = function (L) { return { u: [L, 0], v: [0, L] }; };
  const at = function (g, a, b) { return [a * g.u[0] + b * g.v[0], a * g.u[1] + b * g.v[1]]; };
  const lattice = function (g, list, triangles) {
    return { u: g.u, v: g.v, triangles: !!triangles, cells: list.map(function (c) { return { n: c[0], c: at(g, c[1], c[2]), rot: c[3] }; }) };
  };
  const SNUB_SQ = (1 + S3) / Math.SQRT2;
  const TILINGS = {
    '3.3.3.3.3.3': lattice(hex(1), [[3, 1 / 3, 1 / 3, PI / 2], [3, 2 / 3, 2 / 3, -PI / 2]]),
    '4.4.4.4': lattice(sq(1), [[4, 0.5, 0.5, PI / 4]]),
    '6.6.6': lattice(hex(S3), [[6, 0, 0, PI / 6]]),
    '4.8.8': lattice(sq(1 + Math.SQRT2), [[8, 0, 0, PI / 8], [4, 0.5, 0.5, 0]]),
    '3.6.3.6': lattice(hex(2), [[6, 0, 0, 0], [3, 1 / 3, 1 / 3, -PI / 2], [3, 2 / 3, 2 / 3, PI / 2]]),
    '3.12.12': lattice(hex(2 + S3), [[12, 0, 0, PI / 12], [3, 1 / 3, 1 / 3, PI / 6], [3, 2 / 3, 2 / 3, PI / 6 + PI]]),
    '4.6.12': lattice(hex(3 + S3), [
      [12, 0, 0, PI / 12],
      [4, 0.5, 0, PI / 4], [4, 0, 0.5, PI / 4 + PI / 3], [4, 0.5, 0.5, PI / 4 + (2 * PI) / 3],
      [6, 1 / 3, 1 / 3, 0], [6, 2 / 3, 2 / 3, 0],
    ]),
    '3.4.6.4': lattice(hex(1 + S3), [
      [6, 0, 0, PI / 6],
      [4, 0.5, 0, PI / 4], [4, 0, 0.5, PI / 4 + PI / 3], [4, 0.5, 0.5, PI / 4 + (2 * PI) / 3],
      [3, 1 / 3, 1 / 3, PI / 2], [3, 2 / 3, 2 / 3, -PI / 2],
    ]),
    // 正方形の列と、三角形の列が、かわりばんこ
    '3.3.3.4.4': { u: [1, 0], v: [0.5, 1 + S3 / 2], triangles: false, cells: [{ n: 4, c: [0.5, 0.5], rot: PI / 4 }, { n: 3, c: [0.5, 1 + S3 / 6], rot: PI / 2 }, { n: 3, c: [1, 1 + S3 / 3], rot: -PI / 2 }] },
    // 向きのちがう正方形が2つと、そのあいだの三角形4つ
    '3.3.4.3.4': { u: [SNUB_SQ, 0], v: [0, SNUB_SQ], triangles: true, cells: [{ n: 4, c: [0, 0], rot: PI / 6 }, { n: 4, c: [SNUB_SQ / 2, SNUB_SQ / 2], rot: -PI / 6 }] },
    // 六角形1つと、そのまわりの三角形8つ（右まわり・左まわりの2つの形がある。裏返しは floorCells が作る）
    '3.3.3.3.6': { u: [2.5, S3 / 2], v: [0.5, (3 * S3) / 2], triangles: true, cells: [{ n: 6, c: [0, 0], rot: 0 }] },
  };

  function regular(n, cx, cy, rot) {
    const R = circumR(n);
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = rot + (k * 2 * PI) / n;
      pts.push({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) });
    }
    return pts;
  }

  const same = function (a, b) { return Math.hypot(a.x - b.x, a.y - b.y) < 1e-6; };

  // 三角形を、ほかの石の頂点から見つける: たがいに辺の長さ（1）だけはなれた3つの頂点が、三角形1まい。
  // 1ますぶん（まんなかが、格子の1ますの中にあるもの）だけを返す
  function fillTriangles(t) {
    const pts = [];
    for (let i = -3; i <= 3; i++) {
      for (let j = -3; j <= 3; j++) {
        t.cells.forEach(function (c) {
          regular(c.n, c.c[0] + i * t.u[0] + j * t.v[0], c.c[1] + i * t.u[1] + j * t.v[1], c.rot).forEach(function (p) {
            if (!pts.some(function (q) { return same(p, q); })) pts.push(p);
          });
        });
      }
    }
    const unit = function (a, b) { return Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 1) < 1e-6; };
    const det = t.u[0] * t.v[1] - t.u[1] * t.v[0];
    const out = [];
    for (let a = 0; a < pts.length; a++) {
      for (let b = a + 1; b < pts.length; b++) {
        if (!unit(pts[a], pts[b])) continue;
        for (let c = b + 1; c < pts.length; c++) {
          if (!unit(pts[a], pts[c]) || !unit(pts[b], pts[c])) continue;
          const cx = (pts[a].x + pts[b].x + pts[c].x) / 3, cy = (pts[a].y + pts[b].y + pts[c].y) / 3;
          const fu = (cx * t.v[1] - cy * t.v[0]) / det, fv = (t.u[0] * cy - t.u[1] * cx) / det;
          if (fu < -1e-9 || fu >= 1 - 1e-9 || fv < -1e-9 || fv >= 1 - 1e-9) continue;
          out.push({ n: 3, c: [cx, cy], rot: Math.atan2(pts[a].y - cy, pts[a].x - cx) });
        }
      }
    }
    return out;
  }

  const resolved = {};
  function tiling(key) {
    if (!(key in TILINGS)) return null;
    if (!resolved[key]) {
      const t = TILINGS[key];
      resolved[key] = { u: t.u, v: t.v, cells: t.triangles ? t.cells.concat(fillTriangles(t)) : t.cells };
    }
    return resolved[key];
  }

  // かどのまわりの並びを、決まった形にする（回しても、裏返しても同じ並びは、同じ文字になる）
  function canon(config) {
    const n = config.length;
    let best = null;
    [config, config.slice().reverse()].forEach(function (seq) {
      for (let k = 0; k < n; k++) {
        const r = seq.slice(k).concat(seq.slice(0, k));
        let less = best === null;
        for (let i = 0; !less && i < n; i++) {
          if (r[i] !== best[i]) { less = r[i] < best[i]; break; }
        }
        if (less) best = r;
      }
    });
    return best.join('.');
  }

  // この並びのまま、床ぜんぶへ続けられるか（確かめた並びだけ true）
  function canFloor(config) {
    return canon(config) in TILINGS;
  }

  // くいのまわりに、石を順に置く（1まいめは向き turn から。置いた順に、となりへくっつく）
  function chain(seq, turn) {
    let a = turn;
    return seq.map(function (n) {
      const cell = { n: n, pts: polygon(n, a, 1), c: center(n, a, 1) };
      a += (angle(n) * PI) / 180;
      return cell;
    });
  }

  // 床の石を、くいからどこまでならべるか（辺の長さ 1）。w・h は、くいから床のはしまでの、横とたて（ピクセル）、scale は1辺のピクセル。
  // 石の大きさは床の高さで決まるので、横に長い画面ほど、遠くまで要る。
  // 下の限り: 見ている途中で画面を横にしても足りる広さ。上の限り: スマホの横向きは石がとても小さく、足りるまでならべると数万まいになって重い
  function floorFar(w, h, scale) { return Math.min(40, Math.max(24, Math.hypot(w, h) / scale + 0.5)); }

  // 床の石をならべる。seq は、くいのまわりに置いた石（置いた順）、turn は1まいめの向き（ラジアン）。
  // 床を回したり裏返したりして、くいのまわりの石が、置いた石（chain(seq, turn)）とぴったり重なるようにする。
  // 返す値: vertex（くいに集まる石。置いた順）、cells（そのほかの石。近い順。d はくいからまんなかまでの長さ）。
  // far は、くいからどこまでならべるか
  function floorCells(seq, turn, far) {
    const t = tiling(canon(seq));
    if (!t) return null;
    const c0 = t.cells[0];
    // くいにする頂点: 1つめの石の、1つめの頂点
    const V = { x: c0.c[0] + circumR(c0.n) * Math.cos(c0.rot), y: c0.c[1] + circumR(c0.n) * Math.sin(c0.rot) };
    const L = Math.min(Math.hypot(t.u[0], t.u[1]), Math.hypot(t.v[0], t.v[1]));
    const K = Math.ceil(far / (L * 0.8)) + 3;
    const raw = [];
    for (let i = -K; i <= K; i++) {
      for (let j = -K; j <= K; j++) {
        t.cells.forEach(function (c) {
          const cx = c.c[0] + i * t.u[0] + j * t.v[0] - V.x;
          const cy = c.c[1] + i * t.u[1] + j * t.v[1] - V.y;
          if (Math.hypot(cx, cy) > far + circumR(c.n)) return;
          raw.push({ n: c.n, c: { x: cx, y: cy }, pts: regular(c.n, cx, cy, c.rot) });
        });
      }
    }
    const TWO = 2 * PI;
    for (let mirror = 0; mirror < 2; mirror++) {
      const flip = function (p) { return mirror ? { x: p.x, y: -p.y } : p; };
      // くいに集まる石と、それぞれが始まる向き
      const peg = [];
      raw.forEach(function (cell, idx) {
        if (!cell.pts.some(function (p) { return Math.hypot(p.x, p.y) < 1e-6; })) return;
        const c = flip(cell.c);
        const start = (((Math.atan2(c.y, c.x) - (angle(cell.n) * PI) / 360) % TWO) + TWO) % TWO;
        peg.push({ idx: idx, n: cell.n, start: start });
      });
      peg.sort(function (a, b) { return a.start - b.start; });
      if (peg.length !== seq.length) continue;
      for (let k = 0; k < peg.length; k++) {
        if (!seq.every(function (n, i) { return peg[(k + i) % peg.length].n === n; })) continue;
        const rot = turn - peg[k].start;
        const cs = Math.cos(rot), sn = Math.sin(rot);
        const move = function (p) { const q = flip(p); return { x: q.x * cs - q.y * sn, y: q.x * sn + q.y * cs }; };
        const vertex = [];
        const cells = [];
        const pegIdx = peg.map(function (x) { return x.idx; });
        raw.forEach(function (cell, idx) {
          const out = { n: cell.n, c: move(cell.c), pts: cell.pts.map(move), d: Math.hypot(cell.c.x, cell.c.y) };
          const at = pegIdx.indexOf(idx);
          if (at >= 0) vertex[(pegIdx.indexOf(idx) - k + peg.length) % peg.length] = out;
          else cells.push(out);
        });
        cells.sort(function (a, b) { return a.d - b.d; });
        return { vertex: vertex, cells: cells };
      }
    }
    return null;
  }

  return {
    FULL: FULL,
    MIN_GAP: MIN_GAP,
    TILINGS: TILINGS,
    canon: canon,
    canFloor: canFloor,
    floorCells: floorCells,
    floorFar: floorFar,
    chain: chain,
    circumR: circumR,
    ANGLE: ANGLE,
    NAME: NAME,
    DEFS: DEFS,
    angle: angle,
    total: total,
    addKind: addKind,
    keyOf: keyOf,
    analyze: analyze,
    polygon: polygon,
    center: center,
    reach: reach,
    build: build,
    pickPool: pickPool,
    kindOf: kindOf,
    roundKey: roundKey,
    freeWays: freeWays,
  };
});
