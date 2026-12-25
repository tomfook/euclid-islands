// 「宝の地図」の面3「海ぞくと きょうそう」。js/treasure-map.js が、面2のあとに呼び出す。
//   地図なしで、海ぞくとかわりばんこに掘る。先に宝を2つ取ったほうが勝ち。負けたら、0対0からもう1回
//
// 2026-12-20 にいちど取りやめ、「海ぞくとのバトルがなくなって残念」という子どもの声で、2026-12-22 に復活した。
// 前は面1（ひとりで5回まで掘る面）で輪の意味を知ってから来ていたので、そのはじめにあった「宝が見える島」を、この面のはじめに移した。
//
// 学びの芯（画面には出さない）: 円は1点から等距離の点の集まり。
//
// 遊びの流れ:
//   0. 宝箱が見えている島で、すきな所を2回掘る。輪は、2回とも宝箱の所で止まる。宝箱が砂にもぐり、べつの島で本番が始まる。負けてやり直すときは、出さない
//      （輪がなぜそこで止まるのかを、目で見て分かるように。本番だけだと、わかりにくかった。作者の判断、2026-12-18）
//   1. 海ぞくと、かわりばんこに掘る。島をおさえて場所をねらい、はなすと掘る（タップでもよい）
//   2. はずれると、穴から輪が広がり、宝までの遠さで止まる。宝は、輪の上のどこかにある
//   3. 2本めの輪とまじわる場所が、つぎに掘る場所になる（山場: 輪が2本で、2か所までしぼれる）
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 輪は、本当に宝までの遠さで止める。どの輪も宝を通るのは、宝の所で止まったから。見つけたあと、どの穴からも宝まで線をのばして、それを見せる
//     （合わない輪は宝を通らないことは、自分で輪を引く面2で見ている）
//   - 輪が止まるとき、宝に当たった所だけを光らせない（場所が分かってしまう）。輪のどこも同じに光らせる。宝箱を光らせてよいのは、宝が見える島だけ
//   - 宝が見える島では、べつの所を2回掘らせる。輪の大きさは、掘った所でかわる（輪はいつも同じ大きさ、と読まれないように）。
//     前の穴のそばや、輪が前と同じくらいの大きさになる所は掘らせず、前の穴をゆらす（levels.tryRefusal）
//   - 宝箱がもぐったあとは、島も宝の場所も新しくする（見えていた場所を掘れば当たる、とならないように）
//   - 宝は、掘った場所ではなく、本当にうまっていた場所に出す（近くを掘れば当たりにするので、少しずれることがある）
//   - 海ぞくは、宝の場所を見ない。子どもと同じ、輪だけを手がかりに掘る（js/treasure-dig-levels.js の pirateSpot）
//   - 輪は海の上にもかく。うすくするだけで、消さない（輪が島の形に切れるものに見えないように）
//
// 状態はすべて「歩」の座標で持ち、画面への変換は view だけが行う。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const geo = Euclid.geo;
  const levels = Euclid.treasureDigLevels;
  const art = Euclid.games.treasureMap.art; // 絵は「宝の地図」のものを使う
  const easeOutBack = art.easeOutBack;
  const easeOut = art.easeOut;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const TINT = ['#f08a00', '#7b3fb5']; // たんけん家（子ども）と海ぞくの色
  const SPEED = 6.5; // 輪が広がる速さ（1秒に何歩）
  const FLY = 0.5; // スコップが飛んで、掘るまで（秒）
  const THINK = 1.1; // 海ぞくが考える時間
  const AFTER_WAVE = 0.7; // 輪が止まってから、つぎの番まで
  const AFTER_TRY = 1.9; // 宝が見える島で、輪が宝箱に届いてから、つぎへ進むまで
  const HOP = 1.4; // 輪が届いた宝箱が、はねて光る時間
  const HIDE = 2.4; // 宝箱が砂にもぐって、べつの島へ変わるまで
  const VEIL = 0.5; // 島が変わるときの、海の色のまく
  const BUTTON_AFTER = 1.5; // 見つけてから、つぎへのボタンが出るまで
  const IDLE_BEFORE_DEMO = 3; // はじめの番で、これだけ何もしなければ、おてほんを出す（秒）
  const DEMO_LEN = 2.6;
  const AIM_MOVE = 10; // 指がこれだけ動いたら、ねらっている指とみなす（px）

  // ---- 絵（原点を足もとに置いて描く。u・r は大きさの基準） ----

  // スコップ。先が原点
  function drawShovel(ctx, u) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = u * 0.12;
    ctx.beginPath();
    ctx.moveTo(0, -u * 0.45);
    ctx.lineTo(0, -u * 1.2);
    ctx.moveTo(-u * 0.16, -u * 1.22);
    ctx.lineTo(u * 0.16, -u * 1.22);
    ctx.stroke();
    ctx.fillStyle = '#c3ccd6';
    ctx.strokeStyle = '#6b7684';
    ctx.lineWidth = u * 0.05;
    ctx.beginPath();
    ctx.moveTo(-u * 0.22, -u * 0.55);
    ctx.lineTo(u * 0.22, -u * 0.55);
    ctx.quadraticCurveTo(u * 0.24, -u * 0.15, 0, 0);
    ctx.quadraticCurveTo(-u * 0.24, -u * 0.15, -u * 0.22, -u * 0.55);
    ctx.fill();
    ctx.stroke();
  }

  // 顔。who 0: たんけん家（子ども）、1: 海ぞく。mood: '' / 'joy' / 'sad'
  function drawFace(ctx, r, who, mood) {
    const eye = -r * 0.05;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#4a2f1c';
    ctx.lineWidth = r * 0.08;
    ctx.fillStyle = '#ffd9b0';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, TAU);
    ctx.fill();
    ctx.stroke();
    if (who === 1) {
      // ひげ
      ctx.fillStyle = '#5b3a24';
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.76, 0.25, Math.PI - 0.25);
      ctx.quadraticCurveTo(0, r * 0.35, r * 0.72, r * 0.28);
      ctx.fill();
    }
    ctx.fillStyle = '#2a211a';
    if (mood === 'sad') {
      [-1, 1].forEach(function (side) {
        ctx.beginPath();
        ctx.moveTo(side * r * 0.16, eye);
        ctx.lineTo(side * r * 0.4, eye + r * 0.08);
        ctx.stroke();
      });
    } else {
      ctx.beginPath();
      ctx.arc(-r * 0.28, eye, r * 0.09, 0, TAU);
      ctx.fill();
      if (who === 0) {
        ctx.beginPath();
        ctx.arc(r * 0.28, eye, r * 0.09, 0, TAU);
        ctx.fill();
      }
    }
    if (who === 1) {
      // 眼帯
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.ellipse(r * 0.28, eye, r * 0.2, r * 0.17, 0, 0, TAU);
      ctx.fill();
      ctx.lineWidth = r * 0.06;
      ctx.strokeStyle = '#222';
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.4);
      ctx.lineTo(r * 0.7, r * 0.05);
      ctx.stroke();
    }
    ctx.strokeStyle = who === 1 ? '#fff' : '#4a2f1c';
    ctx.lineWidth = r * 0.08;
    ctx.beginPath();
    if (mood === 'sad') ctx.arc(0, r * 0.55, r * 0.2, Math.PI * 1.15, Math.PI * 1.85);
    else ctx.arc(0, r * 0.22, r * (mood === 'joy' ? 0.3 : 0.2), Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.strokeStyle = '#2a211a';
    ctx.lineWidth = r * 0.07;
    if (who === 1) {
      // 海ぞくの帽子
      ctx.fillStyle = '#2b2b38';
      ctx.beginPath();
      ctx.moveTo(-r * 1.1, -r * 0.35);
      ctx.quadraticCurveTo(-r * 0.7, -r * 1.35, 0, -r * 1.2);
      ctx.quadraticCurveTo(r * 0.7, -r * 1.35, r * 1.1, -r * 0.35);
      ctx.quadraticCurveTo(0, -r * 0.7, -r * 1.1, -r * 0.35);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, -r * 0.88, r * 0.15, 0, TAU);
      ctx.fill();
      ctx.fillRect(-r * 0.08, -r * 0.8, r * 0.16, r * 0.13);
      return;
    }
    // たんけん帽
    ctx.fillStyle = '#6fa35a';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.45, r * 1.1, r * 0.24, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.5);
    ctx.quadraticCurveTo(-r * 0.5, -r * 1.2, 0, -r * 1.18);
    ctx.quadraticCurveTo(r * 0.5, -r * 1.2, r * 0.55, -r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = r * 0.14;
    ctx.beginPath();
    ctx.moveTo(-r * 0.53, -r * 0.6);
    ctx.lineTo(r * 0.53, -r * 0.6);
    ctx.stroke();
  }

  // options:
  //   random, faceIndex（何番めの面か。0 から）, faces（面の数）
  //   onWin(star): 子どもが2つめの宝を取った瞬間。star: 海ぞくに1回も負けずに勝ったか / onEnd(): 面が終わって、つぎへのボタンが押されたとき（呼ぶ側が destroy する）
  function create(canvas, options) {
    const random = options.random;
    const ctx = canvas.getContext('2d');
    const isle = Euclid.isle.create();
    const view = { w: 1, h: 1, dpr: 1, wide: false, panel: 0, bar: 0, scale: 1, cx: 0, cy: 0, icon: 40 };
    const state = {};
    let now = root.performance.now() / 1000;
    const faceAt = now; // 面が始まった時刻（「いま何面か」のふだを出す）
    let touches = []; // 触れている指 { id, start, at, aiming（自分の番に置いたか）, moved（動かしてねらっているか） }。古い順
    let rafId = 0;
    let everDug = false; // 掘り方を、この子がもう知っているか

    // ---- 島と番 ----

    let lost = false; // 海ぞくに負けて、やり直したか

    // 0対0から始める
    function startMatch() {
      state.score = [0, 0]; // 子どもと海ぞくが取った宝の数
      state.round = 0;
      startIsland();
    }

    function startIsland() {
      const island = state.trying ? levels.buildTry(random) : levels.build(random);
      state.treasure = island.treasure;
      state.land = island.land;
      state.shorePhase = island.phase;
      state.digs = []; // { p, r, who, at } 掘って、はずれた穴と輪
      state.turn = state.trying ? 0 : state.round % 2; // 先に掘る番は、島ごとに入れかわる
      state.winner = -1;
      state.aim = null; // おさえている指の場所（画面の座標）
      state.demo = null;
      state.refusedAt = null; // 見えている宝箱のそばを、掘ろうとした時刻
      state.holeRefusedAt = null; // 宝が見える島で、前の穴と同じような所を、掘ろうとした時刻
      setPhase('ready');
      layout();
    }

    // ready: 島が出た → aim: だれかの番 → fly: スコップが飛ぶ → wave: 輪が広がる → aim …
    // found: 宝が出た / hide: 宝が見える島で、宝箱が砂にもぐる
    function setPhase(phase) {
      state.phase = phase;
      state.at = now;
    }

    function over() { return state.phase === 'found'; }
    function myTurn() { return state.phase === 'aim' && state.turn === 0; }
    function matchOver() { return Math.max(state.score[0], state.score[1]) >= levels.WINS; }
    // 面が終わったか（子どもの勝ち）
    function cleared() { return state.score[0] >= levels.WINS; }
    // 負けて、もう1回やり直すところか
    function again() { return matchOver() && !cleared(); }

    function digAt(p) {
      state.spot = p;
      state.aim = null;
      state.demo = null;
      if (state.turn === 0) everDug = true;
      setPhase('fly');
    }

    // ためしに掘るのが終わり。べつの島で、本番を始める
    function endTry() {
      state.trying = false;
      state.unveilAt = now;
      startIsland();
    }

    function landDig() {
      const r = geo.dist(state.spot, state.treasure);
      if (r < levels.HIT) { // 宝が見える島では、宝のそばを掘らせないので、ここには来ない
        state.winner = state.turn;
        state.score[state.turn] += 1;
        setPhase('found');
        if (cleared()) options.onWin(!lost);
        else if (matchOver()) lost = true;
        return;
      }
      state.digs.push({ p: state.spot, r: r, who: state.turn, at: now });
      setPhase('wave');
    }

    function endWave() {
      if (state.trying) {
        setPhase(state.digs.length >= levels.TRY_DIGS ? 'hide' : 'aim');
        return;
      }
      state.turn = 1 - state.turn;
      setPhase('aim');
    }

    function next() {
      if (cleared()) options.onEnd();
      else if (matchOver()) startMatch();
      else {
        state.round += 1;
        startIsland();
      }
    }

    function tick() {
      const t = now - state.at;
      if (state.phase === 'ready' && t > 0.8) setPhase('aim');
      else if (state.phase === 'aim' && state.turn === 1 && t > THINK) digAt(levels.pirateSpot(state.digs, state.land, random));
      else if (state.phase === 'fly' && t > FLY) landDig();
      else if (state.phase === 'wave' && t > state.digs[state.digs.length - 1].r / SPEED + (state.trying ? AFTER_TRY : AFTER_WAVE)) endWave();
      else if (state.phase === 'hide' && t > HIDE) endTry();
      // おてほん: 掘り方をまだ知らないときだけ
      if (state.demo && now - state.demo.at > DEMO_LEN) {
        state.demo = null;
        state.at = now;
      }
      if (myTurn() && !everDug && !state.demo && !state.aim && now - state.at > IDLE_BEFORE_DEMO) startDemo();
    }

    // 島のどこかをたたく手。宝の近くは選ばない（答えを教えないため）
    function startDemo() {
      for (let i = 0; i < 60; i++) {
        const p = levels.randomSpot(state.land, random);
        if (Math.hypot(p.x, p.y) > levels.RADIUS * 0.6 || geo.dist(p, state.treasure) < 2) continue;
        state.demo = { p: p, at: now };
        return;
      }
    }

    // ---- 画面の座標 ----

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      // 顔とことばの置き場: 横長の画面では島の左、縦長の画面では島の上
      view.wide = view.w >= view.h * 1.2;
      view.panel = view.wide ? geo.clamp(view.w * 0.26, 200, 340) : 0;
      view.bar = view.wide ? 0 : geo.clamp(view.h * 0.19, 110, 220);
      view.scale = Math.min(view.w - view.panel, view.h - view.bar) / (2 * (levels.RADIUS * 1.06 + 0.5));
      view.cx = view.panel + (view.w - view.panel) / 2;
      view.cy = view.bar + (view.h - view.bar) / 2;
      view.icon = geo.clamp(view.scale * 0.95, 28, 78);
    }

    function toScreen(p) { return { x: view.cx + p.x * view.scale, y: view.cy + p.y * view.scale }; }
    function toWorld(s) { return { x: (s.x - view.cx) / view.scale, y: (s.y - view.cy) / view.scale }; }

    // 顔の場所。縦長の画面では、左上の「ちず」ボタン（高さ 42px まで）の下に置く
    function seat(who) {
      if (view.wide) {
        const r = Math.min(view.panel * 0.15, 48);
        return { x: view.panel * (who ? 0.74 : 0.28), y: view.h * 0.56, r: r };
      }
      const r = geo.clamp(view.bar * 0.2, 22, 42);
      return { x: who ? view.w - r * 1.8 : r * 1.8, y: 48 + r * 1.65, r: r };
    }

    // つぎへのボタン。宝と反対の側に出す（宝をかくさない）
    function nextButton() {
      return { x: view.cx, y: view.cy + (state.treasure.y > 0 ? -1 : 1) * view.scale * 4, r: geo.clamp(view.h * 0.05, 30, 46) };
    }

    // ---- 入力（Pointer Events だけ。指もマウスも同じ道を通る） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    // 途中で取り上げられた操作は、なかったことにする
    function abandon() {
      state.aim = null;
      touches = [];
    }

    // ねらいを見せる指: 動かしてねらっている指。なければ、いちばん新しい指（置きっぱなしの手のひらより、あとから置いた指）
    function leader() {
      const aiming = touches.filter(function (t) { return t.aiming; });
      return aiming.find(function (t) { return t.moved; }) || aiming[aiming.length - 1] || null;
    }

    function showAim() {
      const t = leader();
      state.aim = t && t.at;
    }

    function touchOf(e) { return touches.find(function (t) { return t.id === e.pointerId; }); }

    function lift(touch) { touches = touches.filter(function (t) { return t !== touch; }); }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成イベントでは失敗してよい */ }
      const sp = eventPoint(e);
      lift(touchOf(e));
      touches.push({ id: e.pointerId, start: sp, at: sp, aiming: myTurn(), moved: false });
      if (myTurn()) state.demo = null;
      showAim();
    }

    function onMove(e) {
      const touch = touchOf(e);
      if (!touch) return;
      e.preventDefault();
      touch.at = eventPoint(e);
      if (touch.aiming && !touch.moved && geo.dist(touch.start, touch.at) > AIM_MOVE) {
        const first = leader();
        touch.moved = !first.moved; // 先に動かしてねらっている指があれば、ゆずらない
      }
      showAim();
    }

    // 掘るのは、ねらっている指をはなした所。どの指も動いていなければ、先にはなした指の所（手のひらは、置いたままのことが多い）
    function onUp(e) {
      const touch = touchOf(e);
      if (!touch) return;
      e.preventDefault();
      const sp = eventPoint(e);
      const first = leader();
      lift(touch);
      showAim();
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* すでに外れている */ }
      if (over()) {
        const b = nextButton();
        if (now - state.at > BUTTON_AFTER + 0.1 && geo.dist(sp, b) <= b.r + 14) next();
        return;
      }
      if (!touch.aiming || !myTurn() || (first.moved && first !== touch)) return;
      abandon(); // のこった指（手のひら）では、掘らない
      const p = toWorld(sp);
      if (!state.land(p)) return;
      const refusal = state.trying ? levels.tryRefusal(state.digs, state.treasure, p) : null;
      if (refusal === 'chest') state.refusedAt = now;
      else if (refusal === 'hole') state.holeRefusedAt = now;
      else digAt(p);
    }

    function onCancel(e) {
      lift(touchOf(e));
      showAim();
    }

    function onHidden() { abandon(); }

    // ---- 描画 ----

    function at(p, f) {
      const s = toScreen(p);
      ctx.save();
      ctx.translate(s.x, s.y);
      f();
      ctx.restore();
    }

    function islandPath(grow) {
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * TAU;
        const s = toScreen(levels.polar({ x: 0, y: 0 }, a, levels.shoreRadius(a, state.shorePhase) + grow));
        if (i === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      }
      ctx.closePath();
    }

    function drawIsland() {
      const c = toScreen({ x: 0, y: 0 });
      isle.draw(ctx, view, { x: c.x, y: c.y, u: view.scale, r: function (a) { return levels.shoreRadius(a, state.shorePhase) * view.scale; } }, now);
    }

    function strokeCircle(p, r, color, width, alpha) {
      const s = toScreen(p);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r * view.scale, 0, TAU);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = width + 3;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.restore();
    }

    // いま見えている輪の大きさ。広がりきれば、宝までの遠さ
    function ringRadius(d) { return Math.min(d.r, (now - d.at) * SPEED); }

    function drawRings() {
      state.digs.forEach(function (d) { strokeCircle(d.p, ringRadius(d), TINT[d.who], 3, 0.28); });
      ctx.save();
      islandPath(0);
      ctx.clip();
      state.digs.forEach(function (d) {
        const r = ringRadius(d);
        const stopped = sinceStop(d);
        if (stopped < 0) {
          for (let k = 1; k < 4; k++) if (r - k * 0.35 > 0) strokeCircle(d.p, r - k * 0.35, TINT[d.who], 2, 0.3 / k);
        } else if (stopped < 0.6) {
          const k = 1 - stopped / 0.6;
          strokeCircle(d.p, d.r, '#ffe36b', 6 + 14 * k, 0.8 * k);
        }
        strokeCircle(d.p, r, TINT[d.who], 4.5, 1);
      });
      ctx.restore();
    }

    // 掘れない所を押したときの、横のゆれ
    function refusedShake(since) {
      const t = since === null ? 1 : now - since;
      return t < 0.5 ? Math.sin(t * 40) * 6 : 0;
    }

    function drawHoles() {
      const shake = refusedShake(state.holeRefusedAt);
      state.digs.forEach(function (d) {
        at(d.p, function () {
          ctx.translate(shake, 0);
          art.drawHole(ctx, view.icon * 0.9);
          ctx.fillStyle = TINT[d.who];
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, TAU);
          ctx.fill();
        });
      });
    }

    // 輪が止まってからの時間（まだ広がっていれば負）
    function sinceStop(d) { return now - d.at - d.r / SPEED; }

    // たねあかし: どの穴からも、宝まで線をのばす（輪は、宝の遠さで止まっていた）。宝が見える島では、輪が止まるたびにのばす
    function drawReveal() {
      if (!over() && !state.trying) return;
      const b = toScreen(state.treasure);
      state.digs.forEach(function (d) {
        const t = state.trying ? sinceStop(d) : now - state.at - 0.5;
        if (t < 0) return;
        const k = easeOut(t / 0.6);
        const a = toScreen(d.p);
        ctx.save();
        ctx.strokeStyle = TINT[d.who];
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.setLineDash([2, 10]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k);
        ctx.stroke();
        ctx.restore();
      });
    }

    // 宝が見える島の宝箱。輪が届くと、はねて光る。さいごは砂にもぐる
    function drawSeenTreasure() {
      const u = view.icon * 1.25;
      const foot = u * 0.42; // 輪が宝箱のまんなかを通って見えるように、足もとを下げる
      const last = state.digs.length ? sinceStop(state.digs[state.digs.length - 1]) : -1;
      const glow = last >= 0 && last < HOP ? 1 - last / HOP : 0;
      const hop = Math.abs(Math.sin(last * 9)) * glow;
      const sink = state.phase === 'hide' ? geo.clamp((now - state.at - 0.6) / 1.1, 0, 1) : 0;
      const shake = refusedShake(state.refusedAt);
      at(state.treasure, function () {
        if (glow > 0) {
          ctx.fillStyle = 'rgba(255,221,87,' + 0.75 * glow + ')';
          ctx.beginPath();
          ctx.arc(0, 0, u * (0.9 + 0.5 * glow), 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(110,75,30,0.3)';
        ctx.beginPath();
        ctx.ellipse(0, foot, u * 0.6, u * 0.16, 0, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.rect(-u * 2, -u * 4, u * 4, u * 4 + foot);
        ctx.clip(); // 砂より下は見えない
        ctx.translate(shake, foot + sink * u * 1.15 - hop * u * 0.45);
        art.drawChest(ctx, u);
      });
    }

    // 宝が見える島から本番の島へ変わるあいだの、海の色のまく
    function drawVeil() {
      let k = 0;
      if (state.phase === 'hide') k = (now - state.at - (HIDE - VEIL)) / VEIL;
      else if (state.unveilAt !== null) k = 1 - (now - state.unveilAt) / VEIL;
      if (k <= 0) return;
      ctx.fillStyle = 'rgba(58,160,214,' + Math.min(1, k) + ')';
      ctx.fillRect(0, 0, view.w, view.h);
    }

    function drawTreasure() {
      if (state.trying) {
        drawSeenTreasure();
        return;
      }
      if (!over()) return;
      const u = view.icon;
      const k = easeOutBack((now - state.at) / 0.5);
      at(state.treasure, function () {
        ctx.fillStyle = 'rgba(255,221,87,0.55)';
        ctx.beginPath();
        ctx.arc(0, -u * 0.4, u * 1.1 * k, 0, TAU);
        ctx.fill();
        art.drawHole(ctx, u * 1.1);
        ctx.translate(0, -u * 0.1 * k);
        ctx.scale(Math.max(1.25 * k, 0.01), Math.max(1.25 * k, 0.01));
        art.drawChest(ctx, u);
        ctx.fillStyle = '#fff3a8';
        for (let i = 0; i < 6; i++) {
          const a = now * 0.9 + (i * TAU) / 6;
          ctx.save();
          ctx.translate(Math.cos(a) * u * 0.85, -u * 0.4 + Math.sin(a) * u * 0.65);
          art.drawStar(ctx, u * 0.12);
          ctx.restore();
        }
      });
    }

    // ねらっているスコップと、飛んでいくスコップ
    function drawDigging() {
      const u = view.icon * 1.15;
      if (state.aim && state.land(toWorld(state.aim))) {
        at(toWorld(state.aim), function () {
          ctx.translate(0, -view.icon * 0.15 + Math.sin(now * 10) * 3);
          drawShovel(ctx, u);
        });
      }
      if (state.phase === 'fly') {
        const s = seat(state.turn);
        const e = toScreen(state.spot);
        const k = art.easeInOut((now - state.at) / (FLY * 0.8));
        ctx.save();
        ctx.translate(s.x + (e.x - s.x) * k, s.y + (e.y - s.y) * k - Math.sin(k * Math.PI) * 60);
        ctx.rotate((1 - k) * (state.turn ? -5 : 5));
        drawShovel(ctx, u);
        ctx.restore();
      }
    }

    function drawDemo() {
      if (!state.demo) return;
      const t = now - state.demo.at;
      const fade = geo.clamp(Math.min(1, t / 0.25, (DEMO_LEN - t) / 0.4), 0, 1);
      const come = 1 - easeOut(t / 0.55);
      const dip = t > 0.55 && (t - 0.55) % 0.9 < 0.18 ? 5 : 0; // とん、とん、と押す
      at(state.demo.p, function () {
        ctx.globalAlpha = fade;
        ctx.save();
        ctx.translate(0, -view.icon * 0.1);
        ctx.globalAlpha = fade * 0.7;
        drawShovel(ctx, view.icon);
        ctx.restore();
        ctx.translate(come * 46, come * 60 + dip);
        art.drawHand(ctx, geo.clamp(view.icon * 0.95, 44, 70));
      });
    }

    function drawSeat(who) {
      const s = seat(who);
      const mine = !over() && state.turn === who;
      const joy = state.phase === 'found' && state.winner === who;
      const mood = joy ? 'joy' : over() ? 'sad' : '';
      const k = mine ? 1.12 + 0.04 * Math.sin(now * 6) : 0.95;
      ctx.save();
      ctx.translate(s.x, s.y - (joy ? Math.abs(Math.sin(now * 7)) * s.r * 0.2 : 0));
      ctx.scale(k, k);
      ctx.fillStyle = TINT[who];
      ctx.globalAlpha = mine || joy ? 1 : 0.45;
      ctx.beginPath();
      ctx.arc(0, -s.r * 0.1, s.r * 1.32, 0, TAU);
      ctx.fill();
      if (mine) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      drawFace(ctx, s.r, who, mood);
      ctx.restore();
      if (state.trying) return;
      // 取った宝
      for (let i = 0; i < levels.WINS; i++) {
        ctx.save();
        ctx.translate(s.x + (i - (levels.WINS - 1) / 2) * s.r * 1.1, s.y + s.r * 2.25);
        ctx.globalAlpha = i < state.score[who] ? 1 : 0.22;
        art.drawChest(ctx, s.r * 0.85);
        ctx.restore();
      }
    }

    // 宝が見える島のことば
    function tryWords() {
      const n = state.digs.length;
      if (state.phase === 'hide') return ['こんどは たからが', 'かくれるよ'];
      if (state.phase === 'wave') {
        if (sinceStop(state.digs[n - 1]) < 0) return ['わが ひろがって…'];
        return [n === 1 ? 'わは たからの' : 'また たからの', 'ところで とまった！'];
      }
      return [n === 0 ? 'どこでも いいから' : 'べつの ところも', 'ほってみよう'];
    }

    function words() {
      if (state.trying) return tryWords();
      if (state.phase === 'found') {
        return state.winner === 0 ? ['たからを', 'みつけた！'] : ['かいぞくに', 'とられた！'];
      }
      if (state.digs.length === 0 && state.turn === 0) {
        return ['かいぞくより さきに', 'たからを ほりだせ！'];
      }
      // 起きたことだけを書く。輪がなぜそこで止まるかは、宝が見える島の絵で見せてある
      if (state.phase === 'wave') return sinceStop(state.digs[state.digs.length - 1]) < 0 ? ['わが ひろがって…'] : ['わが とまった！'];
      return [state.turn === 0 ? 'きみの ばん' : 'かいぞくの ばん'];
    }

    function drawWords() {
      const size = view.wide ? Math.min(25, view.panel / 11.5) : geo.clamp(view.w / 30, 16, 27);
      const x = view.wide ? view.panel / 2 : view.w / 2;
      const y = view.wide ? view.h * 0.24 : view.bar * 0.28;
      ctx.save();
      ctx.font = '800 ' + size + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#155f8d';
      ctx.lineWidth = size * 0.3;
      ctx.fillStyle = '#fff';
      words().map(Euclid.lang.say).forEach(function (line, i) {
        ctx.strokeText(line, x, y + i * size * 1.45);
        ctx.fillText(line, x, y + i * size * 1.45);
      });
      ctx.restore();
    }

    function drawNext() {
      const t = now - state.at - BUTTON_AFTER;
      if (!over() || t < 0) return;
      const b = nextButton();
      const k = easeOutBack(t / 0.35);
      if (cleared()) {
        ctx.save();
        ctx.translate(b.x - b.r * 2.5, b.y);
        ctx.scale(k, k);
        art.drawStarSeat(ctx, b.r * 0.9, !lost);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(k, k);
      ctx.fillStyle = '#ffb703';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      if (again()) {
        // もう1回
        ctx.lineWidth = b.r * 0.16;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, b.r * 0.45, -Math.PI * 0.35, Math.PI * 1.25);
        ctx.stroke();
        ctx.rotate(-Math.PI * 0.35);
        ctx.translate(b.r * 0.45, 0);
        ctx.beginPath();
        ctx.moveTo(-b.r * 0.22, b.r * 0.04);
        ctx.lineTo(b.r * 0.22, b.r * 0.04);
        ctx.lineTo(0, -b.r * 0.28);
      } else {
        ctx.beginPath();
        ctx.moveTo(-b.r * 0.25, -b.r * 0.4);
        ctx.lineTo(b.r * 0.45, 0);
        ctx.lineTo(-b.r * 0.25, b.r * 0.4);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function draw() {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      drawIsland();
      drawRings();
      drawReveal();
      drawHoles();
      drawTreasure();
      drawVeil();
      drawSeat(0);
      if (!state.trying) drawSeat(1); // 海ぞくは、本番の島から出てくる
      drawWords();
      drawDigging();
      drawDemo();
      drawNext();
      Euclid.faceBanner.draw(ctx, view.w, view.h, options.faceIndex, options.faces, now - faceAt);
    }

    function frame(ts) {
      now = ts / 1000;
      tick();
      draw();
      rafId = root.requestAnimationFrame(frame);
    }

    function prevent(e) { e.preventDefault(); }

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('lostpointercapture', onCancel);
    root.addEventListener('blur', onHidden);
    canvas.addEventListener('contextmenu', prevent);
    canvas.addEventListener('selectstart', prevent);
    root.addEventListener('resize', layout);

    state.trying = true; // はじめは、宝が見える島でためす
    state.unveilAt = null;
    startMatch();
    rafId = root.requestAnimationFrame(frame);

    return {
      destroy: function () {
        root.cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onCancel);
        canvas.removeEventListener('lostpointercapture', onCancel);
        root.removeEventListener('blur', onHidden);
        canvas.removeEventListener('contextmenu', prevent);
        canvas.removeEventListener('selectstart', prevent);
        root.removeEventListener('resize', layout);
      },
      // 動作確認用の窓。遊びのロジックからは使わない
      debug: {
        state: state, view: view, toScreen: toScreen, nextButton: nextButton,
        myTurn: myTurn, words: words, again: again, cleared: cleared, ringRadius: ringRadius,
        seat: seat, buttonReady: function () { return over() && now - state.at > BUTTON_AFTER + 0.2; },
      },
    };
  }

  Euclid.treasureDig = { create: create };
})(typeof self !== 'undefined' ? self : this);
