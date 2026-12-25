// 「水かがみの入り江」（引き継ぎ書の「水くみ最短ルート」。?game=water）
// — 入り江を真横から見る。カモメが水面に1回タッチして水をくみ、ひなの待つ巣へ飛ぶ。いちばん短い道をさがす。
//
// 学びの芯（画面には出さない）: 最短経路は、鏡映すると直線になる。
//
// 遊びの流れ:
//   れんしゅう「とんで くらべよう」（1問だけ。面には数えず、番号のふだも出さない）: 波があって、巣は水に映らない。水面の場所を選んで、何度でも飛ばす。飛んだ道はひもになって残り、
//     左はしをそろえて長さをくらべられる。いちばん短い道をふくむ3本がそろうと、道が1本ずつ水の下へ裏返る。
//     どの道も同じ1か所に着き、そこへ巣が映る。いちばん短い道だけが一直線になる（山場）
//   面1「水かがみ」: 巣が水に映っている。1回でいちばん短い道を飛ばすと星。1問だけ、届け先が水の中の魚になる（裏返さない）。
//     飛んだあと、水の下にも扇が出て、カモメのほうの扇と向かい合う（一直線なら対頂角で、同じ大きさ）
//   面2「どこから とぶ？」: カモメは、いつもいちばん短い道を飛ぶ。子どもは、がけのどの岩だな（高さ）から飛ぶかを選び、
//     水面に顔を出した魚をちょうどつかまえて、巣へ運ばせる。映った巣と魚を結ぶ線を、目でがけまでのばすと、出発する高さが分かる。
//     飛んだあとは、面1と同じ、水の下の扇も出る
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 面2で「どの高さからの道がいちばん短いか」とは聞かない（低いほど短いので、いつも、いちばん低い岩だなが答えになってしまう）。
//     決めるのは「どこから飛ぶと、いちばん短い道が魚の所を通るか」
//   - 選んでいる間・動かしている間は、道も、長さも、水面にふれる場所も、合っている合図も出さない。長さは飛んだ道のひもだけで見せる
//   - 正解は整数で決める（water-levels.js の isBest と、面2の答えの高さ a）。裏返しは、水面でそのまま折り返した形（長さは変わらない）
//   - れんしゅうは、短い道だけを裏返さない（「裏返せば、いつも一直線」に見える）。折れたままの道が、いつも2本以上ある（revealReady）。
//     いちばん短い道を飛ばしたときも、その場では合図を出さない
//   - 扇は「ひかりの洞窟」と同じ絵（水面から測った、来る角と行く角）。いちばん短い道だけ、左右が同じ大きさになる
//   - 面1の水の下の扇は、外れた道でも出す（当たりだけ見せると、向かいの扇はいつも同じ大きさに見える）。等しい角のしるしは、当たりだけ
//   - 面2の等しい角のしるしは、魚を外した道にも付ける（カモメはいつもいちばん短い道を飛ぶので、外れても角は等しい。
//     当たりだけに付けると、「魚をつかまえたときだけ等しい」に見える）
//   - 「水がこぼれるから急ぐ」という話にしない（こぼれる量を減らすなら、巣のすぐ下が正解になってしまう）
//   - 波のあいだは、映った景色を描かない。しずかなときは、巣もカモメもがけも、同じ決まりで映す
//
// 場所は「間かく」の座標（カモメの真下の水面が原点。y は上が正）で持ち、画面への変換は P だけが行う。
// 左右の裏返し（q.flip）も P が受け持つ。
// 絵（カモメ・ひな・巣・魚・うき・がけ・空・ひもの板）は water-art.js。景色の飾りの決まりも、そちらの冒頭にある。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const geo = Euclid.geo;
  const levels = Euclid.waterLevels;
  const art = Euclid.scenery;
  const pics = Euclid.waterArt;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif';
  const FAN = 'rgba(255, 140, 50, 0.6)'; // 角の扇（ひかりの洞窟と同じ色）
  const FAN_EDGE = '#e8761a';
  // 場所ごとの色（うき・道・くらべるひもで同じ色を使う）
  const COLORS = ['#e5484d', '#f08c2e', '#e0b000', '#3f9b4a', '#1f8f9c', '#4a63d8', '#8e5bd0', '#d8559a'];
  const PERCH_COLOR = '#e5484d'; // 面2の道
  const FLY_SPEED = 8.5; // カモメの速さ（間かく／秒）
  const FLIP_LEN = 0.8; // 道が裏返るのにかかる時間（秒）
  const FLIP_STEP = 0.35; // れんしゅう: 道を1本ずつ裏返す間（秒）
  const CALM_LEN = 0.9; // 波がしずまるのにかかる時間（秒）
  const IDLE_BEFORE_DEMO = 5;
  const DEMO_LEN = 2.6;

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
    r = Math.min(r, w / 2, h / 2);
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

  // 金色の星（ふちつき）
  function goldStar(ctx, r, line) {
    ctx.fillStyle = art.lin(ctx, 0, -r, 0, r, ['#fff3ae', '#ffd040', '#f8a51c']);
    ctx.strokeStyle = '#a86a00';
    ctx.lineWidth = line;
    ctx.lineJoin = 'round';
    drawStar(ctx, r);
    ctx.stroke();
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
    const view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0, flip: false, d: 6, wide: true, scene: null, panel: null, button: null };
    const state = { title: true, titleAt: 0, ending: false, endingAt: 0, calm: 1 };
    let now = 0;
    let last = 0;
    let activePointer = null;
    let rafId = 0;
    let everFlown = false; // 場所を選んで飛ばすことを、この子がもう知っているか
    let everMoved = false; // 面2の岩だなの選び方を、この子がもう知っているか
    let everFired = false; // 面2の飛ばし方を、この子がもう知っているか
    const run = Euclid.starRun.create('water'); // 通しの星（面1・面2で、1回で飛ばせた問題に1つ）
    const TOTAL = levels.DEFS.reduce(function (n, d) { return n + d.questions.length; }, 0);

    // ---- 面と問題 ----

    function startFace(fi) {
      state.title = false;
      state.ending = false;
      state.face = fi; // 0: れんしゅう、1・2: 面の番号
      state.faceAt = now;
      state.level = levels.build(levels.DEFS[fi], random);
      state.kind = state.level.kind; // 'compare' / 'mirror' / 'perch'
      state.marks = state.level.questions.map(function () { return null; }); // null / 'hit' / 'star'
      if (fi === 0) state.grown = 0;
      else if (state.grown === undefined) state.grown = levels.DEFS.slice(0, fi).reduce(function (n, d) { return n + d.questions.length; }, 0);
      state.calm = state.kind === 'compare' ? 0 : 1;
      startQuestion(0);
    }

    function startQuestion(i) {
      state.qi = i;
      state.q = state.level.questions[i];
      state.best = levels.bestSpot(state.q);
      state.questionAt = now;
      state.paths = []; // 画面に残っている道 { x, spot, at, flipAt, fanAt, best, route }
      state.flown = []; // 飛ばした場所（ひもを出す）
      state.tries = 0;
      state.fly = null; // 飛んでいる道
      state.landedAt = -10;
      state.landedFrom = null;
      state.solved = false;
      state.solvedAt = -10;
      state.nextAt = Infinity; // 次へのボタンが出る時刻
      state.readyAt = now; // これより前は、飛ばせない
      state.calmAt = Infinity; // 波がしずまりはじめる時刻（れんしゅう）
      state.perch = state.kind === 'perch' ? state.q.start : state.q.a; // カモメの止まっている高さ（面2では子どもが選ぶ）
      state.perchShown = state.perch;
      state.press = null;
      state.drag = null;
      state.demo = null;
      state.quietSince = now;
      layout();
    }

    // ---- 画面の割りつけ ----

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      view.wide = view.w >= view.h * 1.1;
      const w = view.w;
      const h = view.h;
      if (state.title || state.ending || !state.q) {
        // 題名と、さいごの場面の景色
        view.flip = false;
        view.d = 7;
        view.s = Math.min(w / 9.5, h / 11);
        view.ox = w / 2 - (view.d / 2) * view.s;
        view.oy = h * 0.64;
        view.scene = { x: 0, y: 0, w: w, h: h };
        view.panel = null;
        view.button = null;
        return;
      }
      const ropes = state.kind !== 'perch'; // れんしゅう・面1: ひもをくらべる板がある
      const top = ropes ? 82 : 100; // しるしの列と、ひとことの分
      const R = geo.clamp(Math.min(w, h) * 0.06, 28, 46);
      let sc;
      if (view.wide) {
        const pw = ropes ? geo.clamp(w * 0.35, 230, 470) : R * 2 + 40;
        sc = { x: 0, y: top, w: w - pw - 12, h: h - top - 10 };
        const ph = h - 64 - R * 2 - 34;
        view.panel = ropes ? { x: w - pw - 10, y: 52, w: pw, h: Math.min(ph, 400) } : null;
        view.button = { x: w - pw / 2 - 10, y: ropes ? h - R - 18 : h / 2, r: R };
      } else {
        const ph = ropes ? geo.clamp(h * 0.24, 130, 290) : R * 2 + 30;
        sc = { x: 0, y: top, w: w, h: h - top - ph - 20 };
        view.panel = ropes ? { x: 10, y: h - ph - 10, w: w - 20 - (R * 2 + 24), h: ph } : null;
        view.button = { x: ropes ? w - R - 16 : w / 2, y: h - ph / 2 - 10, r: R };
      }
      const dMax = state.level.questions.reduce(function (m, q) { return Math.max(m, q.d); }, 0);
      const up = levels.MAX_HEIGHT + 1.0;
      const bMax = state.level.questions.reduce(function (m, q) { return Math.max(m, q.b); }, 0);
      const down = bMax + 1.0;
      view.s = Math.min(sc.w / (dMax + 2.4), sc.h / (up + down));
      view.scene = sc;
      view.flip = state.q.flip;
      view.d = state.q.d;
      view.ox = sc.x + sc.w / 2 - (view.d / 2) * view.s;
      const spare = sc.h - (up + down) * view.s;
      view.oy = sc.y + spare * 0.5 + up * view.s;
    }

    // 座標（カモメの真下の水面が原点、y は上が正）→ 画面
    function P(x, y) {
      return { x: view.ox + (view.flip ? view.d - x : x) * view.s, y: view.oy - y * view.s };
    }

    // 画面 → 座標
    function unP(sp) {
      const x = (sp.x - view.ox) / view.s;
      return { x: view.flip ? view.d - x : x, y: (view.oy - sp.y) / view.s };
    }

    // 巣のほうへの向き（画面で右なら 1）
    function side() { return view.flip ? -1 : 1; }

    function titleButton() {
      return { x: view.w / 2, y: view.h * 0.84, r: geo.clamp(view.h * 0.062, 34, 54) };
    }

    function button() { return view.button; }

    function busy() {
      if (state.title || state.ending) return true;
      return !!state.fly || now < state.readyAt;
    }

    function touched() { state.quietSince = now; }

    // ---- 飛ばす ----

    // x: 水面にふれる場所。spot: 選んだ場所の番号（面2では null）
    function launch(x, spot) {
      if (busy()) return;
      const q = state.q;
      state.tries += 1;
      state.demo = null;
      if (!state.solved && state.kind !== 'compare') state.paths = []; // 前の道は消す（ひもは残る）
      if (state.kind === 'perch') everFired = true;
      else everFlown = true;
      state.fly = { at: now, x: x, spot: spot, route: levels.route(q, x, state.perch) };
    }

    function flyReach() { return state.fly ? (now - state.fly.at) * FLY_SPEED : 0; }

    function pathColor(p) { return p.spot === null ? PERCH_COLOR : COLORS[p.spot]; }

    function land() {
      const f = state.fly;
      const q = state.q;
      state.fly = null;
      state.landedAt = now;
      const ok = state.kind === 'perch' ? state.perch === q.a : levels.isBest(q, f.spot);
      const p = { x: f.x, spot: f.spot, route: f.route, at: now, flipAt: null, fanAt: null, best: ok };
      state.landedFrom = { x: f.route.goal.x, y: f.route.goal.y };
      state.paths = state.paths.filter(function (o) { return o.spot === null || o.spot !== p.spot; });
      state.paths.push(p);
      if (f.spot !== null && state.flown.indexOf(f.spot) < 0) state.flown.push(f.spot);
      touched();
      if (state.kind === 'compare') {
        if (state.solved) {
          // 分かったあとも、ほかの場所を試せる（すぐ裏返る）
          p.flipAt = p.fanAt = now + 0.3;
          state.readyAt = now + 0.3 + FLIP_LEN;
        } else if (levels.revealReady(q, state.flown)) revealAll();
        else state.readyAt = now + 0.5;
        return;
      }
      if (state.kind === 'mirror') {
        if (!q.fish) p.flipAt = now + 0.35;
        p.fanAt = q.fish ? now + 0.1 : p.flipAt;
        state.readyAt = now + (q.fish ? 0.8 : 0.35 + FLIP_LEN + 0.2);
        if (ok && !state.solved) solve(now + (q.fish ? 0.3 : 0.35 + FLIP_LEN), state.tries === 1);
        return;
      }
      // 面2: カモメはいつもいちばん短い道を飛ぶので、裏返すと、外れの道も一直線になる。ちがうのは、水面にふれた場所
      p.flipAt = p.fanAt = now + 0.35;
      state.readyAt = now + 0.35 + FLIP_LEN + 0.2;
      if (ok) solve(now + 0.35 + FLIP_LEN, state.tries === 1);
    }

    // れんしゅうの山場: それまでの道が1本ずつ水の下へ裏返る。いちばん短い道は、さいごに裏返る
    function revealAll() {
      const order = state.paths.slice().sort(function (a, b) {
        if (a.best !== b.best) return a.best ? 1 : -1;
        return a.spot - b.spot;
      });
      let t = now + 0.7;
      order.forEach(function (p, i) {
        if (p.best && i > 0) t += 0.5; // さいごの1本の前に、ひと息
        p.flipAt = p.fanAt = t;
        t += FLIP_STEP;
      });
      const end = t - FLIP_STEP + FLIP_LEN;
      state.calmAt = end - 0.1;
      solve(end + 0.2, false);
      state.readyAt = end + CALM_LEN;
    }

    // この問題が解けた。at: よろこぶ演出の始まり
    function solve(at, star) {
      state.solved = true;
      state.solvedAt = at;
      state.nextAt = at + (state.kind === 'compare' ? 1.5 : 1.1);
      state.marks[state.qi] = star ? 'star' : 'hit';
      if (!state.level.practice) run.set(state.face - 1, state.qi, star);
      state.grown += 1;
      if (state.face + 1 === levels.DEFS.length && state.qi + 1 === state.level.questions.length && options.onClear) options.onClear(run.perfect());
    }

    function calmWanted() {
      if (state.title || state.ending || state.kind !== 'compare') return true;
      return now >= state.calmAt;
    }

    function goNext() {
      if (state.qi + 1 < state.level.questions.length) {
        if (state.kind === 'compare') state.calm = 0;
        startQuestion(state.qi + 1);
        return;
      }
      if (state.face + 1 < levels.DEFS.length) startFace(state.face + 1);
      else showEnding();
    }

    function tick() {
      const dt = geo.clamp(now - last, 0, 0.1);
      last = now;
      state.calm = geo.clamp(state.calm + (calmWanted() ? dt : -dt) / CALM_LEN, 0, 1);
      if (state.title || state.ending) return;
      state.perchShown += (state.perch - state.perchShown) * Math.min(1, dt * 14);
      if (state.fly && flyReach() >= state.fly.route.len) land();
      if (state.demo && now - state.demo.at > state.demo.len) {
        state.demo = null;
        touched();
      }
      if (!state.demo && !state.press && !state.drag && !busy() && !state.solved && now - state.quietSince > IDLE_BEFORE_DEMO) {
        // おてほんは、やり方をまだ知らないことにだけ出す
        if (state.kind === 'perch') {
          if (!everMoved) state.demo = { kind: 'move', at: now, len: DEMO_LEN };
          else if (!everFired) state.demo = { kind: 'fire', at: now, len: DEMO_LEN };
          else touched();
        } else if (!everFlown) state.demo = { kind: 'tap', at: now, len: DEMO_LEN };
        else touched();
      }
    }

    // ---- 入力（Pointer Events だけ。指もマウスも同じ道を通る） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    // 水面の場所のうち、指にいちばん近いもの。水面から離れていれば null
    function spotNear(sp) {
      const q = unP(sp);
      if (Math.abs(sp.y - view.oy) > Math.max(view.s * 1.3, 44)) return null;
      const margin = Math.max(0.6, 24 / view.s);
      if (q.x < -margin || q.x > view.d + margin) return null;
      return geo.clamp(Math.round(q.x), 0, view.d);
    }

    // 面2: がけの岩だなのあたりを押したか
    function nearPerches(sp) {
      const q = unP(sp);
      const reach = Math.max(1, 44 / view.s);
      return q.x > -reach - 0.6 && q.x < reach && q.y > 0.3 && q.y < levels.MAX_PERCH + 1;
    }

    function abandon() {
      state.press = null;
      state.drag = null;
      state.tap = null;
      activePointer = null;
    }

    function onDown(e) {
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
      if (busy()) return;
      if (state.kind === 'perch') {
        if (!state.solved && nearPerches(sp)) {
          state.demo = null;
          const g = P(0, state.perch);
          // カモメをつかんだときは、つかんだ所のずれを保つ。ほかの岩だなを押したときは、そこへ移る
          const onIt = geo.dist(sp, g) <= Math.max(view.s * 0.45, 22);
          state.drag = { dy: onIt ? sp.y - g.y : 0 };
          if (!onIt) movePerch(sp);
        }
        return;
      }
      if (state.kind === 'mirror' && state.solved) return;
      const s = spotNear(sp);
      if (s !== null) {
        state.demo = null;
        state.press = { spot: s };
      }
    }

    function movePerch(sp) {
      const h = geo.clamp(Math.round(unP({ x: sp.x, y: sp.y - state.drag.dy }).y), 1, levels.MAX_PERCH);
      if (h !== state.perch) everMoved = true;
      state.perch = h;
    }

    function onMove(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      touched();
      const sp = eventPoint(e);
      if (state.drag) movePerch(sp);
      else if (state.press) state.press.spot = spotNear(sp); // 押したまま横へ動かすと、となりの場所にかわる
    }

    function release(e) {
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* すでに外れている */ }
      activePointer = null;
    }

    function onUp(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      const sp = eventPoint(e);
      const press = state.press;
      const drag = state.drag;
      const tap = state.tap;
      state.press = null;
      state.drag = null;
      state.tap = null;
      release(e);
      touched();
      if (drag) return;
      if (press) {
        // 離した所の場所へ飛ぶ。水面から離れた所で離すと、やめる
        const s = spotNear(sp);
        if (s !== null) launch(s, s);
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

    function nextReady() { return state.solved && !state.fly && now >= state.nextAt; }

    function handleTap(sp) {
      if (state.title) {
        if (now - state.titleAt <= 0.4) return;
        run.begin();
        startFace(Math.min(options.face || 0, levels.FACES)); // DEFS の 0 番めが、れんしゅう
        return;
      }
      if (state.ending) {
        const t = titleButton();
        if (now - state.endingAt > 3.5 && geo.dist(sp, t) <= t.r + 14) showTitle();
        return;
      }
      const b = button();
      const onButton = geo.dist(sp, b) <= b.r + 12;
      if (nextReady()) {
        if (onButton) goNext();
        return;
      }
      if (state.kind === 'perch' && !state.solved && !busy() && onButton) launch(levels.touchFrom(state.q, state.perch), null);
    }

    function showTitle() {
      state.title = true;
      state.ending = false;
      state.titleAt = now;
      state.calm = 1;
      layout();
    }

    function showEnding() {
      state.ending = true;
      state.endingAt = now;
      layout();
    }

    // ---- 描画: 景色 ----

    function theme() { return pics.THEMES[state.title ? 1 : state.ending ? 2 : state.face]; }

    // 動かない絵は、1まいに描きためておく（がけと草木、手前の葉、雲）。場所か大きさが変わったときだけ、描き直す
    const sheets = {};
    function sheet(name, key, make) {
      if (!sheets[name] || sheets[name].key !== key) sheets[name] = { key: key, img: make() };
      return sheets[name].img;
    }

    // いまの場面のがけ。h: 岩だなの高さ
    function cliffs() {
      const sd = side();
      const q = state.q;
      const at = function (x, h, dir, seed, more) { return Object.assign({ x: P(x, 0).x, h: h, dir: dir, seed: seed }, more); };
      if (state.title || state.ending) return [at(0, SHOW.a, -1, 0.4), at(SHOW.d, SHOW.b, 1, 2.2)];
      const mine = state.kind === 'perch' ? at(0, levels.MAX_PERCH, -sd, 0.4, { ledges: PERCHES }) : at(0, q.a, -sd, 0.4);
      // 魚の問題: 巣の岩だなは無く、低いがけだけ
      return [mine, q.fish ? at(view.d + 1.2, 1.2, sd, 2.2, { ledges: [] }) : at(view.d, q.b, sd, 2.2)];
    }

    // 水に映したとき、画面の下まで届く高さから描く
    function skyTop() { return Math.min(0, Math.floor(view.oy * 2 - view.h)) - 4; }

    function drawClouds() {
      const c = theme();
      const r = geo.clamp(Math.min(view.w, view.h) * 0.05, 18, 46);
      const img = sheet('cloud', [r, view.dpr, c.sky[0]].join(), function () { return pics.cloudSheet(r, view.dpr, c); });
      const room = view.w + r * 6;
      [[0.18, 0.2, 0.62, 4], [0.55, 0.34, 0.95, 6], [0.92, 0.5, 0.7, 5], [0.36, 0.62, 0.42, 3], [0.74, 0.13, 0.48, 3.5]].forEach(function (q) {
        const k = q[2];
        ctx.globalAlpha = 0.92;
        ctx.drawImage(img, ((q[0] * view.w + now * q[3]) % room) - r * 5.2 * k * 0.5 - r * 0.4, view.oy * q[1] - r * 2.35 * k, r * 5.2 * k, r * 2.4 * k);
      });
      ctx.globalAlpha = 1;
    }

    // 空・雲・がけ（しずかな水には、これをそのまま上下に返して映す）
    function drawBack() {
      const list = cliffs();
      const top = skyTop();
      const c = theme();
      art.stamp(ctx, sheet('sky', [view.w, view.h, view.dpr, view.oy, c.sky[0]].join(), function () {
        return art.sheet(view.w, view.oy + 40 - top, view.dpr, function (g) { g.translate(0, -top); pics.sky(g, view.w, top, view.oy, c); });
      }), 0, top, view.dpr);
      drawClouds();
      const far = state.title ? 1 : state.ending ? 2 : 0;
      const img = sheet('land', [view.w, view.h, view.dpr, view.s, view.oy, far, JSON.stringify(list)].join(), function () {
        return art.sheet(view.w, view.oy + view.s * 0.3 - top, view.dpr, function (g) {
          g.translate(0, -top);
          if (far === 2) { // しずむ日
            const x = view.w / 2, y = view.oy - view.s * 0.35;
            art.disc(g, x, y, view.s * 4.5, art.rad(g, x, y, view.s * 0.5, view.s * 4.5, ['rgba(255, 246, 200, 0.85)', 'rgba(255, 214, 140, 0.35)', 'rgba(255, 200, 130, 0)']));
            art.disc(g, x, y, view.s * 1.05, art.lin(g, 0, y - view.s, 0, y + view.s, ['#fffbe0', '#ffd983', '#ff9f55']));
          }
          if (far) pics.farIsles(g, view.w, view.s, view.oy, far === 1 ? ['#8fd0d8', '#a9dfdf', '#c4ecea'] : ['#c9798a', '#e39a92', '#f2b79c']);
          list.forEach(function (q) { pics.cliff(g, q, { w: view.w, s: view.s, oy: view.oy }); });
        });
      });
      art.stamp(ctx, img, 0, top, view.dpr);
    }

    // 手前の葉と花（下の両すみ）
    function drawCorners() {
      const size = Math.min(view.w, view.h) * (state.title || state.ending ? 0.2 : 0.13);
      const hh = Math.ceil(size * 1.35);
      const img = sheet('corner', [view.w, view.dpr, size].join(), function () { return art.sheet(view.w, hh, view.dpr, function (g) { pics.corners(g, view.w, hh, size); }); });
      art.stamp(ctx, img, 0, view.h - hh, view.dpr);
    }

    const PERCHES = [];
    for (let h = 1; h <= levels.MAX_PERCH; h++) PERCHES.push(h);

    function chickGrown() { return geo.clamp((state.grown || 0) / TOTAL, 0, 1); }

    function drawNest(b) {
      const p = P(view.d, b);
      const s = view.s;
      const happy = !state.title && state.solved && now >= state.solvedAt;
      const hop = happy ? Math.abs(Math.sin((now - state.solvedAt) * 7)) * s * 0.12 * Math.exp(-(now - state.solvedAt) * 0.7) : 0;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(-side(), 1); // ひなは、カモメのほうを見る
      ctx.save();
      ctx.translate(0, s * 0.08 - hop);
      pics.chick(ctx, s * 0.95, chickGrown(), !happy && Math.sin(now * 4) > 0.2);
      ctx.restore();
      pics.nest(ctx, s * 1.0);
      ctx.restore();
    }

    // カモメのいる場所と向き。{ x, y（座標）, flap, dir（画面で右なら 1） }
    function gullPose() {
      const q = state.q;
      const f = state.fly;
      if (f) {
        const r = flyReach();
        const rt = f.route;
        if (r <= rt.len1) {
          const k = r / rt.len1;
          return { x: f.x * k, y: rt.start.y * (1 - k), flap: 0.55 + 0.2 * Math.sin(now * 9), dir: side(), leg: 1 };
        }
        const k = Math.min(1, (r - rt.len1) / rt.len2);
        return { x: f.x + (q.d - f.x) * k, y: rt.goal.y * k, flap: q.fish ? -0.25 : Math.sin(now * 17), dir: side(), leg: 2 };
      }
      const t = (now - state.landedAt - 0.35) / 0.7;
      if (state.landedFrom && t < 1) {
        // もとの岩だなへ、上を回って帰る（ひもにはならない）
        const k = easeInOut(t);
        const from = state.landedFrom;
        const top = Math.max(state.perch, from.y, 0) + 0.6;
        const y = (1 - k) * (1 - k) * from.y + 2 * k * (1 - k) * top + k * k * state.perch;
        return { x: from.x * (1 - k), y: y, flap: Math.sin(now * 17), dir: t > 0.02 ? -side() : side(), leg: 0 };
      }
      // 岩だなを移っているあいだは、羽ばたく
      return { x: 0, y: state.perchShown, flap: Math.abs(state.perchShown - state.perch) > 0.08 ? Math.sin(now * 17) : null, dir: side(), leg: 0 };
    }

    function drawGullAt(pose, young) {
      const p = P(pose.x, pose.y);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(pose.dir, 1);
      pics.gull(ctx, view.s * 1.05, pose.flap, young);
      ctx.restore();
    }

    // 水に映る生き物と巣
    function drawActors() {
      if (!state.q.fish) drawNest(state.q.b);
      const pose = gullPose();
      if (pose.y >= 0) drawGullAt(pose);
    }

    function surfaceY(x) {
      const A = view.s * (0.02 + 0.1 * (1 - state.calm));
      return view.oy + A * Math.sin(x / (view.s * 0.42) + now * 2.2) * 0.6 + A * Math.sin(x / (view.s * 0.9) - now * 1.3) * 0.5;
    }

    function waterPath() {
      ctx.beginPath();
      ctx.moveTo(-5, view.h + 5);
      for (let x = -5; x <= view.w + 8; x += 8) ctx.lineTo(x, surfaceY(x));
      ctx.lineTo(view.w + 8, view.h + 5);
      ctx.closePath();
    }

    // actors: 水に映る生き物と巣を描く関数
    function drawWater(actors) {
      const c = theme();
      const s = view.s;
      const wavy = 1 - state.calm;
      ctx.save();
      if (state.calm < 1) waterPath();
      else { ctx.beginPath(); ctx.rect(0, view.oy, view.w, view.h); } // しずかな水面は、まっすぐに切るほうが軽い
      ctx.clip();
      if (state.calm > 0.02) {
        // 映った景色（水面で上下に返す）。画面の点にそろえると、軽くてぼやけない
        ctx.save();
        ctx.translate(0, Math.round(view.oy * 2 * view.dpr) / view.dpr);
        ctx.scale(1, -1);
        drawBack();
        actors();
        ctx.restore();
      }
      // 水の色。しずかなほど、すきとおる
      const k = easeInOut(state.calm);
      ctx.fillStyle = art.lin(ctx, 0, view.oy, 0, Math.max(view.oy + s * 8, view.h), ['rgba(' + c.sea + ', ' + (1 - 0.68 * k).toFixed(3) + ')', 'rgba(' + c.deep + ', ' + (1 - 0.46 * k).toFixed(3) + ')']);
      ctx.fillRect(0, view.oy - s, view.w, view.h);
      if (wavy > 0.02) { // 波: 横に重なる帯と、白い波がしら
        for (let i = 0; i < 6; i++) {
          const y0 = view.oy + s * (0.45 + i * 0.85), L = s * (0.95 + i * 0.12), dir = i % 2 ? 1 : -1;
          const y = function (x) { return y0 + s * 0.1 * Math.sin(x / L * 2.1 + now * dir * 0.9 + i * 1.7) + s * 0.05 * Math.sin(x / L * 4.7 - now * dir * 0.7 + i); };
          ctx.beginPath();
          for (let x = -10; x <= view.w + 14; x += 14) ctx.lineTo(x, y(x));
          ctx.globalAlpha = wavy;
          ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.34 - i * 0.04).toFixed(2) + ')';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          for (let x = view.w + 18; x >= -10; x -= 14) ctx.lineTo(x, y(x) + s * 0.2); // 波がしらの下の、明るい帯
          ctx.closePath();
          ctx.fillStyle = 'rgba(150, 220, 250, 0.13)';
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      // 水のすじ（横むきだけ）
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.24 + 0.14 * wavy).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 30; i++) {
        const x = ((i * 0.7549 + 0.07) % 1) * view.w + Math.sin(now * 0.8 + i) * 12;
        const y = view.oy + 16 + ((i * 0.5698 + 0.11) % 1) * (view.h - view.oy);
        const r = (8 + (i % 4) * 6) * (0.75 + 0.25 * Math.sin(now * 1.1 + i * 2));
        ctx.moveTo(x - r, y);
        ctx.lineTo(x + r, y);
      }
      ctx.stroke();
      ctx.restore();
      art.glints(ctx, [0, view.oy + s * 0.5, view.w, view.h], 16, now, 8, geo.clamp(s * 0.1, 4, 8));
      // 水ぎわの線（下に、明るい帯）
      [[7, 'rgba(255, 255, 255, 0.28)', 3], [2.5, 'rgba(255, 255, 255, 0.95)', 0]].forEach(function (q) {
        ctx.strokeStyle = q[1];
        ctx.lineWidth = q[0];
        ctx.beginPath();
        for (let x = -8; x <= view.w + 8; x += 8) ctx.lineTo(x, surfaceY(x) + q[2]);
        ctx.stroke();
      });
    }

    // ---- 描画: 道と扇 ----

    function line(pts, color, width, alpha, dash) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (dash) ctx.setLineDash(dash);
      else {
        // ふちどり（空でも水でも見えるように）
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = width + 3;
        ctx.beginPath();
        pts.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
        ctx.stroke();
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      pts.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      ctx.stroke();
      ctx.restore();
    }

    function ropeW() { return geo.clamp(view.s * 0.085, 3, 6); }

    // 道の裏返りぐあい: 1（もとのまま）→ -1（水の下へ裏返りきった）
    function flipK(p) {
      if (p.flipAt === null || now < p.flipAt) return 1;
      return Math.cos(Math.PI * easeInOut((now - p.flipAt) / FLIP_LEN));
    }

    function drawPath(p, alpha) {
      const q = state.q;
      const rt = p.route;
      const A = P(0, rt.start.y);
      const T = P(p.x, 0);
      const G = P(rt.goal.x, rt.goal.y);
      const col = pathColor(p);
      const k = flipK(p);
      const w = ropeW() * (p.best && state.solved && now >= state.solvedAt ? 1.5 : 1);
      if (k < 1) {
        // もとの道は、点線で残す
        line([T, G], col, Math.max(2, w * 0.6), alpha * 0.75, [3, 8]);
        line([A, T, P(q.d, rt.goal.y * k)], col, w, alpha);
      } else line([A, T, G], col, w, alpha);
    }

    // 向き a0 から a1 まで、狭いほうを回る角（画面の角）
    function turnTo(a0, a1) {
      let d = a1 - a0;
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      return d;
    }

    // 扇: at（画面）から、向き a0 と a1（画面の角）のあいだの狭いほうをぬる
    function fan(at, a0, a1, r, alpha) {
      const d = turnTo(a0, a1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = FAN;
      ctx.strokeStyle = FAN_EDGE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(at.x, at.y);
      ctx.arc(at.x, at.y, r, a0, a0 + d, d < 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 扇のふちの向き（画面の角）。どの扇も、水面の向き（back か fore）から、道の向きまで
    //   back / fore  カモメのほうの水面・巣のほうの水面
    //   aIn / aOut   来る道・行く道（魚のときは、行く道がはじめから水の中）
    //   aDown        面1・面2: 水の下へ裏返る道。魚のときは aOut と同じ
    function fanAngles(p) {
      const at = P(p.x, 0);
      const sd = side();
      const toward = function (x, y) {
        const e = P(x, y);
        return Math.atan2(e.y - at.y, e.x - at.x);
      };
      return {
        back: sd > 0 ? Math.PI : 0,
        fore: sd > 0 ? 0 : Math.PI,
        aIn: toward(0, p.route.start.y),
        aOut: toward(p.route.goal.x, p.route.goal.y),
        aDown: toward(state.q.d, p.route.goal.y * flipK(p)),
      };
    }

    // 等しい角のしるしが出る時刻（出さない道は Infinity）。面2の道は、外れも、いつもいちばん短い道
    function dotsAt(p) {
      if (state.kind === 'perch') return p.flipAt + FLIP_LEN + 0.15;
      return state.kind === 'mirror' && p.best && state.solved ? state.solvedAt + 0.15 : Infinity;
    }

    // 水面の左右の扇: 来る道と行く道が、水面となす角。
    // 面1・面2では、対頂角も見せる（道は1本だけなので、扇を大きくできる）:
    //   巣のほうの扇の写しが、裏返る道といっしょに水の下へ折れて、カモメのほうの扇と向かい合う。
    //   道が一直線なら、向かい合う2つは対頂角で、同じ大きさになる。折れた道では、大きさがちがって見える。
    //   いちばん短い道だけ、等しい角に同じしるしを付ける（面2の道は、外れも、いつもいちばん短い道）
    function drawFans(p, alpha) {
      if (p.fanAt === null || now < p.fanAt) return;
      const big = state.kind !== 'compare';
      const at = P(p.x, 0);
      const best = p.best && state.solved && now >= state.solvedAt;
      const size = big ? Math.max(view.s * levels.FAN_R, 30) : Math.max(view.s * (best ? 0.72 : 0.42), best ? 22 : 13);
      const r = size * easeOutBack((now - p.fanAt) / 0.35) * (best ? 1 + (big ? 0.04 : 0.07) * Math.sin((now - state.solvedAt) * 7) : 1);
      if (r <= 0) return;
      const g = fanAngles(p);
      const fans = [[g.back, g.aIn], [g.fore, g.aOut]];
      if (big && !state.q.fish) fans.push([g.fore, g.aDown]); // 魚の道は裏返さない。2つの扇が、はじめから向かい合っている
      fans.forEach(function (e) { fan(at, e[0], e[1], r, alpha); });
      if (now < dotsAt(p)) return;
      const dot = geo.clamp(view.s * levels.DOT_R, 4, 8) * Math.max(0, easeOutBack((now - dotsAt(p)) / 0.35));
      const place = state.kind === 'perch' ? levels.dotPlace(state.q, p.route.start.y) : levels.DOT_PLACES[0];
      fans.forEach(function (e) {
        const c = e[0] + turnTo(e[0], e[1]) / 2;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#b4500a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(at.x + Math.cos(c) * r * place, at.y + Math.sin(c) * r * place, dot, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }

    function drawPaths() {
      const solved = state.solved && now >= state.solvedAt;
      const list = state.paths.slice().sort(function (a, b) { return (a.best && state.solved ? 1 : 0) - (b.best && state.solved ? 1 : 0); });
      list.forEach(function (p) {
        const alpha = solved && !p.best ? 0.75 : 1;
        if (p.best && solved) {
          // 一直線になった道を光らせる（魚の道は、はじめから一直線）
          const A = P(0, p.route.start.y);
          const M = P(p.route.mirror.x, p.route.mirror.y);
          ctx.save();
          ctx.globalAlpha = 0.45 + 0.2 * Math.sin((now - state.solvedAt) * 5);
          ctx.strokeStyle = '#fff3a0';
          ctx.lineWidth = ropeW() * 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(A.x, A.y);
          ctx.lineTo(M.x, M.y);
          ctx.stroke();
          ctx.restore();
        }
        drawPath(p, alpha);
      });
      list.forEach(function (p) { drawFans(p, solved && !p.best ? 0.7 : 1); });
      list.forEach(function (p) {
        if (!(p.best && solved)) return;
        // 星が、まっすぐな道を走る
        const t = ((now - state.solvedAt) / 1.3) % 1.6;
        if (t > 1) return;
        const A = P(0, p.route.start.y);
        const M = P(p.route.mirror.x, p.route.mirror.y);
        ctx.save();
        ctx.translate(A.x + (M.x - A.x) * t, A.y + (M.y - A.y) * t);
        ctx.rotate(now * 4);
        goldStar(ctx, Math.max(view.s * 0.24, 9), 1.5);
        ctx.restore();
      });
      if (state.fly) {
        const f = state.fly;
        const pose = gullPose();
        const A = P(0, f.route.start.y);
        const pts = [A];
        if (pose.leg === 2) pts.push(P(f.x, 0));
        pts.push(P(pose.x, pose.y));
        line(pts, pathColor(f), ropeW(), 1);
      }
    }

    // 水面の場所（うき）
    function drawSpots() {
      if (state.kind === 'perch') return;
      const r = geo.clamp(view.s * 0.17, 6, 13);
      const idle = !state.press && !busy() && !state.solved;
      levels.spots(state.q).forEach(function (x) {
        const p = P(x, 0);
        const pressed = state.press && state.press.spot === x;
        const used = state.flown.indexOf(x) >= 0;
        const k = pressed ? 1.5 : idle && !everFlown ? 1 + 0.12 * Math.sin(now * 5 + x) : 1;
        ctx.save();
        ctx.translate(p.x, p.y);
        if (pressed) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.beginPath();
          ctx.arc(0, 0, r * 2.6, 0, TAU);
          ctx.fill();
          // 指にかくれないように、上にもしるしを出す
          ctx.fillStyle = COLORS[x];
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.5;
          const ty = -Math.max(view.s * 0.9, 46) - 5 * Math.sin(now * 7);
          ctx.beginPath();
          ctx.moveTo(-r * 1.2, ty - r * 1.3);
          ctx.lineTo(r * 1.2, ty - r * 1.3);
          ctx.lineTo(0, ty + r * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.scale(k, k);
        pics.float(ctx, r, COLORS[x], used); // もう飛ばした場所は、まんなかが白い
        ctx.restore();
      });
    }

    // 面2: カモメが止まれる所（岩だなの上の、カモメの体のまんなかになる点）。道はここから出る
    function drawPerches() {
      if (state.kind !== 'perch' || state.solved) return;
      const free = !busy();
      PERCHES.forEach(function (h) {
        if (Math.abs(state.perchShown - h) < 0.3 && !state.fly) return;
        const p = P(0, h);
        const k = free && !everMoved ? 1 + 0.2 * Math.sin(now * 5 + h) : 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, geo.clamp(view.s * 0.1, 4, 7) * k, 0, TAU);
        ctx.fillStyle = 'rgba(255, 255, 255, ' + (free ? 0.95 : 0.5) + ')';
        ctx.strokeStyle = 'rgba(60, 90, 110, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.fill();
        ctx.stroke();
      });
      // つかめるしるし
      if (free) {
        const g = P(0, state.perchShown);
        ctx.strokeStyle = state.drag ? '#ffd43b' : 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(g.x, g.y, Math.max(view.s * 0.62, 24) * (everMoved || state.drag ? 1 : 1 + 0.07 * Math.sin(now * 5)), 0, TAU);
        ctx.stroke();
      }
    }

    // 面2の魚を、カモメがつかまえたか
    function caught() {
      if (state.kind !== 'perch') return false;
      return state.solved || (!!state.fly && state.perch === state.q.a && flyReach() >= state.fly.route.len1);
    }

    // 面2: 水面から顔を出す魚。体のはばが、つかまえられるはんい（levels.CATCH_R）
    function drawCatch() {
      if (state.kind !== 'perch') return;
      const s = view.s;
      const p = P(state.q.catchX, 0);
      const size = (levels.CATCH_R * 2 * s) / 0.48; // pics.fish の体のはばは、大きさの 0.48 倍
      if (!caught()) {
        // 波の輪（魚のいる場所を、遠くからも分かるように）
        for (let i = 0; i < 2; i++) {
          const t = (now * 0.45 + i / 2) % 1;
          ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.9 * (1 - t)).toFixed(3) + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, s * (0.15 + 0.4 * t), s * (0.04 + 0.09 * t), 0, 0, TAU);
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(p.x, p.y - s * 0.12 + Math.sin(now * 2.6) * s * 0.04);
        ctx.rotate(-Math.PI / 2); // 頭が上
        pics.fish(ctx, size);
        ctx.restore();
        return;
      }
      // つかまえた魚: カモメがくわえて運び、ひなにわたす
      const since = now - state.landedAt;
      if (!state.fly && since > 1.6) return;
      const pose = gullPose();
      const at = state.fly ? P(pose.x, pose.y) : P(state.q.d, state.q.b + 0.55);
      ctx.save();
      ctx.translate(at.x + (state.fly ? pose.dir * s * 0.66 : -side() * s * 0.5), at.y + (state.fly ? s * 0.05 : 0));
      ctx.rotate(state.fly ? Math.PI / 2 : 0);
      const k = state.fly ? 1 : 1 - geo.clamp((since - 0.9) / 0.7, 0, 1); // ひなが食べる
      if (k > 0) pics.fish(ctx, size * k);
      ctx.restore();
    }

    function drawEffects() {
      const f = state.fly;
      // 水しぶき
      const touchedAt = f ? f.at + f.route.len1 / FLY_SPEED : -10;
      const t = f ? (now - touchedAt) / 0.6 : 1;
      if (f && t >= 0 && t < 1) {
        const p = P(f.x, 0);
        ctx.save();
        ctx.globalAlpha = 1 - t;
        const got = caught(); // 魚をつかまえた
        ctx.fillStyle = got ? '#ffd43b' : '#ffffff';
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI * (0.15 + (0.7 * i) / 6);
          const d = view.s * (0.2 + 0.9 * easeOut(t));
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.9 + t * t * view.s * 0.5, Math.max(2, view.s * 0.06), 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      // 水を持っている
      if (f && !state.q.fish && state.kind !== 'perch' && gullPose().leg === 2) {
        const pose = gullPose();
        const p = P(pose.x, pose.y);
        ctx.save();
        ctx.translate(p.x + pose.dir * view.s * 0.62, p.y + view.s * 0.1);
        pics.drop(ctx, Math.max(view.s * 0.14, 5));
        ctx.restore();
      }
      // 届いた
      if (state.solved && now >= state.solvedAt) {
        const since = now - state.solvedAt;
        const g = state.q.fish ? P(state.q.d, -state.q.b) : P(state.q.d, state.q.b);
        for (let i = 0; i < 12; i++) {
          const k = geo.clamp(since / 1.0, 0, 1);
          if (k >= 1) break;
          const a = (i / 12) * TAU + 0.3;
          ctx.save();
          ctx.translate(g.x + Math.cos(a) * view.s * (0.6 + 1.5 * easeOut(k)), g.y + Math.sin(a) * view.s * (0.6 + 1.5 * easeOut(k)));
          ctx.globalAlpha = 1 - k;
          ctx.fillStyle = i % 2 ? '#ffffff' : '#ffd43b';
          drawStar(ctx, Math.max(view.s * 0.2, 7));
          ctx.restore();
        }
        if (state.marks[state.qi] === 'star') {
          const c = P(state.q.d / 2, levels.MAX_HEIGHT * 0.75);
          const k = easeOutBack((since - 0.1) / 0.45);
          if (k > 0) {
            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.scale(k, k);
            ctx.rotate(0.08 * Math.sin(now * 3));
            goldStar(ctx, view.s * 0.75, 3);
            ctx.restore();
          }
        }
      }
    }

    // ふきだし: ひなは水がほしい（面2では魚）／面1の魚の問題では、カモメが魚をほしい
    function drawBubble() {
      if (state.solved || state.fly) return;
      const q = state.q;
      const s = view.s;
      const r = Math.max(s * 0.42, 15);
      const a = q.fish ? P(-0.2, state.perch + 0.45) : P(q.d + 0.25, q.b + 0.55);
      const outward = q.fish ? -side() : side();
      const c = { x: geo.clamp(a.x + outward * s * 0.75, r + 4, view.w - r - 4), y: Math.max(a.y - s * 0.25, view.scene.y + r + 4) };
      ctx.save();
      art.disc(ctx, c.x, c.y + r * 0.12, r * 1.04, 'rgba(40, 50, 70, 0.2)');
      ctx.strokeStyle = '#7b8c9a';
      ctx.lineWidth = 2;
      [[-outward * r * 1.0, r * 0.72, r * 0.2], [0, 0, r]].forEach(function (q) { // 小さい丸は、話しているほうへ
        art.disc(ctx, c.x + q[0], c.y + q[1], q[2], art.lin(ctx, 0, c.y - r, 0, c.y + r, ['#ffffff', '#eaf4fb']));
        ctx.stroke();
      });
      ctx.translate(c.x, c.y);
      if (q.fish || state.kind === 'perch') pics.fish(ctx, r * 1.25);
      else {
        ctx.translate(0, r * 0.08);
        pics.drop(ctx, r * 0.5);
      }
      ctx.restore();
    }

    // ---- 描画: ひもをくらべる板 ----

    // 飛んだ道のひもを、左はしをそろえて並べる。右の虫めがねは、ひものはしのあたりを横に大きくしたもの
    function panelGeom() {
      const b = view.panel;
      const q = state.q;
      const n = q.d + 1;
      const pad = 12;
      const rowH = Math.min((b.h - pad * 2) / n, 38);
      const y0 = b.y + pad + rowH / 2;
      const x0 = b.x + pad + 16; // ひもの左はし
      const lensW = (b.w - pad * 2 - 16) * 0.4;
      const ropeRoom = b.w - pad * 2 - 16 - lensW - 18;
      const lens = levels.spots(q).map(function (x) { return levels.route(q, x).len; });
      const max = Math.max.apply(null, lens);
      const min = Math.min.apply(null, lens);
      const u = ropeRoom / max;
      const from = min - 0.18; // 虫めがねで見るはんい
      const span = 1.5;
      return {
        n: n, rowH: rowH, y0: y0, x0: x0, u: u, lens: lens, from: from, span: span,
        lx: b.x + b.w - pad - lensW, lw: lensW, zoom: lensW / span, h: rowH * n + pad * 2,
      };
    }

    function drawPanel() {
      if (!view.panel || !state.q) return;
      const b = view.panel;
      const g = panelGeom();
      const shown = state.solved && now >= state.solvedAt;
      ctx.save();
      // 板
      pics.board(ctx, b.x, b.y, b.w, g.h);
      // 虫めがねで見ているはんい
      const top = b.y + 9;
      const bottom = b.y + g.h - 9;
      const wx0 = g.x0 + g.from * g.u;
      const wx1 = g.x0 + (g.from + g.span) * g.u;
      ctx.fillStyle = 'rgba(80, 160, 210, 0.16)';
      ctx.fillRect(wx0, top, wx1 - wx0, bottom - top);
      ctx.strokeStyle = 'rgba(74, 144, 184, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(wx0, top, wx1 - wx0, bottom - top);
      ctx.beginPath();
      ctx.moveTo(wx1, top);
      ctx.lineTo(g.lx, top);
      ctx.lineTo(g.lx, bottom);
      ctx.lineTo(wx1, bottom);
      ctx.closePath();
      ctx.fillStyle = 'rgba(80, 160, 210, 0.09)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#4a90b8';
      ctx.lineWidth = 3;
      roundRect(ctx, g.lx, top, g.lw, bottom - top, 8);
      ctx.fill();
      ctx.stroke();
      const th = geo.clamp(g.rowH * 0.36, 4, 10);
      const bar = function (x0, x1, y, color, alpha) {
        ctx.save();
        ctx.globalAlpha = alpha;
        pics.rope(ctx, x0, x1, y, th, color);
        ctx.restore();
      };
      let shortest = Infinity;
      levels.spots(state.q).forEach(function (x) {
        const y = g.y0 + x * g.rowH;
        const full = g.lens[x];
        const flown = state.flown.indexOf(x) >= 0;
        const flying = state.fly && state.fly.spot === x;
        let len = 0;
        let color = COLORS[x];
        let alpha = 1;
        if (flown) {
          len = full;
          shortest = Math.min(shortest, full);
        } else if (flying) len = Math.min(full, flyReach()); // 飛んだ分だけ、ひもがのびる
        else if (shown) {
          // 解けたあとは、飛ばさなかった道のひもも、うすく出す
          len = full * easeOut((now - state.solvedAt - 0.3) / 0.7);
          color = '#8a8f94';
          alpha = 0.55;
        }
        // 場所の色のくぎ
        ctx.fillStyle = COLORS[x];
        ctx.globalAlpha = flown || flying ? 1 : 0.35;
        ctx.beginPath();
        ctx.arc(g.x0 - 9, y, Math.min(6, g.rowH * 0.32), 0, TAU);
        ctx.fill();
        ctx.globalAlpha *= 0.5;
        art.disc(ctx, g.x0 - 10.5, y - 1.5, 1.8, '#ffffff');
        ctx.globalAlpha = 1;
        if (len <= 0) return;
        bar(g.x0, g.x0 + len * g.u, y, color, alpha);
        // 虫めがねの中（はんいの外は切る）
        bar(g.lx + 2, g.lx + geo.clamp((len - g.from) * g.zoom, 0, g.lw - 2), y, color, alpha);
      });
      // いま出ているひもの中で、いちばん短いもののはし
      if (shortest < Infinity) {
        const x = g.lx + (shortest - g.from) * g.zoom;
        if (x < g.lx + g.lw - 3) {
          ctx.strokeStyle = '#333a40';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(x, top + 3);
          ctx.lineTo(x, bottom - 3);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      // 虫めがねの絵
      const mx = g.lx + g.lw - 9;
      const my = bottom - 8;
      ctx.strokeStyle = '#4a90b8';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx + 5, my + 5);
      ctx.lineTo(mx + 11, my + 11);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx, my, 7.5, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // ---- 描画: ボタン・文字 ----

    // カモメを飛ばすボタン（面2）
    function drawFire() {
      if (state.kind !== 'perch' || state.solved) return;
      const b = button();
      const ready = !busy();
      const k = 1 + (ready && everMoved && !everFired ? 0.07 * Math.sin(now * 5) : 0);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(k, k);
      ctx.globalAlpha = ready ? 1 : 0.45;
      art.button(ctx, b.r, { face: ['#8ad2fa', '#3f9fe4', '#2379c6'], edge: '#14507f' });
      ctx.scale(side(), 1);
      ctx.translate(-b.r * 0.05, b.r * 0.12);
      pics.gull(ctx, b.r * 1.15, 0.85, false);
      ctx.restore();
    }

    function arrowButton(b, k) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(k, k);
      art.playButton(ctx, b.r, false);
      ctx.restore();
    }

    function drawNext() {
      if (!nextReady()) return;
      arrowButton(button(), easeOutBack((now - state.nextAt) / 0.4) * (1 + 0.05 * Math.sin(now * 4)));
    }

    function hintText() {
      const q = state.q;
      const shown = state.solved && now >= state.solvedAt;
      if (shown) return state.kind === 'perch' ? 'さかなを つかまえた！' : 'いちばん みじかい！';
      if (state.solved) return '';
      if (state.kind === 'compare') {
        return state.flown.length ? 'ほかの みちも とんで くらべよう' : 'みずを くんで すへ とどけよう。いちばん みじかい みちは？';
      }
      if (state.kind === 'mirror') {
        if (state.tries > 0 && !state.fly) return 'もっと みじかい みちが あるよ';
        return q.fish ? 'さかなまで いちばん みじかい みちは？' : 'いちばん みじかい みちを とぼう';
      }
      if (state.fly) return '';
      if (state.paths.length) return 'さかなに あたらなかったね。もう いちど';
      const ask = 'どこから とべば さかなを つかまえられる？';
      return state.qi === 0 ? 'カモメは いつも いちばん みじかい みちを とぶよ\n' + ask : ask;
    }

    function drawHint() {
      const text = hintText();
      if (!text) return;
      const lines = Euclid.lang.say(text).split('\n');
      const sc = view.scene;
      const cx = sc.x + sc.w / 2;
      let fs = geo.clamp(Math.min(view.w, view.h) * 0.03, 14, 22);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const measure = function () {
        ctx.font = '800 ' + fs + 'px ' + FONT;
        return Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
      };
      const room = sc.w - 40;
      let tw = measure();
      if (tw > room) {
        fs *= room / tw;
        tw = measure();
      }
      const lh = fs * 1.4;
      const bh = fs * 1.75 + lh * (lines.length - 1);
      const top = 62 - fs * 0.875;
      art.wood(ctx, cx, top + bh / 2, tw + fs * 1.6, bh, { lineWidth: 3 });
      ctx.fillStyle = '#5a3d1c';
      lines.forEach(function (l, i) { ctx.fillText(l, cx, 62 + fs * 0.05 + i * lh); });
      ctx.restore();
    }

    function drawMarks() {
      if (state.level.practice) {
        ctx.save();
        ctx.font = '800 16px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        art.wood(ctx, view.w / 2, 23, 112, 28, { dark: true, line: '#7d4c22', lineWidth: 2 });
        ctx.fillStyle = '#ffffff';
        ctx.fillText(Euclid.lang.say('れんしゅう'), view.w / 2, 24);
        ctx.restore();
        return;
      }
      const n = state.marks.length;
      const gap = 30;
      const x0 = view.w / 2 - ((n - 1) * gap) / 2;
      ctx.save();
      const tray = function (x, w, h) { ctx.fillStyle = 'rgba(12, 52, 92, 0.34)'; roundRect(ctx, x, 24 - h / 2, w, h, h / 2); ctx.fill(); }; // 木や雲にまぎれないように
      tray(x0 - 19, (n - 1) * gap + 38, 30);
      tray(view.w - 31 - (levels.FACES - 1) * 18, 22 + (levels.FACES - 1) * 18, 20);
      for (let i = 0; i < n; i++) {
        const x = x0 + i * gap;
        const y = 24;
        let m = state.marks[i];
        if (i === state.qi && state.solved && now < state.solvedAt) m = null; // 答え合わせの前に、結果を出さない
        ctx.lineWidth = 1.5;
        if (m === 'star') {
          ctx.save();
          ctx.translate(x, y);
          goldStar(ctx, 12, 1.5);
          ctx.restore();
        } else {
          ctx.fillStyle = m === 'hit' ? '#4cc3ff' : i === state.qi ? '#ffffff' : 'rgba(255, 255, 255, 0.5)';
          ctx.strokeStyle = m === 'hit' ? '#ffffff' : 'rgba(40, 80, 110, 0.7)';
          ctx.beginPath();
          ctx.arc(x, y, m === 'hit' ? 7.5 : i === state.qi ? 7 : 5.5, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }
      for (let i = 1; i <= levels.FACES; i++) {
        ctx.fillStyle = i === state.face ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        ctx.arc(view.w - 20 - (levels.FACES - i) * 18, 24, 5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // おてほんで手がタップする場所（答えの場所は指さない）
    function demoSpot() { return state.best === 1 ? state.q.d - 1 : 1; }

    function drawDemo() {
      const d = state.demo;
      if (!d) return;
      const t = (now - d.at) / d.len;
      const fade = geo.clamp(t < 0.1 ? t / 0.1 : t > 0.85 ? (1 - t) / 0.15 : 1, 0, 1);
      let p;
      if (d.kind === 'tap') {
        const a = P(demoSpot(), 0);
        const press = Math.sin(geo.clamp((t - 0.35) / 0.3, 0, 1) * Math.PI);
        p = { x: a.x + 4, y: a.y + 26 - press * 20 };
      } else if (d.kind === 'move') {
        // カモメをつかんで、岩だなを上下に動かす手（カモメは動かさない）
        const up = state.perch < levels.MAX_PERCH / 2 ? 1 : -1;
        p = P(0, state.perch + up * 1.4 * Math.sin(easeInOut((t - 0.15) / 0.7) * Math.PI));
      } else {
        const b = button();
        const press = Math.sin(geo.clamp((t - 0.35) / 0.3, 0, 1) * Math.PI);
        p = { x: b.x + 4, y: b.y + 18 - press * 14 };
      }
      ctx.save();
      ctx.globalAlpha = fade * 0.95;
      ctx.translate(p.x, p.y);
      drawHand(ctx, geo.clamp(view.s * 1.2, 44, 66));
      ctx.restore();
    }

    // ---- 描画: 題名とさいごの場面 ----

    // 題名の景色: 左にカモメ、右に巣。水に映っている
    const SHOW = { a: 2.4, b: 1.8, d: 7 };

    function drawTitle() {
      const since = now - state.titleAt;
      const actors = function () {
        const n = P(SHOW.d, SHOW.b);
        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.scale(-1, 1);
        ctx.save();
        ctx.translate(0, view.s * 0.08);
        pics.chick(ctx, view.s * 0.95, 0, Math.sin(now * 4) > 0.2);
        ctx.restore();
        pics.nest(ctx, view.s);
        ctx.restore();
        drawGullAt({ x: 0, y: SHOW.a, flap: null, dir: 1 });
      };
      drawBack();
      actors();
      drawWater(actors);
      drawCorners();
      const cx = view.w / 2;
      const W = Math.min(view.w * 0.92, 860, view.h * 1.2);
      const F = W / 8.7;
      const cy = Math.max(view.h * 0.2, F * 1.7);
      // 題名。漢字にはふりがなを付ける
      const chars = [['水', 'みず'], ['か', ''], ['が', ''], ['み', ''], ['の', ''], ['入', 'い'], ['り', ''], ['江', 'え']];
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      const small = function (text, x, y, size) { // 白いふちの、小さい字
        ctx.font = '900 ' + Math.max(11, Math.round(size)) + 'px ' + MINCHO;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = Math.max(3, size * 0.22);
        ctx.strokeText(text, x, y);
        ctx.fillStyle = '#0f4c7d';
        ctx.fillText(text, x, y);
      };
      small(Euclid.workName, cx, cy - F * 1.28, F * 0.34);
      art.titleRows(ctx, [chars], F, 1.02, { kana: 0.88 })[0].forEach(function (c) {
        const x = cx + c.x;
        const bob = Math.sin(now * 1.6 + c.i * 0.5) * F * 0.03;
        ctx.save();
        ctx.translate(x, cy + bob);
        art.letter(ctx, c.ch, c.F);
        ctx.restore();
        if (c.ruby) small(c.ruby, x, cy - F * 0.73 + bob, F * 0.25);
      });
      ctx.restore();
      const k = easeOutBack((since - 0.3) / 0.4) * (1 + 0.06 * Math.sin(now * 4));
      const b = titleButton();
      if (k > 0) arrowButton(b, k);
      art.starTotal(ctx, cx, b.y - b.r - 34, run, 18);
    }

    // さいご: 育ったひなが、親といっしょに飛び立つ
    function drawEnding() {
      const t = now - state.endingAt;
      const go = easeInOut((t - 1.2) / 3.2);
      const cross = t > 4.4 ? t - 4.4 : 0; // そのあとは、空をゆっくり回る
      const fly = function (from, phase) {
        // 巣・岩だなから、空のまんなかへ
        const ring = { x: SHOW.d / 2 + Math.cos(cross * 0.7 + phase) * 2.1, y: 4.1 + Math.sin(cross * 0.7 + phase) * 0.7 };
        const x = from.x + (ring.x - from.x) * go;
        const y = from.y + (ring.y - from.y) * go + Math.sin(go * Math.PI) * 0.5;
        const dir = cross > 0 ? (Math.sin(cross * 0.7 + phase) > 0 ? -1 : 1) : (ring.x >= from.x ? 1 : -1);
        return { x: x, y: y, dir: dir, flap: go > 0 ? Math.sin(now * 11 + phase) : null };
      };
      const actors = function () {
        const n = P(SHOW.d, SHOW.b);
        ctx.save();
        ctx.translate(n.x, n.y);
        pics.nest(ctx, view.s);
        ctx.restore();
        const young = fly({ x: SHOW.d, y: SHOW.b + 0.3 }, Math.PI);
        if (young.flap === null) young.dir = -1;
        drawGullAt(young, true);
        drawGullAt(fly({ x: 0, y: SHOW.a }, 0), false);
      };
      drawBack();
      actors();
      drawWater(actors);
      drawCorners();
      const W = Math.min(view.w * 0.94, 640, view.h * 1.05);
      const k = easeOutBack((t - 2.4) / 0.5);
      if (k > 0) {
        ctx.save();
        ctx.translate(view.w / 2, view.h * 0.1 + W * 0.03);
        ctx.scale(k, k);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const text = 'ひなが とびたった！', F = W / 10; // 空白は、半分のはば
        const chars = text.split('').map(function (ch) { return ch === ' ' ? null : [ch, '']; });
        art.titleRows(ctx, [chars], F, 1, { gap: 0.5 })[0].forEach(function (c) {
          ctx.save();
          ctx.translate(c.x - F * 0.1, 0); // さいごの「！」が細いので、少し左へ寄せる
          art.letter(ctx, c.ch, c.F, { dark: '#7c2f14', mid: '#dd6236' });
          ctx.restore();
        });
        ctx.restore();
      }
      if (t > 3.5) {
        const b = titleButton();
        arrowButton(b, easeOutBack((t - 3.5) / 0.4) * (1 + 0.05 * Math.sin(now * 4)));
        art.starTotal(ctx, view.w / 2, b.y - b.r - 34, run, 18);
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
      drawBack();
      drawWater(drawActors);
      if (state.q.fish) {
        // 魚。つかまえたら、カモメといっしょに帰る
        const caught = state.solved && !state.fly;
        const p = caught ? P(gullPose().x, gullPose().y) : P(state.q.d, -state.q.b);
        const home = caught && now - state.landedAt > 1.05;
        ctx.save();
        ctx.translate(caught ? p.x + gullPose().dir * view.s * 0.75 : p.x + Math.sin(now * 1.4) * 1.5, p.y - (caught ? view.s * 0.08 : 0));
        ctx.scale(-side() * (home ? -1 : 1), 1);
        pics.fish(ctx, view.s * (caught ? 0.6 : 0.95));
        ctx.restore();
      }
      drawPaths();
      drawSpots();
      drawPerches();
      if (!state.q.fish) drawNest(state.q.b);
      drawBubble();
      drawGullAt(gullPose());
      drawCatch();
      drawEffects();
      drawCorners();
      drawPanel();
      drawFire();
      drawNext();
      drawHint();
      drawMarks();
      drawDemo();
      if (!state.level.practice) Euclid.faceBanner.draw(ctx, view.w, view.h, state.face - 1, levels.FACES, now - state.faceAt);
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
        P: P,
        button: button,
        titleButton: titleButton,
        nextReady: nextReady,
        busy: busy,
        calm: function () { return state.calm; },
        flipK: flipK,
        fanAngles: fanAngles,
        dotsAt: dotsAt,
        panelGeom: panelGeom,
        hintText: hintText,
        demoSpot: demoSpot,
        now: function () { return now; },
        run: run,
      },
    };
  }

  // 島の地図の絵に使う
  Euclid.games = Euclid.games || {};
  Euclid.games.water = { create: create, drawGull: pics.gull };
})(typeof self !== 'undefined' ? self : this);
