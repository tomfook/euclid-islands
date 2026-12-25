// 「夕日のトーテム」（引き継ぎ書の「影でノッポ測り」。?game=shadow）— 影を鍵にして、島の石のふたと扉を開ける。
// このファイルは、題名・面1（夕方）・さいごのまつり。夜の面（面2・面3）は js/shadow-night.js で、面1のあとに呼び出す。絵は js/shadow-art.js（景色の飾りの決まりも、そちらの冒頭）。
//
// 学びの芯（用語は画面に出さない）: 相似。大きさを変えても、角は変わらない。長さの比も変わらない。
//   どの面も、当たったら「小さい形が、ある1点を中心に、そのまま大きくなって、ぴったり重なる」ところを見せる。
//   角は、同じ広さの扇でかき、大きくなっても広さが変わらないのを見せる（面1はくぼみの先、夜の面は火が中心）。
//
// 遊びの流れ:
//   面1（夕方・4問）: 島を真横から見る。トーテムの影の先を、石のふたの白いくぼみにはめると、ふたが開いて、まきが出てくる。決めるのは、つむ段の数だけ。
//     棒は動かない。くぼみ・棒の先・トーテムの先が一直線にならぶので、線を目でのばすと段の数が分かる（山場）。
//     はまると、棒・影・光の線の小さい三角が大きくなり、トーテムの大きい三角に重なる（同じ形だと分かる）。
//     1問めだけ、その線を棒の先の少し向こうまで見せる。問題が進むたびに日が沈み、棒の影がくぼみまでのびてくる
//   面2・面3（夜）: 集めたまきで、たき火をたく。火の影で、岩の扉を開ける（js/shadow-night.js）
//   さいごは、夜のまつり。扉から出てきた友だちを動かすと、近い光の影が見られる
//
// 棒とトーテムのつながりの見せ方:
//   - 棒はいつも、トーテムの1段と同じ長さ。いちばん下の段と同じ色でぬり、同じ高さを点線で結ぶ
//   - 影も、どの段の影かが分かるように、同じ色でぬり分ける（棒の1段ぶんの影と、トーテムの1段ぶんの影は、同じ長さ）
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 光はどこでも平行。光の線は、どれも同じ傾きで引く。景色の中に太陽の絵は置かない（絵から線を引くと、物ごとに光の向きが変わる）
//   - トーテムのいちばん上は、まんなかのとがった先。影の先は、いつもこの先の影（肩の影は、はみ出さない。テストで確かめる）
//   - くぼみは、トーテムのとがった頭の影と同じ形・同じ大きさにする。棒の影は細いので、先がとどいていても、鍵にならない
//   - つむ前のトーテムは、点線の図でかく。まだ無いものなので、影も無い
//   - トーテムの影に入った所の棒は暗くし、棒の影も、トーテムの影より先だけにする
//   - 選んでいる間は、合っている合図を出さない。光の帯は、日が沈む間だけ見せる（出したままだと、帯をたどるだけで答えが読める）
//   - 外れて積んだままの間は、ボタンを「くずす」にする（「つむ」のままだと、いま積む番なのか、外す番なのかが読めない）
//   - たき火のように近い光では、影の長さが立つ場所で変わる。さいごの夜の場面で、自由に触って見くらべられる
//
// 場所は「段」の座標（トーテムの足もとが原点。影のほうが x の正、上が y の正）で持ち、画面への変換は P だけが行う。
// 左右の裏返し（q.flip）も P が受け持つ。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const geo = Euclid.geo;
  const levels = Euclid.shadowLevels;
  const art = Euclid.scenery;
  const pics = Euclid.shadowArt;
  const BLOCKS = pics.BLOCKS;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif';
  const RAY = '#ffd21f'; // 光の線
  const DROP_STEP = 0.3; // 1段つむ間（秒）
  const GUIDE_WAIT = 1.4; // 案内つきの問題で、おてほんが出るまで
  const IDLE_BEFORE_DEMO = 5;
  const STEP_AGAIN = 0.6; // この秒数のうちに同じ所を押したら、前と同じ向きに動かす
  const DEMO_LEN = 2.6;
  const TURN_LEN = 2.0; // 日が沈む間（秒）
  const TRACE = -0.5; // 前の影の先のしるしを置く列
  const SWELL_AT = 0.6; // 面1: はまってから、小さい三角が大きくなりはじめるまで（秒）
  const SWELL = 1.5; // 大きくなる間
  const LID_AT = 2.6; // ふたが開きはじめるまで
  // 角の扇の色。上の角（物と光の間）と、地面の角（地面と光の間）は、大きさのちがう角なので、色を分ける。夜の面も同じ色分け
  const FAN_TOP = '#ff5d8f';
  const FAN_GROUND = '#2f7fe0';
  const FIRE = 3.3; // さいごの場面の、火の高さ
  const LANE = 0.25; // トーテムの影の、はばの半分（くぼみも同じ）

  function easeOut(t) {
    t = geo.clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOut(t) {
    t = geo.clamp(t, 0, 1);
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function easeOutBack(t) {
    t = geo.clamp(t, 0, 1);
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  }

  function lerp(a, b, t) { return a + (b - a) * t; }

  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); }

  // 指さす手。指先を原点に置く
  function drawHand(ctx, s) {
    ctx.save();
    ctx.rotate(-0.3);
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = s * 0.07;
    roundRect(ctx, -s * 0.2, s * 0.5, s * 0.82, s * 0.62, s * 0.2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-s * 0.26, s * 0.74, s * 0.15, s * 0.22, -0.5, 0, TAU);
    ctx.fill();
    ctx.stroke();
    roundRect(ctx, -s * 0.17, 0, s * 0.34, s * 0.78, s * 0.17);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-s * 0.135, s * 0.52, s * 0.27, s * 0.3);
    ctx.restore();
  }

  // 角の扇: 点 v から、a と b のほうへ向かう2つの線の間。半径 r を変えなければ、同じ角は、同じ絵になる
  function drawFan(ctx, v, a, b, r, color, alpha) {
    const from = Math.atan2(a.y - v.y, a.x - v.x);
    let turn = Math.atan2(b.y - v.y, b.x - v.x) - from;
    while (turn > Math.PI) turn -= TAU;
    while (turn < -Math.PI) turn += TAU;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(v.x, v.y);
    ctx.arc(v.x, v.y, r, from, from + turn, turn < 0);
    ctx.closePath();
    ctx.globalAlpha *= alpha === undefined ? 0.8 : alpha;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = Math.min(1, ctx.globalAlpha * 1.4);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function create(canvas, options) {
    options = options || {};
    const random = options.random || Math.random;
    const ctx = canvas.getContext('2d');
    const view = { w: 1, h: 1, dpr: 1, flip: false, s: 1, ox: 0, gy: 0, button: null };
    const state = { title: true, titleAt: 0, ending: false, endingAt: 0 };
    let now = 0;
    let last = 0;
    let activePointer = null;
    let rafId = 0;
    const ever = { height: false, fire: false, redo: false, kid: false }; // やり方を、この子がもう知っているか
    const run = Euclid.starRun.create('shadow'); // 通しの星（1回で合った問題に1つ）
    const FACES = 1 + Euclid.shadowNightLevels.FACES.length;
    let night = null; // 夜の面（動いている間だけ）

    // ---- 面と問題 ----

    // face: 面の番号（1 から）。2 からは夜の面
    function startFace(face) {
      state.title = false;
      state.ending = false;
      if (face > 1) {
        startNight(face);
        return;
      }
      state.face = 1;
      state.faceAt = now;
      state.level = levels.build(random);
      state.marks = state.level.questions.map(function () { return null; }); // null / 'hit' / 'star'
      startQuestion(0);
    }

    // 夜の面を始める。その間、このファイルは絵をかかず、指も受けない
    function startNight(face) {
      abandon();
      night = Euclid.shadowNight.create(canvas, {
        random: random, face: face - 1, before: 1,
        onStar: function (f, i, ok) { run.set(f, i, ok); },
        onClear: function () { if (options.onClear) options.onClear(run.perfect()); },
        onEnd: function () {
          night.destroy();
          night = null;
          showEnding();
        },
      });
    }

    function startQuestion(i) {
      state.qi = i;
      state.q = state.level.questions[i];
      state.guided = i === 0; // やり方を案内する問題か
      // 前の問題の光の向きから、いまの向きまで、日が沈む（1問めは、もっと高い所から）
      const before = state.level.questions[i - 1];
      state.sunFrom = before ? before.s / before.h : levels.DAWN;
      state.turnAt = i ? now : now + Euclid.faceBanner.LENGTH;
      state.blocks = state.q.start; // つむ段の数
      state.blocksShown = state.blocks;
      state.lastStep = null; // さいごに三角を押したとき { at, dir, sp }
      state.stickX = state.q.stick; // 棒の場所
      state.pile = null; // 積んだトーテム { at, n, done }
      state.steps = null; // 前に積んだときの、1段ぶんずつの影の先
      state.tries = 0;
      state.lastMiss = 0; // 前の外れ（-1: 足りない、1: 多い）
      state.solved = false;
      state.solvedAt = -10;
      state.nextAt = Infinity;
      state.drag = null;
      state.demo = null;
      state.quietSince = now;
      layout();
    }

    // 日の沈みぐあい（0 〜 1）
    function turned() { return geo.clamp((now - state.turnAt) / TURN_LEN, 0, 1); }

    // いまの、棒の影の長さ
    function stickShade() { return state.q.h * lerp(state.sunFrom, state.q.s / state.q.h, easeInOut(turned())); }

    // いまの太陽での、高さ y のものの影の長さ
    function shade(y) { return levels.shadowOf(y, state.q.h, stickShade()); }

    // ---- 画面の割りつけ ----

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      const w = view.w;
      const h = view.h;
      if (state.title || state.ending || !state.q) {
        view.flip = false;
        view.s = Math.min(w / 13.4, h / 9.5);
        view.ox = w / 2;
        view.gy = h * 0.68;
        view.button = null;
        paintLand();
        return;
      }
      view.flip = state.q.flip;
      const R = geo.clamp(Math.min(w, h) * 0.06, 28, 46);
      const head = 108; // しるしの列と、ひとことの分
      const wide = w >= h * 1.1;
      const room = w - (wide ? R * 2 + 36 : 0); // ボタンのほかの分
      const foot = wide ? 10 : R * 2 + 54;
      const land = 1.35; // 地面の分（手前に、集めたまきを置く）
      const tall = state.level.max + 0.5 + land; // 上のあきもふくむ
      const xl = Math.max(1.2, 0.8 + 255 / room); // 数の取っ手が、画面のはしで欠けない
      const xr = 10.4;
      const s = Math.max(1, Math.min(room / (xl + xr), (h - head - foot) / tall)); // 画面がごく小さいときも、負にしない（景色を描く くり返しが終わらなくなる）
      const spare = h - head - foot - s * tall;
      view.s = s;
      view.ox = (room - (xl + xr) * s) / 2 + (view.flip ? xr : xl) * s;
      view.gy = h - foot - land * s - spare * 0.45;
      view.button = wide ? { x: w - R - 18, y: h * 0.55, r: R } : { x: w / 2, y: h - R - 36, r: R };
      paintLand();
    }

    function side() { return view.flip ? -1 : 1; } // 影のほうの向き（画面で右なら 1）

    // 座標（歩）→ 画面
    function P(x, y) { return { x: view.ox + side() * x * view.s, y: view.gy - y * view.s }; }

    // 画面 → 座標（歩）
    function unP(sp) { return { x: ((sp.x - view.ox) * side()) / view.s, y: (view.gy - sp.y) / view.s }; }

    function titleButton() {
      return { x: view.w / 2, y: view.h * 0.88, r: geo.clamp(view.h * 0.062, 34, 54) };
    }

    function button() { return view.button; }

    function busy() { return state.title || state.ending || turned() < 1 || (!!state.pile && !state.pile.done); }

    function touched() { state.quietSince = now; }

    // ---- 積む ----

    function pile() {
      if (busy() || state.solved) return;
      state.pile = { at: now, n: state.blocks, done: false };
      state.steps = null;
      state.tries += 1;
      state.demo = null;
      ever.fire = true;
    }

    // 外れて、積んだまま止まっているか（ボタンは「くずす」になる）
    function standing() { return !!state.pile && state.pile.done && !state.solved; }

    // 外れたトーテムをくずして、点線の図にもどす
    function unpile() {
      state.pile = null;
      state.demo = null;
      ever.redo = true;
    }

    // いま何こぶんの高さまで積めたか（落ちてくる途中は小数）
    function piled() {
      const p = state.pile;
      if (!p) return 0;
      if (p.done) return p.n;
      const t = (now - p.at - 0.2) / DROP_STEP;
      const k = Math.floor(t);
      return geo.clamp(k + geo.clamp((t - k - 0.55) / 0.45, 0, 1), 0, p.n);
    }

    function judgePile() {
      const p = state.pile;
      p.done = true;
      touched();
      state.steps = [];
      for (let k = 1; k <= p.n; k++) state.steps.push(shade(k));
      if (levels.reaches(state.q, p.n)) solve(state.tries === 1, 5);
      else state.lastMiss = p.n < state.q.H ? -1 : 1;
    }

    function solve(star, wait) {
      state.solved = true;
      state.solvedAt = now + 0.15;
      state.nextAt = now + wait;
      state.marks[state.qi] = star ? 'star' : 'hit';
      run.set(0, state.qi, star);
    }

    function goNext() {
      if (state.qi + 1 < state.level.questions.length) {
        startQuestion(state.qi + 1);
        return;
      }
      startFace(2);
    }

    function tick() {
      const dt = geo.clamp(now - last, 0, 0.1);
      last = now;
      if (state.title || state.ending || night) return;
      state.blocksShown += (state.blocks - state.blocksShown) * Math.min(1, dt * 16);
      if (state.pile && !state.pile.done && now >= state.pile.at + 0.2 + state.pile.n * DROP_STEP + 0.35) judgePile();
      if (state.demo && now - state.demo.at > state.demo.len) {
        state.demo = null;
        touched();
      }
      const wait = state.guided && !state.tries ? GUIDE_WAIT : IDLE_BEFORE_DEMO;
      const since = now - Math.max(state.quietSince, state.turnAt + TURN_LEN);
      if (now - state.faceAt > Euclid.faceBanner.LENGTH && !state.demo && !state.drag && !busy() && !state.solved && since > wait) {
        // おてほんは、やり方をまだ知らないことにだけ出す
        const next = standing() ? (!ever.redo ? 'fire' : null) : !ever.height ? 'height' : !ever.fire ? 'fire' : null;
        if (next) state.demo = { kind: next, at: now, len: DEMO_LEN };
        else touched();
      }
    }

    // ---- 入力（Pointer Events だけ。指もマウスも同じ道を通る） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    // 点 sp と、線分 a-b の遠さ（画面）
    function distSeg(sp, a, b) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const t = geo.clamp(((sp.x - a.x) * dx + (sp.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      return Math.hypot(sp.x - a.x - dx * t, sp.y - a.y - dy * t);
    }

    function abandon() {
      state.drag = null;
      state.tap = null;
      activePointer = null;
    }

    // 段の数の取っ手（数のバッジ）の、画面での場所と大きさ
    function handle() {
      const c = P(-0.78, state.blocksShown - 0.1);
      return { x: c.x, y: c.y, r: geo.clamp(view.s * 0.3, 15, 22) };
    }

    // 点 sp が、取っ手の上下の三角にあるか（上: 1、下: -1、ちがう: 0）。三角は小さいので、広めに受ける
    function arrowAt(sp) {
      if (state.pile) return 0; // 積んである間は、取っ手を出していない
      // 1段動くと取っ手もずれて、同じ所に逆の三角が来る。続けて同じ所を押したときは、同じ向きに動かす
      const l = state.lastStep;
      if (l && now - l.at < STEP_AGAIN && geo.dist(l.sp, sp) <= 20) return l.dir;
      const c = handle();
      const up = c.y - sp.y;
      if (Math.abs(sp.x - c.x) > 24 || Math.abs(up) < c.r || Math.abs(up) > c.r + 28) return 0;
      return up > 0 ? 1 : -1;
    }

    // 三角を押して、1段ふやす・へらす
    function step(dir, sp) {
      state.blocks = geo.clamp(state.blocks + dir, 1, state.level.max);
      state.lastStep = { at: now, dir: dir, sp: sp };
      ever.height = true;
    }

    // 押した所にある、動かせるもの
    function grab(sp) {
      if (state.solved || busy()) return null;
      const s = view.s;
      const q = unP(sp);
      // 三角は、押してはなすと1段動く（onUp）。そのまま引けば、取っ手と同じように動く
      const arrow = arrowAt(sp);
      if (arrow) return { kind: 'height', dy: q.y - state.blocks, arrow: arrow, start: sp };
      const near = 0.8 + Math.max(24 / s, 0.4) * 0.5;
      if (q.x > -1.2 && q.x < near && q.y > -0.4 && q.y < state.level.max + 1) {
        // 上のはしをつかんだときは、つかんだ所のずれを保つ。ほかの所を押したときは、そこまでの高さになる
        return { kind: 'height', dy: Math.abs(q.y - state.blocks) <= 0.75 ? q.y - state.blocks : 0 };
      }
      return null;
    }

    function moveDrag(sp) {
      const n = geo.clamp(Math.round(unP(sp).y - state.drag.dy), 1, state.level.max);
      if (n !== state.blocks) ever.height = true;
      state.blocks = n;
    }

    function onDown(e) {
      if (night) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (activePointer !== null) {
        if (!e.isPrimary) return;
        abandon();
      }
      e.preventDefault();
      activePointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成イベントでは失敗してよい */ }
      const sp = eventPoint(e);
      touched();
      state.tap = { start: sp };
      if (state.title) return;
      if (state.ending) {
        const k = kidNear(sp);
        if (k) {
          state.drag = { kind: 'kid', kid: k, dx: unP(sp).x - k.x };
          state.tap = null;
        }
        return;
      }
      if (geo.dist(sp, button()) <= button().r + 8) return;
      const g = grab(sp);
      if (!g) return;
      state.demo = null;
      state.tap = null;
      state.drag = g;
      if (standing()) unpile(); // 積んだままでも、さわればくずれて、決め直せる
      moveDrag(sp);
    }

    function onMove(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      touched();
      const sp = eventPoint(e);
      if (!state.drag) return;
      if (state.drag.kind === 'kid') moveKid(state.drag, sp);
      else {
        if (state.drag.arrow && geo.dist(state.drag.start, sp) > 12) state.drag.arrow = 0; // 引いたので、三角を押したことにしない
        if (!state.drag.arrow) moveDrag(sp);
      }
    }

    function release(e) {
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* すでに外れている */ }
      activePointer = null;
    }

    function onUp(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      const sp = eventPoint(e);
      const drag = state.drag;
      const tap = state.tap;
      state.drag = null;
      state.tap = null;
      release(e);
      touched();
      if (drag) {
        if (drag.arrow) step(drag.arrow, drag.start);
        return;
      }
      if (tap && geo.dist(tap.start, sp) <= 12) handleTap(sp);
    }

    function onCancel(e) {
      if (e.pointerId !== activePointer) return;
      release(e);
      abandon();
    }

    function onLostCapture(e) {
      if (e.pointerId === activePointer) abandon();
    }

    function onHidden() {
      if (activePointer !== null) abandon();
    }

    function nextReady() { return state.solved && now >= state.nextAt; }

    function handleTap(sp) {
      if (state.title) {
        if (now - state.titleAt <= 0.4) return;
        run.begin();
        startFace(Math.min(options.face || 1, FACES));
        return;
      }
      if (state.ending) {
        const t = titleButton();
        if (now - state.endingAt > 3 && geo.dist(sp, t) <= t.r + 14) showTitle();
        return;
      }
      const b = button();
      if (geo.dist(sp, b) > b.r + 12) return;
      if (nextReady()) goNext();
      else if (standing()) unpile();
      else pile();
    }

    function showTitle() {
      state.title = true;
      state.ending = false;
      state.titleAt = now;
      layout();
    }

    function showEnding() {
      state.ending = true;
      state.endingAt = now;
      // 扉から出てきた友だち（i は、出てきた順）
      state.kids = [-5, -3.4, -1.8, 1.8, 3.4, 5].map(function (x, i) { return { i: i, x: x, h: i % 2 ? 1 : 1.1 }; });
      state.drag = null;
      layout();
    }

    function kidNear(sp) {
      let best = null;
      let bd = Math.max(30, view.s * 0.6);
      state.kids.forEach(function (k) {
        const d = distSeg(sp, P(k.x, 0), P(k.x, k.h));
        if (d < bd) {
          bd = d;
          best = k;
        }
      });
      return best;
    }

    function moveKid(d, sp) {
      const lim = Math.min(5.6, view.w / 2 / view.s - 0.5);
      let x = geo.clamp(unP(sp).x - d.dx, -lim, lim);
      if (Math.abs(x) < 0.85) x = (x < 0 ? -1 : 1) * 0.85; // トーテムには重ならない
      d.kid.x = x;
      ever.kid = true;
    }

    // ---- 描画: 景色 ----

    // 太陽が低い（影が長い）ほど、夕日の色になる。ratio: 1段の影の長さ
    function duskOf(ratio) { return geo.clamp((ratio - 0.4) / 1.5, 0, 1); }

    // 動かない景色を描きためる。面1は、日が沈む前と後の2まい（沈む間は、2まいを重ねて うつりかわる）。前の問題で描いた絵は、使いまわす
    let sheets = []; // [{ key, img }]
    function paintLand() {
      const V = { w: view.w, h: view.h, s: view.s, gy: view.gy, light: -side(), title: state.title };
      const list = state.ending ? [-1] : state.title || !state.q ? [0.95] : [duskOf(state.sunFrom), duskOf(state.q.s / state.q.h)];
      const old = sheets;
      sheets = list.map(function (k) {
        const key = [V.w, V.h, view.dpr, V.s, V.gy, V.light, V.title, k.toFixed(4)].join();
        const same = old.find(function (o) { return o.key === key; });
        return same || { key: key, img: art.sheet(V.w, V.h, view.dpr, function (c) { if (k < 0) pics.festival(c, V, P(0, FIRE)); else pics.beach(c, V, k); }) };
      });
    }

    function drawLand() {
      const t = sheets.length > 1 ? easeInOut(turned()) : 1;
      if (t < 1) art.stamp(ctx, sheets[0].img, 0, 0, view.dpr);
      if (t > 0) {
        ctx.save();
        ctx.globalAlpha = t;
        art.stamp(ctx, sheets[sheets.length - 1].img, 0, 0, view.dpr);
        ctx.restore();
      }
      pics.shimmer(ctx, view, now, state.ending);
    }

    // 日が沈む間だけ見せる、うすい光の帯。どれも平行で、太陽が低くなると、いっしょに傾く
    function drawBeams() {
      if (turned() >= 1) return;
      const k = turned();
      const r = stickShade() / state.q.h;
      const top = view.gy / view.s + 1; // 画面の上まで
      const wide = (view.w / view.s) + top * r;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 246, 190, ' + (0.5 * Math.min(1, k * 6, (1 - k) * 4)).toFixed(3) + ')';
      ctx.lineWidth = view.s * 0.35;
      for (let x = -wide; x < wide * 1.3; x += 1.7) {
        const a = P(x - top * r, top);
        const b = P(x, 0);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 地面の影。x0 から先 x1 まで、終わりの taper だけは先を細くする。lane: 列の y。half: はばの半分（歩）
    function groundShadow(x0, x1, lane, half, taper, color) {
      const dir = x1 >= x0 ? 1 : -1;
      const neck = x0 + dir * Math.max(0, Math.abs(x1 - x0) - taper);
      ctx.fillStyle = color || 'rgba(45, 35, 75, 0.5)';
      ctx.beginPath();
      [[x0, lane + half], [neck, lane + half], [x1, taper ? lane : lane + half], [x1, taper ? lane : lane - half], [neck, lane - half], [x0, lane - half]].forEach(function (p) {
        const c = P(p[0], p[1]);
        ctx.lineTo(c.x, c.y);
      });
      ctx.closePath();
      ctx.fill();
    }

    // トーテムの影（高さ n 段）。先は、とがった頭の影
    function totemShadow(x, n, color) {
      groundShadow(x - levels.HALF, x + shade(n), 0, LANE, Math.min(shade(levels.PEAK), shade(n)), color);
    }

    // 影を、どの段の影かが分かるように、段と同じ色でぬり分ける。y: 影を作るものの高さ（段）
    function tintShadow(x0, y, half, alpha) {
      ctx.save();
      for (let k = 0; k < y - 1e-6; k++) {
        const a = P(x0 + shade(k), half);
        const b = P(x0 + shade(Math.min(y, k + 1)), -half);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = BLOCKS[k % BLOCKS.length].body;
        ctx.fillRect(Math.min(a.x, b.x), a.y, Math.abs(b.x - a.x), b.y - a.y);
        if (k) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#fff8e6';
          ctx.fillRect(a.x - 1, a.y, 2, b.y - a.y);
        }
      }
      ctx.restore();
    }

    // トーテム。n は段の数（途中の段は落ちてくる）。opts: alpha, ghost（点線だけ）, lit（火）, dropK（落ちている段）, dropY
    function drawTotem(x, n, opts) {
      opts = opts || {};
      const s = view.s;
      ctx.save();
      if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
      const count = opts.upTo === undefined ? n : opts.upTo;
      for (let k = 0; k < count; k++) {
        const p = P(x, k + (opts.dropK === k ? opts.dropY : 0));
        ctx.save();
        ctx.translate(p.x, p.y);
        pics.drawBlock(ctx, s, k, k === n - 1, -side());
        ctx.restore();
      }
      if (count === n && opts.dropK === undefined && n > 0) {
        const p = P(x, n);
        if (opts.lit) {
          ctx.save();
          ctx.translate(p.x, p.y + s * 0.06);
          ctx.scale(opts.lit, opts.lit);
          pics.drawFlame(ctx, s * 0.85, now);
          pics.sparks(ctx, s * 0.85, 9, now);
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // 棒。トーテムのいちばん下の段と、同じ長さ・同じ色
    function drawStick(x, h) {
      const s = view.s;
      const p = P(x, 0);
      ctx.save();
      ctx.translate(p.x, p.y);
      pics.stick(ctx, Math.max(9, s * 0.24), h * s, s, -side());
      ctx.restore();
    }

    // 棒と、トーテムのいちばん下の段が同じ高さだと分かる点線と、棒の長さの名札
    function drawMatch() {
      const q = state.q;
      const s = view.s;
      const x1 = state.stickX;
      seg(P(levels.HALF, q.h), P(x1, q.h), 'rgba(74, 51, 32, 0.75)', Math.max(1.5, s * 0.03), [2, 5]);
      const size = geo.clamp(s * 0.27, 13, 19);
      // 光の線は、棒の先からトーテムのほうへのびる。名札は、影のほうに置く
      const p = P(x1, q.h);
      const text = Euclid.lang.say('ぼう ' + q.h + 'だん');
      ctx.save();
      ctx.font = '800 ' + size + 'px ' + FONT;
      const half = (ctx.measureText(text).width + size) / 2;
      ctx.restore();
      pics.tag(ctx, view.w, p.x + side() * (half + s * 0.12), p.y - size * 1.1, text, size);
    }

    function seg(a, b, color, width, dash) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }

    // 光の線: (x, y) の先から、影の先まで。k は 0 〜 1（のびるようす）
    function ray(x, y, k, width) {
      if (k <= 0) return;
      const a = P(x, y);
      const b = P(x + shade(y), 0);
      const e = { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
      seg(a, e, 'rgba(120, 70, 0, 0.45)', width + 2.5);
      seg(a, e, RAY, width);
    }

    function sparkle(p, since, size) {
      if (since < 0 || since > 1.2) return;
      const k = since / 1.2;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + 0.3;
        ctx.save();
        ctx.translate(p.x + Math.cos(a) * size * (0.4 + easeOut(k)), p.y + Math.sin(a) * size * (0.4 + easeOut(k)));
        ctx.globalAlpha = 1 - k;
        pics.star(ctx, Math.max(6, size * 0.16), 1.5);
        ctx.restore();
      }
    }

    // ---- 描画: 問題 ----

    // 石のふた。白いくぼみは、トーテムのいちばん上の段（とがった頭）の影と同じ形・同じ大きさで、先が x = D にある。
    // since: ぴったりはまってからの秒数（まだなら -1）
    function drawLid(since) {
      const s = view.s;
      const D = state.q.D;
      const one = state.q.s / state.q.h; // この日の高さでの、1段の影の長さ
      const neck = D - levels.PEAK * one; // 頭の、肩の所
      const a = P(D - one - 0.14, 0.36);
      const b = P(D + 0.3, -0.4);
      const x = Math.min(a.x, b.x);
      const w = Math.abs(b.x - a.x);
      const h = b.y - a.y;
      const slide = easeInOut((since - 0.5) / 0.5);
      const notch = function () {
        ctx.beginPath();
        [[D - one, LANE], [neck, LANE], [D, 0], [neck, -LANE], [D - one, -LANE]].forEach(function (p) {
          const c = P(p[0], p[1]);
          ctx.lineTo(c.x, c.y);
        });
        ctx.closePath();
      };
      ctx.save();
      ctx.lineJoin = 'round';
      if (slide > 0) {
        // ふたの下の穴
        ctx.fillStyle = '#3a2a2a';
        roundRect(ctx, x + s * 0.06, a.y + s * 0.05, w - s * 0.12, h - s * 0.1, s * 0.12);
        ctx.fill();
      }
      ctx.translate(0, slide * s * 0.42);
      pics.lid(ctx, x, a.y, w, h, s, notch, since > 0);
      ctx.strokeStyle = '#4d5262';
      // 頭の目
      ctx.lineWidth = Math.max(1.5, s * 0.035);
      [-1, 1].forEach(function (d) {
        const c = P(D - 0.62 * one, d * LANE * 0.45);
        ctx.beginPath();
        ctx.arc(c.x, c.y, s * 0.045, 0, TAU);
        ctx.stroke();
      });
      if (since < 0 && !state.pile) {
        // めざす所の合図
        ctx.globalAlpha = 0.35 + 0.35 * Math.sin(now * 4);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(3, s * 0.07);
        notch();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 集めたまきを置く所。k: 何束めか
    function woodPlace(k) { return P(-0.75 + k * 0.62, -1.12); }

    // 集めたまき。はまったあとは、穴から飛び出して、手前の列に加わる
    function drawWoods(since) {
      const r = view.s * 0.13;
      for (let k = 0; k <= state.qi; k++) {
        let p = woodPlace(k);
        if (k === state.qi) {
          const t = geo.clamp((since - 0.85) / 1.1, 0, 1);
          if (since < 0.85) return;
          const a = P(state.q.D - 0.2, 0);
          const e = easeInOut(t);
          p = { x: lerp(a.x, p.x, e), y: lerp(a.y, p.y, e) - Math.sin(t * Math.PI) * view.s * 1.5 };
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        pics.drawWood(ctx, r);
        ctx.restore();
      }
    }

    // 光の線が作る三角。影の先 tip を中心に、棒の三角を k 倍した形（k = 1 なら、棒の三角そのもの）
    function lightTriangle(tip, k) {
      const q = state.q;
      return [P(tip, 0), P(tip - stickShade() * k, q.h * k), P(tip - stickShade() * k, 0)];
    }

    // tri: [影の先, てっぺん, 足もと]。扇の大きさは、三角の大きさによらず同じ
    function drawTriangle(tri, color, edge, fan) {
      const r = view.s * 0.5;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.beginPath();
      tri.forEach(function (p) { ctx.lineTo(p.x, p.y); });
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = edge;
      ctx.lineWidth = Math.max(2, view.s * 0.045);
      ctx.stroke();
      if (fan) {
        drawFan(ctx, tri[0], tri[1], tri[2], r, FAN_GROUND);
        drawFan(ctx, tri[1], tri[0], tri[2], r, FAN_TOP);
      }
      ctx.restore();
    }

    // はまったあと: 棒の小さい三角が、くぼみの先を中心に大きくなって、トーテムの大きい三角に重なる
    function drawSwell(since) {
      const q = state.q;
      const t = (since - SWELL_AT) / SWELL;
      if (t <= 0) return;
      ctx.save();
      ctx.globalAlpha = geo.clamp((since - SWELL_AT) / 0.25, 0, 1);
      drawTriangle(lightTriangle(q.D, lerp(1, q.D / q.s, easeInOut(t))), 'rgba(255, 205, 50, 0.38)', '#ffb703', true);
      // 棒の三角は、上の角の扇ごと、さいごまで残す（大きい三角の上の角と、ならべて見くらべられる）。地面の角は、2つの三角で同じ1つの角
      drawTriangle(lightTriangle(q.D, 1), 'rgba(255, 246, 190, 0.35)', '#b5562f', true);
      ctx.restore();
    }

    function drawQuestion() {
      const q = state.q;
      const reach = stickShade(); // 棒の影の長さ
      const s = view.s;
      const since = state.solved ? now - state.solvedAt : -1;
      const open = state.solved ? since - LID_AT : -1; // ふたが開きはじめてからの秒数
      const p = state.pile;
      const n = piled();
      const tip = n > 0 ? shade(n) : 0;
      const x = state.stickX;
      const stickTip = x + reach;
      const covered = n > 0 && x < tip; // 棒の足もとは、トーテムの影の中
      drawLid(open);
      // 影
      if (!covered) {
        groundShadow(x, stickTip, 0, 0.06, 0);
        tintShadow(x, q.h, 0.035, 0.75);
      } else if (stickTip > tip) groundShadow(x, stickTip, 0, 0.06, 0, 'rgba(45, 35, 75, 0.35)');
      if (n > 0 && open < 0.5) {
        totemShadow(0, n);
        tintShadow(0, n, 0.09, 0.75);
      }
      // 前に積んだときの、1段ぶんずつの影の先
      if (state.steps && !p) {
        state.steps.forEach(function (d, i) {
          const a = P(d, TRACE);
          seg(P(i ? state.steps[i - 1] : 0, TRACE), a, 'rgba(90, 60, 40, 0.55)', 2);
        });
        state.steps.forEach(function (d, i) {
          const a = P(d, TRACE);
          ctx.fillStyle = BLOCKS[i % BLOCKS.length].body;
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(a.x, a.y, Math.max(4, s * 0.1), 0, TAU);
          ctx.fill();
          ctx.stroke();
        });
      }
      if (!p) drawMatch();
      drawStick(x, q.h);
      if (covered) {
        // トーテムの影に入った所は暗くする
        const dark = geo.clamp((tip - x) / (reach / q.h), 0, q.h);
        const a = P(x, 0);
        const w = Math.max(9, s * 0.24) + 2;
        ctx.fillStyle = 'rgba(45, 35, 75, 0.5)';
        ctx.fillRect(a.x - w / 2, a.y - dark * s, w, dark * s);
      }
      // 1問めだけ: くぼみの先から棒の先へ来ている光の線を、棒の先の少し向こうまで見せる（その先は、目でのばす）
      if (!p && state.guided && turned() >= 1) {
        drawTriangle(lightTriangle(stickTip, 1), 'rgba(255, 246, 190, 0.4)', 'rgba(255, 246, 190, 0)', false);
        seg(P(stickTip, 0), P(x, q.h), RAY, Math.max(2.5, s * 0.06));
        seg(P(x, q.h), P(x - q.s * 0.45, q.h * 1.45), RAY, Math.max(2, s * 0.05), [3, 8]);
      }
      // トーテム（まだ積んでいないときは、点線の図）
      if (!p) drawPlan();
      else if (p.done) drawTotem(0, p.n);
      else {
        const t = (now - p.at - 0.2) / DROP_STEP;
        const k = Math.floor(t);
        const upTo = geo.clamp(k + 1, 0, p.n);
        const f = geo.clamp((t - k) / 0.55, 0, 1);
        if (upTo > 0) drawTotem(0, p.n, k < p.n ? { upTo: upTo, dropK: k, dropY: (1 - f * f) * 2.2 } : { upTo: p.n });
      }
      if (p && p.done) {
        ray(0, p.n, easeOut((now - p.at - 0.55 - p.n * DROP_STEP) / 0.5), Math.max(2.5, s * 0.06));
        if (stickTip > tip + 0.02) ray(x, q.h, 1, Math.max(2, s * 0.05));
      }
      if (p && p.done && !state.solved) {
        // 外れても、光の向きは同じ（影の先の角が、棒とトーテムで等しい）
        const k = geo.clamp((now - p.at - 1.05 - p.n * DROP_STEP) / 0.3, 0, 1);
        ctx.save();
        ctx.globalAlpha = k;
        [lightTriangle(stickTip, 1), [P(tip, 0), P(0, p.n), P(0, 0)]].forEach(function (t) { drawFan(ctx, t[0], t[1], t[2], s * 0.5, FAN_GROUND); });
        ctx.restore();
      }
      if (since > 0) drawSwell(since);
      drawWoods(open);
      if (open > 0) sparkle(P(q.D, 0.3), open, s * 1.1);
    }

    // これから積む形の、点線の図
    function drawPlan() {
      const s = view.s;
      const n = state.blocks;
      ctx.save();
      ctx.globalAlpha = 0.5;
      for (let k = 0; k < n; k++) {
        const a = P(0, k);
        ctx.save();
        ctx.translate(a.x, a.y);
        pics.drawBlock(ctx, s, k, k === n - 1, -side());
        ctx.restore();
      }
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = '#5a3d1c';
      ctx.lineWidth = Math.max(1.5, s * 0.04);
      ctx.setLineDash([5, 4]);
      const hw = levels.HALF;
      ctx.beginPath();
      [[-hw, 0], [-hw, n - levels.PEAK], [0, n], [hw, n - levels.PEAK], [hw, 0]].forEach(function (c) {
        const a = P(c[0], c[1]);
        ctx.lineTo(a.x, a.y);
      });
      ctx.stroke();
      ctx.restore();
      // 取っ手（上のはし）。数も出す
      const c = handle();
      const r = c.r;
      ctx.save();
      ctx.translate(c.x, c.y);
      art.button(ctx, r * 1.08, { edge: '#5a3212', rim: '#fff3d0', face: ['#c98a4e', '#a5682f', '#84501f'], flat: true });
      ctx.fillStyle = '#fff';
      ctx.font = '900 ' + Math.round(r * 1.15) + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), 0, r * 0.06);
      [-1, 1].forEach(function (d) {
        ctx.beginPath();
        ctx.moveTo(-5, d * (r + 5));
        ctx.lineTo(0, d * (r + 12));
        ctx.lineTo(5, d * (r + 5));
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#8a5a2b';
        ctx.stroke();
      });
      ctx.restore();
    }

    // ---- 描画: ボタン・文字 ----

    function drawAct() {
      if (state.solved) return;
      const b = button();
      const ready = !busy();
      const k = 1 + (ready && ever.height && !ever.fire ? 0.07 * Math.sin(now * 5) : 0);
      const u = b.r * 0.5;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(k, k);
      ctx.globalAlpha = ready ? 1 : 0.45;
      const again = standing();
      const y = art.button(ctx, b.r * 1.03, again ? pics.UNDO : { edge: '#7d2c14', face: ['#ffa26b', '#e4693c', '#c44d27'] });
      // 積み木の絵 [横, 下からの高さ, 傾き, 色, 頭か]。くずすときは、ばらばら
      (again ? [[-0.62, 1.12, -0.18, 1, false], [0.62, 1.2, 0.3, 2, false], [0.1, 0.12, 0.75, 0, true]]
        : [[0, 1.44, 0, 1, false], [0, 0.44, 0, 2, false], [0, -0.91, 0, 0, true]]).forEach(function (q) {
        ctx.save();
        ctx.translate(q[0] * u, y + q[1] * u);
        ctx.rotate(q[2]);
        pics.drawBlock(ctx, u, q[3], q[4]);
        ctx.restore();
      });
      ctx.restore();
      if (ready) pics.tag(ctx, view.w, b.x, b.y + b.r + 16, again ? 'くずす' : 'つむ', 15);
    }

    function drawNext() {
      if (!nextReady()) return;
      pics.playButton(ctx, button(), easeOutBack((now - state.nextAt) / 0.4) * (1 + 0.05 * Math.sin(now * 4)));
    }

    function hintText() {
      if (state.title || state.ending || night) return '';
      if (state.solved) {
        if (now - state.solvedAt < SWELL_AT + SWELL) return 'ぴったり！\nぼうの ちいさい さんかくを、おおきくすると…';
        return 'おおきく なっても、とがりかたは おなじ！\nふたが あいて、まきが でてきた！';
      }
      if (state.pile) {
        if (!state.pile.done) return '';
        return (state.lastMiss < 0 ? 'くぼみまで とどかなかった…' : 'くぼみを とおりすぎた…') + '\nくずして、つみなおそう';
      }
      if (turned() < 1) return state.qi === 0 ? 'ひが しずんでいくよ\nよるに なるまえに、まきを あつめよう！' : 'ひが もっと しずんだ！ かげが のびるよ';
      // 「のばして」「むすんで」とは言わない（1問めは光の線が見えているので、線を引っぱれると思わせる）
      if (state.tries) return 'くぼみから ぼうの さきへ まっすぐ すすむと\nトーテムの どこに あたるかな？';
      if (state.guided) return 'ぼうの かげは とどくけど、ほそくて はまらない\nトーテムの かげを はめよう！ なんだん つむ？';
      return 'トーテムの かげの さきを、しろい くぼみに はめよう\nなんだん つめば いい？';
    }

    function drawDemo() {
      const d = state.demo;
      if (!d) return;
      const t = (now - d.at) / d.len;
      const fade = geo.clamp(t < 0.1 ? t / 0.1 : t > 0.85 ? (1 - t) / 0.15 : 1, 0, 1);
      const go = Math.sin(easeInOut((t - 0.15) / 0.7) * Math.PI); // 行って、もどる
      const press = Math.sin(geo.clamp((t - 0.35) / 0.3, 0, 1) * Math.PI);
      let p;
      if (d.kind === 'height') p = P(-0.78, state.blocks - 0.1 + go * (state.blocks < state.level.max / 2 ? 1.5 : -1.5));
      else {
        const b = button();
        p = { x: b.x + 4, y: b.y + 18 - press * 14 };
      }
      ctx.save();
      ctx.globalAlpha = fade * 0.95;
      ctx.translate(p.x, p.y);
      drawHand(ctx, geo.clamp(view.s, 44, 62));
      ctx.restore();
    }

    // ---- 描画: 題名とさいごの場面 ----

    // 題名の景色: 夕日の長い影。どれも、高さと影の比が同じ
    const SHOW_R = 1.3;

    function drawTitle() {
      const since = now - state.titleAt;
      drawLand();
      [[-4.2, 3], [1.6, 2]].forEach(function (t) { groundShadow(t[0] - levels.HALF, t[0] + t[1] * SHOW_R, 0, 0.16, levels.PEAK * SHOW_R); });
      const kidX = 5;
      groundShadow(kidX - 0.15, kidX + SHOW_R, -0.1, 0.1, 0.3);
      drawTotem(-4.2, 3);
      drawTotem(1.6, 2);
      ctx.save();
      const k0 = P(kidX, -0.1);
      ctx.translate(k0.x, k0.y);
      pics.drawKid(ctx, view.s, '#4aa3d8', now * 2);
      ctx.restore();
      // 作品名と題名。漢字にはふりがなを付ける。縦の画面では2行
      const w = view.w, h = view.h, tall = w < h, cx = w / 2;
      const chars = [['夕', 'ゆう'], ['日', 'ひ'], ['の', ''], ['ト', ''], ['ー', ''], ['テ', ''], ['ム', '']];
      const rows = tall ? [chars.slice(0, 3), chars.slice(3)] : [chars];
      const F = tall ? Math.min(w * 0.17, h * 0.115) : Math.min(w * 0.082, h * 0.135), ty = h * (tall ? 0.17 : 0.235);
      const small = function (text, x, y, size) { // 作品名とふりがな
        ctx.font = '900 ' + Math.round(size) + 'px ' + MINCHO;
        ctx.strokeStyle = '#6a2447';
        ctx.lineWidth = size * 0.26;
        ctx.strokeText(text, x, y);
        ctx.fillStyle = '#fff1d0';
        ctx.fillText(text, x, y);
      };
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      small(Euclid.workName, cx, ty - F * 1.2, F * 0.3);
      art.titleRows(ctx, rows, F, 1.05, { kana: 0.88 }).forEach(function (row, r) {
        row.forEach(function (c) {
          const x = cx + c.x, y = ty + r * F * 1.12 + Math.sin(now * 1.6 + c.i * 0.5 + r) * F * 0.03;
          ctx.save();
          ctx.translate(x, y);
          art.letter(ctx, c.ch, c.F, { dark: '#5b1c44', mid: '#cf4a5c' });
          ctx.restore();
          if (c.ruby) small(c.ruby, x, y - F * 0.7, F * 0.25);
        });
      });
      ctx.restore();
      const k = easeOutBack((since - 0.3) / 0.4) * (1 + 0.06 * Math.sin(now * 4));
      const b = titleButton();
      pics.playButton(ctx, b, k);
      art.starTotal(ctx, cx, b.y - b.r - 30, run, 17);
    }

    // さいご: 夜のまつり。トーテムの火のまわりで、みんながおどる。
    // 火は近くの光なので、影の長さは立つ場所で変わる（太陽とのちがいを、動かして見くらべられる）
    function drawEnding() {
      const t = now - state.endingAt;
      drawLand();
      const fire = P(0, FIRE);
      // 火のまわりの明かりの、ゆらぎ（遠くまでの明かりは、景色の絵に入っている）
      const glow = view.s * (2.6 + 0.12 * Math.sin(now * 9));
      art.disc(ctx, fire.x, fire.y - view.s * 0.4, glow, art.rad(ctx, fire.x, fire.y - view.s * 0.4, 0, glow, ['rgba(255, 214, 120, 0.55)', 'rgba(255, 170, 70, 0.2)', 'rgba(255, 150, 60, 0)']));
      state.kids.forEach(function (k) {
        const d = k.x < 0 ? -1 : 1;
        groundShadow(k.x - d * 0.12, k.x + d * levels.fireShadow(k.h, Math.abs(k.x), FIRE), 0, 0.11, 0.3, 'rgba(15, 8, 40, 0.6)');
      });
      drawTotem(0, 3, { lit: easeOutBack((t - 0.2) / 0.6) });
      state.kids.forEach(function (k, i) {
        const held = state.drag && state.drag.kid === k;
        const p = P(k.x, 0);
        ctx.save();
        ctx.translate(p.x, p.y);
        pics.drawFriend(ctx, view.s * k.h, k.i, held ? 0 : now * 5 + i * 1.7);
        ctx.restore();
      });
      const W = Math.min(view.w * 0.9, 560);
      const k = easeOutBack((t - 0.8) / 0.5);
      if (k > 0) {
        ctx.save();
        ctx.translate(view.w / 2, view.h * 0.12);
        ctx.scale(k, k);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        const F = W * 0.085, big = Array.from('まつりの はじまり！').map(function (ch) { return ch === ' ' ? null : [ch, '']; });
        art.titleRows(ctx, [big], F, 0.98, { gap: 0.49 })[0].forEach(function (c) {
          ctx.save();
          ctx.translate(c.x, Math.sin(now * 2 + c.i * 0.6) * F * 0.05);
          art.letter(ctx, c.ch, c.F, { dark: '#5b1c44', mid: '#e0562c' });
          ctx.restore();
        });
        ctx.font = '800 ' + Math.round(W * 0.038) + 'px ' + FONT;
        ctx.strokeStyle = 'rgba(40, 14, 50, 0.85)';
        ctx.lineWidth = W * 0.012;
        const ask = Euclid.lang.say('みんなを うごかすと、かげは どうなる？');
        ctx.strokeText(ask, 0, W * 0.1);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(ask, 0, W * 0.1);
        ctx.restore();
      }
      if (t > 2.5 && !ever.kid && !state.drag) {
        const a = state.kids[4];
        const go = Math.sin(((now * 0.45) % 1) * Math.PI);
        const p = P(a.x + 0.1 + go * 1.2, 0.5);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = 0.9;
        drawHand(ctx, geo.clamp(view.s, 40, 56));
        ctx.restore();
      }
      if (t > 3) {
        const b = titleButton();
        pics.playButton(ctx, b, easeOutBack((t - 3) / 0.4) * (1 + 0.05 * Math.sin(now * 4)));
        art.starTotal(ctx, view.w / 2, b.y - b.r - 30, run, 17);
      }
    }

    function draw() {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      if (state.title) {
        drawTitle();
        return;
      }
      if (state.ending) {
        drawEnding();
        return;
      }
      drawLand();
      drawBeams();
      drawQuestion();
      drawAct();
      drawNext();
      pics.hint(ctx, view.w, view.h, hintText());
      pics.marks(ctx, view.w, state.marks, state.qi, state.face, FACES);
      drawDemo();
      Euclid.faceBanner.draw(ctx, view.w, view.h, 0, FACES, now - state.faceAt);
    }

    function frame(ts) {
      now = ts / 1000;
      tick();
      if (!night) draw();
      rafId = root.requestAnimationFrame(frame);
    }

    function prevent(e) { e.preventDefault(); }

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('lostpointercapture', onLostCapture);
    root.addEventListener('blur', onHidden);
    canvas.addEventListener('contextmenu', prevent);
    canvas.addEventListener('selectstart', prevent);
    root.addEventListener('resize', layout);

    showTitle();
    rafId = root.requestAnimationFrame(frame);

    return {
      destroy: function () {
        if (night) night.destroy();
        root.cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onCancel);
        canvas.removeEventListener('lostpointercapture', onLostCapture);
        root.removeEventListener('blur', onHidden);
        canvas.removeEventListener('contextmenu', prevent);
        canvas.removeEventListener('selectstart', prevent);
        root.removeEventListener('resize', layout);
      },
      // 動作確認用の窓。遊びのロジックからは使わない
      debug: {
        state: state,
        view: view,
        P: P,
        button: button,
        handle: handle,
        titleButton: titleButton,
        nextReady: nextReady,
        busy: busy,
        shade: shade,
        piled: piled,
        turned: turned,
        stickShade: stickShade,
        hintText: hintText,
        now: function () { return now; },
        run: run,
        night: function () { return night && night.debug; },
      },
    };
  }

  // 夜の面と、島の地図・タイトル画面・エンディングの絵に使う
  Euclid.games = Euclid.games || {};
  Euclid.games.shadow = { create: create, drawBlock: pics.drawBlock, drawFlame: pics.drawFlame, drawKid: pics.drawKid, drawHand: drawHand, drawFriend: pics.drawFriend, drawFan: drawFan, FAN_TOP: FAN_TOP, FAN_GROUND: FAN_GROUND };
})(typeof self !== 'undefined' ? self : this);
