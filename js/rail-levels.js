// 「合わせ鏡と 三つ子の竜」（鏡の島のボス）の問題・置き場所・判定。DOM に触れないので Node でも検証できる。
//
// 学びの芯（画面には出さない）: 三角形の3つの角を合わせると、いつもまっすぐ（180度）になる。平行な2本の線の錯角は等しい。
//
// 三角形の3つの角に竜が1ぴきずついて、口の開きは、その角の大きさ。スイカの切り口も角の大きさで、口がそれより広ければ食べられる。
// スイカは15度きざみ、口は TOL 度まで足りなくても食べられる。3びきぶんのおまけ（12度）は15度より小さいので、
// 合わせて180度をこえる3切れは、竜をどう動かしても、3びきとも食べることはない（test/rail-levels.test.js）。
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.railLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FACES = 3;
  const RAD = Math.PI / 180;
  const FULL = 180;
  const TOL = 4; // 口が、この度数だけ足りなくても食べられる（指のずれのぶん）
  const APART = 2.3; // 竜どうしは、これより近づけない（竜の大きさ R の何倍か）
  const SNAP = 36; // 食べられる形がこの近さ（ピクセル）にあれば、そこへ吸いつく

  // 合わせてまっすぐになる3切れ（15度きざみで、いちばん小さいのは30度）の、全部の組
  const TRIPLES = [[30, 30, 120], [30, 45, 105], [30, 60, 90], [30, 75, 75], [45, 45, 90], [45, 60, 75], [60, 60, 60]];
  const SLICES = [30, 45, 60, 75, 90, 105, 120];

  // 面3のスイカのたね。15度に1つなので、同じ大きさは同じ数、大きいほど多い（D45）。たがいちがいに2列にならべる
  // 返す値: [先からの遠さ（半径を1として）, まん中からの向き（ラジアン）] の列
  function seedMarks(slice) {
    const out = [];
    for (let i = 0; i < slice / 15; i++) out.push([i % 2 ? 0.5 : 0.7, ((i + 0.5) * 15 - slice / 2) * RAD]);
    return out;
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function pick(list, random) { return list[Math.floor(random() * list.length)]; }
  function shuffle(list, random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function sum(list) { return list.reduce(function (a, b) { return a + b; }, 0); }

  // ---- 問題 ----
  // 1問: { kind, stock: スイカの大きさの列, fix: [竜0, 竜1, 竜2] にはじめからのっているスイカの番号（無ければ null）,
  //        need: 投げるのに要る数, full: まっすぐになる3切れを食べたら終わり（でなければ、全部食べたら終わり）, log: 投げた組の記録を出すか }

  // 3切れの選び方（番号の組）を全部
  function threes(n) {
    const out = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) out.push([i, j, k]);
    return out;
  }
  function key(list) { return list.slice().sort(function (a, b) { return a - b; }).join(','); }
  // stock から3切れを選んで、まっすぐになる組（大きさが同じ組は1つに数える）
  function fullSets(stock) {
    const seen = {};
    threes(stock.length).forEach(function (t) { const a = t.map(function (i) { return stock[i]; }); if (sum(a) === FULL) seen[key(a)] = 1; });
    return Object.keys(seen);
  }
  // 全部を3切れずつに分けて、どの組もまっすぐになる分け方（大きさの組で数える）
  function partitions(stock) {
    const found = {};
    (function walk(rest, groups) {
      if (!rest.length) { found[groups.slice().sort().join(' ')] = 1; return; }
      const a = rest[0];
      for (let i = 1; i < rest.length; i++) {
        for (let j = i + 1; j < rest.length; j++) {
          if (a + rest[i] + rest[j] !== FULL) continue;
          walk(rest.filter(function (_, n) { return n && n !== i && n !== j; }), groups.concat(key([a, rest[i], rest[j]])));
        }
      }
    })(stock.slice(), []);
    return Object.keys(found);
  }

  // 1-1: 緑の竜だけに1切れ。動かさないと入らない大きさ
  function one(random) { return { kind: 'one', stock: [pick([75, 90, 105], random)], fix: [0, null, null], need: 1, full: false, log: false }; }

  // 1-2: はじめから3切れ。いちばん大きいのは下の竜（はじめの形では、口が足りない）
  function given(random) {
    const t = pick([[45, 60, 75], [30, 60, 90], [30, 45, 105]], random);
    const big = pick([0, 1], random), rest = shuffle(t.slice(0, 2), random);
    const stock = [];
    for (let k = 0; k < 3; k++) stock.push(k === big ? t[2] : rest.pop());
    return { kind: 'given', stock: stock, fix: [0, 1, 2], need: 3, full: true, log: false };
  }

  // 1-3: 2切れはのっている。3つめを4切れから選ぶ。小さすぎる・大きすぎるが、かならず両方ある。
  // 答えは、小さいほうから2番めか3番め（「いつもまんなか」にならないように、4切れにした）
  const THIRDS = [
    { ans: 60, others: [30, 90, 120] },
    { ans: 75, others: [30, 45, 105] },
    { ans: 75, others: [45, 105, 120] },
    { ans: 90, others: [30, 60, 120] },
  ];
  function third(random) {
    const q = pick(THIRDS, random), pairs = [];
    SLICES.forEach(function (a) { const b = FULL - q.ans - a; if (b >= SLICES[0]) pairs.push([a, b]); });
    return { kind: 'third', stock: pick(pairs, random).concat(shuffle(q.others.concat(q.ans), random)), fix: [0, 1, null], need: 3, full: true, log: true };
  }

  // 2-1: 5切れから3つ選ぶ。答えの組は、引き直しの外で先に決める（引き直すと、答えがかたよる）
  function choose(random) {
    const ans = pick(TRIPLES, random);
    for (;;) {
      const stock = ans.concat([pick(SLICES, random), pick(SLICES, random)]);
      const sums = threes(5).map(function (t) { return sum(t.map(function (i) { return stock[i]; })); });
      if (fullSets(stock).length > 2) continue;
      if (sums.filter(function (s) { return s < FULL; }).length < 2 || sums.filter(function (s) { return s > FULL; }).length < 2) continue;
      return { kind: 'choose', stock: shuffle(stock, random), fix: [null, null, null], need: 3, full: true, log: true };
    }
  }

  // 2-2・面3: 3切れずつ、n 回で全部食べさせる。小さい組を先に食べさせると、のこりが入らなくなる（「1回 もどす」でやり直せる）
  function feast(n, random) {
    for (;;) {
      const stock = [].concat.apply([], shuffle(TRIPLES, random).slice(0, n));
      if (partitions(stock).length > n - 1) continue; // 分け方は、2回なら1つ、3回なら2つまで
      return { kind: 'feast', stock: shuffle(stock, random), fix: [null, null, null], need: 3, full: false, log: true };
    }
  }

  function build(face, random) {
    if (face === 0) return [one(random), given(random), third(random)];
    if (face === 1) return [choose(random), feast(2, random)];
    return [feast(3, random)];
  }

  // 竜ごとに、「かえられない席」として見せるか。はじめからのっている席と、えらんでのせる席がまざる問題（面1の3問め）だけ。
  // 全部がはじめからのっている問題（1・2問め）は、えらぶ席がないので、まぎらわしくない
  function pinned(step) { return step.fix.map(function (i) { return step.need === 3 && i !== null && step.fix.indexOf(null) >= 0; }); }

  // ---- 置き場所 ----
  // w, h: 画面。hintBottom: 説明のふだの下のはし。返す値の長さは、どれもピクセル
  function layout(w, h, hintBottom, step) {
    const small = Math.min(w, h), wide = w > h;
    const s = clamp(small / 800, 0.5, 1.15); // 台・発射台・ボタンの大きさ
    const R = clamp(small * 0.078, 26, 74); // 竜の大きさ
    const pin = pinned(step), onTray = step.stock.map(function (_, i) { return i; }).filter(function (i) { const k = step.fix.indexOf(i); return k < 0 || !pin[k]; });
    const n = onTray.length, rows = !wide && n > 6 ? 2 : 1;
    const band = wide ? 0 : 158 * s; // 縦の画面で、発射台が使う帯
    const floor = h - (wide ? 122 : rows === 2 ? 220 : 118) * s - band; // 竜がいられる所の下のはし
    const top = hintBottom + (step.log ? 76 * s : 10);
    const dock = wide ? 250 * s : 0; // 横の画面で、発射台が使う右はしの幅
    const trayY = floor + band;
    const board = wide ? { x: w - dock / 2, y: h - 92 * s } : { x: w / 2, y: floor + 94 * s };
    const pitch = 82 * s;
    const per = Math.ceil(n / rows), room = w - dock;
    const gap = Math.min((room - 40 * s) / per, 118 * s);
    // 台の上の場所。かえられない席のスイカは、台にはならべない（null）
    const slots = step.stock.map(function (_, id) {
      const i = onTray.indexOf(id);
      if (i < 0) return null;
      const row = Math.floor(i / per), cnt = row === rows - 1 ? n - per * row : per;
      return { x: room / 2 + ((i % per) - (cnt - 1) / 2) * gap, y: trayY + (90 + row * 100) * s };
    });
    return {
      w: w, h: h, s: s, R: R, wide: wide, top: top, floor: floor, trayY: trayY, trayW: room, board: board, pitch: pitch, slots: slots,
      sliceR: Math.min(62 * s, gap * 0.62), seatR: 48 * s,
      seats: [0, 1, 2].map(function (k) { return { x: board.x + (step.need < 3 ? 0 : (k - 1) * pitch), y: board.y }; }),
      throwBtn: wide ? { x: w - dock / 2 - 84 * s, y: h - 56 * s, w: 168 * s, h: 48 * s } : { x: w / 2 + 142 * s, y: floor + 62 * s, w: 150 * s, h: 58 * s },
      undoBtn: wide ? { x: 14 * s, y: floor - 58 * s, w: 130 * s, h: 44 * s } : { x: w / 2 - 280 * s, y: floor + 70 * s, w: 130 * s, h: 44 * s },
      home: wide ? [{ x: w * 0.2, y: floor - R * 1.4 }, { x: w * 0.68, y: floor - R * 1.4 }, { x: w * 0.44, y: top + R * 2 }]
        : [{ x: w * 0.2, y: h * 0.62 }, { x: w * 0.8, y: h * 0.62 }, { x: w * 0.5, y: h * 0.3 }].map(function (p) { return room2(p, w, R, top, floor); }),
    };
  }
  function room2(p, w, R, top, floor) { return { x: clamp(p.x, R * 1.05, w - R * 1.05), y: clamp(p.y, top + R * 1.3, floor - R * 1.05) }; }
  function room(g, p) { return room2(p, g.w, g.R, g.top, g.floor); }

  // 食べおわったあとの、次へ進む▶。ふだんは下のまんなかで、竜（しっぽの先まで）がかかるときだけ、近いほうの横へよける
  const REACH = 2; // 竜のまんなかから、しっぽの先まで（R を1として）
  function nextButton(g, v) {
    const r = clamp(40 * g.s, 30, 44), y = g.h - Math.max(r * 1.3, 51 * g.s), mid = g.w / 2, far = mid - r * 1.4;
    const free = function (x) { return v.every(function (q) { return Math.hypot(q.x - x, q.y - y) >= g.R * REACH + r * 1.1; }); };
    for (let d = 0; d <= far; d += 4) {
      if (free(mid + d)) return { x: mid + d, y: y, r: r };
      if (free(mid - d)) return { x: mid - d, y: y, r: r };
    }
    return { x: mid, y: y, r: r };
  }

  // ---- 三角と、口の開き ----

  // 竜の場所 v（3つ）から、口の開き（度）と、口の向き（ラジアン）
  function mouths(v) {
    return v.map(function (q, i) {
      const a = v[(i + 1) % 3], b = v[(i + 2) % 3];
      const t0 = Math.atan2(a.y - q.y, a.x - q.x), t1 = Math.atan2(b.y - q.y, b.x - q.x);
      const d = Math.atan2(Math.sin(t1 - t0), Math.cos(t1 - t0));
      return { ang: Math.abs(d) / RAD, dir: t0 + d / 2 };
    });
  }
  function eats(ang, slice) { return ang >= slice - TOL; }
  // needs: 竜ごとのスイカの大きさ（無ければ null）。いちばん足りない口の、あまり（負なら足りない度数）
  function margin(v, needs) {
    const m = mouths(v);
    return Math.min.apply(null, needs.map(function (a, k) { return a === null ? Infinity : m[k].ang - a; }));
  }

  // 竜 i を want へ動かす。ほかの竜には近づきすぎない。3切れがそろっていて、食べられる形がすぐそばなら、そこへ吸いつく
  function move(g, v, i, want, needs) {
    let q = room(g, want);
    v.forEach(function (o, j) {
      if (j === i) return;
      const l = dist(q, o), m = g.R * APART;
      if (l >= m) return;
      const u = l < 1 ? { x: 0, y: 1 } : { x: (q.x - o.x) / l, y: (q.y - o.y) / l };
      q = { x: o.x + u.x * m, y: o.y + u.y * m };
    });
    q = room(g, q);
    if (!needs) return q;
    const at = function (c) {
      if (v.some(function (o, j) { return j !== i && dist(o, c) < g.R * APART - 1; })) return -Infinity;
      const u = v.slice();
      u[i] = c;
      return margin(u, needs);
    };
    if (at(q) >= 1 - TOL) return q;
    let best = null, near = Infinity;
    for (let x = -SNAP; x <= SNAP; x += 6) {
      for (let y = -SNAP; y <= SNAP; y += 6) {
        const c = room(g, { x: q.x + x, y: q.y + y }), l = dist(c, q);
        if (l < near && at(c) >= 1 - TOL) { near = l; best = c; }
      }
    }
    return best || q;
  }

  // 画面の大きさが変わったとき: 三角の形（角）を変えずに、大きさと場所だけを合わせる
  function refit(from, to, v) {
    const c = { x: (v[0].x + v[1].x + v[2].x) / 3, y: (v[0].y + v[1].y + v[2].y) / 3 };
    const fx = (c.x / from.w) * to.w, fy = to.top + ((c.y - from.top) / (from.floor - from.top)) * (to.floor - to.top);
    for (let k = to.R / from.R; k > 0.05; k *= 0.95) {
      const u = v.map(function (q) { return { x: fx + (q.x - c.x) * k, y: fy + (q.y - c.y) * k }; });
      const lo = room(to, { x: -1e9, y: -1e9 }), hi = room(to, { x: 1e9, y: 1e9 });
      const xs = u.map(function (q) { return q.x; }), ys = u.map(function (q) { return q.y; });
      const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      if (x1 - x0 > hi.x - lo.x || y1 - y0 > hi.y - lo.y) continue;
      const dx = Math.max(0, lo.x - x0) - Math.max(0, x1 - hi.x), dy = Math.max(0, lo.y - y0) - Math.max(0, y1 - hi.y);
      return u.map(function (q) { return { x: q.x + dx, y: q.y + dy }; });
    }
    return to.home.slice();
  }

  // ---- 食べたあとの合わせ鏡 ----
  // 食べた三角 v は動かさない。平行な2枚の鏡を、1つの辺（竜 l と m の間）と、のこりの竜 k の口もとに合わせる。
  // l と m の角と同じ大きさの光を k の両どなりへ移すと、3つでまっすぐになる（錯角）。
  // 返す値: { k, l, m, u: l から m への向き, t: 鏡のかたむき, up: k が上の鏡にいるか, r: 光の大きさ, angs: 口の開き }
  function mirrorPlan(g, v) {
    const ms = mouths(v);
    let best = null;
    [0, 1, 2].forEach(function (k) {
      let l = (k + 1) % 3, m = (k + 2) % 3;
      if ((v[m].x - v[l].x) * (v[k].y - v[l].y) - (v[m].y - v[l].y) * (v[k].x - v[l].x) > 0) { const q = l; l = m; m = q; }
      const base = dist(v[l], v[m]), u = Math.atan2(v[m].y - v[l].y, v[m].x - v[l].x);
      const high = dist(v[l], v[k]) * Math.sin(ms[l].ang * RAD);
      const r = Math.min(g.R * 1.75, high * 0.66, base * 0.48);
      // 光が大きく見えて、画面からはみ出さず、鏡のかたむきが小さい組を選ぶ
      let score = r / g.R - Math.abs(Math.sin(u)) * 0.5;
      [-1, 1].forEach(function (d) {
        const x = v[k].x + Math.cos(u) * r * d, y = v[k].y + Math.sin(u) * r * d;
        score -= (Math.max(0, -x, x - g.w, g.top - y, y - g.floor) / g.R) * 1.5;
      });
      if (!best || score > best.score) best = { score: score, k: k, l: l, m: m, u: u, r: Math.max(r, g.R * 1.12) };
    });
    best.up = Math.cos(best.u) >= 0;
    best.t = best.up ? best.u : Math.atan2(-Math.sin(best.u), -Math.cos(best.u));
    best.angs = ms.map(function (q) { return q.ang; });
    return best;
  }
  // 竜 i の光の、はじめの向き。a: 光の開き（度）。k の両どなりへ移ると、反対向き（+180度）になる
  function lightDir(plan, i, a, dir) {
    if (i === plan.l) return plan.u - (a * RAD) / 2;
    if (i === plan.m) return plan.u + Math.PI + (a * RAD) / 2;
    return dir;
  }

  // ---- 画面の上に出す説明（js/hint-plate.js）----
  // 答え（合わせるとまっすぐ・半分・180度）は書かない。書くのは、問いかけ・操作・起きたことだけ。
  // s: { kind, flying, over: 投げおわった, good, clear, msg: null | 'more'（食べたが、まだすいている）| 'miss', stuck: のこりが3切れだけ }
  function hintText(s) {
    if (s.clear) return s.kind === 'one' ? ['みどりの りゅうが 食べられた！'] : ['3びきとも おなか いっぱい！'];
    if (s.over) return [s.good ? '食べられた！' : 'おくちに 入らない！'];
    if (s.flying) return ['スイカが とんでいく…'];
    if (s.msg === 'more') return ['食べられたけど、まだ おなかが すいているよ', 'もっと たくさん 食べられる スイカに かえてみよう'];
    if (s.msg === 'miss') {
      if (s.kind === 'one' || s.kind === 'given') return ['おくちに 入らなかった！', 'りゅうを もっと うごかしてみよう'];
      return ['おくちに 入らなかった！', s.stuck ? 'りゅうを うごかす？ それとも 「1回 もどす」？' : 'りゅうを うごかす？ それとも スイカを かえる？'];
    }
    if (s.kind === 'one') return ['りゅうを ゆびで うごかして、おくちを あけよう', 'スイカが 入る 大きさに なったら「なげる」！'];
    if (s.kind === 'given') return ['スイカが 3つ いっぺんに とんでいくよ', '3びきとも 食べられる 形を さがそう'];
    if (s.kind === 'third') return ['3つめの スイカを えらんで はっしゃだいに のせよう', 'おなかが いっぱいに なるのは どれかな？'];
    if (s.kind === 'choose') return ['スイカを 3つ えらんで はっしゃだいに のせよう', 'おなかが いっぱいに なる 3つは どれかな？'];
    return ['スイカを ぜんぶ 食べさせよう。なげるのは 3つずつ', 'のこりの ことも かんがえて のせてね'];
  }

  return {
    FACES: FACES, FULL: FULL, TOL: TOL, APART: APART, TRIPLES: TRIPLES, SLICES: SLICES, seedMarks: seedMarks,
    build: build, fullSets: fullSets, partitions: partitions, threes: threes, sum: sum, key: key,
    pinned: pinned, layout: layout, nextButton: nextButton, room: room, mouths: mouths, eats: eats, margin: margin, move: move, refit: refit,
    mirrorPlan: mirrorPlan, lightDir: lightDir, hintText: hintText,
  };
});
