// 「大きな帆」（形の島のボス）— 正方形の布を切ってぬい合わせ、船の帆を作る。
//
// 学びの芯（画面には出さない）: 直角をはさむ2つの正方形を合わせると、向かいの正方形とちょうど同じ広さになる。
//
// 題名の画面: 組んだ帆（青とオレンジ）で沖を走る船。3面を終えると、ここに戻り、面ごとの星を出す。
//
// 遊びの流れ（どの面も、横から見た浜。2まいの布は青とオレンジ。切り方は pythagoras-levels.js）:
//   面1「ぬのを きろう」: 2まいの布の下のふちの点を1つ選び、はさみで切る。左のかけらから順に回して上へ移す。
//     正しい点だけ、すきまなく1枚の正方形になる（ふちが光り、ぬい目が出る）。外れの点でも最後まで回して、
//     かけらの先が合わないのを見せる。「もどす」で選び直す
//   面2「たりない ぬの」: 浜に決まった布が1まい、船に帆のわく（ます目つき）。ものほしロープの4まいから1まい選ぶ。
//     はさみで切って組み、できた正方形をまっすぐ起こして帆のわくに当てる（ぴったり・まわりがあく・はみ出す。あいた所は赤くなる）
//   面3「ほばしらを たてる」: 2本の棒の外がわに布（青・オレンジ）、ロープの外がわに帆のわく。ほばしらの先をつまんで回すと、
//     ロープの長さが整数になる所で止まり、帆のわくの大きさが変わる。はさみで切ると、布が棒からはずれて浜で組まれ、
//     帆のわくに当てる。ぴったりなら、沖の船へ飛んで帆げたに張られる
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 判定は整数で行う（面1は p === b、面2・面3は a² + b² と c²）
//   - 外れでも最後まで動かして見せる（演出の都合で、かけらの形や帆の大きさを変えない）
//   - 布は動かしても大きさを変えない。小さくするのは、面3で帆が船へ飛ぶときと、面2のものほしロープの見本だけ
//   - 直角のしるしや、答えの点・布・角度を、画面に出さない（自分で気づいてほしい）
//   - 布・景色・飾りの絵の決まりは、js/pythagoras-art.js の冒頭にある
//
// 星: 1回めで当てた問題に1つ（上の列）。面3のさいごの問題が解けた瞬間に options.onClear を呼ぶ。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const L = Euclid.pythagorasLevels;

  const TAU = Math.PI * 2;
  const art = Euclid.scenery;
  const pics = Euclid.pythagorasArt;
  const BLUE = pics.BLUE;
  const ORANGE = pics.ORANGE;
  const OUTLINE = '#5b4126';
  const SHADE = 'rgba(96, 58, 18, 0.24)'; // 砂の上の、布のかげ
  // 時間（秒）
  const CUT = 0.6;      // はさみが切る線をなぞる
  const TURN = 1.0;     // かけら1つを回す（左から、ひとつずつ）
  const GAP = 0.15;     // 2つのかけらのあいだ
  const WAIT = 0.35;    // 回し終えてから、帆のわくへ運ぶまで
  const UP = 1.4;       // 帆のわくへ運ぶ
  const BACK = 0.9;     // 外れをもどす
  const MOVE = 0.85;    // 布が組む場所へ動く（面2・面3）
  const FLYWAIT = 1.0;  // 面3: ぴったりを見せてから、船へ飛ぶまで
  const FLY = 1.8;      // 面3: 船へ飛ぶ
  const ROPE_LIFT = 26; // 面2: 選んだ布が、ロープから下がる量（画面）

  function ease(t) { t = Math.max(0, Math.min(1, t)); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function easeOutBack(t) { t = Math.max(0, Math.min(1, t)); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function lerp(a, b, k) { return a + (b - a) * k; }

  function create(canvas, options) {
    options = options || {};
    const random = options.random || Math.random;
    const ctx = canvas.getContext('2d');
    const sheets = {}; // 描きためた景色
    let clothSheets = {}; // 描きためた布（問題と画面の大きさが変わったら、作り直す）
    let place = null; // いまの景色の割りつけ（setPlace が作る）
    const view = { w: 1, h: 1, dpr: 1 };
    const state = { title: true, titleAt: 0 };
    const run = Euclid.starRun.create('pythagoras'); // 通しの星（1回めで当てた問題に1つ）
    let g = null; // いまの問題の置き場所（layoutRound が作る）
    let now = 0;
    let activePointer = null;
    let rafId = 0;

    // ---- 面と問題 ----

    function startFace(fi) {
      state.title = false;
      state.face = fi;
      state.faceAt = now;
      state.rounds = [L.buildFace1, L.buildFace2, L.buildFace3][fi](random);
      state.stars = state.rounds.map(function () { return null; });
      state.touched = false; // 面3: ほばしらを動かしたか（おてほんの指を消す）
      startRound(0);
    }

    function startRound(i) {
      state.roundIndex = i;
      state.round = state.rounds[i];
      state.tries = 0;
      state.sel = null;
      state.drag = null;
      state.tap = null;
      if (state.face === 2) {
        state.snaps = L.snaps(state.round.a, state.round.b);
        state.sel = state.snaps.findIndex(function (s) { return s.c === state.round.c0; });
      }
      go('pick');
      layoutRound();
    }

    function go(phase) { state.phase = phase; state.at = now; }

    // 選んだもの（面1は切る点、面2は布の1辺、面3はロープの長さ）
    function chosen() { return state.face === 2 ? state.snaps[state.sel].c : state.sel; }
    // 組む2まいの布（左 a・右 b）と切る点 p
    function cloths() {
      const r = state.round;
      if (state.face === 0) return { a: r.a, b: r.b, p: state.sel };
      if (state.face === 1) return { a: r.a, b: state.sel, p: state.sel };
      return { a: r.a, b: r.b, p: r.b };
    }
    // 結果: −1 / 0 / 1（0 がぴったり）。面1は、ぴったりかどうかだけ
    function fit() {
      const r = state.round;
      if (state.face === 0) return L.face1Ok(r, state.sel) ? 0 : 1;
      if (state.face === 1) return L.face2Fit(r, state.sel);
      return L.face3Fit(r, chosen());
    }

    function cut() {
      if (state.sel === null) return;
      state.tries++;
      state.drag = null;
      go(state.face === 0 ? 'cut' : 'move');
    }

    function solved() {
      if (state.stars[state.roundIndex] === null) {
        state.stars[state.roundIndex] = state.tries === 1;
        run.set(state.face, state.roundIndex, state.tries === 1);
      }
      if (state.face === L.FACES - 1 && state.roundIndex === state.rounds.length - 1 && options.onClear) options.onClear(run.perfect());
    }

    function nextRound() {
      if (state.roundIndex + 1 < state.rounds.length) { startRound(state.roundIndex + 1); return; }
      if (state.face + 1 < L.FACES) startFace(state.face + 1);
      else showTitle();
    }

    function showTitle() { state.title = true; state.titleAt = now; state.tap = null; state.drag = null; setPlace(); }

    // 動いているあいだの、場面の進み
    function tick() {
      if (state.title) return;
      const e = now - state.at;
      const f = state.face;
      if (state.phase === 'move' && e >= MOVE) go('cut');
      else if (state.phase === 'cut' && e >= CUT + 0.15) go('turn');
      else if (state.phase === 'turn' && e >= 2 * TURN + GAP + (f === 0 ? 0 : WAIT)) {
        if (f === 0) result(); else go('up');
      } else if (state.phase === 'up' && e >= UP) result();
      else if (state.phase === 'result' && f === 2 && fit() === 0 && e >= FLYWAIT) go('fly');
      else if (state.phase === 'fly' && e >= FLY) go('sailed');
      else if (state.phase === 'back' && e >= BACK) go(f === 0 ? 'pick' : 'home');
      else if (state.phase === 'home' && e >= MOVE) go('pick');
    }
    function result() { go('result'); if (fit() === 0) solved(); }

    // ---- 置き場所 ----

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      if (!state.title && state.round) layoutRound(); else setPlace();
    }

    function topY() { return Euclid.hintPlate.bottom(view.w, view.h) + 6; }
    function button() { return { x: view.w - 74, y: view.h - 76, r: Math.max(36, Math.min(46, view.h * 0.055)) }; }
    function titleButton() { return { x: view.w / 2, y: view.h * 0.86, r: Math.max(38, Math.min(54, view.h * 0.062)) }; }

    // g: { u: 1ますの大きさ, X0, Y0: 世界の原点の画面の場所, WO: 布を組む場所（世界）, ... 面ごとの場所 }
    // 世界の座標は、ます。y は上が正
    function layoutRound() {
      const w = view.w, h = view.h, r = state.round, top = topY();
      if (state.face === 0) {
        const n = r.a + r.b;
        const u = Math.min((h - top - 70) / (L.face1Height(r) + 0.4), (w * 0.58) / (n + 0.8));
        g = { u: u, X0: w * 0.42 - (n * u) / 2, Y0: h - 70, WO: [0, 0] };
        // 船（飾り）。布とかさならないときだけ出す
        const s = Math.min(w, h) * 0.2;
        g.boat = { x: w * 0.85, y: h * 0.6, s: s };
        g.showBoat = g.boat.x - s * 0.9 > g.X0 + (n + 0.6) * u;
      } else if (state.face === 1) {
        g = layoutFace2(r);
      } else {
        const N = r.a + r.b;
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        state.snaps.forEach(function (s) {
          const f = L.rig(r, s.th);
          [f.base, f.mast, f.sail].forEach(function (sq) {
            L.corners(sq).forEach(function (p) { const x = r.m * p[0]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
          });
        });
        const fw = x1 - x0, fh = y1 - y0;
        const availW = w - 40 - 110, availH = h - top - 20;
        const u = Math.min(availW / (fw + 1.2 + N), availH / Math.max(fh, N + 0.5));
        const worldH = availH / u;
        g = { u: u, X0: 20, Y0: h - 20, WO: [fw + 1.2, 0.3] };
        g.HW = [-x0 + 0.2, -y0 + (worldH - fh) / 2]; // ちょうつがいの場所（世界）
        const wx0 = toScreen(g.WO)[0], wx1 = toScreen([g.WO[0] + N, 0])[0];
        g.boat = { x: Math.min(w - 150, (wx0 + wx1) / 2), y: h * 0.5, s: Math.min(w, h) * 0.15 };
      }
      setPlace();
    }
    function layoutFace2(r) {
      const w = view.w, h = view.h, top = topY();
      const maxN = r.a + Math.max.apply(null, r.options);
      const u = Math.min((h - top - 50) / (maxN + 0.3), (w - 100) / (maxN + r.c + 1.4), (h - 30 - top) / (r.c * 1.45));
      const q = { u: u, X0: 50, Y0: h - 40, WO: [0, 0] };
      q.areaL = q.X0 + maxN * u + 0.6 * u;     // 船のある場所の左はし
      q.fcx = (q.areaL + w - 20) / 2;           // 帆のわくのまんなか
      q.fy = top + 8;                           // 帆のわくの上（帆げた）
      q.FS = r.c * u;                           // 帆のわくの1辺（画面）
      q.ropeY = top + 14;
      return q;
    }
    // 面2の船の体（top: 船べりの高さ、half: 半分のはば）
    function hullOf(q) { return { top: q.fy + q.FS + Math.max(30, q.FS * 0.12), half: Math.min(q.FS * 0.62, view.w - 14 - q.fcx) }; }

    function setWorld() { ctx.setTransform(view.dpr * g.u, 0, 0, -view.dpr * g.u, view.dpr * g.X0, view.dpr * g.Y0); }
    function setScreen() { ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); }
    function toScreen(p) { return [g.X0 + p[0] * g.u, g.Y0 - p[1] * g.u]; }
    function toWorld(x, y) { return [(x - g.X0) / g.u, (g.Y0 - y) / g.u]; }

    // 面1: 下のふちの点（画面）
    function tickAt(p) { return toScreen([g.WO[0] + p, g.WO[1]]); }
    function tickR() { return Math.max(10, Math.min(14, g.u * 0.2)); }

    // 面2: ものほしロープにつるした布（画面）
    function ropeAt(x) { const l = g.X0 - 10, rr = g.areaL - 30, t = (x - l) / (rr - l); return g.ropeY + 22 * 4 * t * (1 - t); }
    function tray() {
      const r = state.round, gap = 0.8;
      const sum = r.options.reduce(function (s, n) { return s + n; }, 0) + gap * (r.options.length + 1);
      const left = g.X0, right = g.areaL - 40;
      const bottom = g.Y0 - r.a * g.u - 30;
      const s = Math.min((right - left) / sum, (bottom - g.ropeY - 14) / Math.max.apply(null, r.options), g.u * 0.8);
      let x = left + ((right - left) - sum * s) / 2 + gap * s;
      return r.options.map(function (n) {
        const t = { n: n, x: x, y: ropeAt(x + (n * s) / 2) + 6, s: s };
        if (n === state.sel) t.y += ROPE_LIFT;
        x += (n + gap) * s;
        return t;
      });
    }

    // 面3: いまの止まり場所の形（世界）
    function W2(p) { return [g.HW[0] + state.round.m * p[0], g.HW[1] + p[1]]; }
    function Wv(v) { return [state.round.m * v[0], v[1]]; }
    function sqW(sq) { return { P: W2(sq.P), e1: Wv(sq.e1), e2: Wv(sq.e2), n: sq.n }; }
    function rigNow(i) { return L.rig(state.round, state.snaps[i === undefined ? state.sel : i].th); }
    function knob() { return toScreen(W2(rigNow().M)); }
    function knobR() { return Math.max(16, g.u * 0.3); }

    // ---- 絵: 景色 ----

    // 景色の割りつけ（画面の割合で決める。y は、空なら空の高さ、小物なら画面の高さに対する割合）。飾りは、遊ぶ所の外だけに置く
    function setPlace() {
      const w = view.w, h = view.h, wide = w > h;
      const o = { sea: h * 0.42, shore: h * 0.56, sun: 0.72, cape: 0, capeR: 0.2, bottom: [0, 0] };
      if (state.title) {
        o.sea = h * 0.56; o.shore = h * 0.74; o.sun = 0.24; o.cape = -1; o.capeR = 0.34; o.bottom = [0.24, 0.24];
        o.clouds = [[0.13, wide ? 0.32 : 0.6, 0.05, 1], [0.88, wide ? 0.24 : 0.13, 0.042, 1], [0.7, 0.9, 0.022, 0.75], [0.33, 0.94, 0.018, 0.65]];
        o.isles = [[0.82, 0.15], [0.96, 0.08]];
        o.things = [['star', wide ? 0.33 : 0.27, 0.86, 0.022], ['shell', wide ? 0.68 : 0.76, 0.83, 0.02], ['shell', wide ? 0.72 : 0.83, 0.86, 0.014, '#fff3df']];
      } else if (state.face === 0) {
        o.cape = -1; o.bottom = [wide ? 0.17 : 0, 0];
        o.clouds = [[0.1, 0.5, 0.045, 1], [0.36, 0.9, 0.02, 0.7], [0.62, 0.74, 0.03, 0.9], [0.95, 0.44, 0.036, 0.95]];
        o.isles = [[0.56, 0.1], [0.69, 0.05]];
        o.things = [['rock', 0.02, 0.61, 0.036], ['star', 0.965, 0.7, 0.02], ['shell', 0.93, 0.735, 0.016]];
      } else if (state.face === 1) {
        // 船をのせた台が砂の上に来るように、水ぎわを決める（面のあいだは動かさない）
        o.shore = Math.min(o.shore, Math.min.apply(null, state.rounds.map(function (r) { const k = hullOf(layoutFace2(r)); return k.top + k.half * 0.3; })));
        o.sea = o.shore - h * 0.14;
        o.clouds = [[0.05, 0.9, 0.02, 0.6], [0.49, 0.62, 0.026, 0.85], [0.97, 0.5, 0.024, 0.7]];
        o.isles = [[0.02, 0.09]];
        o.things = [];
      } else {
        o.cape = wide ? 1 : 0; o.capeR = 0.17; o.sun = 0.6;
        o.clouds = [[0.05, 0.42, 0.03, 0.9], [0.52, 0.7, 0.03, 0.9], [0.9, 0.5, 0.045, 1], [0.4, 0.92, 0.016, 0.65]];
        o.isles = [[wide ? 0.5 : 0.52, 0.1], [wide ? 0.6 : 0.95, 0.05]];
        o.things = [['rock', 0.985, 0.6, 0.034], ['star', 0.955, 0.665, 0.018]];
      }
      place = o;
      clothSheets = {};
    }
    // 動かない景色は、1度だけ描いてためておく
    function drawPlace() {
      const w = view.w, h = view.h, name = state.title ? 'title' : 'beach';
      const key = JSON.stringify([w, h, view.dpr, place]);
      if (!sheets[name] || sheets[name].key !== key) sheets[name] = { key: key, img: art.sheet(w, h, view.dpr, function (c) { pics.scene(c, w, h, place); }) };
      setScreen();
      art.stamp(ctx, sheets[name].img, 0, 0, view.dpr);
      pics.water(ctx, w, h, place, now);
    }

    // 帆のわくのふち（布の上に重ねる）と、その下のます目
    // gap: 足りない布の1辺（ます）。わくのあいた所を、赤くぬる
    function screenFrame(front, gap) {
      setScreen();
      ctx.save();
      ctx.translate(g.fcx - g.FS / 2, g.fy);
      ctx.scale(g.u, g.u);
      if (gap) pics.sailGap(ctx, state.round.c, gap);
      pics.sailFrame(ctx, state.round.c, g.u, front);
      ctx.restore();
    }

    // ---- 絵: 布 ----

    // いまの変換の (0, 0) から、n ますの布（ます目つき）。px: 描きためる布の、1ますの大きさ
    function clothCells(n, col, px) {
      px = px || g.u;
      const key = col.name + n + '@' + px.toFixed(2);
      if (!clothSheets[key]) clothSheets[key] = art.sheet(n * px, n * px, view.dpr, function (c) { pics.cloth(c, n, px, col); });
      ctx.drawImage(clothSheets[key], 0, 0, n, n);
    }
    // 画面の (x, y) を左上に、1ます s の布
    function clothAt(x, y, n, s, col, px) {
      if (s <= 0) return;
      ctx.save();
      ctx.setTransform(view.dpr * s, 0, 0, view.dpr * s, view.dpr * x, view.dpr * y);
      clothCells(n, col, px || s);
      ctx.strokeStyle = col.edge;
      ctx.lineWidth = 2.6 / s;
      ctx.strokeRect(0, 0, n, n);
      ctx.restore();
    }
    // 世界の、組む場所に並んだ2まい（a は左、b は右）
    function clothsAtWork(a, b, shadow) {
      ctx.save();
      setWorld();
      ctx.translate(g.WO[0], g.WO[1]);
      if (shadow) {
        ctx.fillStyle = SHADE;
        ctx.fillRect(0.1, -0.12, a, a);
        ctx.fillRect(a + 0.1, -0.12, b, b);
      }
      clothCells(a, BLUE);
      ctx.strokeStyle = BLUE.edge; ctx.lineWidth = 0.05; ctx.strokeRect(0, 0, a, a);
      ctx.translate(a, 0);
      clothCells(b, ORANGE);
      ctx.strokeStyle = ORANGE.edge; ctx.strokeRect(0, 0, b, b);
      ctx.restore();
    }
    function path(pts) { ctx.beginPath(); pts.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.closePath(); }

    // 切る線（点線）と、はさみがなぞったところ（白）。k: 0〜1
    function cutLines(a, b, p, k) {
      const n = a + b;
      const s0 = toScreen([g.WO[0] + p, g.WO[1]]), l = toScreen([g.WO[0], g.WO[1] + a]), r = toScreen([g.WO[0] + n, g.WO[1] + b]);
      setScreen();
      pics.cutLines(ctx, s0, l, r, k, Math.max(26, Math.min(62, g.u * 1.05)), now);
    }

    // 切って回したかけら。k1・k2: 左・右のかけらの回し具合。pose: 組んだ正方形の動き（null なら組む場所のまま）
    // pose = { C: まんなか（世界）, rot: 回す量, sc: 大きさ }
    function assembly(a, b, p, k1, k2, pose, done) {
      const n = a + b, ks = [0, k1, k2];
      ctx.save();
      setWorld();
      if (pose) {
        ctx.translate(pose.C[0], pose.C[1]);
        ctx.rotate(pose.rot);
        ctx.scale(pose.sc, pose.sc);
        ctx.translate(-n / 2, -n / 2);
      } else {
        ctx.save(); // 砂の上のかげ
        ctx.translate(g.WO[0] + 0.1, g.WO[1] - 0.12);
        ctx.beginPath();
        L.pieces(a, b, p).forEach(function (pc, i) {
          const cs = Math.cos(pc.turn * ks[i]), sn = Math.sin(pc.turn * ks[i]), v = pc.pivot;
          pc.poly.forEach(function (q, j) {
            const x = q[0] - v[0], y = q[1] - v[1], X = v[0] + x * cs - y * sn, Y = v[1] + x * sn + y * cs;
            if (j) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
          });
          ctx.closePath();
        });
        ctx.fillStyle = SHADE;
        ctx.fill();
        ctx.restore();
        ctx.translate(g.WO[0], g.WO[1]);
      }
      L.pieces(a, b, p).forEach(function (pc, i) {
        ctx.save();
        ctx.translate(pc.pivot[0], pc.pivot[1]);
        ctx.rotate(pc.turn * ks[i]);
        ctx.translate(-pc.pivot[0], -pc.pivot[1]);
        path(pc.poly);
        ctx.save();
        ctx.clip();
        clothCells(a, BLUE);
        ctx.translate(a, 0);
        clothCells(b, ORANGE);
        ctx.restore();
        if (!done) {
          path(pc.poly);
          ctx.lineJoin = 'round';
          ctx.strokeStyle = OUTLINE;
          ctx.lineWidth = 0.05;
          ctx.stroke();
        }
        ctx.restore();
      });
      if (done) pics.sewn(ctx, a, b, L.square(a, b)); // ぬい目と、光るふち
      ctx.restore();
    }
    // 回し具合（左から、ひとつずつ）
    function turns() {
      const e = now - state.at;
      if (state.phase === 'cut' || state.phase === 'move') return [0, 0];
      if (state.phase === 'turn') return [ease(e / TURN), ease((e - TURN - GAP) / TURN)];
      if (state.phase === 'back') {
        const k = state.face === 0 ? 1 - ease(e / BACK) : 1 - ease((e - BACK * 0.55) / (BACK * 0.45));
        return [k, k];
      }
      return [1, 1];
    }

    // ぴったりのときの紙ふぶき。C: 組んだ帆のまんなか（世界）、side: 1辺（ます）、t: ぴったりになってからの秒
    function celebrate(C, side, t) {
      if (t >= 1.3) return;
      const q = toScreen(C);
      setScreen();
      Euclid.foldArt.confetti(ctx, q[0], q[1], side * g.u * 1.15, t, pics.CONFETTI);
    }

    // ---- 面1 ----

    function drawFace1() {
      const r = state.round, n = r.a + r.b, e = now - state.at;
      setScreen();
      if (g.showBoat) pics.boat(ctx, g.boat.x, g.boat.y, g.boat.s, true, now);
      if (state.phase === 'pick' || state.phase === 'cut') {
        clothsAtWork(r.a, r.b, true);
        if (state.sel !== null) cutLines(r.a, r.b, state.sel, state.phase === 'cut' ? Math.min(1, e / CUT) : 0);
      } else {
        const k = turns(), ok = state.phase === 'result' && fit() === 0;
        assembly(r.a, r.b, state.sel, k[0], k[1], null, ok);
        if (ok) celebrate([g.WO[0] + n / 2, g.WO[1] + n / 2], n, e);
      }
      // 点（両はしは選べない）
      setScreen();
      for (let p = 1; p < n; p++) {
        const q = tickAt(p), on = state.sel === p, R = Math.min(tickR() + 1.5, g.u * 0.44); // となりの点に、重ねない
        pics.tick(ctx, q[0], q[1], on ? R * 1.3 : R, on, now);
      }
      if (state.phase === 'pick') {
        roundButton('cut', state.sel !== null, 'きる');
        if (state.roundIndex === 0 && state.tries === 0 && state.sel === null) { const q = tickAt(1); drawHand(q[0] + 4, q[1] + 6, 58); }
      }
    }

    // ---- 面2 ----

    function drawRope(hide) {
      setScreen();
      const l = g.X0 - 10, rr = g.areaL - 30;
      const foot = place.shore + view.h * 0.045;
      [l, rr].forEach(function (x) { art.oval(ctx, x + 5, foot + 2, 17, 4.5, 'rgba(110, 70, 25, 0.3)'); pics.pole(ctx, [x, foot], [x, g.ropeY - 16], 9); });
      ctx.save();
      ctx.translate(l, 0);
      Euclid.foldArt.rope(ctx, rr - l, function (x) { return ropeAt(l + x); });
      ctx.restore();
      tray().forEach(function (t) {
        if (t.n === hide || t.s <= 0) return;
        const w = t.n * t.s;
        if (t.n === state.sel) {
          ctx.fillStyle = 'rgba(40, 60, 90, 0.22)';
          ctx.fillRect(t.x + 5, t.y + 9, w, w);
          ctx.fillStyle = '#a86a00';
          ctx.fillRect(t.x - 7.5, t.y - 7.5, w + 15, w + 15);
          ctx.fillStyle = '#ffd84a';
          ctx.fillRect(t.x - 6, t.y - 6, w + 12, w + 12);
        }
        clothAt(t.x, t.y, t.n, t.s, ORANGE);
        if (t.n !== state.sel) [t.x + Math.min(w * 0.2, 14), t.x + w - Math.min(w * 0.2, 14)].forEach(function (x) {
          ctx.save(); ctx.translate(x, t.y - 3); Euclid.foldArt.clip(ctx, Math.min(13, w * 0.3)); ctx.restore();
        });
      });
    }
    // 面2: 組んだ正方形を、まっすぐ起こして帆のわくへ（上のふちを帆げたにそろえる）
    function pose2(k) {
      const r = state.round, b = state.sel, n = r.a + b, side = Math.hypot(r.a, b);
      const from = [g.WO[0] + n / 2, g.WO[1] + n / 2];
      const to = toWorld(g.fcx, g.fy + (side * g.u) / 2);
      return { C: [lerp(from[0], to[0], k), lerp(from[1], to[1], k)], rot: -Math.atan2(b, r.a) * k, sc: 1 };
    }
    function drawFace2() {
      const r = state.round, e = now - state.at;
      const hull = hullOf(g);
      setScreen();
      pics.bigBoat(ctx, g.fcx, g.fy, g.FS, hull.top, hull.half, now);
      screenFrame(false);
      const ph = state.phase;
      if (ph === 'pick') {
        drawRope(null);
        setScreen();
        ctx.fillStyle = SHADE;
        const gw = toScreen(g.WO);
        ctx.fillRect(gw[0] + 6, gw[1] - r.a * g.u + 8, r.a * g.u, r.a * g.u);
        clothAt(gw[0], gw[1] - r.a * g.u, r.a, g.u, BLUE);
        const q = Math.min(2.2 * g.u, 120);
        pics.question(ctx, gw[0] + r.a * g.u + 10 + q / 2, gw[1] - q / 2, Math.round(q * 0.45));
        screenFrame(true);
        roundButton('cut', state.sel !== null, 'きる');
        return;
      }
      drawRope(state.sel);
      if (ph === 'move' || ph === 'home' || ph === 'cut') {
        // 選んだ布が、ロープから組む場所へ（home は、その逆）
        const t = tray().filter(function (q) { return q.n === state.sel; })[0];
        const k = ph === 'move' ? ease(e / MOVE) : ph === 'home' ? 1 - ease(e / MOVE) : 1;
        const gw = toScreen(g.WO);
        clothAt(gw[0], gw[1] - r.a * g.u, r.a, g.u, BLUE);
        clothAt(lerp(t.x, gw[0] + r.a * g.u, k), lerp(t.y, gw[1] - state.sel * g.u, k), state.sel, lerp(t.s, g.u, k), ORANGE, g.u);
        if (ph === 'cut') cutLines(r.a, state.sel, state.sel, Math.min(1, e / CUT));
        screenFrame(true);
        return;
      }
      const k = turns();
      let hk = 0;
      if (ph === 'up') hk = ease(e / UP);
      else if (ph === 'result') hk = 1;
      else if (ph === 'back') hk = 1 - ease(e / (BACK * 0.55));
      const done = ph === 'result' && fit() === 0;
      assembly(r.a, state.sel, state.sel, k[0], k[1], hk > 0 ? pose2(hk) : null, done);
      screenFrame(true, ph === 'result' && fit() < 0 ? Math.hypot(r.a, state.sel) : 0); // すきまが細いと、ぴったりに見えるので色をつける
      if (done) celebrate(pose2(1).C, r.c, e);
    }

    // ---- 面3 ----

    function sqCloth(sq, col) {
      ctx.save();
      setWorld();
      ctx.transform(sq.e1[0], sq.e1[1], sq.e2[0], sq.e2[1], sq.P[0], sq.P[1]);
      clothCells(sq.n, col);
      ctx.strokeStyle = col.edge;
      ctx.lineWidth = 0.06;
      ctx.strokeRect(0, 0, sq.n, sq.n);
      ctx.restore();
    }
    function sqFrame(sq, front) {
      ctx.save();
      setWorld();
      ctx.transform(sq.e1[0], sq.e1[1], sq.e2[0], sq.e2[1], sq.P[0], sq.P[1]);
      pics.sailFrame(ctx, sq.n, g.u, front);
      ctx.restore();
    }
    // 棒・布・ロープ・帆のわく。withCloths: 布が棒についているか
    function drawRig(withCloths) {
      const f = rigNow();
      sqFrame(sqW(f.sail), false);
      if (withCloths) { sqCloth(sqW(f.base), BLUE); sqCloth(sqW(f.mast), ORANGE); }
      if (state.phase === 'pick') {
        // ほばしらの先が通る道と、止まる所
        const t0 = state.snaps[0].th, t1 = state.snaps[state.snaps.length - 1].th, pts = [];
        for (let k = 0; k <= 48; k++) pts.push(W2(L.rig(state.round, t0 + ((t1 - t0) * k) / 48).M));
        setScreen();
        pics.track(ctx, pts.map(toScreen));
        state.snaps.forEach(function (s, i) { if (i !== state.sel) pics.stop(ctx, toScreen(W2(rigNow(i).M))); });
      }
      const H = toScreen(W2(f.H)), E = toScreen(W2(f.E)), M = toScreen(W2(f.M)), t = Math.max(9, g.u * 0.2);
      setScreen();
      pics.ropeLine(ctx, E, M, Math.max(3, g.u * 0.06));
      pics.pole(ctx, H, E, t);
      pics.pole(ctx, H, M, t);
      pics.joint(ctx, H, Math.max(7.5, g.u * 0.15));
      return f;
    }
    // 布が棒から組む場所へ（k: 0→1）。回すのは90度より小さく
    function liftCloths(f, k) {
      const a = state.round.a, b = state.round.b;
      const from = [sqW(f.base), sqW(f.mast)];
      const to = [{ c: [g.WO[0] + a / 2, g.WO[1] + a / 2], n: a }, { c: [g.WO[0] + a + b / 2, g.WO[1] + b / 2], n: b }];
      [0, 1].forEach(function (i) {
        const sq = from[i], cs = L.corners(sq);
        const c0 = [(cs[0][0] + cs[2][0]) / 2, (cs[0][1] + cs[2][1]) / 2];
        let ang = Math.atan2(sq.e1[1], sq.e1[0]);
        ang = ((ang % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
        if (ang > Math.PI / 4) ang -= Math.PI / 2;
        ctx.save();
        setWorld();
        ctx.translate(lerp(c0[0], to[i].c[0], k), lerp(c0[1], to[i].c[1], k));
        ctx.rotate(ang * (1 - k));
        ctx.translate(-to[i].n / 2, -to[i].n / 2);
        const col = i ? ORANGE : BLUE;
        clothCells(to[i].n, col);
        ctx.strokeStyle = col.edge;
        ctx.lineWidth = 0.06;
        ctx.strokeRect(0, 0, to[i].n, to[i].n);
        ctx.restore();
      });
    }
    // 船に張った帆の、まんなかと1辺（世界）
    function boatPose() {
      const bob = state.phase === 'sailed' ? Math.sin((now - state.at) * 2.2) * 3 : 0;
      return { x: g.boat.x, y: g.boat.y + bob, s: g.boat.s };
    }
    function boatSail() {
      const b = boatPose(), side = b.s * 0.84;
      return { C: toWorld(b.x, b.y - b.s * 1.32 + side / 2 + 2), side: side / g.u };
    }
    // 面3: 組んだ正方形を帆のわくへ（わくの辺にそろえて、まんなかを合わせる）。fly: 船へ
    function pose3(f, hk, fly) {
      const a = state.round.a, b = state.round.b, n = a + b;
      const sail = sqW(f.sail), cs = L.corners(sail);
      const to = [(cs[0][0] + cs[2][0]) / 2, (cs[0][1] + cs[2][1]) / 2];
      const from = [g.WO[0] + n / 2, g.WO[1] + n / 2];
      const base = Math.atan2(b, a);
      let d = Math.atan2(sail.e1[1], sail.e1[0]) - base;
      d = ((d % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
      if (d > Math.PI / 4) d -= Math.PI / 2;
      let C = [lerp(from[0], to[0], hk), lerp(from[1], to[1], hk)], rot = d * hk, sc = 1;
      if (fly > 0) {
        // まっすぐ起こして、小さくなりながら、弧をえがいて船の帆げたへ
        const bs = boatSail(), phi = base + d;
        const rotF = Math.round(phi / (Math.PI / 2)) * (Math.PI / 2) - base;
        C = [lerp(to[0], bs.C[0], fly), lerp(to[1], bs.C[1], fly) + Math.sin(Math.PI * fly) * 1.5];
        rot = lerp(d, rotF, fly);
        sc = 1 + (bs.side / Math.hypot(a, b) - 1) * fly;
      }
      return { C: C, rot: rot, sc: sc };
    }
    function wind() {
      setScreen();
      const b = boatPose(), t = now - state.at;
      pics.wind(ctx, [0, 1, 2].map(function (i) {
        const ph = (t * 0.7 + i / 3) % 1;
        return [b.x - b.s * 1.6 + ph * b.s * 1.2, b.y - b.s * (0.7 + i * 0.3), b.s * 0.5, Math.sin(Math.PI * ph)];
      }));
    }
    function drawFace3() {
      const r = state.round, e = now - state.at, ph = state.phase;
      const b0 = boatPose();
      setScreen();
      pics.boat(ctx, b0.x, b0.y, b0.s, false, now);
      if (ph === 'pick') {
        const f = drawRig(true);
        sqFrame(sqW(f.sail), true);
        // つまみ（光ってゆれる）
        const q = knob();
        setScreen();
        pics.knob(ctx, q[0], q[1], knobR() + 1.5, !state.drag, now);
        roundButton('cut', true, 'きる');
        if (state.roundIndex === 0 && !state.touched && !state.drag) drawHand(q[0] + 6, q[1] + 8, 56);
        return;
      }
      if (ph === 'move' || ph === 'home' || ph === 'cut') {
        const f = drawRig(false);
        sqFrame(sqW(f.sail), true);
        liftCloths(f, ph === 'move' ? ease(e / MOVE) : ph === 'home' ? 1 - ease(e / MOVE) : 1);
        if (ph === 'cut') cutLines(r.a, r.b, r.b, Math.min(1, e / CUT));
        return;
      }
      const f = drawRig(false);
      const k = turns();
      let hk = 0, fl = 0;
      if (ph === 'up') hk = ease(e / UP);
      else if (ph === 'result') hk = 1;
      else if (ph === 'fly') { hk = 1; fl = ease(e / FLY); }
      else if (ph === 'sailed') { hk = 1; fl = 1; }
      else if (ph === 'back') hk = 1 - ease(e / (BACK * 0.55));
      const done = fit() === 0 && (ph === 'result' || ph === 'fly' || ph === 'sailed');
      assembly(r.a, r.b, r.b, k[0], k[1], hk > 0 ? pose3(f, hk, fl) : null, done);
      sqFrame(sqW(f.sail), true);
      if (done) celebrate(pose3(f, 1, 0).C, Math.hypot(r.a, r.b), ph === 'result' ? e : ph === 'fly' ? e + FLYWAIT : 9);
      if (ph === 'sailed') wind();
    }

    // ---- 絵: ボタン・しるし ----

    function roundButton(kind, active, label) {
      setScreen();
      const call = kind === 'next' || (kind === 'cut' && active && state.face < 2); // つぎに押すボタンは、小さくゆれる
      pics.button(ctx, button(), kind, label, { active: active, down: state.tap === kind, pulse: call ? 1 + 0.025 * Math.sin(now * 5) : 0 });
    }

    // おてほんの手（指先が原点）
    function drawHand(x, y, s) {
      setScreen();
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#ffe0bd';
      ctx.strokeStyle = '#8a5a3a';
      ctx.lineWidth = Math.max(2, s * 0.05);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, s * 0.08);
      ctx.quadraticCurveTo(0, -s * 0.06, s * 0.1, s * 0.08);
      ctx.lineTo(s * 0.13, s * 0.5);
      ctx.quadraticCurveTo(s * 0.5, s * 0.5, s * 0.5, s * 0.75);
      ctx.quadraticCurveTo(s * 0.48, s * 1.1, s * 0.3, s * 1.15);
      ctx.lineTo(-s * 0.08, s * 1.15);
      ctx.quadraticCurveTo(-s * 0.35, s * 0.85, -s * 0.3, s * 0.65);
      ctx.lineTo(-s * 0.12, s * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 上の列: この面の問題ごとのしるし（星 = 1回めで当てた）。左下: いくつめの面か
    function drawMarks() { setScreen(); pics.marks(ctx, view.w, view.h, state.stars, state.roundIndex, state.face, L.FACES); }

    function hintLines() {
      if (state.phase === 'pick') return L.hintText({ face: state.face, phase: 'pick' });
      if (state.phase === 'result' || state.phase === 'fly' || state.phase === 'sailed') {
        return L.hintText({ face: state.face, phase: 'result', fit: fit(), first: state.tries === 1 });
      }
      if (state.phase === 'back' || state.phase === 'home') return [];
      return L.hintText({ face: state.face, phase: 'move' });
    }

    // 結果のあとのボタン（外れは「もどす」、ぴったりは「つぎへ」）
    function resultButton() {
      const e = now - state.at;
      if (state.phase === 'result' && fit() !== 0 && e > 0.4) return 'back';
      if (state.phase === 'result' && fit() === 0 && state.face < 2 && e > 0.4) return 'next';
      if (state.phase === 'sailed' && e > 0.5) return 'next';
      return null;
    }

    // ---- 題名の画面 ----

    // 組んだ帆（3・4 の布の正方形をまっすぐ起こしたもの）。x, y: 上のふちのまんなか（画面）、side: 1辺（画面）
    function drawPatchSail(x, y, side) {
      const a = 3, b = 4, n = a + b, k = side / Math.hypot(a, b), px = Math.max(4, k);
      ctx.save();
      ctx.translate(x, y + side / 2);
      ctx.scale(k, -k);
      ctx.rotate(-Math.atan2(b, a));
      ctx.translate(-n / 2, -n / 2);
      L.pieces(a, b, b).forEach(function (pc) {
        ctx.save();
        ctx.translate(pc.pivot[0], pc.pivot[1]);
        ctx.rotate(pc.turn);
        ctx.translate(-pc.pivot[0], -pc.pivot[1]);
        path(pc.poly);
        ctx.clip();
        clothCells(a, BLUE, px);
        ctx.translate(a, 0);
        clothCells(b, ORANGE, px);
        ctx.restore();
      });
      pics.sewn(ctx, a, b, L.square(a, b));
      ctx.restore();
    }
    // 題名の画面: 組んだ帆で、沖を走る船
    function drawTitle() {
      const since = now - state.titleAt, w = view.w, h = view.h;
      setScreen();
      // 帆を張った船（ゆれながら、風をうける）
      const s = Math.min(w, h) * 0.2, bx = w / 2 + Math.sin(now * 0.7) * w * 0.01, by = h * 0.66 + Math.sin(now * 2.2) * 3;
      const fly = function (x, y, k, v) { ctx.save(); ctx.translate(x * w + Math.sin(now * 0.23 + v) * w * 0.03, y * h + Math.sin(now * 0.7 + v) * h * 0.01); Euclid.waterArt.gull(ctx, Math.min(w, h) * k, 0.45 + 0.5 * Math.sin(now * 4.2 + v), false); ctx.restore(); };
      fly(0.24, 0.45, 0.06, 0);
      fly(0.77, 0.4, 0.045, 2);
      pics.boat(ctx, bx, by, s, false, now);
      setScreen();
      drawPatchSail(bx, by - s * 1.32 + 2, s * 0.9);
      pics.wind(ctx, [0, 1, 2].map(function (i) {
        const ph = (now * 0.5 + i / 3) % 1;
        return [bx - s * 1.9 + ph * s * 1.1, by - s * (0.8 + i * 0.35), s * 0.5, Math.sin(Math.PI * ph)];
      }));
      // 作品名と題名。漢字にはふりがなを付ける
      const cx = w / 2, cy = h * 0.2, Wt = Math.min(w * 0.9, 680, h * 0.85);
      pics.small(ctx, cx, cy - Wt * 0.17, Wt * 0.042, Euclid.workName);
      const chars = [['大', 'おお'], ['き', ''], ['な', ''], ['帆', 'ほ']];
      const F = Wt / 5.6;
      art.titleRows(ctx, [chars], F, 1.06, { kana: 0.86 })[0].forEach(function (c) {
        const x = cx + c.x, bob = Math.sin(now * 1.6 + c.i * 0.5) * F * 0.03;
        ctx.save();
        ctx.translate(x, cy + F * 0.15 + bob);
        art.letter(ctx, c.ch, c.F);
        ctx.restore();
        if (c.ruby) pics.small(ctx, x, cy - F * 0.55 + bob, F * 0.22, c.ruby);
      });
      // はじめるボタン
      const b = titleButton();
      const bk = easeOutBack((since - 0.3) / 0.4) * (1 + 0.06 * Math.sin(now * 4));
      if (bk > 0) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(bk, bk);
        art.playButton(ctx, b.r, state.tap === 'start');
        ctx.restore();
      }
      art.starTotalUnder(ctx, b, run, view.h);
    }

    function draw() {
      drawPlace();
      if (state.title) { drawTitle(); return; }
      if (g.u > 0) [drawFace1, drawFace2, drawFace3][state.face](); // ごく小さい画面では、布の場所が残らない
      setScreen();
      Euclid.hintPlate.draw(ctx, view.w, view.h, hintLines());
      const rb = resultButton();
      if (rb) roundButton(rb, true, rb === 'back' ? 'もどす' : 'つぎへ');
      drawMarks();
      setScreen();
      Euclid.faceBanner.draw(ctx, view.w, view.h, state.face, L.FACES, now - state.faceAt);
    }

    // ---- 指 ----

    function eventPoint(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function onButton(p) { const b = button(); return Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 12; }

    // 押したもの: 'start' | 'cut' | 'back' | 'next' | 'tick:p' | 'cloth:n' | 'knob' | null
    function targetAt(p) {
      if (state.title) { const b = titleButton(); return Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 14 ? 'start' : null; }
      const rb = resultButton();
      if (rb) return onButton(p) ? rb : null;
      if (state.phase !== 'pick') return null;
      if (onButton(p)) return 'cut';
      if (state.face === 0) {
        const n = state.round.a + state.round.b, R = Math.max(24, g.u * 0.45);
        let best = null, bd = R;
        for (let i = 1; i < n; i++) { const q = tickAt(i), d = Math.hypot(p.x - q[0], p.y - q[1]); if (d <= bd) { bd = d; best = i; } }
        return best === null ? null : 'tick:' + best;
      }
      if (state.face === 1) {
        const hit = tray().filter(function (t) {
          const w = t.n * t.s, pad = Math.max(0, (44 - w) / 2);
          return p.x >= t.x - pad && p.x <= t.x + w + pad && p.y >= t.y - pad - 12 && p.y <= t.y + w + pad;
        })[0];
        return hit ? 'cloth:' + hit.n : null;
      }
      const q = knob();
      return Math.hypot(p.x - q[0], p.y - q[1]) <= Math.max(40, g.u * 0.8) ? 'knob' : null;
    }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      if (activePointer !== null) return;
      const p = eventPoint(e);
      const t = targetAt(p);
      if (!t) return;
      activePointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成イベントではつかめない */ }
      if (t.slice(0, 5) === 'tick:') { state.sel = Number(t.slice(5)); return; }
      if (t.slice(0, 6) === 'cloth:') { const n = Number(t.slice(6)); state.sel = state.sel === n ? null : n; return; }
      if (t === 'knob') { state.drag = true; state.touched = true; return; }
      state.tap = t;
    }

    function onMove(e) {
      if (e.pointerId !== activePointer || !state.drag || state.phase !== 'pick') return;
      const p = eventPoint(e);
      const w = toWorld(p.x, p.y);
      const l = [(w[0] - g.HW[0]) * state.round.m, w[1] - g.HW[1]];
      let th = Math.atan2(l[1], l[0]) - (state.round.beta * Math.PI) / 180;
      while (th <= -Math.PI) th += TAU;
      while (th > Math.PI) th -= TAU;
      let best = state.sel, bd = Infinity;
      state.snaps.forEach(function (s, i) { const d = Math.abs(s.th - th); if (d < bd) { bd = d; best = i; } });
      state.sel = best;
    }

    function letGo() { activePointer = null; state.drag = null; state.tap = null; }

    function onUp(e) {
      if (e.pointerId !== activePointer) return;
      const tap = state.tap;
      const same = tap && targetAt(eventPoint(e)) === tap;
      letGo();
      if (!same) return;
      if (tap === 'start') { run.begin(); startFace(options.face ? options.face - 1 : 0); }
      else if (tap === 'cut') cut();
      else if (tap === 'back') go('back');
      else if (tap === 'next') nextRound();
    }

    function onCancel(e) { if (e.pointerId === activePointer) letGo(); }
    function onHidden() { if (activePointer !== null) letGo(); }
    function prevent(e) { e.preventDefault(); }

    function frame(ts) {
      now = ts / 1000;
      tick();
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
        state: state, view: view, run: run,
        geom: function () { return g; }, toScreen: toScreen, button: button, titleButton: titleButton,
        tickAt: tickAt, tray: tray, knob: knob, fit: fit, chosen: chosen, resultButton: resultButton,
        // 面3: ロープの長さ c の止まり場所の、ほばしらの先（画面）
        snapAt: function (c) { const i = state.snaps.findIndex(function (s) { return s.c === c; }); return toScreen(W2(rigNow(i).M)); },
      },
    };
  }

  Euclid.games = Euclid.games || {};
  Euclid.games.pythagoras = { create: create };
})(typeof self !== 'undefined' ? self : this);
