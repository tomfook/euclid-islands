// 「夕日のトーテム」の夜の面（面2・面3「かげえの とびら」）。js/shadow.js が、面1のあとに呼び出す。
// たき火と岩のかべの間に板を置くと、大きな影がかべに映る。扉の白い石を、影でぴったりかくすと、扉が開く。
//
// 学びの芯（用語は画面に出さない）: 相似。大きさを変えても、角は変わらない。長さの比も変わらない。
//   面1が角、面2が長さの比、面3が大きさ（倍率）のそろえ方、と分ける（作者の判断、2026-12-17）
//   比: 板に、同じ大きさの ますが、はじめから付いている（drawGrid）。選ぶときに、どの板が石と同じ ほそながさかを、ますを手がかりに考える。
//       石には ますを かかない（作者の判断）
//       影が大きくなると、板のますもいっしょに大きくなる。どの長さも同じだけ大きくなるので、よこも たても 石とそろう板だけが合う。
//       当たったら、小さい板と大きい形に、同じ数の ますを残す。1ますは、よこも たても 2ばい（3ばい）になっている。
//       長四角は、角がどれも同じでも、ほそながさがちがうと外れる
//   倍率: 積む面では、どの段も同じ倍率にそろえないと外れる。板の ますを手がかりに、理由をもって選ぶ（作者の注文、2026-12-17。
//       はじめは ますが無く、見た感じだけで選んでいた）:
//       積む前は、石の段どうしの はば（同じか、2ばいか、3ばい）を目で読み、板の ますでも そうなる組をさがす
//       外れたら、いちばん下の はばを石に合わせて止め、影の ますを石の上までのばす（drawShadow）。石の段が なんます分かが読める。
//       石に ますが出るのは、このときだけ。数えられるように、次に板をさわるまで消えない
//   当たったら、板の形が光の中をそのまま大きくなって、石に重なるところを見せる（drawSwell）。
//     扉が開いたあとも、小さい形と大きい形に、同じ数の ます（さいごの問題では、角の扇も）を残す（drawKept）。
//
// 遊びの流れ:
//   面2（pick・2問）: 板を1まい選んで、火の前へ運ぶ。火に近いほど影が大きい。
//     はじめに、子どもが火のほうへ歩き、かべの影が大きくなるのを見せる（何が起きる場所かを、文を読まずに分かるようにする）
//     合う板なら、ちょうどの所でカチッと止まり、扉が開く。合わない板は、はなすと、自分で「横が合う所」「高さが合う所」へ動いて見せる
//   面3（build・4問）: 板を積んで、白い石と同じ形の小さいトーテムを作り、火をつけてたしかめる。
//     積んでいる間は火が小さく、影は出ない（影を見ながら1まいずつ合わせる遊びにしない）。
//     外れたら、火がついたまま止まる（たしかめる番）。火を消すと、また積む番になる。いまどちらの番かは、ボタン（ひを つける／ひを けす）と、
//     ござの板のこさで見せる。火がついている間に板をタップしても、火が消えるだけ（積むつもりのない板が、乗ってしまわない）
//     どの段の板も、石と同じ形だけでは足りず、大きさ（倍率）がそろっていないと合わない（山場）。さいごは、積み足しても同じ形の三角
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - かべと平行な面は、どこにあっても同じ縮尺でかく（ななめ投影）。板がかべに近くても遠くても、板の絵の大きさは変わらない。変わるのは影だけ
//   - 画面の上でも、影は火（F）を中心に板を大きくした形。光の線は、火・板の角・影の角を、本当に通る
//   - 合わない板を、合ったように見せない。止めたり、寄せたりするのは、合う板だけ
//   - 同じ形でも小さすぎてとどかないときは、「形がちがう」とは言わない
//
// 長さの単位は、いちばん高い白い石の高さを 36 とする（js/shadow-night-levels.js）。画面への変換は、かべの点 wall() と、床の点 floor() が行う。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const geo = Euclid.geo;
  const levels = Euclid.shadowNightLevels;
  const art = Euclid.scenery;
  const pics = Euclid.shadowArt;
  const hands = Euclid.games.shadow; // 指さす手と、角の扇（面1と同じ絵）

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const FIRE = levels.FIRE;
  const DMAX = levels.placeFor(levels.KMAX);
  const STAND = 17; // 積む面: トーテムを積む台の、かべからの長さ
  const SNAP = 0.8; // 合う板が、ちょうどの所に止まる近さ
  const SPEED = 15; // 板が自分で動く速さ（1秒に）
  const HOLD = 2.2; // 合わない所で止まって見せる時間（積む面では、このあとも、板をさわるまで止まっている）
  const KINDLE = 1.2; // 夜のはじめに、火がもえあがる時間
  const INTRO = 4.6; // はじめに、子どもが火へ歩く時間
  const LOOK = 0.5; // 選ぶ面: 合わない板を、この時間より長く火の前に置いたら、1回と数える
  const SWELL = 1.4; // ぴったり重なったあと、板の形が大きくなって石に重なるまで
  const OPEN_AT = 3.6; // ぴったり重なってから、扉が開きはじめるまで（その間に、小さい形と大きい形の ますを見くらべる）
  const OPENING = 1.1; // 扉が開ききるまで
  const CELL_AT = 1.7; // 選ぶ面: ぴったり重なってから、1ますどうしを光らせるまで
  const NEXT_AFTER = 2.3; // 扉が開きはじめてから、次へのボタンが出るまで
  const TIP = 6; // 上の角の扇の半径。どの大きさの形にも、同じ半径でかく（同じ角なら、同じ絵になる）
  const BASE = 3; // 地面の角の扇の半径
  const FRIENDS = ['たいこ', 'おめん', 'ちょうちん', 'ふえ', 'はた', 'はなかざり']; // 扉から出てくる友だち（問題の順）

  function ease(t) {
    t = geo.clamp(t, 0, 1);
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function easeOutBack(t) {
    t = geo.clamp(t, 0, 1);
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  }

  function lerp(a, b, t) { return a + (b - a) * t; }

  // options:
  //   random, face（1: 選ぶ面、2: 積む面）, before（この前にある面の数。ふだの番号に足す）
  //   onStar(face, 何問め（0 から）, 星か): 1問解けたとき / onClear(): 全部の問題が解けたとき（onStar のあとに呼ぶ）
  //   onEnd(): 全部終わって、次へのボタンが押されたとき（呼ぶ側が destroy する）
  function create(canvas, options) {
    const random = options.random;
    const before = options.before;
    const total = before + levels.FACES.length;
    const ctx = canvas.getContext('2d');
    let scene = null; // 描きためた絵 { key, back: 岩かべと砂, door: { box, frame, leaf, lit, moon, x, y }, mat }
    const dark = document.createElement('canvas'); // 子どもの影をぬるための、下がき
    const view = { w: 1, h: 1, dpr: 1, s: 1, cx: 0, wy: 0, button: null };
    const state = {};
    let now = root.performance.now() / 1000;
    let last = now;
    let activePointer = null;
    let rafId = 0;
    const known = { put: false, stack: false, fire: false, pull: false }; // やり方を、この子がもう知っているか

    // face: 面の番号（1 から）
    function startFace(face) {
      state.face = face;
      state.faceAt = now;
      state.level = levels.build(levels.FACES[face - 1], random);
      state.kind = state.level.kind; // 'pick'（1まい選ぶ）/ 'build'（積む）
      state.marks = state.level.questions.map(function () { return null; }); // null / 'hit' / 'star'
      state.lit = face === 1 ? 0 : 1; // 火の大きさ（0: 小さい、1: もえている）。はじめは、火をつけるところから
      startQuestion(0);
      if (face === 1) state.introAt = now + Euclid.faceBanner.LENGTH + KINDLE;
    }

    function startQuestion(i) {
      state.qi = i;
      state.q = state.level.questions[i];
      state.introAt = -100;
      state.stack = []; // 火の前にある板（下から順。選ぶ面では1まいまで）
      state.d = state.kind === 'build' ? STAND : 0; // 火の前の板の、かべからの長さ
      state.auto = null; // 板が自分で動くとき { list, i, hold, wait }
      state.look = 0; // 選ぶ面: いまの板を、火の前に置いている時間
      state.tries = 0; // 外れた回数
      state.missed = null; // 積む面: さいごに外れたわけ（levels.why）
      state.drag = null;
      state.solvedAt = -1;
      state.quietSince = now;
      layout();
      state.pos = state.q.pieces.map(function (p, k) { return slot(k); });
    }

    function introOn() { return now < state.introAt + INTRO; }
    function solved() { return state.solvedAt >= 0; }
    // 扉の開きぐあい（0〜1）
    function doorOpen() { return solved() ? ease((now - state.solvedAt - OPEN_AT) / OPENING) : 0; }
    function nextReady() { return solved() && now > state.solvedAt + OPEN_AT + NEXT_AFTER; }
    // 板に付いている ますの、1つの辺
    function cell() { return state.kind === 'build' ? levels.BUILD_CELL : levels.CELL; }

    function layers() { return state.stack.map(function (i) { return state.q.pieces[i]; }); }

    // いちばん広い所のはば
    function wideOf(list) { return Math.max.apply(null, list.map(function (l) { return Math.max(l.b, l.t); })); }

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
      const wide = w >= h * 1.1;
      view.wide = wide;
      const head = 104; // しるしの列と、ひとことの分
      const R = geo.clamp(Math.min(w, h) * 0.06, 28, 46);
      const tall = 5 + 36 + FIRE + (wide ? 8 : 34); // 扉のふち・白い石・床・（縦長では、板を置く所）
      view.s = Math.max(0.5, Math.min((h - head) / tall, wide ? w / 138 : w / 70)); // 画面がごく小さいときも、負にしない
      const spare = h - head - tall * view.s;
      view.cx = wide ? (w - 138 * view.s) / 2 + 31 * view.s : w / 2;
      view.wy = head + spare * 0.5 + 41 * view.s;
      view.button = { x: w - R - 18, y: wide ? view.wy - 12 * view.s : view.wy + 14 * view.s, r: R };
      paintScene();
    }

    // かべの点（x: まんなかからの横、y: 床からの高さ）→ 画面
    function wall(x, y) { return { x: view.cx + x * view.s, y: view.wy - y * view.s }; }

    // かべから d はなれた床の上の点 → 画面。かべと平行な面は、どこでも同じ縮尺
    function floor(x, d) { return { x: view.cx + x * view.s, y: view.wy + d * view.s }; }

    // 板を置いておく所（底のまんなか）。積む面は2列
    function slot(k) {
      const all = state.q.pieces;
      const rows = state.kind === 'build' ? 2 : 1;
      const cut = Math.ceil(all.length / rows);
      const row = Math.floor(k / cut);
      const from = row * cut;
      const list = all.slice(from, from + cut);
      const sum = list.reduce(function (a, p) { return a + p.b; }, 0);
      const gap = view.wide ? 6 : rows > 1 ? geo.clamp((64 - sum) / (list.length - 1), 5, 7) : 4; // 縦長の画面の はばは 70
      const total = sum + gap * (list.length - 1);
      let x = (view.wide ? 69 : 0) - total / 2;
      for (let i = 0; i < k - from; i++) x += list[i].b + gap;
      const d = rows === 1 ? (view.wide ? FIRE - 4 : FIRE + 28) : (view.wide ? 17 : FIRE + 17) + row * (view.wide ? 17 : 13);
      return floor(x + list[k - from].b / 2, d);
    }

    // 火の前の n まいめの板の、底のまんなか。積む面で板を差しこむときは、その分をあける
    function stackPlace(n) {
      const g = state.drag;
      let y = 0;
      for (let i = 0; i < n; i++) y += state.q.pieces[state.stack[i]].h;
      if (g && g.hover >= 0 && g.hover <= n) y += state.q.pieces[g.i].h;
      const c = floor(0, state.d);
      return { x: c.x, y: c.y - y * view.s };
    }

    function firePoint() { return floor(0, FIRE); }

    // ---- 板を動かす ----

    // 選ぶ面: 板 i を、火の前の d の所に置く
    function putOn(i, d) {
      if (state.stack[0] !== i) {
        state.stack = [i];
        state.look = 0;
      }
      state.d = d;
      known.put = true;
    }

    // 選ぶ面: 板 i の影が、石にぴったり重なる場所。無ければ null
    function fitPlace(i) {
      const one = [state.q.pieces[i]];
      return levels.solves(one, state.q.hole) ? levels.stops(one, state.q.hole)[0].d : null;
    }

    // 火の前の板が、自分で動く道すじを決める
    function startAuto(wait) {
      const list = state.kind === 'build' ? [levels.firstStop(layers(), state.q.hole)] : levels.stops(layers(), state.q.hole);
      state.auto = { list: list, i: 0, hold: 0, wait: wait };
    }

    // 積む面: 火をつける
    function ignite() {
      if (state.kind !== 'build' || !state.stack.length || state.auto || solved()) return;
      known.fire = true;
      state.missed = null;
      startAuto(0.7);
    }

    // 積む面: 外れて、火がついたまま止まっているか（「ひを けす」が出る）
    function canDouse() { return state.kind === 'build' && !!state.auto && state.missed !== null && !state.drag && !solved(); }

    // 積む面: 火を消して、積む番にもどる
    function douse() { state.auto = null; }

    // 積む面: 積んだ板 at を、火の前から外す
    function pull(at) {
      state.stack.splice(at, 1);
      known.pull = true;
    }

    function solve() {
      state.d = levels.stops(layers(), state.q.hole)[0].d;
      state.auto = null;
      state.drag = null;
      state.solvedAt = now;
      state.marks[state.qi] = state.tries ? 'hit' : 'star';
      options.onStar(state.face, state.qi, !state.tries);
      if (state.face === levels.FACES.length && state.qi + 1 === state.level.questions.length) options.onClear();
    }

    // いま、合わないことを見せて止まっている所（{ kind, k }）。止まっていなければ null
    function showing() {
      const a = state.auto;
      return a && a.hold > 0 ? a.list[a.i] : null;
    }

    function tick() {
      const dt = geo.clamp(now - last, 0, 0.1);
      last = now;
      const build = state.kind === 'build';
      if (now - state.faceAt > Euclid.faceBanner.LENGTH) {
        const want = !build || state.auto || solved() ? 1 : 0;
        state.lit += geo.clamp(want - state.lit, -dt * 1.4, dt * 2.5);
      }
      if (build && !state.auto && !solved()) state.d += (STAND - state.d) * Math.min(1, dt * 6);
      if (state.auto) runAuto(state.auto, dt);
      state.pos.forEach(function (p, k) {
        if (state.drag && state.drag.moved && state.drag.i === k && state.stack.indexOf(k) < 0) return; // 指についていく
        const n = state.stack.indexOf(k);
        const t = n < 0 ? slot(k) : stackPlace(n);
        const e = n >= 0 && (!build || state.auto || solved()) ? 1 : Math.min(1, dt * 14);
        p.x += (t.x - p.x) * e;
        p.y += (t.y - p.y) * e;
      });
      if (!build && state.stack.length && !solved() && fitPlace(state.stack[0]) === null) {
        const before = state.look;
        state.look += dt;
        if (before <= LOOK && state.look > LOOK) state.tries += 1;
      }
    }

    function runAuto(a, dt) {
      state.quietSince = now;
      if (a.wait > 0) {
        a.wait -= dt;
        return;
      }
      const goal = a.list[a.i];
      if (a.hold > 0) {
        a.hold += dt;
        if (a.hold < HOLD) return;
        if (a.i + 1 < a.list.length) {
          a.i += 1;
          a.hold = 0;
          return;
        }
        // 積む面では、影を残しておく（石が なんます分かを数えられるように。板をさわると消える）
        if (state.kind === 'build') state.missed = state.missed || levels.why(layers(), state.q.hole);
        else state.auto = null;
        return;
      }
      const step = SPEED * dt;
      if (Math.abs(goal.d - state.d) > step) state.d += Math.sign(goal.d - state.d) * step;
      else {
        state.d = goal.d;
        if (goal.kind === 'both') {
          solve();
          return;
        }
        if (state.kind === 'build' && a.i === 0) state.tries += 1;
        a.hold = 1e-6;
      }
    }

    // ---- 入力（Pointer Events だけ） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    // さわった所の板。指が少しずれていても拾うが、火や「ひを つける」「ひを けす」の上では、板そのものに乗っているときだけ
    function plateAt(sp) {
      let best = -1;
      let bd = Infinity;
      const reach = (canIgnite() || canDouse()) && (onFireTag(sp) || geo.dist(sp, firePoint()) < 7 * view.s) ? 0 : 26;
      state.q.pieces.forEach(function (p, i) {
        const c = state.pos[i];
        const hw = (p.b * view.s) / 2;
        const dx = Math.max(0, Math.abs(sp.x - c.x) - hw);
        const dy = Math.max(0, c.y - p.h * view.s - sp.y, sp.y - c.y);
        const d = Math.hypot(dx, dy);
        if (d <= reach && d < bd) {
          bd = d;
          best = i;
        }
      });
      return best;
    }

    function moveDrag(sp) {
      const g = state.drag;
      const a = { x: sp.x + g.dx, y: sp.y + g.dy };
      if (state.kind === 'build') {
        state.pos[g.i] = a;
        const h = state.q.pieces[g.i].h;
        const near = Math.abs(a.x - view.cx) < 22 * view.s && a.y > view.wy - 26 * view.s && a.y < view.wy + (FIRE - 4) * view.s;
        if (!near || state.stack.length >= levels.MAX_STACK) {
          g.hover = -1;
          return;
        }
        // まんなかが自分より低い板の上に入る。自分より ひくい板とは、足もとの高さでくらべる（平たい かさの下に、高い あしを差しこめるように）
        const base = floor(0, STAND).y;
        let y = 0;
        let n = 0;
        state.stack.forEach(function (k) {
          const kh = state.q.pieces[k].h;
          if (y + (kh - Math.min(h, kh)) / 2 < (base - a.y) / view.s) n += 1;
          y += kh;
        });
        g.hover = n;
        return;
      }
      const inside = Math.abs(a.x - view.cx) < 24 * view.s && a.y > view.wy - 14 * view.s && a.y < view.wy + (FIRE + 4) * view.s;
      if (!inside) {
        if (state.stack[0] === g.i) state.stack = [];
        state.pos[g.i] = a;
        g.prev = null;
        return;
      }
      const d = geo.clamp((a.y - view.wy) / view.s, 0, DMAX);
      putOn(g.i, d);
      const f = fitPlace(g.i);
      // ちょうどの所を通りすぎても止まる（位置合わせの作業にしない）
      if (f !== null && (Math.abs(d - f) <= SNAP || (g.prev !== null && (g.prev - f) * (d - f) < 0))) {
        solve();
        return;
      }
      g.prev = d;
    }

    // 持っている板を置く。moved でなければ、タップ
    function drop(g) {
      if (solved()) return;
      const at = state.stack.indexOf(g.i);
      if (state.kind === 'build') {
        if (g.moved) {
          if (g.hover >= 0) state.stack.splice(g.hover, 0, g.i);
        } else if (g.lit) return; // 火がついていたら、火が消えるだけ
        else if (at >= 0) pull(at); // 積んだ板をタップすると、もどる
        else if (state.stack.length < levels.MAX_STACK) state.stack.push(g.i);
        if (state.stack.length) known.stack = true;
        return;
      }
      if (!g.moved && at < 0) putOn(g.i, 0); // タップでも、火の前へ運べる
      if (state.stack[0] === g.i) startAuto(0);
    }

    function abandon() {
      const g = state.drag;
      state.drag = null;
      state.tap = null;
      activePointer = null;
      if (g && g.moved) drop(g);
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
      state.tap = sp;
      state.quietSince = now;
      if (solved()) return;
      state.introAt = -100; // さわったら、はじめの場面は終わり
      const i = plateAt(sp);
      if (i < 0) return;
      const lit = !!state.auto; // 火がついている間にさわったか
      state.auto = null;
      const at = state.stack.indexOf(i);
      if (state.kind === 'pick' && at < 0) state.stack = [];
      const c = state.pos[i];
      state.drag = { i: i, dx: c.x - sp.x, dy: c.y - sp.y, start: sp, moved: false, lit: lit, hover: -1, prev: at >= 0 ? state.d : null };
    }

    function onMove(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      state.quietSince = now;
      if (!state.drag) return;
      const sp = eventPoint(e);
      if (!state.drag.moved && geo.dist(sp, state.drag.start) < 8) return;
      if (!state.drag.moved) {
        state.drag.moved = true;
        const at = state.stack.indexOf(state.drag.i);
        if (state.kind === 'build') {
          state.missed = null;
          if (at >= 0) pull(at);
        }
      }
      moveDrag(sp);
    }

    function release(e) {
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* すでに外れている */ }
      activePointer = null;
    }

    function onUp(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      const sp = eventPoint(e);
      const g = state.drag;
      const tap = state.tap;
      release(e);
      state.drag = null;
      state.tap = null;
      state.quietSince = now;
      if (g) {
        drop(g);
        return;
      }
      if (tap && geo.dist(tap, sp) <= 12) handleTap(sp);
    }

    function onCancel(e) {
      if (e.pointerId !== activePointer) return;
      release(e);
      abandon();
    }

    function onLostCapture(e) { if (e.pointerId === activePointer) abandon(); }
    function onHidden() { if (activePointer !== null) abandon(); }

    function handleTap(sp) {
      if (nextReady() && geo.dist(sp, view.button) <= view.button.r + 14) {
        if (state.qi + 1 < state.level.questions.length) startQuestion(state.qi + 1);
        else if (state.face < levels.FACES.length) startFace(state.face + 1);
        else options.onEnd();
        return;
      }
      if (geo.dist(sp, firePoint()) < Math.max(44, 10 * view.s) || onFireTag(sp)) {
        if (canDouse()) douse();
        else ignite();
      }
    }

    // ---- 描画 ----

    function poly(points) {
      points.forEach(function (p, i) {
        if (i) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
      });
      ctx.closePath();
    }

    // 積んだ形の輪郭を、底のまんなか c に、k 倍でおいた角（画面）
    function shapeAt(list, c, k) {
      return levels.outline(list).map(function (p) { return { x: c.x + p[0] * k * view.s, y: c.y - p[1] * k * view.s }; });
    }

    function holePoints() { return shapeAt(state.q.hole, wall(0, 0), 1); }

    // 動かない絵を描きためる。岩かべと砂は、画面の大きさがかわったときだけ。扉とござは、問題ごと
    function paintScene() {
      const s = view.s, dpr = view.dpr, key = [view.w, view.h, dpr].join();
      const back = scene && scene.key === key ? scene.back : art.sheet(view.w, view.h, dpr, function (c) {
        pics.rockWall(c, { w: view.w, h: view.h, s: s, cx: view.cx, wy: view.wy, wide: view.wide, fire: floor(0, FIRE), far: DMAX + 2 });
      });
      // 扉。絵の左上は、画面の点にそろえる
      const hw = wideOf(state.q.hole) / 2 + 5, a = wall(-hw, doorTop()), b = wall(hw, 0), pad = 8 * s;
      const box = { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
      const x0 = Math.floor((a.x - pad) * dpr) / dpr, y0 = Math.floor((a.y - pad) * dpr) / dpr;
      const part = function (paint) { return art.sheet(b.x + pad - x0, b.y + pad - y0, dpr, function (c) { c.translate(-x0, -y0); paint(c); }); };
      const hole = function (c) { const p = holePoints(); c.beginPath(); p.forEach(function (q) { c.lineTo(q.x, q.y); }); c.closePath(); };
      const door = {
        box: box, x: x0, y: y0,
        frame: part(function (c) { pics.frame(c, box, s); }),
        leaf: part(function (c) { pics.leaf(c, box, s, hole, drawSeams, false); }),
        lit: part(function (c) { pics.leaf(c, box, s, hole, drawSeams, true); }),
        moon: part(function (c) { pics.moonlit(c, s, hole, drawSeams); }),
      };
      const m = matCorners(), mx = Math.floor((m[3][0] - 4 * s) * dpr) / dpr, my = Math.floor((m[0][1] - 3 * s) * dpr) / dpr;
      const mat = { x: mx, y: my, img: art.sheet(m[2][0] + 4 * s - mx, m[2][1] + 4 * s - my, dpr, function (c) { c.translate(-mx, -my); pics.mat(c, m, s); }) };
      scene = { key: key, back: back, door: door, mat: mat };
    }

    function stamp(img, x, y) { art.stamp(ctx, img, x, y, view.dpr); }

    // 扉の高さ（石が低いときは、扉も低い。友だちが入る高さはある）
    function doorTop() { return Math.max(28, levels.heightOf(state.q.hole) + 4); }

    // 扉。open: 開きぐあい（0〜1）。glow: 白い石の光り方（0〜1）
    function drawDoor(open, glow) {
      const d = scene.door, box = d.box, mid = box.x + box.w / 2;
      const halves = function (img) {
        if (!open) { stamp(img, d.x, d.y); return; }
        [-1, 1].forEach(function (k) { // まんなかから左右へ開く。開ききっても、戸のはしは少し見えている
          const dx = k * open * box.w * 0.42;
          ctx.save();
          ctx.beginPath();
          ctx.rect((k < 0 ? box.x : mid) + dx, box.y, box.w / 2, box.h);
          ctx.clip();
          stamp(img, d.x + dx, d.y);
          ctx.restore();
        });
      };
      stamp(d.frame, d.x, d.y);
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();
      if (open) pics.room(ctx, box);
      if (glow < 1) halves(d.leaf);
      if (glow > 0) {
        ctx.globalAlpha = glow;
        halves(d.lit);
      }
      ctx.restore();
    }

    // 扉から出てくる友だち。扉が開ききるまでは、開いた戸の間にだけ見える。
    // 積む面では、積んだ板が扉の前にあるので、開ききったら、となりへ歩いて出る（ますも、友だちも、かくれない）
    function drawGuest(open) {
      if (open <= 0) return;
      const build = state.kind === 'build';
      const hw = wideOf(state.q.hole) / 2 + 5;
      const a = wall(-hw * 0.84 * open, doorTop());
      const b = wall(hw * 0.84 * open, 0);
      const out = build ? ease((now - state.solvedAt - OPEN_AT - OPENING) / 0.9) : 0;
      const p = wall(0, 1);
      ctx.save();
      if (!out) {
        ctx.beginPath();
        ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
        ctx.clip();
      }
      ctx.translate(p.x + out * Math.min((hw + 6) * view.s, view.w - view.cx - 7 * view.s), p.y + out * 4 * view.s);
      // うしろの大きい形と ますが見えるように、小さめにする
      pics.drawFriend(ctx, Math.min(hw * 1.2, 24, build ? 14 : levels.heightOf(state.q.hole) * 0.5) * view.s, friendNo(), now * 5);
      ctx.restore();
    }

    // 暗い間も、白い石だけは月明かりで白く見える（めざす形を見失わない）
    function drawMoonlit(k) {
      ctx.save();
      ctx.globalAlpha = k;
      stamp(scene.door.moon, scene.door.x, scene.door.y);
      ctx.restore();
    }

    // 白い石の、段のさかい目
    function drawSeams(c) {
      let y = 0;
      const hole = state.q.hole;
      c.lineWidth = Math.max(1.5, view.s * 0.35);
      c.strokeStyle = 'rgba(74, 44, 54, 0.4)';
      hole.slice(0, -1).forEach(function (l, i) {
        y += l.h;
        const half = Math.min(l.t, hole[i + 1].b) / 2;
        const p0 = wall(-half, y);
        const p1 = wall(half, y);
        c.beginPath();
        c.moveTo(p0.x, p0.y);
        c.lineTo(p1.x, p1.y);
        c.stroke();
      });
    }

    // いまの問題で出てくる友だち
    function friendNo() { return (state.face === 1 ? 0 : levels.FACES[0].questions.length) + state.qi; }

    // 積む台と、板を置く場所のしるし
    function drawPlace() {
      const s = view.s;
      ctx.save();
      if (state.kind === 'build') {
        const c = floor(0, state.d);
        ctx.save();
        ctx.translate(c.x, c.y);
        pics.stand(ctx, s);
        ctx.restore();
      }
      if (!state.stack.length && !solved() && !introOn()) {
        const c = floor(0, STAND);
        const r = s * (5 + 0.5 * Math.sin(now * 4));
        ctx.strokeStyle = '#fff6df';
        ctx.fillStyle = 'rgba(255, 246, 223, 0.22)';
        ctx.lineWidth = Math.max(2, s * 0.45);
        ctx.setLineDash([s * 1.4, s * 1.1]);
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, r * 1.5, r * 0.75, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 板の影と、光の線
    function drawShadow(alpha) {
      const list = layers();
      const s = view.s;
      const k = levels.magnify(state.d);
      const c = wall(0, 0);
      const foot = floor(0, state.d);
      const tips = shapeAt(list, c, k);
      const half = (list[0].b * s) / 2;
      ctx.save();
      ctx.globalAlpha = alpha;
      // 床の影（板の足もとから、かべまで）
      ctx.fillStyle = 'rgba(35, 18, 45, 0.45)';
      ctx.beginPath();
      poly([{ x: foot.x - half, y: foot.y }, { x: c.x - half * k, y: c.y }, { x: c.x + half * k, y: c.y }, { x: foot.x + half, y: foot.y }]);
      ctx.fill();
      ctx.fillStyle = 'rgba(28, 14, 40, 0.86)';
      ctx.beginPath();
      poly(tips);
      ctx.fill();
      const at = showing();
      const measure = state.kind === 'build' && at && at.kind === 'foot'; // 影の ますで、石をはかる
      // 止まって見せている間は、はみ出した所を赤く、足りない所を青く光らせる
      if (at) {
        const beat = measure ? 0.78 + 0.07 * Math.sin(now * 4) : 0.5 + 0.35 * Math.sin(now * 6); // はかる間は、こくしておく（うすいと、ますの線が見えない）
        [[tips, holePoints(), 'rgba(255, 70, 50, '], [holePoints(), tips, 'rgba(70, 190, 255, ']].forEach(function (m) {
          ctx.save();
          ctx.beginPath();
          poly(m[0]);
          ctx.clip();
          ctx.beginPath();
          ctx.rect(0, -view.h, view.w, view.h * 2);
          poly(m[1]);
          ctx.fillStyle = m[2] + beat.toFixed(3) + ')';
          ctx.fill('evenodd');
          ctx.restore();
        });
      }
      // 白い石のふちは、影の上からも見える
      ctx.beginPath();
      poly(holePoints());
      ctx.strokeStyle = 'rgba(255, 246, 223, 0.75)';
      ctx.lineWidth = Math.max(1.5, s * 0.3);
      ctx.stroke();
      // 光の線: 火から、板の角を通って、影の角まで
      const f = firePoint();
      ctx.strokeStyle = tips.length > 5 ? 'rgba(255, 226, 130, 0.32)' : 'rgba(255, 226, 130, 0.55)';
      ctx.lineWidth = Math.max(1, s * 0.22);
      ctx.beginPath();
      tips.forEach(function (t) {
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(t.x, t.y);
      });
      ctx.stroke();
      if (!solved()) {
        // 板のますも、影といっしょに大きくなる。積む面で外れたときは、同じ ますを石の上までのばして、石の段が なんます分かを見せる
        drawGrids(list, c, k, 1, measure ? 'rgba(255, 238, 196, 0.35)' : 'rgba(255, 238, 196, 0.6)', 0.26);
        if (measure) drawGrids(state.q.hole, c, 1, k, 'rgba(255, 250, 225, 0.95)', 0.36);
      }
      ctx.restore();
    }

    // 形（list を、底のまんなか c に、k 倍でおいたもの）の、大きくなっても変わらない所のしるし
    //   ます: 形が大きくなると、ますも大きくなるが、よこと たての ますの数は変わらない
    function drawKept(list, c, k) {
      if (state.kind === 'pick') drawCellLight(shapeAt(list, c, k));
      drawGrids(list, c, k, 1, 'rgba(90, 39, 22, 0.75)', 0.3);
    }

    //   積む面のさいごの問題（大きな三角）: 3つの角の扇（大きさによらず、扇の半径は同じ。見くらべるのは上の角なので、大きくかく）
    function drawFans(list, c, k) {
      const pts = shapeAt(list, c, k);
      pts.forEach(function (p, i) { hands.drawFan(ctx, p, pts[(i + 2) % 3], pts[(i + 1) % 3], view.s * (i === 1 ? TIP : BASE), i === 1 ? hands.FAN_TOP : hands.FAN_GROUND); });
    }

    // 積んだ形 list を、底のまんなか c に、k 倍でおいたときの、段ごとの ます。
    // by: ますの大きさを、板の ますの何ばいにするか（石を、影の ますではかるとき。ほかは、形といっしょに大きくなるので 1）
    function drawGrids(list, c, k, by, color, width) {
      let y = 0;
      list.forEach(function (l) {
        drawGrid(shapeAt([l], { x: c.x, y: c.y - y * k * view.s }, k), { b: l.b / by, h: l.h / by }, color, width);
        y += l.h;
      });
    }

    // 1つの形の中の ますの線。pts: 形の輪郭（画面）、l: もとの形（ますの数は、もとの大きさで決まる）
    function drawGrid(pts, l, color, width) {
      const f = gridFrame(pts, l);
      ctx.save();
      ctx.beginPath();
      poly(pts);
      ctx.clip();
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, view.s * width);
      ctx.beginPath();
      for (let i = 1; i < f.nx; i++) {
        ctx.moveTo(f.x + i * f.w, f.y);
        ctx.lineTo(f.x + i * f.w, f.y - f.ny * f.h);
      }
      for (let i = 1; i < f.ny; i++) {
        ctx.moveTo(f.x, f.y - i * f.h);
        ctx.lineTo(f.x + f.nx * f.w, f.y - i * f.h);
      }
      ctx.stroke();
      ctx.restore();
    }

    // ますの数（nx, ny）と、画面での1ますの大きさ（w, h）。左下の角が (x, y)
    function gridFrame(pts, l) {
      const nx = l.b / cell();
      const ny = l.h / cell();
      return { nx: nx, ny: ny, w: (pts[pts.length - 1].x - pts[0].x) / nx, h: (pts[0].y - pts[1].y) / ny, x: pts[0].x, y: pts[0].y };
    }

    // 当たったあと: 小さい板と大きい形の、同じ所の1ますを光らせる（ますの数は同じで、1ますが よこも たても 2ばいか3ばい）
    function drawCellLight(pts) {
      const t = solved() ? now - state.solvedAt - CELL_AT : -1;
      if (t <= 0) return;
      const f = gridFrame(pts, layers()[0]);
      const i = Math.floor((f.nx - 1) / 2);
      ctx.save();
      ctx.beginPath();
      poly(pts);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 240, 170, ' + (Math.min(1, t * 3) * (0.5 + 0.15 * Math.sin(now * 4))).toFixed(3) + ')';
      ctx.fillRect(f.x + i * f.w, f.y - f.h, f.w, f.h);
      ctx.restore();
    }

    // ぴったり重なったあと: 板の形が、光の中を、火を中心に大きくなりながら、かべの石に重なる。
    // 扉が開いたあとも、光の輪郭としるしが残る（手前の小さい形と、同じしるしが2つならぶ）
    function drawSwell(t, open) {
      const u = ease((t - 0.15) / SWELL);
      if (t < 0.1) return;
      const s = view.s;
      const z = state.d * (1 - u);
      const k = (FIRE - z) / (FIRE - state.d);
      const c = floor(0, z);
      const pts = shapeAt(layers(), c, k);
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.beginPath();
      poly(pts);
      ctx.fillStyle = 'rgba(255, 205, 50, ' + (0.4 * (1 - open)).toFixed(3) + ')';
      ctx.fill();
      if (open > 0) { // 明るいへやの前でも、大きい形のふちが見えるように
        ctx.strokeStyle = 'rgba(122, 58, 14, ' + (0.75 * open).toFixed(3) + ')';
        ctx.lineWidth = Math.max(5, s);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = Math.max(3, s * 0.6);
      ctx.stroke();
      // 段のさかい目も、同じだけ大きくなる
      let y = 0;
      ctx.lineWidth = Math.max(2, s * 0.35);
      ctx.beginPath();
      layers().slice(0, -1).forEach(function (l, i) {
        y += l.h;
        const half = (Math.max(l.t, layers()[i + 1].b) / 2) * k * s;
        ctx.moveTo(c.x - half, c.y - y * k * s);
        ctx.lineTo(c.x + half, c.y - y * k * s);
      });
      ctx.stroke();
      drawKept(layers(), c, k);
      if (state.q.free) drawFans(layers(), c, k);
      ctx.restore();
    }

    // 板（焼き物）。底のまんなかが c
    function drawPlate(i, c, lift) {
      const p = state.q.pieces[i];
      const s = view.s;
      const shape = function () {
        ctx.beginPath();
        poly(shapeAt([p], c, 1));
      };
      ctx.save();
      ctx.lineJoin = 'round';
      pics.tile(ctx, s, shape, c.y - p.h * s, c.y, lift);
      if (solved() && state.stack.indexOf(i) >= 0) drawKept([p], c, 1);
      else drawGrids([p], c, 1, 1, 'rgba(90, 39, 22, 0.6)', 0.22);
      ctx.restore();
    }

    // 積む面: 積んだ板 i の、ござの上の抜けたあと（どこから来て、どこへもどるか）
    function drawHollow(i) {
      ctx.save();
      ctx.beginPath();
      poly(shapeAt([state.q.pieces[i]], slot(i), 1));
      ctx.fillStyle = 'rgba(30, 50, 25, 0.28)';
      ctx.fill();
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 246, 223, 0.8)';
      ctx.stroke();
      ctx.restore();
    }

    // 板を置いておく、ござの四すみ（左上から時計まわり）
    function matCorners() {
      const s = view.s;
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      state.q.pieces.forEach(function (p, k) {
        const c = slot(k);
        x0 = Math.min(x0, c.x - (p.b / 2 + 3) * s);
        x1 = Math.max(x1, c.x + (p.b / 2 + 3) * s);
        y0 = Math.min(y0, c.y);
        y1 = Math.max(y1, c.y);
      });
      return [[x0 + s * 2, y0 - s * 4], [x1 - s * 2, y0 - s * 4], [x1, y1 + s * 3], [x0, y1 + s * 3]];
    }

    // 積む面: 「ひを つける」「ひを けす」のふだの場所
    function fireTag() {
      const f = firePoint();
      const fs = geo.clamp(view.s * 2.2, 13, 19);
      return { x: f.x + 8 * view.s + fs * 3.6, y: f.y + view.s, w: fs * 6.6, h: fs * 2, fs: fs };
    }

    function canIgnite() { return state.kind === 'build' && state.stack.length > 0 && !state.auto && !solved() && !state.drag; }

    function onFireTag(sp) {
      const t = fireTag();
      return Math.abs(sp.x - t.x) < t.w / 2 + 8 && Math.abs(sp.y - t.y) < t.h / 2 + 10;
    }

    function drawFireTag() {
      const off = canDouse();
      if (!off && !canIgnite()) return;
      const t = fireTag();
      const f = firePoint();
      const beat = 0.5 + 0.5 * Math.sin(now * 5);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 226, 130, ' + (0.5 + 0.5 * beat).toFixed(3) + ')';
      ctx.lineWidth = Math.max(2.5, view.s * 0.5);
      ctx.beginPath();
      ctx.arc(f.x, f.y, view.s * (6.6 + 0.7 * beat), 0, TAU);
      if (!off) ctx.stroke();
      art.pill(ctx, t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, off ? pics.UNDO : null);
      ctx.fillStyle = off ? '#ffffff' : '#6b2408';
      ctx.font = '800 ' + t.fs + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(Euclid.lang.say(off ? 'ひを けす' : 'ひを つける'), t.x, t.y + 1);
      ctx.restore();
    }

    function drawFire() {
      const s = view.s;
      const f = floor(0, FIRE);
      ctx.save();
      const R = s * 22 * (1 + 0.025 * Math.sin(now * 9) + 0.02 * Math.sin(now * 5.3 + 1));
      art.disc(ctx, f.x, f.y, R, art.rad(ctx, f.x, f.y, 0, R, ['rgba(255, 210, 110, ' + (0.15 + 0.45 * state.lit).toFixed(3) + ')', 'rgba(255, 160, 60, 0)']));
      ctx.translate(f.x, f.y);
      pics.campfire(ctx, s, state.lit);
      ctx.translate(0, s * 3);
      pics.drawFlame(ctx, s * (2.6 + 4.9 * state.lit), now); // 光の線は、炎のまんなかから出る
      if (state.lit > 0.5) pics.sparks(ctx, s * 7.5, 7, now);
      ctx.restore();
    }

    // はじめの場面: 子どもが、かべの前から火のほうへ歩く。火に近いほど、かべの影が大きい
    function drawIntro() {
      const t = (now - state.introAt) / INTRO;
      if (t < 0 || t >= 1) return;
      const s = view.s;
      const d = lerp(1, DMAX * 0.92, ease((t - 0.08) / 0.72));
      const out = geo.clamp((t - 0.86) / 0.14, 0, 1);
      const k = levels.magnify(d);
      const hh = 11 * s;
      const step = now * 7;
      // 影は、同じ絵を火を中心に k 倍した形
      const size = Math.ceil(hh * k * 1.3);
      dark.width = Math.ceil(size * view.dpr);
      dark.height = Math.ceil(size * view.dpr);
      const dc = dark.getContext('2d');
      dc.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      dc.translate(size / 2, size * 0.98);
      pics.drawKid(dc, hh * k, '#000000', step);
      dc.setTransform(1, 0, 0, 1, 0, 0);
      dc.globalCompositeOperation = 'source-in';
      dc.fillStyle = '#1c0e28';
      dc.fillRect(0, 0, dark.width, dark.height);
      ctx.save();
      const c = wall(0, 0);
      ctx.globalAlpha = 0.86 * (1 - out);
      ctx.drawImage(dark, c.x - size / 2, c.y - size * 0.98, size, size);
      ctx.globalAlpha = 1 - out;
      const p = floor(0, d);
      ctx.translate(p.x, p.y);
      pics.drawKid(ctx, hh, '#69b35a', step);
      ctx.restore();
    }

    function drawDemo() {
      if (introOn() || state.drag || state.auto || solved()) return;
      // 'put': 板の置き場から、火の前へ運ぶ（どの板を選ぶかは示さない） / 'fire': 火をつける
      const enough = state.stack.length >= (state.q.free ? 2 : state.q.hole.length);
      const need = state.kind === 'pick' ? !known.put && !state.stack.length ? 'put' : null
        : !known.stack ? 'put' : !known.fire && enough ? 'fire' : null;
      if (!need) return;
      const since = now - Math.max(state.quietSince, state.introAt + INTRO, state.faceAt + Euclid.faceBanner.LENGTH);
      if (since < 0.8) return;
      const t = ((since - 0.8) % 3.4) / 2.4;
      if (t > 1) return;
      const f = firePoint();
      const n = state.q.pieces.length - 1;
      const a = need === 'fire' ? { x: f.x - 11 * view.s, y: f.y - 5 * view.s } : { x: (slot(0).x + slot(n).x) / 2, y: slot(n).y - 5 * view.s };
      const b = need === 'fire' ? f : floor(0, STAND);
      const k = ease((t - 0.15) / 0.65);
      ctx.save();
      ctx.globalAlpha = 0.95 * geo.clamp(Math.min(t * 8, (1 - t) * 8), 0, 1);
      ctx.translate(lerp(a.x, b.x, k), lerp(a.y, b.y, k));
      hands.drawHand(ctx, geo.clamp(view.s * 7, 44, 62));
      ctx.restore();
    }

    // 止まって見せている所（at）で、影が石とどうちがうかを言う
    function gapText(at) {
      const g = levels.gap(layers(), state.q.hole, at.k);
      const over = g.over > 0.3;
      const under = g.under > 0.3;
      if (at.kind === 'small') return levels.same(layers(), state.q.hole) ? 'おしい！ ちいさすぎて、いしに とどかない' : 'ちいさすぎて、いしに とどかない';
      if (at.kind === 'big') return 'おおきすぎて、はみだしちゃう';
      if (state.kind === 'pick') {
        return (at.kind === 'foot' ? 'よこを あわせると、たかさが ' : 'たかさを あわせると、よこが ') + (over ? 'はみだしちゃう' : 'たりない') +
          (state.q.hole[0].t ? '\nかどは おなじでも、ほそながさが ちがうね' : '\nほそながさが ちがうね');
      }
      if (at.kind === 'foot' && state.q.hole.length > 1) {
        const l = layers()[0];
        const under = state.q.hole[0];
        if (!levels.same([l], [under])) return 'したの はばを あわせると、' + (Math.abs(l.h * at.k - under.h) < 1e-6 ? 'かたちが' : 'たかさが') + ' ちがうね';
        return 'したの だんは ぴったり！\n' + (state.stack.length < state.q.hole.length ? 'うえの だんが たりないね' : 'いしの ほかの だんは、なんます かな？');
      }
      return (at.kind === 'foot' ? 'したの はばを あわせると、' : 'たかさを あわせると、') +
        (over && under ? 'はみだす ところと\nたりない ところが ある' : over ? 'はみだしちゃう' : 'たりない ところが ある');
    }

    // 当たったときに、大きくなっても変わらなかったことを言う
    function keptText() {
      if (state.kind === 'pick') return 'おおきく なっても、ほそながさは おなじ！';
      if (state.q.free) return 'なんまい つんでも、とがりかたは おなじ！';
      const k = state.q.hole[0].b / layers()[0].b;
      return Number.isInteger(k) ? 'どの だんも、よこも たても ' + k + 'ばい！' : 'どの だんも、おなじだけ おおきく なった！';
    }

    function hintText() {
      if (state.face === 1 && now < state.introAt) return 'よるに なった。あつめた まきで、たきびを しよう';
      if (introOn()) return 'ひに ちかづくと、かげは どうなる？';
      if (solved()) {
        const t = now - state.solvedAt;
        if (t > OPEN_AT) return 'とびらが ひらいた！ ' + FRIENDS[friendNo()] + 'の ともだちだ\n' + keptText();
        if (state.kind !== 'pick') return 'ぴったり！\n' + keptText();
        return 'ぴったり！ よこも たても ' + state.q.hole[0].b / layers()[0].b + 'ばい\n' + keptText();
      }
      const at = showing();
      if (at && !state.missed) return gapText(at);
      if (state.kind === 'pick') {
        if (state.stack.length && !state.drag && !state.auto) return 'どこに おいても、ほそながさは かわらないね\nほかの いたを ためしてみよう';
        return 'しろい いしを、かげで ぴったり かくそう！\nいしと おなじ ほそながさの いたは どれかな？';
      }
      if (state.auto && !state.missed) return 'どうかな…？';
      // 外し方は、まだ外したことがない子にだけ言う
      if (state.missed && state.missed !== 'small' && !state.auto && !known.pull) return 'どの いたを かえたら いいかな？\nつんだ いたを タップすると、ござに もどるよ';
      if (state.missed === 'small') return 'もっと つんで、おおきく してみよう';
      if (state.missed === 'size') return 'どの いたも、かたちは いいみたい\n' + (at ? 'どれを かえると、いしの ますと そろうかな？' : 'おおきさは そろっているかな？');
      if (state.missed === 'bend') return 'よこの せんが、とちゅうで まがっているね\nまっすぐ つながる いたは どれかな？';
      if (state.missed) return at && at.kind === 'foot' ? 'どの いたを かえると、いしの ますと そろうかな？' : 'どの いたを かえたら いいかな？';
      if (state.q.free) return 'こんどは、なんまい つんでも いいよ\nしろい いしに ぴったりの かげを つくろう';
      return 'いしの だんを くらべよう。はばは おなじ？ なんばい？\nいたの ますでも、そうなるように つもう';
    }

    function draw() {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      const t = solved() ? now - state.solvedAt : -1;
      stamp(scene.back, 0, 0);
      const open = doorOpen();
      const glow = t < 0 ? 0 : geo.clamp((t - OPEN_AT + 0.35) / 0.35, 0, 1);
      drawDoor(open, glow);
      // 火が小さい間は、まわりが暗い
      if (state.lit < 1) {
        ctx.fillStyle = 'rgba(14, 12, 48, ' + (0.5 * (1 - state.lit)).toFixed(3) + ')';
        ctx.fillRect(0, 0, view.w, view.h);
        if (t < 0) drawMoonlit(1 - state.lit);
      }
      drawPlace();
      const fade = 1 - glow;
      if (state.stack.length && fade * state.lit > 0) drawShadow(fade * state.lit);
      if (introOn()) drawIntro();
      const g = state.drag;
      if (g && g.hover >= 0) drawGap(g);
      // 大きくなる形は、板からかべのほうへ動くので、板より向こうにある
      if (t >= 0) drawSwell(t, open);
      drawGuest(open);
      state.stack.forEach(function (i) { drawPlate(i, state.pos[i], false); });
      if (t >= 0 && state.q.free) drawFans(layers(), floor(0, state.d), 1);
      drawFire();
      stamp(scene.mat.img, scene.mat.x, scene.mat.y);
      if (state.kind === 'build' && !solved()) state.stack.forEach(drawHollow);
      const held = g && g.moved && state.stack.indexOf(g.i) < 0 ? g.i : -1;
      state.q.pieces.forEach(function (p, i) {
        if (i === held || state.stack.indexOf(i) >= 0) return;
        ctx.save();
        ctx.globalAlpha = state.kind === 'pick' ? (solved() ? 0.75 : 1) : solved() || state.auto ? 0.45 : 1; // 積む面で火がついている間は、うすい（いまは積む番ではない）
        drawPlate(i, state.pos[i], false);
        ctx.restore();
      });
      drawFireTag();
      if (held >= 0) drawPlate(held, state.pos[held], true);
      if (nextReady()) pics.playButton(ctx, view.button, easeOutBack((now - state.solvedAt - OPEN_AT - NEXT_AFTER) / 0.4) * (1 + 0.05 * Math.sin(now * 4)));
      pics.hint(ctx, view.w, view.h, hintText());
      pics.marks(ctx, view.w, state.marks, state.qi, state.face + before, total);
      drawDemo();
      Euclid.faceBanner.draw(ctx, view.w, view.h, state.face - 1 + before, total, now - state.faceAt);
    }

    // 積む面: 持っている板が入る所
    function drawGap(g) {
      const p = state.q.pieces[g.i];
      let y = 0;
      for (let i = 0; i < g.hover; i++) y += state.q.pieces[state.stack[i]].h;
      const c = floor(0, state.d);
      ctx.save();
      ctx.beginPath();
      poly(shapeAt([p], { x: c.x, y: c.y - y * view.s }, 1));
      ctx.fillStyle = 'rgba(255, 246, 223, 0.25)';
      ctx.fill();
      ctx.strokeStyle = '#fff6df';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.restore();
    }

    function frame(ts) {
      now = ts / 1000;
      tick();
      draw();
      rafId = root.requestAnimationFrame(frame);
    }

    function onResize() {
      layout();
      if (!state.pos) return;
      state.pos = state.q.pieces.map(function (p, k) {
        const n = state.stack.indexOf(k);
        return n < 0 ? slot(k) : stackPlace(n);
      });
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
    root.addEventListener('resize', onResize);

    startFace(options.face);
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
        root.removeEventListener('resize', onResize);
      },
      // 動作確認用の窓。遊びのロジックからは使わない
      debug: {
        state: state, view: view, hintText: hintText, showing: showing,
        introOn: introOn, nextReady: nextReady, slot: slot, floor: floor, wall: wall, fitPlace: fitPlace, canIgnite: canIgnite, canDouse: canDouse, fireTag: fireTag,
        firePoint: firePoint,
        button: function () { return view.button; }, now: function () { return now; },
      },
    };
  }

  Euclid.shadowNight = { create: create };
})(typeof self !== 'undefined' ? self : this);
