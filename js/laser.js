// 「ひかりの洞窟」（はじめの名前は「レーザー」。ファイル名と ?game=laser はそのまま）
// — 島の洞窟で、ランタンの光を鏡ではね返して、的に届ける。的は面ごとに決まっていて、
//   面1は水晶の石、面2は光の花、面3は竜のたまご（絵は laser-targets.js）。
//   背景の岩壁と飾りも面ごとに変わる（laser-cave.js）。ランタン・鏡と、題名の洞窟の絵は laser-art.js。
//   コードの中では、ランタンを laser と呼ぶ。
//
// 学びの芯（画面には出さない）: 入る角度と出る角度は等しい。
//
// 遊びの流れ:
//   面1「見ながら」: 光を出したまま鏡を回す。光が鏡ではね返る場所に、入る角と出る角を、同じ大きさ・同じ色の
//     扇で見せる（回している途中も、いつも等しい）。的に光を当てて止めると、次の的が出る
//   面2「はねる先」: 鏡は動かない。レーザーから鏡までの光（点線）と、入る角の扇が見えている。
//     的をレールの上で動かして、光が来るはずの場所に置いてから撃つ。子どもが手で決めるのは、出る角そのもの。
//     鏡から的への点線と、その角の扇（白いふち）が、的といっしょに動く。「2つの扇を同じにすると当たる」に
//     気づくのが山場（1発で当てると星）。撃つと、入る角の扇がぱたんと裏返って、本物の出る光に重なる。
//     外れた光は、白いふちの扇（予想）とのずれを少しのあいだ見せてから消える（跡が残ると、そこへ的を置くだけになる）
//   面3「1発で」: 的は動かない。レーザーから鏡までの光（点線）と、入る角の扇だけが見えている。
//     鏡を回して向きを決め、「出る角も同じはず」と予想して撃つ（1発で当てると星）。的への扇（白いふち）は出さない。
//     外れた光は、撃ったときの鏡（点線）と扇といっしょに残る（扇は、そのときの鏡の面から測ったもの）
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 光はいつも本当の反射の向きで描く（laser-levels.js の trace）。当たりの許容は、的の絵と光の太さだけ
//   - 面2・面3では、撃つまで出る光も、本物の出る角の扇も見せない。面2の白いふちの扇は「的への向き」で、光ではない
//   - ぱたんと裏返る扇は、入る角の扇を、鏡に立てたまっすぐな線で折り返したもの（本当に出る角に重なる）
//   - 面2の的はレールの上だけを動く（鏡のそばに置けると、角を使わずに当たる）
//   - 面3は、鏡の表を的に向けても、レーザーと的のまんなかに向けても当たらない配置にする（面データのテスト）
//   - 「どまんなか」（はでな演出）は、光の線が的のしんの絵にかかったときだけ（laser-levels.js の bullseye）。
//     しんは、いつも的の上にかいておく
//   - 鏡は、指をゆっくり動かすと細かく回る（laser-levels.js の turnGain）。的や当たりの向きへ、吸いつかせない（答えになる）
//   - 鏡は表だけが光を返す。裏に当たった光は止まる
//   - 的を鏡に映して一直線にする見せ方は、ここではしない（「水くみ最短ルート」の種明かし）
//
// 状態はすべて「目もり」の座標で持ち、画面への変換は view だけが行う。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const geo = Euclid.geo;
  const levels = Euclid.laserLevels;
  const targets = Euclid.laserTargets;
  const cave = Euclid.laserCave;
  const parts = Euclid.laserArt;
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif';
  const BEAM = '#ffe27a'; // ランタンの光
  const BEAM_GLOW = 'rgba(255, 214, 110, 0.28)';
  const FAN = 'rgba(255, 140, 50, 0.6)'; // 角の扇（光と見分けがつく色）
  const FAN_EDGE = '#ff9a3c';
  const BEAM_SPEED = 16; // 撃った光が進む速さ（目もり／秒）
  const HOLD_ON_TARGET = 0.35; // 面1: 光を的に当てたまま、これだけ止めると当たり（秒）
  const HIT_SHOW = 1.4; // 当たってから次の的が出るまで（秒）
  const BULL_EXTRA = 0.7; // どまんなかのときは、演出のぶん長く見せる（秒）
  const HIT_SHOW_PREDICT = 2.2; // 面2: 2つの扇が重なったのを見る時間をとる
  const IDLE_BEFORE_DEMO = 5;
  const DEMO_LEN = 2.6;
  const MAX_TRACES = 3; // 残す、外れた光の数
  const MISS_HOLD = 0.7; // 面2: 外れた光を、そのまま見せておく時間（秒）
  const MISS_FADE = 0.5; // 面2: そのあと消えていく時間（秒）
  const WAKE_LEN = 0.5; // 当たった的が、光る・ひらく・かえるのにかかる時間（秒）
  const FLIP_LEN = 0.7; // 入る角の扇が、ぱたんと裏返るのにかかる時間（秒）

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

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStar(ctx, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? r : r * 0.45;
      const a = -Math.PI / 2 + (i * TAU) / 10;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }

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

  function create(canvas, options) {
    options = options || {};
    const random = options.random || Math.random;
    const ctx = canvas.getContext('2d');
    const view = { w: 1, h: 1, dpr: 1, scale: 1, ox: 0, oy: 0, top: 0, band: 0 };
    const ROOM = levels.ROOM;
    const state = { title: true, titleAt: 0 };
    let now = 0;
    let activePointer = null;
    let rafId = 0;
    let everTurned = false; // 鏡の回し方を、この子がもう知っているか
    let everFired = false; // 撃ち方を、この子がもう知っているか
    let everMoved = false; // 的の動かし方を、この子がもう知っているか
    let caveLayer = null; // ためておく背景（岩壁・飾り・床）
    let caveKey = ''; // ためてある背景の、面と画面の大きさ
    let titleLayer = null; // ためておく題名の洞窟
    let titleKey = ''; // ためてある題名の洞窟の、画面の大きさ
    const run = Euclid.starRun.create('laser'); // 通しの星（面2・面3で、1発で当てた的に1つ）

    // ---- 面と的 ----

    function startFace(fi) {
      state.title = false;
      state.face = fi;
      state.faceAt = now; // 面が始まった時刻（「いま何面か」のふだを出す）
      state.level = levels.build(levels.DEFS[fi], random);
      state.live = state.level.live;
      state.predict = !!state.level.predict;
      state.theta = state.level.start;
      state.marks = state.level.targets.map(function () { return null; }); // 的ごと: null / 'hit' / 'star'
      state.drag = null;
      state.tap = null;
      state.demo = null;
      state.done = false; // この面の的を、全部当て終えたか
      state.doneAt = -10;
      startTarget(0);
    }

    function startTarget(i) {
      state.targetIndex = i;
      if (state.predict) {
        // 面2: 問題ごとに、レーザーと鏡が入れかわる。的は動かせるので、写しを持つ
        const q = state.level.questions[i];
        state.level.laser = q.laser;
        state.level.mirror = q.mirror;
        state.theta = q.theta;
        state.target = { x: q.start.x, y: q.start.y };
      } else state.target = state.level.targets[i];
      state.targetAt = now;
      state.shots = 0;
      state.fire = null; // 撃った光（面2・面3）
      state.traces = []; // 外れた光（面2・面3）
      state.hitAt = -10; // 当たった時刻
      state.bull = false; // 当たった光が、的のしんにかかったか（どまんなか）
      state.bounceAt = -10; // 当たった光が、鏡ではね返った時刻（扇が裏返りはじめる）
      state.onSince = -1; // 面1: 光が的に当たりはじめた時刻
      state.quietSince = now;
    }

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      view.top = Euclid.hintPlate.bottom(view.w, view.h); // 説明のふだの下から
      view.band = geo.clamp(view.h * 0.16, 96, 160);
      const rw = ROOM.x1 - ROOM.x0;
      const rh = ROOM.y1 - ROOM.y0;
      view.scale = Math.min((view.w - 24) / rw, (view.h - view.top - view.band - 12) / rh);
      view.ox = view.w / 2 - ((ROOM.x0 + ROOM.x1) / 2) * view.scale;
      view.oy = view.top + (view.h - view.top - view.band) / 2 - ((ROOM.y0 + ROOM.y1) / 2) * view.scale;
    }

    function toScreen(p) { return { x: view.ox + p.x * view.scale, y: view.oy + p.y * view.scale }; }
    function toWorld(s) { return { x: (s.x - view.ox) / view.scale, y: (s.y - view.oy) / view.scale }; }

    function fireButton() {
      return { x: view.w / 2, y: view.h - view.band / 2, r: geo.clamp(view.band * 0.32, 30, 46) };
    }

    function nextButton() {
      return { x: view.w / 2, y: view.h - view.band / 2, r: geo.clamp(view.band * 0.3, 30, 44) };
    }

    function titleButton() {
      const r = geo.clamp(view.h * 0.062, 36, 54), p = titleSpots(); // 低い画面では、鏡の下までさげる
      return { x: view.w / 2, y: Math.min(Math.max(view.h * 0.74, p.M.y + p.s * 0.7 + r), view.h - r * 1.2), r: r };
    }

    // 鏡のつまみ（回す取っ手）: 鏡の片はし
    function knobWorld() {
      const ends = levels.mirrorEnds(state.level, state.theta);
      return ends[1];
    }

    function grabRadiusPx() { return Math.max(view.scale * 0.9, 36); }
    function targetGrabPx() { return Math.max(view.scale * 1.3, 44); }
    function dragStartPx() { return Math.max(view.scale * 0.2, 8); }
    function mirrorStartPx() { return 3; } // 鏡は、少しだけ動かしたいことがあるので、小さく

    function busy() {
      if (state.title || state.done) return true;
      if (state.hitAt >= 0) return true;
      // 面2: 外れた光が消えるまでは、的を動かせない
      if (state.predict && state.traces.length > 0) return true;
      return !!state.fire;
    }

    function currentTrace() { return levels.trace(state.level, state.theta, state.target); }

    function touched() { state.quietSince = now; }

    // ---- 撃つ（面2・面3） ----

    function fire() {
      if (state.live || busy()) return;
      const tr = currentTrace();
      let len = 0;
      tr.segs.forEach(function (s) { len += geo.dist(s.a, s.b); });
      const first = geo.dist(tr.segs[0].a, tr.segs[0].b);
      state.fire = { at: now, tr: tr, len: len, theta: state.theta, bounceAt: now + first / BEAM_SPEED };
      state.shots += 1;
      state.demo = null;
      everFired = true;
    }

    // 撃った光が、いまどこまで進んだか（目もり）
    function fireReach() { return state.fire ? (now - state.fire.at) * BEAM_SPEED : 0; }

    function landHit(tr) {
      state.hitAt = now;
      state.bull = levels.bullseye(tr, state.target);
      const star = !state.live && state.shots === 1;
      state.marks[state.targetIndex] = star ? 'star' : 'hit';
      if (!state.live) run.set(state.face - 1, state.targetIndex, star);
      if (state.face + 1 === levels.DEFS.length && state.targetIndex + 1 === state.level.targets.length && options.onClear) options.onClear(run.perfect());
    }

    function tick() {
      if (state.title) return;
      if (state.fire && fireReach() >= state.fire.len) {
        const f = state.fire;
        state.fire = null;
        if (f.tr.hit) {
          landHit(f.tr);
          state.bounceAt = f.bounceAt;
        } else {
          state.traces.push({ tr: f.tr, at: now, theta: f.theta, bounceAt: f.bounceAt });
          if (state.traces.length > MAX_TRACES) state.traces.shift();
        }
        touched();
      }
      if (state.predict && state.traces.length && now - state.traces[0].at > MISS_HOLD + MISS_FADE) {
        state.traces.length = 0;
        touched();
      }
      if (state.live && state.hitAt < 0 && !state.done) {
        const tr = currentTrace();
        if (tr.hit) {
          if (state.onSince < 0) state.onSince = now;
          // 光を的に当てたまま止めると当たり（さっと横切っただけでは数えない）
          if (!state.drag && now - state.onSince >= HOLD_ON_TARGET) {
            landHit(tr);
            state.bounceAt = now;
          }
        } else state.onSince = -1;
      }
      if (state.hitAt >= 0 && now - state.hitAt > (state.predict ? HIT_SHOW_PREDICT : HIT_SHOW) + (state.bull ? BULL_EXTRA : 0)) {
        if (state.targetIndex + 1 < state.level.targets.length) startTarget(state.targetIndex + 1);
        else if (!state.done) {
          state.done = true;
          state.doneAt = now;
          state.hitAt = -10;
        }
      }
      if (state.demo && now - state.demo.at > state.demo.len) {
        state.demo = null;
        touched();
      }
      if (!state.demo && !state.drag && !busy() && now - state.quietSince > IDLE_BEFORE_DEMO) {
        // おてほんは、やり方をまだ知らないことにだけ出す
        if (state.predict) {
          if (!everMoved) state.demo = { kind: 'move', at: now, len: DEMO_LEN };
          else if (!everFired) state.demo = { kind: 'fire', at: now, len: DEMO_LEN };
          else touched();
        } else if (!everTurned) state.demo = { kind: 'turn', at: now, len: DEMO_LEN };
        else if (!state.live && !everFired) state.demo = { kind: 'fire', at: now, len: DEMO_LEN };
        else touched();
      }
    }

    // ---- 入力（Pointer Events だけ。指もマウスも同じ道を通る） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function nearMirror(sp) {
      const ends = levels.mirrorEnds(state.level, state.theta).map(toScreen);
      const k = toScreen(knobWorld());
      if (geo.dist(sp, k) <= grabRadiusPx()) return true;
      const ex = ends[1].x - ends[0].x;
      const ey = ends[1].y - ends[0].y;
      const l2 = ex * ex + ey * ey;
      const t = geo.clamp(((sp.x - ends[0].x) * ex + (sp.y - ends[0].y) * ey) / l2, 0, 1);
      return geo.dist(sp, { x: ends[0].x + ex * t, y: ends[0].y + ey * t }) <= grabRadiusPx() * 0.8;
    }

    function angleAt(sp) {
      const c = toScreen(state.level.mirror);
      return Math.atan2(sp.y - c.y, sp.x - c.x);
    }

    function abandon() {
      state.drag = null;
      state.tap = null;
      activePointer = null;
    }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (activePointer !== null) {
        if (state.drag && state.drag.active && !e.isPrimary) return;
        abandon();
      }
      e.preventDefault();
      activePointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成イベントでは失敗してよい */ }
      const sp = eventPoint(e);
      touched();
      state.tap = { start: sp };
      if (busy()) return;
      if (state.predict) {
        if (geo.dist(sp, toScreen(state.target)) <= targetGrabPx()) state.drag = { kind: 'target', start: sp, active: false };
      } else if (nearMirror(sp)) {
        state.drag = { kind: 'mirror', start: sp, active: false };
      }
    }

    function onMove(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      touched();
      const drag = state.drag;
      if (!drag) return;
      const sp = eventPoint(e);
      if (!drag.active && geo.dist(drag.start, sp) > (drag.kind === 'mirror' ? mirrorStartPx() : dragStartPx())) {
        drag.active = true;
        state.demo = null;
        if (drag.kind === 'mirror') {
          // 動かしはじめるまでの分は、回さない（まとめて回すと、鏡がとぶ）
          drag.a = angleAt(sp);
          drag.at = sp;
          drag.t = e.timeStamp;
          drag.v = 0;
          return;
        }
      }
      if (!drag.active) return;
      if (drag.kind === 'target') {
        // 面2: 的は、指にいちばん近いレールの上の点へ動く
        state.target = levels.railPoint(toWorld(sp));
        everMoved = true;
        return;
      }
      // 支点のすぐそばでは向きが定まらないので、回さない
      const c = toScreen(state.level.mirror);
      if (geo.dist(sp, c) < 8) return;
      const a = angleAt(sp);
      drag.v = levels.smoothSpeed(drag.v, geo.dist(sp, drag.at), e.timeStamp - drag.t);
      state.theta += Math.atan2(Math.sin(a - drag.a), Math.cos(a - drag.a)) * levels.turnGain(drag.v);
      drag.a = a;
      drag.at = sp;
      drag.t = e.timeStamp;
      everTurned = true;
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
      if (drag && drag.active) return;
      if (tap && geo.dist(tap.start, sp) <= Math.max(dragStartPx(), 10)) handleTap(sp);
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

    function handleTap(sp) {
      if (state.title) {
        if (now - state.titleAt > 0.4) { run.begin(); startFace(0); }
        return;
      }
      if (state.done) {
        const b = nextButton();
        if (now - state.doneAt > 0.8 && geo.dist(sp, b) <= b.r + 14) {
          if (state.face + 1 < levels.DEFS.length) startFace(state.face + 1);
          else showTitle();
        }
        return;
      }
      if (state.live) return;
      const b = fireButton();
      const lz = toScreen(state.level.laser);
      if (geo.dist(sp, b) <= b.r + 14 || geo.dist(sp, lz) <= Math.max(view.scale * 0.9, 34)) fire();
    }

    function showTitle() {
      state.title = true;
      state.titleAt = now;
    }

    // ---- 描画 ----

    function drawRoom() {
      const a = toScreen({ x: ROOM.x0, y: ROOM.y0 });
      const b = toScreen({ x: ROOM.x1, y: ROOM.y1 });
      // 岩壁・飾り・床は動かないので、1まいに1度だけ描いてためておく
      const key = [state.face, view.w, view.h, view.dpr].join();
      if (caveKey !== key) {
        caveKey = key;
        caveLayer = art.sheet(view.w, view.h, view.dpr, function (c) {
          cave.paint(c, { w: view.w, h: view.h, unit: view.scale, box: { x0: a.x, y0: a.y, x1: b.x, y1: b.y } }, state.face);
        });
      }
      art.stamp(ctx, caveLayer, 0, 0, view.dpr);
      // 床のつぶ（1目もりごと）
      ctx.fillStyle = 'rgba(255, 235, 200, 0.07)';
      for (let x = ROOM.x0 + 1; x < ROOM.x1; x++) {
        for (let y = ROOM.y0 + 1; y < ROOM.y1; y++) {
          const p = toScreen({ x: x, y: y });
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.6, 0, TAU);
          ctx.fill();
        }
      }
    }

    function drawLaser() {
      const lv = state.level;
      const p = toScreen(lv.laser);
      const d = levels.laserDir(lv);
      const s = view.scale;
      const ready = !state.live && !busy();
      const lit = state.live || !!state.fire || state.hitAt >= 0;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(d.y, d.x));
      parts.lantern(ctx, s, lit, ready ? 3 + Math.sin(now * 5) * 1.2 : 0);
      ctx.restore();
    }

    function drawMirror() {
      const s = view.scale;
      const c = toScreen(state.level.mirror);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(state.theta);
      parts.mirror(ctx, levels.MIRROR_HALF * s, s);
      ctx.restore();
      // つまみ（面2の鏡は動かないので、つまみが無い）
      if (state.predict) return;
      const k = toScreen(knobWorld());
      const bob = !everTurned && !state.drag ? 1 + 0.12 * Math.sin(now * 5) : 1;
      parts.knob(ctx, k.x, k.y, Math.min(s * 0.32, 18) * bob, !!state.drag);
    }

    function drawTarget() {
      if (state.done) return;
      const t = state.target;
      const p = toScreen(t);
      const r = levels.TARGET_R * view.scale;
      const kind = targets.FACES[state.face];
      const light = targets.LIGHT[kind];
      const appear = easeOutBack((now - state.targetAt) / 0.5);
      const lit = state.hitAt >= 0 || (state.live && state.onSince >= 0);
      if (state.hitAt >= 0 && state.bull) drawBullGlow(p, r, now - state.hitAt, light);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(appear, appear);
      // 光の輪（当たりの大きさは、この輪ではなく的の絵）
      if (lit) {
        ctx.fillStyle = 'rgba(' + light + ', 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, r * (1.5 + 0.2 * Math.sin(now * 10)), 0, TAU);
        ctx.fill();
      }
      if (state.predict && !lit && !busy()) {
        // 動かせる的: 白い輪（まだ動かしたことがなければ、ふくらんで見せる）
        const dragging = state.drag && state.drag.kind === 'target';
        ctx.strokeStyle = dragging ? 'rgba(255, 205, 60, 0.95)' : 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r * (1.28 + (everMoved ? 0 : 0.1 * Math.sin(now * 5))), 0, TAU);
        ctx.stroke();
      }
      targets.draw(ctx, kind, r, state.hitAt >= 0 ? (now - state.hitAt) / WAKE_LEN : 0, levels.CORE_R * view.scale);
      ctx.restore();
      if (state.hitAt >= 0) {
        const since = now - state.hitAt;
        if (state.bull) drawBullBurst(p, r, since, light);
        for (let i = 0; i < 10; i++) {
          const k = geo.clamp(since / 0.9, 0, 1);
          if (k >= 1) continue;
          const a = (i / 10) * TAU + 0.3;
          ctx.save();
          ctx.translate(p.x + Math.cos(a) * r * (1 + 2.5 * k), p.y + Math.sin(a) * r * (1 + 2.5 * k));
          ctx.globalAlpha = 1 - k;
          ctx.fillStyle = i % 2 ? 'rgb(' + light + ')' : '#ffcd3c';
          drawStar(ctx, r * 0.35);
          ctx.restore();
        }
        if (state.marks[state.targetIndex] === 'star') {
          ctx.save();
          ctx.translate(p.x, p.y - r * 2.2);
          const k = easeOutBack((since - 0.2) / 0.4);
          ctx.scale(k, k);
          ctx.fillStyle = '#ffc83d';
          ctx.strokeStyle = '#b07800';
          ctx.lineWidth = 2;
          drawStar(ctx, r * 0.9);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // どまんなかの演出（的のうしろ）: 洞窟ぜんたいが、的の光でぱっと明るくなる
    function drawBullGlow(p, r, since, light) {
      const k = geo.clamp(since / 1.6, 0, 1);
      if (k >= 1) return;
      const R = view.scale * (3 + 9 * easeOut(k));
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.5, p.x, p.y, R);
      g.addColorStop(0, 'rgba(' + light + ', ' + (0.55 * (1 - k)).toFixed(3) + ')');
      g.addColorStop(0.5, 'rgba(255, 226, 122, ' + (0.22 * (1 - k)).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255, 226, 122, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, view.w, view.h);
    }

    // どまんなかの演出（的の上）: 光のすじ・広がる輪・たくさんの星
    function drawBullBurst(p, r, since, light) {
      ctx.save();
      ctx.translate(p.x, p.y);
      // 回りながらのびる光のすじ
      const kr = geo.clamp(since / 1.5, 0, 1);
      if (kr < 1) {
        ctx.rotate(since * 0.9);
        ctx.fillStyle = 'rgba(255, 240, 170, ' + (0.6 * (1 - kr)).toFixed(3) + ')';
        const len = r * (2 + 5 * easeOut(kr));
        for (let i = 0; i < 12; i++) {
          ctx.rotate(TAU / 12);
          ctx.beginPath();
          ctx.moveTo(r * 1.15, -r * 0.1);
          ctx.lineTo(len, 0);
          ctx.lineTo(r * 1.15, r * 0.1);
          ctx.closePath();
          ctx.fill();
        }
        ctx.rotate(-since * 0.9);
      }
      // 広がる輪（2つ、少しずらして）
      for (let j = 0; j < 2; j++) {
        const k = geo.clamp((since - j * 0.22) / 0.9, 0, 1);
        if (k <= 0 || k >= 1) continue;
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.9 * (1 - k)).toFixed(3) + ')';
        ctx.lineWidth = 5 * (1 - k) + 1;
        ctx.beginPath();
        ctx.arc(0, 0, r * (1 + 5 * easeOut(k)), 0, TAU);
        ctx.stroke();
      }
      // 遠くまで飛ぶ星
      for (let i = 0; i < 18; i++) {
        const k = geo.clamp((since - (i % 3) * 0.08) / 1.4, 0, 1);
        if (k <= 0 || k >= 1) continue;
        const a = (i / 18) * TAU + 0.1 + (i % 2) * 0.12;
        const d = r * (1.2 + (4.5 + (i % 3) * 1.6) * easeOut(k));
        ctx.save();
        ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
        ctx.rotate(since * 4 + i);
        ctx.globalAlpha = 1 - k * k;
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffe27a' : 'rgb(' + light + ')';
        drawStar(ctx, r * (0.3 + 0.18 * (i % 3)));
        ctx.restore();
      }
      ctx.restore();
    }

    // 光の線を描く。upto は、道すじの始めから何目もりまで描くか（Infinity なら全部）
    function strokePath(segs, upto, color, width, alpha) {
      let left = upto;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let pass = 0; pass < 3; pass++) {
        left = upto;
        ctx.strokeStyle = [BEAM_GLOW, color, 'rgba(255, 255, 255, 0.85)'][pass]; // にじみ・光・白いしん
        ctx.lineWidth = width * [3.2, 1, 0.34][pass];
        ctx.beginPath();
        for (let i = 0; i < segs.length && left > 0; i++) {
          const s = segs[i];
          const len = geo.dist(s.a, s.b);
          const k = Math.min(1, left / len);
          const a = toScreen(s.a);
          const b = toScreen({ x: s.a.x + (s.b.x - s.a.x) * k, y: s.a.y + (s.b.y - s.a.y) * k });
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          left -= len;
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 扇: はね返った場所から、鏡の面の向き m と光の向き u のあいだ（狭いほう）をぬる
    function fan(at, m, u, r, alpha, outline) {
      const c = toScreen(at);
      const a0 = Math.atan2(m.y, m.x);
      const a1 = Math.atan2(u.y, u.x);
      let d = a1 - a0;
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = FAN;
      ctx.strokeStyle = FAN_EDGE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.arc(c.x, c.y, r, a0, a0 + d, d < 0);
      ctx.closePath();
      if (outline) {
        // 白いふちだけの扇: 「的への向き」の角（光ではない）
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
      } else ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 出る角の扇。光がはね返った時刻（bounceAt）から、入る角の扇が、鏡に立てたまっすぐな線を軸に
    // ぱたんと裏返って現れる。裏返りきった形は、本当の出る角の扇とぴったり同じ
    function outFan(b, r, alpha, bounceAt) {
      const t = (now - bounceAt) / FLIP_LEN;
      if (t < 0) return;
      if (t >= 1) {
        fan(b.at, b.mOut, b.outDir, r, alpha);
        return;
      }
      const k = Math.cos(Math.PI * easeInOut(t)); // 1（入る側）→ −1（出る側）
      const c = toScreen(b.at);
      const sgn = b.mIn.x * b.inDir.y - b.mIn.y * b.inDir.x >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(Math.atan2(b.mIn.y, b.mIn.x));
      ctx.scale(k, 1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, 0, sgn * b.alphaIn, sgn < 0);
      ctx.closePath();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(255, 170, 80, 0.8)';
      ctx.strokeStyle = '#ffd9a8';
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 面2: 鏡から的への点線と、その角の扇（白いふち）。光ではなく「的への向き」
    function drawGuess() {
      if (!state.predict || state.done) return;
      const b = levels.trace(state.level, state.theta, null).bounce;
      if (!b) return;
      const t = state.target;
      const d = geo.dist(b.at, t);
      if (d < 1e-6) return;
      const u = { x: (t.x - b.at.x) / d, y: (t.y - b.at.y) / d };
      const n = levels.mirrorNormal(state.theta);
      const a = toScreen(b.at);
      const e = toScreen({ x: t.x - u.x * levels.TARGET_R, y: t.y - u.y * levels.TARGET_R });
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 9]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
      ctx.restore();
      // 的が鏡の裏がわにあるときは、扇をかかない
      if (u.x * n.x + u.y * n.y > 0.03) fan(b.at, b.mOut, u, fanR(), 0.95, true);
    }

    // 面2: 的がすべるレール
    function drawRail() {
      if (!state.predict || state.done) return;
      const R = levels.RAIL;
      const a = toScreen({ x: R.x0, y: R.y0 });
      const b = toScreen({ x: R.x1, y: R.y1 });
      ctx.save();
      ctx.lineJoin = 'round';
      const w = Math.max(view.scale * 0.16, 5); // 岩だな: かげ・ふち・まんなかのみぞ
      [[w + 3, 'rgba(0, 0, 0, 0.32)'], [w, 'rgba(214, 186, 146, 0.34)'], [w * 0.4, 'rgba(0, 0, 0, 0.3)']].forEach(function (q) {
        ctx.lineWidth = q[0];
        ctx.strokeStyle = q[1];
        ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      });
      ctx.restore();
    }

    // 鏡の裏で止まった光のしるし（光はそこで消える）
    function drawBackStop(tr, alpha) {
      if (tr.stop !== 'back') return;
      const p = toScreen(tr.end);
      const r = Math.max(view.scale * 0.28, 9);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.26;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * r * 0.45, p.y + Math.sin(a) * r * 0.45);
        ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.restore();
    }

    function fanR() { return Math.max(view.scale * 1.05, 26); }
    function beamW() { return Math.max(levels.BEAM_HALF * 2 * view.scale, 3); }

    function drawBeams() {
      const lv = state.level;
      const fr = fanR();
      // 外れた光（面2・面3）: うすく、扇つきで残す
      state.traces.forEach(function (t, i) {
        // 面2では、外れた光をはっきり見せてから消す（予想の扇とのずれを見くらべる時間だけ）
        const newest = state.predict;
        const alpha = state.predict
          ? 0.8 * (1 - geo.clamp((now - t.at - MISS_HOLD) / MISS_FADE, 0, 1))
          : 0.3 + 0.15 * (i / Math.max(1, state.traces.length - 1));
        // 撃ったときの鏡も、うすく残す（扇は、そのときの鏡の面から測っている。いまの鏡とは向きがちがう）
        // いまの鏡が同じ向きなら、かかない
        if (Math.abs(Math.sin(t.theta - state.theta)) > 0.01 || Math.cos(t.theta - state.theta) < 0) {
          const ends = levels.mirrorEnds(lv, t.theta).map(toScreen);
          ctx.save();
          ctx.globalAlpha = Math.min(1, alpha * 2.2);
          ctx.strokeStyle = '#d8e6ff';
          ctx.lineWidth = Math.max(view.scale * 0.11, 4);
          ctx.setLineDash([9, 6]);
          ctx.beginPath();
          ctx.moveTo(ends[0].x, ends[0].y);
          ctx.lineTo(ends[1].x, ends[1].y);
          ctx.stroke();
          ctx.restore();
        }
        strokePath(t.tr.segs, Infinity, BEAM, beamW() * 0.8, alpha);
        drawBackStop(t.tr, Math.min(1, alpha * 1.6));
        if (t.tr.bounce) {
          fan(t.tr.bounce.at, t.tr.bounce.mIn, t.tr.bounce.inDir, fr * (newest ? 1 : 0.8), Math.min(1, alpha * 1.25));
          outFan(t.tr.bounce, fr * (newest ? 1 : 0.8), Math.min(1, alpha * 1.25), t.bounceAt);
        }
      });
      if (state.done) return;
      if (state.live) {
        // 面1: 光はいつも出ている。入る角と出る角の扇も、いつも見せる
        const tr = currentTrace();
        strokePath(tr.segs, Infinity, BEAM, beamW(), 1);
        drawBackStop(tr, 1);
        if (tr.bounce) {
          fan(tr.bounce.at, tr.bounce.mIn, tr.bounce.inDir, fr, 1);
          fan(tr.bounce.at, tr.bounce.mOut, tr.bounce.outDir, fr, 1);
        }
        return;
      }
      if (state.fire) {
        // 撃った光が進んでいく。はね返った場所を過ぎたら、出る角の扇も出る
        const f = state.fire;
        const reach = fireReach();
        strokePath(f.tr.segs, reach, BEAM, beamW(), 1);
        if (reach >= f.len) drawBackStop(f.tr, 1);
        if (f.tr.bounce) {
          const first = geo.dist(f.tr.segs[0].a, f.tr.segs[0].b);
          if (reach >= first) {
            fan(f.tr.bounce.at, f.tr.bounce.mIn, f.tr.bounce.inDir, fr, 1);
            outFan(f.tr.bounce, fr, 1, f.bounceAt);
          }
        }
        return;
      }
      if (state.hitAt >= 0) {
        // 当たった光は、的が消えるまで残す
        const tr = levels.trace(lv, state.theta, state.target);
        strokePath(tr.segs, Infinity, BEAM, beamW(), 1);
        if (tr.bounce) {
          const pulse = 1 + 0.08 * Math.sin((now - state.hitAt) * 12);
          fan(tr.bounce.at, tr.bounce.mIn, tr.bounce.inDir, fr * pulse, 1);
          outFan(tr.bounce, fr * pulse, 1, state.bounceAt);
        }
        return;
      }
      // 面2・面3のねらい: レーザーから鏡までの点線と、入る角の扇（出る光と本物の出る角は、撃つまで見せない）
      const tr = currentTrace();
      const a = toScreen(tr.segs[0].a);
      const b = toScreen(tr.segs[0].b);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 226, 122, 0.6)';
      ctx.lineWidth = Math.max(beamW() * 0.7, 2);
      ctx.setLineDash([6, 8]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
      if (tr.bounce) fan(tr.bounce.at, tr.bounce.mIn, tr.bounce.inDir, fr, 0.9);
    }

    function drawFireButton() {
      if (state.live || state.done) return;
      const b = fireButton();
      const ready = !busy();
      const k = 1 + (ready && !everFired ? 0.06 * Math.sin(now * 5) : 0);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(k, k);
      ctx.globalAlpha = ready ? 1 : 0.4;
      art.button(ctx, b.r, { face: ['#ffb95c', '#f08c26', '#dd6d10'], edge: '#96450a' }); // あかりをつける
      // 光のしるし
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.22, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * b.r * 0.38, Math.sin(a) * b.r * 0.38);
        ctx.lineTo(Math.cos(a) * b.r * 0.6, Math.sin(a) * b.r * 0.6);
        ctx.stroke();
      }
      ctx.restore();
      // 撃った回数（この的で）
      if (state.shots > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = '800 16px ' + FONT;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < Math.min(state.shots, 9); i++) {
          ctx.beginPath();
          ctx.arc(b.x + b.r + 18 + i * 14, b.y, 4.5, 0, TAU);
          ctx.fill();
        }
      }
    }

    function drawNext() {
      if (!state.done || now - state.doneAt < 0.8) return;
      const b = nextButton();
      const k = easeOutBack((now - state.doneAt - 0.8) / 0.4) * (1 + 0.05 * Math.sin(now * 4));
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(k, k);
      art.playButton(ctx, b.r, false);
      ctx.restore();
    }

    function drawMarks() {
      const n = state.marks.length;
      const gap = 30;
      const x0 = view.w / 2 - ((n - 1) * gap) / 2;
      const tray = function (x, y, w, h) { ctx.fillStyle = 'rgba(8, 6, 16, 0.5)'; roundRect(ctx, x, y, w, h, h / 2); ctx.fill(); }; // 岩にまぎれないように
      tray(x0 - 17, 10, (n - 1) * gap + 34, 28);
      tray(8, view.h - 28, 24 + (levels.DEFS.length - 1) * 18, 20);
      for (let i = 0; i < n; i++) {
        const x = x0 + i * gap;
        const y = 24;
        const m = state.marks[i];
        if (m === 'star') {
          ctx.save();
          ctx.translate(x, y);
          ctx.fillStyle = '#ffc83d';
          ctx.strokeStyle = '#b07800';
          ctx.lineWidth = 1.5;
          drawStar(ctx, 11);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.fillStyle = m === 'hit' ? '#9fffe9' : i === state.targetIndex && !state.done ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.3)';
          ctx.beginPath();
          ctx.arc(x, y, m === 'hit' ? 7 : 5.5, 0, TAU);
          ctx.fill();
        }
      }
      for (let i = 0; i < levels.DEFS.length; i++) {
        ctx.fillStyle = i === state.face ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.arc(20 + i * 18, view.h - 18, 5, 0, TAU);
        ctx.fill();
      }
    }

    function drawDemo() {
      const d = state.demo;
      if (!d) return;
      const t = (now - d.at) / d.len;
      const fade = t < 0.1 ? t / 0.1 : t > 0.85 ? (1 - t) / 0.15 : 1;
      let p;
      if (d.kind === 'turn') {
        // つまみをつかんで、支点のまわりに少し回す手（鏡は動かさない）
        const c = toScreen(state.level.mirror);
        const k = toScreen(knobWorld());
        const r = geo.dist(c, k);
        const a0 = Math.atan2(k.y - c.y, k.x - c.x);
        const a = a0 + 0.7 * Math.sin(easeInOut((t - 0.15) / 0.7) * Math.PI);
        p = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
        ctx.save();
        ctx.globalAlpha = geo.clamp(fade, 0, 1) * 0.6;
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 3;
        ctx.setLineDash([2, 8]);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(c.x, c.y, r, a0 - 0.1, a0 + 0.8);
        ctx.stroke();
        ctx.restore();
      } else if (d.kind === 'move') {
        // 的をつかんで、レールの上を少しすべらせる手（的は動かさない）
        const R = levels.RAIL;
        const tg = state.target;
        const alongX = Math.abs(tg.y - R.y0) < 1e-6 || Math.abs(tg.y - R.y1) < 1e-6;
        const k = 1.6 * Math.sin(easeInOut((t - 0.15) / 0.7) * Math.PI * 2);
        p = toScreen(levels.railPoint({ x: tg.x + (alongX ? k : 0), y: tg.y + (alongX ? 0 : k) }));
      } else {
        const b = fireButton();
        const press = Math.sin(geo.clamp((t - 0.3) / 0.4, 0, 1) * Math.PI);
        p = { x: b.x + 6, y: b.y + 6 + press * 6 };
      }
      ctx.save();
      ctx.globalAlpha = geo.clamp(fade, 0, 1) * 0.92;
      ctx.translate(p.x, p.y);
      drawHand(ctx, geo.clamp(view.scale * 1.2, 46, 70));
      ctx.restore();
    }

    function titleWidth() { return Math.min(view.w * 0.86, 620, view.h * 1.2); }

    // 題名の画面の、ランタン・鏡・巣の場所
    function titleSpots() {
      const cx = view.w / 2;
      const W = titleWidth();
      const s = Math.min(W * 0.09, 56);
      const by = view.h * 0.34 + W * 0.275; // 竜のつのが題名にかからない高さ
      return { L0: { x: cx - s * 3, y: by - s * 0.9 }, M: { x: cx, y: by + s * 0.6 }, T: { x: cx + s * 3, y: by - s * 0.9 }, s: s };
    }

    function drawTitle() {
      const since = now - state.titleAt;
      const cx = view.w / 2;
      const cy = view.h * 0.34;
      const W = titleWidth();
      const spots = titleSpots();
      const s = spots.s, L0 = spots.L0, M = spots.M, T = spots.T;
      const key = [view.w, view.h, view.dpr].join();
      if (titleKey !== key) {
        titleKey = key;
        titleLayer = art.sheet(view.w, view.h, view.dpr, function (c) { parts.titleCave(c, view.w, view.h, spots); });
      }
      art.stamp(ctx, titleLayer, 0, 0, view.dpr);
      art.glints(ctx, [0, view.h * 0.05, view.w, view.h * 0.95], 22, now, 12, Math.min(view.w, view.h) * 0.011);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff1d0';
      ctx.font = '700 ' + Math.round(W * 0.045) + 'px ' + MINCHO;
      ctx.fillText(Euclid.workName, cx, cy - W * 0.2);
      // 題名。漢字にはふりがなを付ける（対象の学年がまだ決まっていないため）
      const chars = [['ひ', ''], ['か', ''], ['り', ''], ['の', ''], ['洞', 'どう'], ['窟', 'くつ']];
      const F = W / 6.6;
      const pitch = F * 1.02;
      const tx0 = cx - (pitch * (chars.length - 1)) / 2;
      chars.forEach(function (c, i) {
        const x = tx0 + i * pitch;
        const bob = Math.sin(now * 2 + i * 0.6) * 2;
        ctx.save();
        ctx.translate(x, cy + bob);
        art.letter(ctx, c[0], c[1] ? F : F * 0.86, { dark: '#2a1458', mid: '#7a45cc' });
        ctx.restore();
        ctx.fillStyle = '#fff1d0';
        if (c[1]) {
          ctx.font = '900 ' + Math.round(F * 0.24) + 'px ' + MINCHO;
          ctx.fillText(c[1], x, cy - F * 0.72 + bob);
        }
      });
      ctx.restore();
      // 光が鏡ではね返る絵（扇は同じ大きさ）
      const k = easeOut(since / 0.8);
      const len = geo.dist(L0, M) * 2;
      const left = len * k;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      [[16, BEAM_GLOW], [5, BEAM], [1.8, '#ffffff']].forEach(function (q) {
        ctx.lineWidth = q[0];
        ctx.strokeStyle = q[1];
        ctx.beginPath();
        ctx.moveTo(L0.x, L0.y);
        const a = Math.min(1, left / (len / 2)), b = geo.clamp(left / (len / 2) - 1, 0, 1);
        ctx.lineTo(L0.x + (M.x - L0.x) * a, L0.y + (M.y - L0.y) * a);
        if (b > 0) ctx.lineTo(M.x + (T.x - M.x) * b, M.y + (T.y - M.y) * b);
        ctx.stroke();
      });
      ctx.restore();
      ctx.save();
      ctx.translate(M.x, M.y);
      ctx.rotate(Math.PI);
      parts.mirror(ctx, s * 1.3, s);
      ctx.restore();
      ctx.save();
      ctx.translate(L0.x, L0.y);
      ctx.rotate(Math.atan2(M.y - L0.y, M.x - L0.x));
      parts.lantern(ctx, s, true, 0);
      ctx.restore();
      // 光が届くと、たまごがかえる
      ctx.save();
      ctx.translate(T.x, T.y);
      targets.draw(ctx, 'egg', s * 0.7, (since - 0.8) / WAKE_LEN, 0);
      ctx.restore();
      // はじめるボタン
      const b = titleButton();
      const bk = easeOutBack((since - 0.3) / 0.4) * (1 + 0.06 * Math.sin(now * 4));
      if (bk > 0) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(bk, bk);
        art.playButton(ctx, b.r, false);
        ctx.restore();
      }
      art.starTotalUnder(ctx, b, run, view.h);
    }

    function hintLines() {
      return levels.hintText({ face: state.face, hit: state.hitAt >= 0, missed: state.traces.length > 0 && !state.fire, done: state.done });
    }

    function draw() {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      if (state.title) {
        drawTitle();
        return;
      }
      drawRoom();
      drawRail();
      drawTarget();
      drawBeams();
      drawGuess();
      drawLaser();
      drawMirror();
      drawFireButton();
      drawNext();
      drawDemo();
      drawMarks();
      Euclid.hintPlate.draw(ctx, view.w, view.h, hintLines());
      Euclid.faceBanner.draw(ctx, view.w, view.h, state.face, levels.DEFS.length, now - state.faceAt);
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
    canvas.addEventListener('lostpointercapture', onLostCapture);
    root.addEventListener('blur', onHidden);
    canvas.addEventListener('contextmenu', prevent);
    canvas.addEventListener('selectstart', prevent);
    root.addEventListener('resize', layout);

    layout();
    showTitle();
    rafId = root.requestAnimationFrame(frame);

    return {
      destroy: function () {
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
        toScreen: toScreen,
        toWorld: toWorld,
        fireButton: fireButton,
        nextButton: nextButton,
        titleButton: titleButton,
        knobWorld: knobWorld,
        currentTrace: currentTrace,
        busy: busy,
        hintLines: hintLines,
        run: run,
      },
    };
  }

  Euclid.games = Euclid.games || {};
  Euclid.games.laser = { create: create };
})(typeof self !== 'undefined' ? self : this);
