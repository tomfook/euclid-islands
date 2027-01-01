// 「合わせ鏡と 三つ子の竜」（鏡の島のボス。?game=rail）— 三角の3つの角にいる竜を動かして、
// 口の開き（三角の角）を決めてから、スイカを3切れいっぺんに投げて食べさせる。
//
// 学びの芯（画面には出さない）: 三角形の3つの角を合わせると、いつもまっすぐになる。問題・判定・置き場所は rail-levels.js、絵は rail-art.js。
//
// 遊びの流れ:
//   面1 1問め: 緑の竜だけに1切れ。竜を動かすと口が開くことを知る / 2問め: はじめから3切れ。3びきとも食べられる形をさがす
//       / 3問め: 3つめのスイカを4切れから選ぶ
//   面2 1問め: 5切れから3つ選ぶ / 2問め: 6切れを2回で全部食べさせる
//   面3 9切れを3回で全部食べさせる。スイカのたねは、大きいほど多い（15度に1つ）。さいごの1回を食べた瞬間に options.onClear を呼び、▶で題名に戻る
//   面1の3問めの発射台は、かえられない緑とオレンジの席を鉄のわくと南京錠で、かえられる青の席を光で見せる。
//   錠は発射台だけ。竜は3びきとも動かせるので、竜は暗くしない。青の光は、どのスイカをのせても同じ（正解のしるしではない）
//   スイカは、竜ごとに決まった発射台の席へドラッグする（軽く押すと、空いた席へのる）。竜を動かせるのは、投げる前だけ。
//   竜は、食べたあとも、入らなかったあとも、動かした所にいる（はじめの形へもどすと、途中で三角がつぶれて、竜が重なる）。
//   入らなかったら、スイカもそのまま。直して投げなおせる。
//   全部食べさせる問題（面2の2問め・面3）は、「1回 もどす」で、直前に食べさせた3切れが台に返る（何回でも、はじめの形まで）。
//   上の記録は消さない。3びきとも食べたが合わせてまっすぐに足りない組は、△で残る（食べられないのは ×、ちょうどは ○）
//   3びきとも食べると「合わせ鏡」: 平行な2枚の鏡が三角に寄り、2ひきの口の開きの光が、のこりの竜の両どなりへ移って、3つがならぶ。
//   合わせてまっすぐなら、鏡が光る。少ない組では、すきまが空いて、鏡は光らない（面1と面2の1問めは、そのときもう一度選ぶ）
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 投げる前に、3切れをつないで見せない（発射台の席も、上の記録も、離して置く）。つないで見せると、竜を動かさずに
//     「半分にする」パズルになってしまう。つながった形は、食べたあとの合わせ鏡で初めて見える（D24）
//   - 合わせ鏡の間、食べた三角は動かさない・回さない・大きさを変えない。鏡のほうが合わせる（D25）
//   - 渡したスイカは、竜の口ではなく、ふきだしに出す（口に重ねると、もう食べたように見える）
//   - 光は、鏡ではね返るのではない。平行な鏡に当たる、同じ大きさの角（錯角）の所へ移るだけ
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const L = Euclid.railLevels, A = Euclid.railArt, art = Euclid.scenery;

  const TAU = Math.PI * 2, RAD = Math.PI / 180;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif';
  const FLY = 1.5; // 投げてから、口に着くまで（秒）
  const MISS = 1.4; // 入らなかったとき（と、1切れだけのとき）、着いてから次に動かせるまで（秒）
  // 合わせ鏡の時間（着いてからの秒）。glass: 鏡が動き出す、lit: 口の開きが光る、go: 2つの光が動き出す、line: 鏡が光る、end: おわり
  const SHOW = { glass: 0.9, lit: 1.6, go: [2, 2.6], move: 0.8, line: 3.5, end: 5.4 };
  const DIM = 0.3; // ふだんの、道の線のこさ
  const LIT = 1.5; // 指をはなしたあとも、道の線をはっきり見せておく時間（秒）
  const GLASS = 20; // 鏡の厚み（ピクセル）

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function clamp01(t) { return clamp(t, 0, 1); }
  function ease(t) { t = clamp01(t); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function turn(a) { return Math.atan2(Math.sin(a), Math.cos(a)); } // 向きのちがいを −π〜π に
  // スイカの絵の場所 { x, y, dir, r } の、とちゅう
  function mix(f, t, k) { return { x: f.x + (t.x - f.x) * k, y: f.y + (t.y - f.y) * k, dir: f.dir + turn(t.dir - f.dir) * k, r: f.r + (t.r - f.r) * k }; }

  function create(canvas, options) {
    options = options || {};
    const random = options.random || Math.random;
    const ctx = canvas.getContext('2d');
    let back = null, backKey = '', bare = null, pillar = null; // 描きためた、洞窟（スイカの箱つき）・箱の無い床・題名の鏡
    const view = { w: 1, h: 1, dpr: 1 };
    const state = { title: true, titleAt: 0 };
    let g = null; // いまの問題の置き場所（L.layout）
    const run = Euclid.starRun.create('rail'); // 通しの星（投げ損じずに食べさせた問題に1つ）
    let now = 0, last = null, rafId = 0;

    // ---- 面と問題 ----

    function startFace(fi) {
      state.title = false;
      state.face = fi;
      state.faceAt = now;
      state.steps = L.build(fi, random);
      startStep(0);
    }

    function startStep(i) {
      state.stepIndex = i;
      state.step = state.steps[i];
      state.log = []; // 投げた組: { key, sizes, ok, under: 食べたが、まだすいている }
      state.missed = false; // 投げ損じたか（入らない・まだすいている・「1回 もどす」）
      state.clearAt = null;
      state.moved = false;
      state.fx = [];
      state.bite = [-9, -9, -9];
      state.hurt = [-9, -9, -9];
      state.bubbles = [null, null, null];
      state.mirrors = null;
      letGo();
      serve();
      place();
      state.v = g.home.map(function (p) { return { x: p.x, y: p.y }; });
    }

    // スイカを台にならべる
    function serve() {
      state.stock = state.step.stock.map(function (a) { return { a: a, gone: false }; });
      state.pick = state.step.fix.slice(); // 竜ごとの、のせたスイカの番号
      state.put = [null, null, null]; // 席へのる動き
      state.back = []; // 台へもどる動き
      state.lit = { k: -1, until: 0 };
      state.shade = [0, 0, 0]; // 道の線のこさ
      state.throwing = null;
      state.msg = null;
      state.history = []; // 食べた組の、スイカの番号（「1回 もどす」用）
    }

    function next() {
      if (state.stepIndex < state.steps.length - 1) startStep(state.stepIndex + 1);
      else if (state.face < L.FACES - 1) startFace(state.face + 1);
      else showTitle();
    }

    function showTitle() { state.title = true; state.titleAt = now; letGo(); place(); }

    function locked(k) { return state.step.fix[k] !== null; }
    function pinned(k) { return L.pinned(state.step)[k]; } // かえられない席として見せるか（面1の3問めの、緑とオレンジ）
    function seatOfSlice(i) { return state.pick.indexOf(i); }
    function needs() { return state.pick.map(function (i) { return i === null ? null : state.stock[i].a; }); }
    function ready() { return state.pick.filter(function (i) { return i !== null; }).length === state.step.need; }
    function idle() { return !state.throwing && state.clearAt === null; } // 竜とスイカをさわれるとき
    function canUndo() { return idle() && state.history.length > 0; }
    // 直前に食べさせた3切れを、台に返す。発射台にのせたスイカと、上の記録は、そのまま
    function undo() {
      letGo();
      state.history.pop().forEach(function (i) { state.stock[i].gone = false; });
      state.msg = null;
      state.missed = true;
    }
    function seats() { return state.step.need < 3 ? [0] : [0, 1, 2]; }

    // ---- 置き場所 ----

    function layout() {
      const rect = canvas.getBoundingClientRect(), old = g;
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = Math.min(root.devicePixelRatio || 1, 2);
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      place();
      if (state.title || !old) return;
      // 三角の形を変えずに、新しい画面に合わせる
      letGo();
      state.v = L.refit(old, g, state.v);
      state.bubbles = [null, null, null];
      state.mirrors = null;
      if (state.throwing && state.throwing.plan) state.throwing.plan = L.mirrorPlan(g, state.v);
    }

    function place() {
      if (!state.title) g = L.layout(view.w, view.h, Euclid.hintPlate.bottom(view.w, view.h), state.step);
      paintCave();
    }

    function titleFloor() { return view.h * 0.8; }
    // 題名の画面の、鏡の置き場所。half: 鏡と鏡の間の半分、n: 片がわに見える、鏡の中の景色の数、bar: 鏡のはば
    function titleStage() {
      const w = view.w, h = view.h, half = w < h ? w * 0.205 : Math.min(w * 0.142, h * 0.235);
      return { cx: w / 2, half: half, top: h * 0.36, floor: titleFloor(), n: Math.ceil((w / 2 / half + 1) / 2), bar: Math.max(12, half * 0.11) };
    }
    function boxTop() { return Math.floor(g.trayY * view.dpr) / view.dpr; } // スイカの箱の絵の上のはし（画面の点にそろえる）
    // 動かない絵を描きためる。同じ大きさなら、描き直さない（問題がかわるときに、止まって見えないように）
    function paintCave() {
      const w = view.w, h = view.h, key = [w, h, view.dpr, state.title, state.title ? 0 : [g.floor, g.trayY, g.trayW]].join();
      if (key === backKey) return;
      backKey = key;
      if (state.title) {
        const t = titleStage(), b = t.bar;
        back = art.sheet(w, h, view.dpr, function (c) { A.titleCave(c, w, h, t); });
        pillar = art.sheet(b * 3, t.floor - t.top + b * 4, view.dpr, function (c) { A.pillar(c, b, t.floor - t.top + b * 0.4); });
        return;
      }
      const s = g.s;
      back = art.sheet(w, h, view.dpr, function (c) {
        A.cave(c, w, h, g.floor, 0.055, true);
        A.ground(c, w, h, g.floor + 4, 0.45, 0);
        bare = art.sheet(g.trayW, h - boxTop(), view.dpr, function (b) { b.drawImage(c.canvas, 0, -boxTop(), c.canvas.width / view.dpr, c.canvas.height / view.dpr); });
        A.crate(c, 10 * s, g.trayY + 4, g.trayW - 20 * s, h - g.trayY - 12 * s, 18 * s);
      });
    }

    function titleButton() { return { x: view.w / 2, y: view.h * 0.885, r: Math.max(38, Math.min(54, view.h * 0.062)) }; }

    // スイカの絵の場所: 台の上・発射台の席・指の先
    function inTray(i) { const p = g.slots[i]; return { x: p.x, y: p.y, dir: -Math.PI / 2, r: g.sliceR }; }
    function onSeat(k) { return { x: g.seats[k].x, y: g.seats[k].y, dir: -Math.PI / 2, r: g.seatR }; }
    function inHand(c) { return { x: c.x, y: c.y + 10, dir: -Math.PI / 2, r: g.sliceR * 1.1 }; }
    // 持っているスイカ。発射台の上に来ると、のる席へ吸いつく
    function held(c) { const k = target(c); return k >= 0 && c.pull > 0 ? mix(inHand(c), onSeat(k), ease(c.pull)) : inHand(c); }

    // ---- 発射台 ----

    // 指が発射台のあたりにあるか
    function overBoard(p) {
      const b = g.board, s = g.s;
      return Math.abs(p.x - b.x) < g.pitch * 1.5 + 34 * s && p.y > b.y - 105 * s && p.y < b.y + 52 * s;
    }
    // 指にいちばん近い、のせかえられる席（無ければ −1）
    function target(p) {
      let q = -1, near = Infinity;
      seats().forEach(function (k) {
        if (locked(k)) return;
        const d = Math.abs(p.x - g.seats[k].x);
        if (d < near) { near = d; q = k; }
      });
      return q;
    }
    // スイカ i を席 k へ。from: のせる前の絵の場所、old: もといた席（台からなら null）。先にのっていたスイカは、もとの席か台へ
    function put(i, k, from, old) {
      const was = state.pick[k];
      if (was !== null && was !== i) {
        if (old !== null && old !== k) { state.pick[old] = was; state.put[old] = { at: now, from: onSeat(k) }; }
        else sendBack(was, onSeat(k));
      }
      state.pick[k] = i;
      state.put[k] = { at: now, from: from };
      state.lit = { k: k, until: now + LIT };
      state.msg = null;
    }
    function sendBack(i, from) { state.back.push({ i: i, at: now, from: from }); }

    // ---- 投げる ----

    function launch() {
      if (!idle() || !ready()) return;
      letGo();
      state.msg = null;
      state.lit = { k: -1, until: 0 };
      // items の st: 0 とんでいる、1 食べた、2 はね返された
      state.throwing = { at: now, over: null, good: false, sum: 0, plan: null, items: seats().map(function (k) { return { k: k, a: state.stock[state.pick[k]].a, st: 0 }; }) };
    }

    function land() {
      const t = state.throwing, ms = L.mouths(state.v);
      t.over = now;
      t.good = true;
      t.sum = L.sum(t.items.map(function (i) { return i.a; }));
      t.items.forEach(function (i) {
        if (L.eats(ms[i.k].ang, i.a)) { i.st = 1; state.bite[i.k] = now; crumbs(state.v[i.k]); }
        else { i.st = 2; state.hurt[i.k] = now; t.good = false; }
      });
      if (t.good && t.items.length === 3) t.plan = L.mirrorPlan(g, state.v);
    }

    function settle() {
      const t = state.throwing;
      if (state.step.log) {
        const sizes = t.items.map(function (i) { return i.a; }), key = L.key(sizes), o = state.log.find(function (l) { return l.key === key; });
        const under = t.good && t.sum < L.FULL;
        if (o) { o.ok = o.ok || t.good; o.under = o.under || under; } // 同じ組は、形を直して食べられたら × から ○ か △ に変える
        else state.log.push({ key: key, sizes: sizes, ok: t.good, under: under });
      }
      state.throwing = null;
      if (!t.good) { // 竜もスイカも、そのまま。はね返されたスイカは発射台へもどる
        state.msg = 'miss';
        state.missed = true;
        const ms = L.mouths(state.v);
        t.items.forEach(function (i) { state.put[i.k] = { at: now, from: { x: state.v[i.k].x, y: state.v[i.k].y, dir: ms[i.k].dir, r: g.R * 0.5 } }; });
        return;
      }
      if (state.step.full && state.step.need === 3 && t.sum !== L.FULL) { state.msg = 'more'; state.missed = true; return; }
      const eaten = state.pick.filter(function (i) { return i !== null; });
      eaten.forEach(function (i) { state.stock[i].gone = true; });
      state.history.push(eaten);
      state.pick = [null, null, null];
      if (state.step.full || state.step.need < 3 || state.stock.every(function (q) { return q.gone; })) {
        state.clearAt = now;
        run.set(state.face, state.stepIndex, !state.missed);
        if (state.face === L.FACES - 1 && state.stepIndex === state.steps.length - 1 && options.onClear) options.onClear(run.perfect());
      }
    }

    function crumbs(p) {
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * TAU, v = 60 + Math.random() * 200;
        state.fx.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, at: now, color: i % 3 ? '#ff5d6c' : i % 2 ? '#5fbf5a' : '#2a1a1a', r: 3 + Math.random() * 5 });
      }
      state.fx.push({ x: p.x, y: p.y - g.R * 1.25, vx: 0, vy: -34, at: now, text: 'ぱくっ！' });
    }

    // さわっている席（竜・ふきだし・発射台のスイカ・発射台に近づけたスイカ）
    function touching(k) {
      return state.drags.some(function (d) { return d.i === k; }) || (!!state.press && state.press.k === k) ||
        (!!state.carry && overBoard(state.carry) && target(state.carry) === k);
    }
    // 道の線をはっきり見せる席。はなしたあとに残すのは、さいごにさわった1本だけ
    function focused(k) {
      if (state.throwing) return false;
      return [0, 1, 2].some(touching) ? touching(k) : state.lit.k === k && state.lit.until > now;
    }

    function step(dt) {
      const any = [0, 1, 2].some(focused);
      [0, 1, 2].forEach(function (k) {
        const to = focused(k) ? 1 : any ? DIM * 0.6 : DIM;
        state.shade[k] += (to - state.shade[k]) * (1 - Math.exp(-dt * 16));
      });
      if (state.carry) state.carry.pull = clamp01(state.carry.pull + (overBoard(state.carry) ? dt : -dt) / 0.14);
      stepMirrors(dt);
      const t = state.throwing;
      if (!t) return;
      if (t.over === null) { if (now - t.at >= FLY) land(); }
      else if (now - t.over > (t.plan ? SHOW.end : MISS)) settle();
    }

    // ---- 合わせ鏡 ----

    // 鏡の、三角に向いた面。ふだんは、天井と床でくもっている
    function resting() { return { a: { x: view.w / 2, y: 26, t: 0 }, b: { x: view.w / 2, y: g.floor - 14, t: 0 } }; }
    function stepMirrors(dt) {
      const t = state.throwing, p = t && t.plan, since = p ? now - t.over : 0, on = !!p && since > SHOW.glass && since < SHOW.end - 0.2;
      const to = resting(), m = state.mirrors || (state.mirrors = Object.assign({ lit: 0 }, resting())), k = 1 - Math.exp(-dt * 11);
      if (on) {
        // 画面のまん中にいちばん近い、鏡の上の点（回る動きが小さくなる）
        const c = { x: view.w / 2, y: (g.top + g.floor) / 2 }, cos = Math.cos(p.t), sin = Math.sin(p.t);
        const foot = function (o) { const d = (c.x - o.x) * cos + (c.y - o.y) * sin; return { x: o.x + cos * d, y: o.y + sin * d, t: p.t }; };
        to[p.up ? 'a' : 'b'] = foot(state.v[p.k]);
        to[p.up ? 'b' : 'a'] = foot(state.v[p.l]);
      }
      ['a', 'b'].forEach(function (n) { ['x', 'y', 't'].forEach(function (q) { m[n][q] += (to[n][q] - m[n][q]) * k; }); });
      m.lit += ((on ? 1 : 0) - m.lit) * k;
    }

    function clipCave() { ctx.beginPath(); ctx.rect(0, 0, view.w, g.floor + 7); ctx.clip(); }

    function drawMirrors() {
      const m = state.mirrors;
      if (!m) return;
      const t = state.throwing, p = t && t.plan, len = view.w + view.h;
      const shine = p && t.sum === L.FULL ? clamp01((now - t.over - SHOW.line) / 0.25) * m.lit : 0;
      ctx.save();
      clipCave();
      ['a', 'b'].forEach(function (n) {
        const q = m[n];
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.t);
        A.mirror(ctx, -len, n === 'a' ? -GLASS : 0, len * 2, GLASS, 0.2 + m.lit * 0.8, p && (n === 'a') === p.up ? shine : 0);
        ctx.restore();
      });
      ctx.restore();
    }

    function light(p, dir, ang, r, k, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowColor = A.KIDS[k].b;
      ctx.shadowBlur = 18;
      A.fan(ctx, p, dir, ang, r, art.rad(ctx, p.x, p.y, 0, r, [A.KIDS[k].hi, A.KIDS[k].b, A.KIDS[k].b]));
      ctx.shadowBlur = 0;
      A.fan(ctx, p, dir, ang, r, null, '#fff', 3);
      ctx.restore();
    }

    // 口の開きの光。下の2つが三角の線の上を動いて、のこりの竜の両どなりへ。同じ開きのまま、反対向きになる
    function drawLights() {
      const t = state.throwing, p = t && t.plan;
      if (!p) return;
      const since = now - t.over;
      if (since < SHOW.lit) return;
      const alpha = 1 - clamp01((since - SHOW.end + 0.3) / 0.3), lit = clamp01((since - SHOW.lit) / 0.3), at = state.v[p.k], ms = L.mouths(state.v), full = t.sum === L.FULL;
      // ちょうどの組は、口の開きそのもの。少ない組は、食べたスイカの大きさ（だから、すきまが空く）
      const size = function (i) { return full ? p.angs[i] : t.items[i].a; };
      const dir = function (i) { return L.lightDir(p, i, size(i), ms[i].dir); };
      [p.k, p.l, p.m].forEach(function (i) { light(state.v[i], dir(i), size(i), p.r * lit, i, alpha * lit * (i === p.k ? 0.95 : 0.8)); });
      [p.l, p.m].forEach(function (i, n) {
        const e = (since - SHOW.go[n]) / SHOW.move;
        if (e <= 0) return;
        const k = ease(e), from = state.v[i];
        light({ x: from.x + (at.x - from.x) * k, y: from.y + (at.y - from.y) * k }, dir(i) + (n ? -1 : 1) * Math.PI * k, size(i), p.r, i, alpha * 0.95);
      });
      if (!full || since < SHOW.line) return;
      const len = (view.w + view.h) * ease((since - SHOW.line) / 0.5), cos = Math.cos(p.t), sin = Math.sin(p.t);
      ctx.save();
      clipCave();
      ctx.globalAlpha = alpha * (1 - clamp01((since - SHOW.line - 0.7) / 0.6) * 0.4);
      ctx.lineCap = 'round';
      [['rgba(255, 240, 150, 0.45)', 26], ['#fff3a6', 10], ['#fff', 5]].forEach(function (q) {
        ctx.strokeStyle = q[0];
        ctx.lineWidth = q[1];
        ctx.beginPath(); ctx.moveTo(at.x - cos * len, at.y - sin * len); ctx.lineTo(at.x + cos * len, at.y + sin * len); ctx.stroke();
      });
      ctx.restore();
    }

    // ---- 飛ぶ道 ----

    // 席 k のスイカが飛ぶ道（席の上から、竜の口の前まで）。投げる前の線も、投げたスイカも、この道を通る
    function path(k, ms) {
      const R = g.R, s = onSeat(k), c = ms[k], q = state.v[k], cos = Math.cos(c.dir), sin = Math.sin(c.dir);
      const a = { x: s.x, y: s.y - s.r * 1.12 }, z = { x: q.x + cos * R * 1.3, y: q.y + sin * R * 1.3 }, l = dist(a, z);
      // 横の画面では、発射台が右下にあって道が同じ向きに並ぶので、席ごとに山の高さを変えて、重ならないようにする
      const lift = g.wide ? Math.max(l * [0.22, 0.3, 0.72][k], R * [1, 2.2, 3][k]) : l * 0.28;
      const b = { x: a.x, y: g.wide ? Math.max(g.top - R, a.y - lift) : a.y - lift };
      const e = Math.max(l * 0.3, R * 1.9), d = { x: z.x + cos * e, y: z.y + sin * e };
      return function (t) {
        const u = 1 - t, f = function (n) { return u * u * u * a[n] + 3 * u * u * t * b[n] + 3 * u * t * t * d[n] + t * t * t * z[n]; };
        return { x: f('x'), y: f('y') };
      };
    }

    function drawPath(k, ms, alpha) {
      const f = path(k, ms), z = f(1), h = g.R * 0.3;
      const line = function () {
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) { const p = f((i / 40) * 0.97); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }
        ctx.stroke();
      };
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash([12, 13]);
      ctx.lineDashOffset = -now * 46;
      ctx.strokeStyle = '#0c2438'; ctx.lineWidth = 11; line();
      ctx.strokeStyle = A.KIDS[k].b; ctx.lineWidth = 6; line();
      ctx.setLineDash([]);
      ctx.translate(z.x, z.y);
      ctx.rotate(ms[k].dir + Math.PI);
      ctx.beginPath(); ctx.moveTo(h * 0.9, 0); ctx.lineTo(-h * 0.6, -h * 0.8); ctx.lineTo(-h * 0.6, h * 0.8); ctx.closePath();
      ctx.strokeStyle = '#0c2438'; ctx.lineWidth = 6; ctx.stroke();
      ctx.fillStyle = A.KIDS[k].b; ctx.fill();
      ctx.restore();
    }

    function drawFlying(ms) {
      const t = state.throwing, R = g.R, r = R * 0.95;
      t.items.forEach(function (it) {
        const c = ms[it.k], q = state.v[it.k];
        if (it.st === 1) return;
        if (it.st === 2) { // はね返される
          const k = (now - t.over) / 0.9;
          if (k < 1) melon({ x: q.x + Math.cos(c.dir) * R * (0.6 + 1.6 * k), y: q.y + Math.sin(c.dir) * R * (0.6 + 1.6 * k) - Math.sin(k * 3.1) * R * 0.8 }, c.dir + k * 5, it.a, r, 1 - k * k);
          return;
        }
        const u = (now - t.at) / FLY, f = path(it.k, ms), end = f(1);
        if (u < 0.62) {
          const k = ease(u / 0.62), s = onSeat(it.k), a = f(0), p = f(k), w = Math.pow(1 - k, 3), m = mix(s, { x: 0, y: 0, dir: c.dir, r: r }, k);
          melon({ x: p.x + (s.x - a.x) * w, y: p.y + (s.y - a.y) * w }, m.dir + k * TAU, it.a, m.r);
        } else {
          const k = Math.pow((u - 0.62) / 0.38, 2);
          melon({ x: end.x + (q.x - end.x) * k, y: end.y + (q.y - end.y) * k }, c.dir, it.a, r);
        }
      });
    }

    // ---- ふきだし ----

    function bubbleR() { return g.R * 0.76; }
    function bubbleAt(k) { const b = state.bubbles[k], q = state.v[k]; return b && { x: q.x + Math.cos(b.shown) * g.R * 1.95, y: q.y + Math.sin(b.shown) * g.R * 1.95 }; }
    // ふきだしの向き: 口の外がわで、画面のはし・発射台・「1回 もどす」・ほかの竜・ほかのふきだしに重ならない所
    function bubbleDir(k, ms) {
      const R = g.R, q = state.v[k], c = ms[k], b = bubbleR(), old = state.bubbles[k];
      let best = null;
      for (let i = 0; i < 24; i++) {
        const a = (i * TAU) / 24, p = { x: q.x + Math.cos(a) * R * 1.95, y: q.y + Math.sin(a) * R * 1.95 };
        const off = Math.abs(turn(a - c.dir)), mouth = (c.ang * RAD) / 2 + 0.75;
        let score = (Math.PI - off) * 0.25 + (Math.max(0, b + 6 - p.x, p.x + b + 6 - view.w, g.top + b + 4 - p.y, p.y + b + 4 - g.floor, g.wide && p.x + b > g.trayW ? p.y + b + 4 - (g.board.y - 58 * g.s) : 0, canUndo() && g.wide && p.x - b < g.undoBtn.x + g.undoBtn.w ? p.y + b + 4 - g.undoBtn.y : 0) / R) * 30;
        if (off < mouth) score += 6 * (mouth - off);
        state.v.forEach(function (o, j) { if (j !== k) score += (Math.max(0, b + R * 1.1 - dist(o, p)) / R) * 20; });
        state.bubbles.forEach(function (o, j) { if (o && j < k) score += (Math.max(0, b * 2 + 6 - dist(o.to, p)) / R) * 20; });
        if (old) score += Math.abs(turn(a - old.dir)) * 0.35;
        if (!best || score < best.score) best = { score: score, dir: a, to: p };
      }
      return best;
    }

    function drawBubble(k, ms) {
      const n = bubbleDir(k, ms), o = state.bubbles[k], shown = o ? o.shown + turn(n.dir - o.shown) * 0.22 : n.dir;
      state.bubbles[k] = { dir: n.dir, to: n.to, shown: shown };
      const b = bubbleR(), R = g.R, q = state.v[k], p = bubbleAt(k), i = state.pick[k], c = ms[k];
      const ok = i !== null && state.face === 0 && L.eats(c.ang, state.stock[i].a); // 口が足りると光るのは、面1だけ
      ctx.save();
      ctx.fillStyle = art.lin(ctx, 0, p.y - b, 0, p.y + b, ['#ffffff', '#fffdf4', '#e3f0f4']);
      ctx.strokeStyle = ok ? '#ffc928' : A.KIDS[k].b;
      ctx.lineWidth = ok ? 6 : 4;
      ctx.lineJoin = 'round';
      if (ok) { ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 22; }
      if (i === null) ctx.setLineDash([8, 7]);
      if (state.carry && overBoard(state.carry) && target(state.carry) === k) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 26; ctx.lineWidth = 7; }
      ctx.beginPath();
      ctx.arc(p.x, p.y, b, shown + Math.PI + 0.22, shown + Math.PI - 0.22 + TAU);
      ctx.lineTo(q.x + Math.cos(shown) * R * 1.02, q.y + Math.sin(shown) * R * 1.02);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.restore();
      if (i === null) { text('？', p.x, p.y + 2, R * 0.7, '#8a93a8'); return; }
      const a = state.stock[i].a, r = b * 1.08, xs = [0, r, r * Math.cos((a * RAD) / 2)], mid = (Math.min.apply(null, xs) + r) / 2; // 向きは、口と同じ
      melon({ x: p.x - Math.cos(c.dir) * mid, y: p.y - Math.sin(c.dir) * mid }, c.dir, a, r);
    }

    // 竜をさわっている間だけ、スイカの大きさを、口に2本の線で重ねる（中はぬらない）
    function drawGuide(k, ms) {
      const a = state.stock[state.pick[k]].a, c = ms[k], q = state.v[k], R = g.R, ok = state.face === 0 && L.eats(c.ang, a);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineWidth = ok ? 5 : 3.5;
      ctx.strokeStyle = ok ? '#ffe27a' : 'rgba(255, 255, 255, 0.85)';
      if (!ok) ctx.setLineDash([2, 9]);
      [-1, 1].forEach(function (s) {
        const d = c.dir + (s * a * RAD) / 2;
        ctx.beginPath(); ctx.moveTo(q.x + Math.cos(d) * R * 0.15, q.y + Math.sin(d) * R * 0.15); ctx.lineTo(q.x + Math.cos(d) * R * 1.45, q.y + Math.sin(d) * R * 1.45); ctx.stroke();
      });
      ctx.restore();
    }

    // スイカ。面3だけ、たねの数で、同じ大きさかどうかを見分けられる（D45）
    function melon(p, dir, a, r, alpha) { A.melon(ctx, p, dir, a, r, alpha, state.face === 2 ? L.seedMarks(a) : null); }

    // ---- 台・発射台・記録・ボタン ----

    // room: 使えるはば（省くと、ちぢめない）
    function text(s, x, y, size, color, room) {
      s = Euclid.lang.say(s);
      if (room) size = Math.min(size, room / Euclid.lang.wide(s));
      ctx.fillStyle = color;
      ctx.font = '900 ' + size + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s, x, y);
    }
    function drawButton(b, s, kind) {
      const ink = A.pill(ctx, b, kind);
      text(s, b.x + b.w / 2, b.y + b.h / 2 + 1, b.h * 0.42, ink, b.w * 0.9);
    }

    function drawTray() {
      state.back = state.back.filter(function (o) { return now - o.at < 0.25; });
      state.stock.forEach(function (q, i) {
        if (q.gone || !g.slots[i]) return;
        const p = inTray(i), b = state.back.find(function (o) { return o.i === i; }), out = seatOfSlice(i) >= 0 || (state.carry && state.carry.i === i);
        if (out || b) melon(p, p.dir, q.a, p.r, 0.2); // もとの場所に、うすく残す
        if (b) { const m = mix(b.from, p, ease((now - b.at) / 0.25)); melon(m, m.dir, q.a, m.r); }
        else if (!out) melon(p, p.dir, q.a, p.r, state.throwing ? 0.4 : 1);
      });
    }

    // 横木に、竜ごとの受け皿が3つ。スイカは離れてのる
    function drawBoard() {
      const s = g.s, b = g.board, t = state.throwing, ks = seats(), half = (ks.length * g.pitch) / 2, on = state.carry && overBoard(state.carry) ? target(state.carry) : -1;
      const foot = (g.wide ? 44 : 60) * s, beat = 0.5 + 0.5 * Math.sin(now * 4);
      ctx.save();
      if (t && t.plan) ctx.globalAlpha = 1 - 0.75 * clamp01((now - t.over - SHOW.glass) / 0.4);
      if (t) ctx.translate(0, -Math.sin(clamp01((now - t.at) / 0.35) * Math.PI) * 14 * s); // 投げるときに、はねる
      ks.forEach(function (k) {
        const q = g.seats[k], pin = pinned(k), open = !pin && !t && ks.some(pinned); // open: スイカをかえられる、ただ1つの席
        if (pin) { A.ironSeat(ctx, q.x - g.pitch / 2 + 4 * s, q.y - 54 * s, g.pitch - 8 * s, 62 * s, s); return; }
        ctx.save();
        ctx.beginPath(); ctx.roundRect(q.x - g.pitch / 2 + 4 * s, q.y - 54 * s, g.pitch - 8 * s, 62 * s, 14 * s);
        ctx.fillStyle = art.lin(ctx, 0, q.y - 54 * s, 0, q.y + 8 * s, ['rgba(6, 26, 44, 0.82)', 'rgba(20, 62, 88, 0.82)']);
        ctx.fill();
        if (open) { ctx.fillStyle = 'rgba(178, 188, 255, ' + (0.32 + 0.2 * beat).toFixed(3) + ')'; ctx.fill(); }
        if (open) { ctx.shadowColor = '#cfd6ff'; ctx.shadowBlur = 16 + 14 * beat; }
        if (on === k) { ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 26; }
        ctx.strokeStyle = on === k ? '#ffe27a' : open ? '#e4e8ff' : A.KIDS[k].b;
        ctx.lineWidth = on === k ? 5 : open ? 4.5 : 3;
        if (state.pick[k] === null && !t) ctx.setLineDash([7, 6]);
        ctx.stroke();
        ctx.restore();
      });
      A.beam(ctx, b.x, b.y + 3 * s, half, foot, s);
      ks.forEach(function (k) {
        const i = state.pick[k], q = g.seats[k];
        if (!t && i !== null && on !== k) {
          const to = onSeat(k), f = state.put[k], m = f && now - f.at < 0.28 ? mix(f.from, to, ease((now - f.at) / 0.28)) : to;
          melon(m, m.dir, state.stock[i].a, m.r);
        }
        A.face(ctx, q.x, q.y + 15 * s, (14 + 5 * clamp01((state.shade[k] - DIM) / (1 - DIM))) * s, k);
        if (!locked(k)) return;
        // はじめからのっているスイカは、外せない。えらぶ席がとなりにあるときは南京錠（スイカの切り口に重ねない）、なければびょう
        if (pinned(k)) { if (!t) A.lock(ctx, q.x - g.pitch / 2 + 7 * s, q.y - 48 * s, 0.9 * s); return; }
        [-1, 1].forEach(function (d) { A.nail(ctx, q.x + d * 28 * s, q.y + 14 * s, 4.5 * s); });
      });
      ctx.restore();
      if (!t) drawButton(g.throwBtn, 'なげる！', ready() ? 'main' : 'off');
    }

    // 投げた組の記録。3切れは、離したまま並べる
    function drawLog() {
      const s = g.s, list = state.log.slice(-6), gap = Math.min(126 * s, (view.w - 20) / 6);
      list.forEach(function (l, i) {
        const x = view.w / 2 + (i - (list.length - 1) / 2) * gap, y = g.top - 40 * s;
        const mark = l.under ? '#e0861a' : l.ok ? '#1f9d5b' : '#e2404f';
        art.wood(ctx, x, y - s, 112 * s, 46 * s, { line: mark, lineWidth: 3 * s });
        // となりと、くっつかないように、はばに合わせてならべる
        const r = 20 * s, wide = l.sizes.map(function (a) { return 2 * r * Math.sin((a * RAD) / 2); }), space = Math.min(11 * s, (104 * s - L.sum(wide)) / 2);
        let left = x - (L.sum(wide) + space * 2) / 2;
        l.sizes.forEach(function (a, k) { melon({ x: left + wide[k] / 2, y: y + 9 * s }, -Math.PI / 2, a, r); left += wide[k] + space; });
        const p = { x: x + 50 * s, y: y + 18 * s }, d = 7 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (l.under) { ctx.moveTo(p.x, p.y - 9 * s); ctx.lineTo(p.x + 9 * s, p.y + 7 * s); ctx.lineTo(p.x - 9 * s, p.y + 7 * s); ctx.closePath(); }
        else if (l.ok) ctx.arc(p.x, p.y, 8 * s, 0, TAU);
        else { ctx.moveTo(p.x - d, p.y - d); ctx.lineTo(p.x + d, p.y + d); ctx.moveTo(p.x + d, p.y - d); ctx.lineTo(p.x - d, p.y + d); }
        [['#ffffff', 9], [mark, 5]].forEach(function (q) { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1] * s; ctx.stroke(); });
      });
    }

    function drawFx() {
      state.fx = state.fx.filter(function (f) { return now - f.at < 0.9; });
      state.fx.forEach(function (f) {
        const t = now - f.at;
        ctx.save();
        ctx.globalAlpha = 1 - t / 0.9;
        if (f.text) {
          ctx.lineWidth = 7;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = '#5a2a1c';
          ctx.font = '900 ' + g.R * 0.5 + 'px ' + FONT;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeText(Euclid.lang.say(f.text), f.x, f.y + f.vy * t);
          text(f.text, f.x, f.y + f.vy * t, g.R * 0.5, '#fff');
        } else {
          ctx.fillStyle = f.color;
          ctx.beginPath(); ctx.arc(f.x + f.vx * t, f.y + f.vy * t + 260 * t * t, f.r, 0, TAU); ctx.fill();
        }
        ctx.restore();
      });
    }

    // ---- 画面 ----

    function hintLines() {
      const t = state.throwing;
      return L.hintText({
        kind: state.step.kind, flying: !!t && t.over === null, over: !!t && t.over !== null, good: !!t && t.good, clear: state.clearAt !== null, msg: state.msg,
        stuck: !state.step.full && state.stock.filter(function (q) { return !q.gone; }).length === 3,
      });
    }

    function drawTriangle(v, width) {
      ctx.beginPath();
      v.forEach(function (q, i) { if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 226, 122, 0.09)';
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255, 214, 110, 0.25)'; ctx.lineWidth = width * 3.5; ctx.stroke();
      ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = width; ctx.stroke();
    }

    function drawPlay() {
      const ms = L.mouths(state.v), t = state.throwing, open = idle();
      drawMirrors();
      drawTriangle(state.v, 4);
      if (open && state.step.kind === 'one' && !state.moved) { // さそい: 動かせる竜のまわりの輪
        const b = 0.5 + 0.5 * Math.sin(now * 4);
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.3 + 0.5 * b).toFixed(3) + ')';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(state.v[0].x, state.v[0].y, g.R * (1.2 + 0.12 * b), 0, TAU); ctx.stroke();
      }
      // 飛ぶ道。ふだんはうすく、さわった1本だけはっきり（いちばん上に）
      if (open || (t && t.over === null)) {
        const near = state.carry && overBoard(state.carry) ? target(state.carry) : -1;
        seats().sort(function (a, b) { return state.shade[a] - state.shade[b]; }).forEach(function (k) { if (state.pick[k] !== null || near === k) drawPath(k, ms, state.shade[k]); });
      }
      [0, 1, 2].forEach(function (i) {
        A.dragon(ctx, state.v[i], g.R, i, ms[i], now, { held: state.drags.some(function (d) { return d.i === i; }), bite: now - state.bite[i], hurt: now - state.hurt[i], happy: state.clearAt !== null });
      });
      if (open) {
        if (state.drags.length) seats().forEach(function (k) { if (state.pick[k] !== null) drawGuide(k, ms); });
        seats().forEach(function (k) { drawBubble(k, ms); });
      }
      if (state.step.log) drawLog();
      if (state.clearAt === null) { drawTray(); drawBoard(); }
      if (canUndo()) drawButton(g.undoBtn, '1回 もどす', 'plain');
      if (t) drawFlying(ms);
      drawFx();
      drawLights();
      if (state.carry) { const m = held(state.carry); melon(m, m.dir, state.stock[state.carry.i].a, m.r); }
      Euclid.hintPlate.draw(ctx, view.w, view.h, hintLines());
      art.starTray(ctx, view.w / 2, 23, state.steps.length, state.stepIndex, function (i) { return run.got(state.face, i); });
      if (state.clearAt !== null) {
        const b = L.nextButton(g, state.v), k = 1 + 0.05 * Math.sin(now * 4);
        ctx.save(); ctx.translate(b.x, b.y); ctx.scale(k, k); art.playButton(ctx, b.r, !!state.tap); ctx.restore();
      }
      Euclid.faceBanner.draw(ctx, view.w, view.h, state.face, L.FACES, now - state.faceAt);
    }

    // ---- 題名の画面: 向かい合う2枚の鏡の間に三つ子。鏡の中では、うら返しと元どおりが、かわりばんこに続く ----

    const TITLE = [['合', 'あ'], ['わ', ''], ['せ', ''], ['鏡', 'かがみ'], ['と', ''], null, ['三', 'み'], ['つ', ''], ['子', 'ご'], ['の', ''], ['竜', 'りゅう']];

    function drawTitle() {
      const w = view.w, h = view.h, tall = w < h, cx = w / 2, since = now - state.titleAt;
      const st = titleStage(), half = st.half, top = st.top, height = st.floor - top, R = half * 0.21, cy = (top + st.floor) / 2 + R * 0.62;
      const trio = [{ x: -half * 0.5, y: half * 0.46 }, { x: half * 0.54, y: half * 0.34 }, { x: -half * 0.1, y: -half * 0.62 }], ms = L.mouths(trio);
      for (let n = st.n; n >= 0; n--) {
        (n ? [-1, 1] : [0]).forEach(function (d) {
          const c = cx + d * n * 2 * half, x = c - half;
          ctx.save();
          ctx.beginPath(); ctx.rect(x, top, half * 2, height); ctx.clip();
          ctx.translate(c, cy);
          if (n % 2) ctx.scale(-1, 1);
          drawTriangle(trio, 3);
          [0, 1, 2].forEach(function (i) { A.dragon(ctx, trio[i], R, i, ms[i], now); });
          ctx.restore();
          if (!n) return;
          ctx.fillStyle = 'rgba(16, 52, 84, ' + (1 - Math.pow(0.7, n)).toFixed(3) + ')'; // おくほど暗い
          ctx.fillRect(x, top, half * 2 + 1, height);
          A.poly(ctx, [[c - half * 0.7, top], [c - half * 0.25, top], [c - half * 0.85, top + height], [x, top + height], [x, top + height * 0.6]], 'rgba(220, 245, 255, 0.1)');
          ctx.strokeStyle = 'rgba(233, 185, 76, 0.55)';
          ctx.lineWidth = 3;
          ctx.strokeRect(x, top, half * 2, height);
        });
      }
      // 手前に見える2枚の鏡
      [-1, 1].forEach(function (d) { art.stamp(ctx, pillar, cx + d * half - st.bar * 1.5, top - st.bar * 2.8, view.dpr); });
      art.glints(ctx, [0, h * 0.03, w, h * 0.97], 20, now, 12, Math.min(w, h) * 0.011);
      // 作品名と題名。漢字にはふりがなを付ける。縦の画面では2行
      const cut = TITLE.indexOf(null), rows = tall ? [TITLE.slice(0, cut), TITLE.slice(cut + 1)] : [TITLE];
      const F = tall ? Math.min(w * 0.125, h * 0.075) : Math.min(w * 0.068, h * 0.11), ty = h * (tall ? 0.145 : 0.215);
      const small = function (t, x, y, size) { // 作品名とふりがな
        ctx.font = '900 ' + Math.round(size) + 'px ' + MINCHO;
        ctx.strokeStyle = '#0c3a55'; ctx.lineWidth = size * 0.26; ctx.strokeText(t, x, y);
        ctx.fillStyle = '#fff1d0'; ctx.fillText(t, x, y);
      };
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      small(Euclid.workName, cx, ty - F * 1.25, F * 0.34);
      art.titleRows(ctx, rows, F, 1.06, { kana: 0.86, gap: 0.45, text: Euclid.lang.join(TITLE) }).forEach(function (row, ri) {
        row.forEach(function (c) {
          const px = cx + c.x, y = ty + ri * F * 1.62 + Math.sin(now * 1.6 + c.i * 0.5 + ri) * F * 0.03;
          ctx.save();
          ctx.translate(px, y + F * 0.13);
          art.letter(ctx, c.ch, c.F, { dark: '#0b3a57', mid: '#1f93ad' });
          ctx.restore();
          if (c.ruby) small(c.ruby, px, y - F * 0.6, F * (c.ruby.length > 2 ? 0.25 : 0.27));
        });
      });
      ctx.restore();
      // はじめるボタン
      const b = titleButton(), k = ease((since - 0.3) / 0.4) * (1 + 0.05 * Math.sin(now * 4));
      if (k <= 0) return;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(k, k);
      art.playButton(ctx, b.r, !!state.tap);
      ctx.restore();
      art.starTotal(ctx, b.x + b.r + 16, b.y, run, 16, { left: true });
    }

    function draw() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(back, 0, 0); // 画面いっぱいなので、下の絵は残らない
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      if (!state.title && state.clearAt !== null) art.stamp(ctx, bare, 0, boxTop(), view.dpr); // 食べおわると、箱は片づく
      if (state.title) drawTitle();
      else drawPlay();
    }

    // ---- 指。竜は、2本の指で2ひきいっしょに動かせる ----

    // drags: つまんでいる竜 [{ id, i, dx, dy }]、carry: 持っているスイカ { id, i, from: もといた席 | null, x, y, x0, y0, pull }、
    // press: 発射台のスイカかふきだしを押している { id, k, x, y, take: つまみ出せるか }、tap: ボタン { id, name }
    function letGo() {
      if (state.carry) { // 持っていたスイカは、もとの場所へ
        const c = state.carry;
        state.carry = null;
        if (c.from !== null && state.pick[c.from] === null) state.pick[c.from] = c.i;
        else sendBack(c.i, inHand(c));
      }
      state.drags = [];
      state.press = null;
      state.tap = null;
    }

    function eventPoint(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function inBox(p, b) { return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; }

    // 押したボタン: 'start' | 'next' | 'throw' | 'undo' | null
    function buttonAt(p) {
      if (state.title) { const b = titleButton(); return dist(p, b) <= b.r + 14 ? 'start' : null; }
      if (state.clearAt !== null) { const b = L.nextButton(g, state.v); return dist(p, b) <= b.r + 14 ? 'next' : null; }
      if (!idle()) return null;
      if (ready() && inBox(p, g.throwBtn)) return 'throw';
      if (canUndo() && inBox(p, g.undoBtn)) return 'undo';
      return null;
    }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      const p = eventPoint(e), id = e.pointerId, name = buttonAt(p);
      try { canvas.setPointerCapture(id); } catch (err) { /* 合成イベントではつかめない */ }
      if (name) { if (!state.tap) state.tap = { id: id, name: name }; return; }
      if (state.title || !idle()) return; // 投げたあとは、動かせない
      const s = g.s;
      // 発射台のスイカ: さわると道が見え、つまみ出すと外れる
      if (Math.abs(p.x - g.board.x) < g.pitch * 1.5 && p.y > g.board.y - 62 * s && p.y < g.board.y + 32 * s) {
        const k = seats().find(function (q) { return state.pick[q] !== null && Math.abs(p.x - g.seats[q].x) <= g.pitch / 2; });
        if (k !== undefined && !state.press && !state.carry) state.press = { id: id, k: k, x: p.x, y: p.y, take: !locked(k) };
        return;
      }
      // 台のスイカ
      if (p.y > g.trayY && p.x < g.trayW) {
        let i = -1, near = 60 * s;
        state.stock.forEach(function (q, n) { if (q.gone || !g.slots[n]) return; const d = dist(p, { x: g.slots[n].x, y: g.slots[n].y - g.sliceR / 2 }); if (d < near) { near = d; i = n; } });
        if (i < 0 || state.carry) return;
        const k = seatOfSlice(i);
        if (k < 0) state.carry = { id: id, i: i, from: null, x: p.x, y: p.y, x0: p.x, y0: p.y, pull: 0 };
        else if (!locked(k)) { sendBack(i, onSeat(k)); state.pick[k] = null; state.msg = null; } // 台に残った うすいスイカを押しても、外れる
        return;
      }
      // 竜。ふきだしにさわっても、その竜の道が見える
      let i = -1, near = Math.max(g.R * 1.5, 44);
      state.v.forEach(function (q, n) { const d = dist(p, q); if (d < near && !state.drags.some(function (o) { return o.i === n; })) { near = d; i = n; } });
      if (i < 0 || near > g.R * 1.1) {
        const k = seats().find(function (q) { const b = bubbleAt(q); return b && state.pick[q] !== null && dist(p, b) < bubbleR(); });
        if (k !== undefined) { if (!state.press) state.press = { id: id, k: k, x: p.x, y: p.y, take: false }; return; }
      }
      if (i < 0) return;
      state.drags.push({ id: id, i: i, dx: state.v[i].x - p.x, dy: state.v[i].y - p.y });
    }

    function onMove(e) {
      const p = eventPoint(e), id = e.pointerId, pr = state.press, c = state.carry;
      if (pr && pr.id === id) {
        if (pr.take && !c && dist(p, pr) >= 10) { // つまみ出す
          state.carry = { id: id, i: state.pick[pr.k], from: pr.k, x: p.x, y: p.y, x0: -999, y0: -999, pull: 1 };
          state.pick[pr.k] = null;
          state.press = null;
          state.msg = null;
        }
        return;
      }
      if (c && c.id === id) { c.x = p.x; c.y = p.y; return; }
      const d = state.drags.find(function (q) { return q.id === id; });
      if (!d) return;
      state.v[d.i] = L.move(g, state.v, d.i, { x: p.x + d.dx, y: p.y + d.dy }, ready() ? needs() : null);
      state.moved = true;
    }

    function release(id, cancel) {
      const d = state.drags.find(function (q) { return q.id === id; });
      if (d) {
        state.lit = { k: d.i, until: now + LIT / 2 };
        state.drags = state.drags.filter(function (q) { return q !== d; });
      }
      if (state.press && state.press.id === id) { state.lit = { k: state.press.k, until: now + LIT }; state.press = null; }
      const c = state.carry;
      if (!c || c.id !== id) return;
      state.carry = null;
      const tapped = !cancel && dist(c, { x: c.x0, y: c.y0 }) < 10;
      if (tapped && !ready()) put(c.i, state.pick.indexOf(null), inTray(c.i), null); // 軽く押すと、空いた席へ
      else if (!cancel && !tapped && overBoard(c) && target(c) >= 0) put(c.i, target(c), held(c), c.from);
      else sendBack(c.i, inHand(c));
    }

    function onUp(e) {
      const tap = state.tap;
      if (tap && tap.id === e.pointerId) {
        state.tap = null;
        if (buttonAt(eventPoint(e)) !== tap.name) return;
        if (tap.name === 'start') { run.begin(); startFace(options.face ? options.face - 1 : 0); }
        else if (tap.name === 'next') next();
        else if (tap.name === 'throw') launch();
        else if (tap.name === 'undo') undo();
        return;
      }
      release(e.pointerId, false);
    }
    function onCancel(e) { if (state.tap && state.tap.id === e.pointerId) state.tap = null; if (!state.title) release(e.pointerId, true); }
    function onHidden() { if (!state.title) letGo(); }
    function prevent(e) { e.preventDefault(); }

    function frame(ts) {
      const t = ts / 1000, dt = last === null ? 0 : clamp(t - last, 0, 0.05); // 止まっていたあとに、動きがとばないように
      last = t;
      now += dt;
      if (!state.title) step(dt);
      draw();
      rafId = root.requestAnimationFrame(frame);
    }

    const LISTEN = [
      [canvas, 'pointerdown', onDown], [canvas, 'pointermove', onMove], [canvas, 'pointerup', onUp],
      [canvas, 'pointercancel', onCancel], [canvas, 'lostpointercapture', onCancel],
      [canvas, 'contextmenu', prevent], [canvas, 'selectstart', prevent],
      [root, 'blur', onHidden], [root, 'resize', layout],
    ];
    LISTEN.forEach(function (l) { l[0].addEventListener(l[1], l[2]); });

    state.drags = [];
    state.press = state.carry = state.tap = null;
    layout();
    showTitle();
    rafId = root.requestAnimationFrame(frame);

    return {
      destroy: function () {
        root.cancelAnimationFrame(rafId);
        LISTEN.forEach(function (l) { l[0].removeEventListener(l[1], l[2]); });
      },
      // 動作確認用の窓。遊びのロジックからは使わない
      debug: {
        state: state, view: view, run: run, geom: function () { return g; }, now: function () { return now; },
        titleButton: titleButton, bubbleAt: bubbleAt, needs: needs, ready: ready, idle: idle, canUndo: canUndo, hintLines: hintLines,
      },
    };
  }

  Euclid.games = Euclid.games || {};
  Euclid.games.rail = { create: create };
})(typeof self !== 'undefined' ? self : this);
