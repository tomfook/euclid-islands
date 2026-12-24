// 「ふたつの灯台」の面3「いわの あいだを とおれ」。js/shoot.js が、面2のあとに呼び出す。問題と判定は js/shoot-voyage-levels.js。
//
// 大きな船を、岩のすきまを通して、旗の立つ港まで帰す。灯台をともしたまま進むと輪の上を通るのは、面1・面2と同じ。
// 面1・面2では、小船のいる所で道が決まっていた。面3では、どの道にするかを子どもが決める（ユーザーが仮のページで決めた。2026-12-22）
//
// 遊び方: ロープの上で船をずらす → 光のふちの丸をつまんで、2つの灯台に合わせる → ともしたまま港まで進む
//   3問め: 岩のすきまの場所がずれている。なかつぎのロープに着いたら、そこで船をずらして光を合わせ直し、べつの道に乗りかえる
//   岩に当たったら、なかつぎのロープまで来ていても、はじめのロープへもどる（ユーザーの判断、2026-12-22）。小船も、もとの所へもどる
//   道を大きく外れて光が消えたときは、いま出てきたロープへもどる
//   自分で道を引き返してロープへもどってもよい。光はともったままで、またロープの上をずらせる（ユーザーの指摘、2026-12-23）
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 灯台がともるまで、ロープから出られない。船は、ともしたときの道（輪）の上だけを進む
//   - 道は、船が通ったあとにだけ出す。外れた道と、当たった所の×は残す（どちらへ直すかを、見て考えられるように）
//   - すきまは、どれでも1本の道でつながるわけではない（2問めの、ぬけても次の列で当たるすきま。3問めの、乗りかえ）
//   - 輪・角度のことばや数字は、画面に出さない
//
// kit（shoot.js が渡す）: { ctx, view, random, now(), geom(), toScreen, toWorld, drawLighthouse, run: 通しの星, onClear(q, star) }
//   星: 岩に当たらず、ひかりも消さずに港へ着けば1つ（自分で道を引き返すのは、失敗に数えない）
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const L = Euclid.shootLevels;
  const V = Euclid.shootVoyageLevels;
  const pics = Euclid.shootArt;
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const SPEED = 6; // 船のはやさ（歩／秒）
  const HOLD = 1.3; // 指が道からこれより離れると、光が消える（歩）
  const LEAVE = 0.4; // 指がロープから港の側へこれより離れると、船が出る（歩）
  const REJOIN = 0.25; // 出たあとの指が、ロープへこれより近くもどると、船もロープへもどる（歩。LEAVE より小さくして、出る・もどるをくり返さないようにする）
  const SLIDE = 0.45; // ともっているとき、指がロープぞいにこれより動くと、光が消えて船がずれる（歩）
  const TOWARD = 0.3; // ともっているとき、指の動きが、ロープぞいの長さに対して港の側へこれより向いていれば、港へ引いているとみて、船をずらさない（旗へまっすぐ引くと 0.29〜0.5。ロープの向きで変わる）
  const HARBOR = 2; // 港（さん橋と旗）のまわり。道のはしまで来た指がこの中にあれば、外れにしない（歩）
  const KID_BACK = 1.5; // はぐれた小船が、もとの所へもどるまで（秒。はじめの0.5秒は、ゆれている）
  const CRASH = 0.8; // 岩に当たって、ゆれている時間（秒）
  const RETURN = 9; // もどるはやさ（歩／秒）
  const GAP = 1.25; // 列の、船どうしのあいだ（歩）
  const TRAILS = 8; // 残しておく道の数
  const COLORS = ['#ff9ac1', '#9be36b'];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function clamp01(t) { return clamp(t, 0, 1); }
  function easeInOut(t) { t = clamp01(t); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  function create(kit) {
    const ctx = kit.ctx, view = kit.view, random = kit.random;
    // 場所は、問題を作った向き（ロープが右、港が左）で持つ。画面へは S、画面からは W で変える
    // mode: 'rope'（ロープの上）| 'sail'（進んでいる）| 'crash'（岩に当たった）| 'back'（ロープへもどる）| 'home'（港に着いた）
    // leg: いま何本めのロープから出るか。outs: ロープごとの、さいごに出た所と道 { s, road, t0, t1 }
    // kids: { hx, hy: もとの所, x, y, leg, color, mode: 'wait' | 'follow' | 'back' | 'home' }
    const state = { q: 0, clearAt: null };
    let g = null, now = 0;

    function rnd(a, b) { return a + (b - a) * random(); }
    function flip(p) { return { x: p.x * state.side, y: p.y }; }
    function S(p) { return kit.toScreen(flip(p)); }
    function W(p) { return flip(kit.toWorld(p.x, p.y)); }

    // q: 何問めか（0 から）。灯台の置き方 cfg は、shoot.js が先に決めて、海をかいておく
    function start(q, cfg) {
      now = kit.now(); g = kit.geom();
      const w = V.build(q, cfg, random);
      Object.assign(state, {
        q: q, cfg: cfg, side: w.side, ropes: w.ropes, rocks: w.rocks, answers: w.answers,
        leg: 0, s: w.s, fan: 0.45, lit: false, rearm: true, // rearm: 光が消えたあと、いちど開きがずれるまで、またともらせない
        mode: 'rope', at: now, road: null, t: 0, outs: [], back: null, trail: null, trails: [], sparks: [], works: [],
        kids: w.kids.map(function (k, i) { return { hx: k.x, hy: k.y, x: k.x, y: k.y, leg: k.leg, color: COLORS[i], mode: 'wait', at: now }; }),
        drag: null, clearAt: null, launches: 0, note: null, stretch: 0, hitRock: null, missed: false,
      });
    }

    function rope() { return state.ropes[state.leg]; }
    function harbor() { return { x: -state.cfg.h - 1, y: -0.2 }; } // さん橋と旗のまんなか
    function pos() {
      if (state.mode === 'rope') return V.onRay(state.s, rope().deg);
      if (state.mode === 'back') return alongPath(state.back.path, easeInOut((now - state.at) / state.back.time));
      return L.roadAt(state.road, state.t);
    }
    // 船の場所を通る道（へさきの向きと、小船の列に使う）
    function roadHere(p) { return state.mode === 'rope' || state.mode === 'back' ? V.roadThrough(state.cfg, p) : state.road; }
    function seen() { return L.seenAngle(state.cfg, pos()); }
    // 扇のまんなかの向き（画面。2つの灯台のまんなか）
    function midHeading(p) {
      const o = S(p), ls = L.lights(state.cfg).map(kit.toScreen);
      return (Math.atan2(ls[0].y - o.y, ls[0].x - o.x) + Math.atan2(ls[1].y - o.y, ls[1].x - o.x)) / 2;
    }
    function knobs() {
      const p = pos(), o = S(p), m = midHeading(p), r = Math.max(82, 1.9 * g.u);
      return [-1, 1].map(function (s) { const a = m + (s * state.fan) / 2; return { x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r }; });
    }
    function spark(p, n, colors, v, life) {
      for (let i = 0; i < n; i++) { const a = random() * TAU, q = v * (0.4 + 0.6 * random()); state.sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, at: now, life: life * (0.6 + 0.4 * random()), color: colors[i % colors.length] }); }
    }

    // ---- 遊びの動き ----

    function light() {
      state.lit = true; state.fan = seen(); state.note = null;
      L.lights(state.cfg).forEach(function (l) { spark({ x: l.x, y: l.y - 2 }, 10, ['#fff6c8', '#ffe27a'], 2.4, 0.7); });
    }
    // ロープから出る
    function launch() {
      const p = pos(), next = state.ropes[state.leg + 1], road = V.roadThrough(state.cfg, p), t = L.roadParam(road, p);
      state.road = road; state.t = t;
      state.outs[state.leg] = { s: state.s, road: road, t0: t, t1: next ? V.crossing(state.cfg, road, next.deg) : L.roadRange(road)[1] };
      state.mode = 'sail'; state.at = now; state.note = null; state.launches++;
      state.trails = state.trails.filter(function (q) { return q.leg !== state.leg || Math.abs(q.road.a - road.a) > 1e-6; }); // 同じ道をもう一度通るときは、かき直す
      state.trail = { leg: state.leg, road: road, t0: t, t1: t, end: null }; // end: 'hit' | 'lost' | 'back'（自分で引き返した）| 'rope' | 'home'
      state.trails.push(state.trail);
      if (state.trails.length > TRAILS) state.trails.shift();
    }
    // もどる道すじ。来た道を逆にたどる。leg: どのロープまでもどるか
    function pathBack(leg) {
      const path = [];
      for (let i = state.leg; i >= leg; i--) {
        const o = state.outs[i], from = i === state.leg ? state.t : o.t1;
        for (let k = 0; k <= 24; k++) path.push(L.roadAt(o.road, mix(from, o.t0, k / 24)));
      }
      return path;
    }
    function pathLength(path) { return path.reduce(function (n, p, i) { return i ? n + dist(p, path[i - 1]) : 0; }, 0); }
    function alongPath(path, k) {
      let left = k * pathLength(path);
      for (let i = 1; i < path.length; i++) {
        const d = dist(path[i - 1], path[i]);
        if (left <= d && d > 0) return { x: mix(path[i - 1].x, path[i].x, left / d), y: mix(path[i - 1].y, path[i].y, left / d) };
        left -= d;
      }
      return path[path.length - 1];
    }
    // why: 'hit' = 岩に当たった（はじめのロープへ）、'lost' = 道を外れて光が消えた（いま出てきたロープへ）
    function fail(why) {
      const leg = why === 'hit' ? 0 : state.leg, path = pathBack(leg);
      const dropped = state.kids.filter(function (k) { return k.mode === 'follow' && k.leg >= leg; });
      state.missed = true;
      state.note = why; state.trail.end = why; state.drag = null; state.stretch = 0; state.lit = false;
      state.back = { path: path, leg: leg, time: Math.max(0.6, pathLength(path) / RETURN, dropped.length ? KID_BACK : 0) }; // 小船がもどるより先に、また出られないようにする（置いていってしまう）
      state.mode = why === 'hit' ? 'crash' : 'back'; state.at = now;
      dropped.forEach(function (k) { k.mode = 'back'; k.at = now; k.fx = k.x; k.fy = k.y; });
    }
    // 指が、いま出てきたロープの上にあるか
    function onRope(p) {
      const r = rope(), a = (r.deg * Math.PI) / 180, s = p.x * Math.cos(a) + p.y * Math.sin(a), away = -p.x * Math.sin(a) + p.y * Math.cos(a);
      return away < REJOIN && away > -HOLD && s > r.s0 - HOLD && s < r.s1 + HOLD;
    }
    // 自分で引き返して、出てきたロープへもどった。つまんだままなので、続けてロープの上をずらせる。連れている小船は、ロープにつかまって待つ
    function rejoin() {
      const o = state.outs[state.leg];
      state.trail.end = 'back';
      if ((state.trail.t1 - state.trail.t0) * state.road.r < 0.5) state.trails.pop(); // ほとんど進んでいない道は、残さない
      state.s = o.s; state.mode = 'rope'; state.at = now; state.fan = seen(); state.stretch = 0;
    }
    // なかつぎのロープに着いた。連れてきた小船も、ロープにつかまって待つ
    function moor() {
      state.t = state.outs[state.leg].t1; state.trail.t1 = state.t; state.trail.end = 'rope';
      const p = pos();
      state.leg++; state.s = Math.hypot(p.x, p.y); state.mode = 'rope'; state.at = now; state.fan = seen();
      state.drag = null; state.stretch = 0; state.note = 'moor';
      spark(p, 18, ['#ffd84a', '#fff'], 2.6, 0.6);
    }
    function arrive() {
      state.mode = 'home'; state.at = now; state.drag = null; state.stretch = 0; state.trail.end = 'home'; state.clearAt = now;
      state.kids.forEach(function (k) { k.mode = 'home'; k.at = now; k.fx = k.x; k.fy = k.y; });
      for (let i = 0; i < 3; i++) state.works.push({ at: now + 0.2 + i * 0.3, x: -state.cfg.h + rnd(-1.2, 1.2), y: rnd(-1.6, -0.4), color: ['#ffd84a', '#6fd3ff', '#ff9ac1'][i] });
      kit.onClear(state.q, !state.missed);
    }

    function stepRope(dt) {
      const d = state.drag;
      if (d && d.kind === 'boat') {
        const p = pos(), a = (rope().deg * Math.PI) / 180, vx = d.p.x - p.x, vy = d.p.y - p.y;
        const slide = vx * Math.cos(a) + vy * Math.sin(a), away = -vx * Math.sin(a) + vy * Math.cos(a); // ロープぞいと、港の側
        if (state.lit && away > LEAVE) { launch(); return; }
        // ともっていないときは、指がロープからそれていても、いつもロープぞいについていく
        if (!state.lit || (Math.abs(slide) > SLIDE && away < TOWARD * Math.abs(slide))) {
          state.lit = false; // ずらしたあとは、開きが SNAP_ANGLE より外れているので、放してもひとりでには ともらない
          state.s += clamp(clamp(state.s + slide, rope().s0, rope().s1) - state.s, -SPEED * dt, SPEED * dt);
        }
      }
      if (state.lit) return;
      const df = Math.abs(seen() - state.fan);
      if (df > 0.06) state.rearm = true;
      else if (state.rearm && df < L.SNAP_ANGLE && !(d && d.kind === 'boat')) { light(); state.drag = null; }
    }
    function stepSail(dt) {
      const d = state.drag, o = state.outs[state.leg];
      state.stretch = 0;
      if (d && d.kind === 'boat') {
        // 指の外れは、道ぜんたいからはかる（指が、なかつぎのロープの先まで先に行っても、道の上なら外れではない）
        const end = L.roadRange(state.road)[1], inPort = d.reach > end - HARBOR / state.road.r && dist(harbor(), d.p) < HARBOR; // 道のはしまでなぞった指が、旗を指している
        const home = onRope(d.p); // ロープへもどろうとしている（ロープの上のどこを指していても、外れにしない）
        const ahead = home ? o.t0 : inPort ? end : clamp(L.roadParam(state.road, d.p), o.t0, end), t = Math.min(ahead, o.t1), off = home || inPort ? 0 : dist(L.roadAt(state.road, ahead), d.p);
        if (off > HOLD) { fail('lost'); return; }
        d.reach = Math.max(d.reach, ahead);
        state.stretch = clamp01((off - 0.5) / (HOLD - 0.5));
        const m = (SPEED * dt) / state.road.r, from = state.t, to = from + clamp(t - from, -m, m);
        const n = Math.max(1, Math.ceil(Math.abs(to - from) / 0.02)); // 細かく進めて、岩をすりぬけないようにする
        for (let i = 1; i <= n; i++) {
          state.t = mix(from, to, i / n);
          const p = pos(), rock = V.touching(p, state.rocks);
          if (!rock) continue;
          state.trail.t1 = Math.max(state.trail.t1, state.t); state.hitRock = rock;
          spark(p, 22, ['#fff', '#cfe8ff', '#ffd84a'], 3.2, 0.7);
          fail('hit');
          return;
        }
        if (home && state.t <= o.t0) { rejoin(); return; }
      }
      state.trail.t1 = Math.max(state.trail.t1, state.t);
      const p = pos();
      state.kids.forEach(function (k) {
        if (k.mode !== 'wait' || dist(k, p) >= V.PICK) return;
        k.mode = 'follow'; k.at = now; spark(k, 14, [k.color, '#fff'], 3, 0.6);
      });
      if (state.ropes[state.leg + 1]) { if (state.t > o.t1 - 0.005) moor(); } else if (state.t > o.t1 - 0.03) arrive();
    }
    function stepKids(dt) {
      const p = pos(), rd = roadHere(p), t = L.roadParam(rd, p), train = state.kids.filter(function (k) { return k.mode === 'follow'; });
      train.forEach(function (k, i) { // 先に拾った小船ほど、うしろにつく
        const b = L.roadAt(rd, t - (GAP * (train.length - i)) / rd.r), m = clamp01(dt * 9);
        k.x = mix(k.x, b.x, m); k.y = mix(k.y, b.y, m);
      });
      state.kids.forEach(function (k, i) {
        if (k.mode === 'back') { const e = easeInOut((now - k.at - 0.5) / (KID_BACK - 0.5)); k.x = mix(k.fx, k.hx, e); k.y = mix(k.fy, k.hy, e); if (e >= 1) { k.mode = 'wait'; k.at = now; } }
        if (k.mode === 'home') { const e = easeInOut((now - k.at) / 0.8); k.x = mix(k.fx, -state.cfg.h - 1.7 - 0.9 * i, e); k.y = mix(k.fy, 0.25, e); }
      });
    }
    function step(dt) {
      now = kit.now(); g = kit.geom();
      if (state.mode === 'rope') stepRope(dt);
      else if (state.mode === 'sail') stepSail(dt);
      else if (state.mode === 'crash' && now - state.at > CRASH) { state.mode = 'back'; state.at = now; }
      else if (state.mode === 'back' && now - state.at > state.back.time) { // さいごに出た所へもどり、また灯台がともる
        state.leg = state.back.leg; state.s = state.outs[state.leg].s; state.mode = 'rope'; state.at = now; state.lit = true; state.fan = seen();
      }
      stepKids(dt);
      state.works.forEach(function (w) { if (!w.done && now >= w.at) { w.done = true; spark(w, 34, [w.color, '#fff', '#ffe27a'], 4.6, 1.1); } });
      state.works = state.works.filter(function (w) { return !w.done; });
      state.sparks = state.sparks.filter(function (s) { return now - s.at < s.life; });
    }

    // ---- かく ----

    function drawTrails() {
      state.trails.forEach(function (q, i) {
        const c = kit.toScreen({ x: 0, y: q.road.c }), bright = q.end === 'rope' || q.end === 'home' || q.end === null;
        const old = clamp01((state.trails.length - 1 - i) / 4);
        const a = state.side > 0 ? [q.t0, q.t1] : [Math.PI - q.t1, Math.PI - q.t0];
        pics.trail(ctx, c.x, c.y, q.road.r * g.u, a[0], a[1], bright, true, 0.75 - 0.4 * old, g.u);
        if (q.end !== 'hit') return;
        const p = S(L.roadAt(q.road, q.t1)); // 当たった所
        pics.cross(ctx, p.x, p.y, 0.17 * g.u, 1 - 0.55 * old);
      });
    }
    function drawRope(r) { pics.rope(ctx, S(V.onRay(r.s0, r.deg)), S(V.onRay(r.s1, r.deg)), g.u, view.dpr); }
    function drawRock(k) {
      const p = S(k), hit = k === state.hitRock && state.mode === 'crash' && now - state.at < 0.5;
      pics.rock(ctx, p.x, p.y, k.r * g.u, k.seed, g.u, view.dpr, hit, hit ? Math.sin(now * 60) * 3 : 0);
    }
    // 港: 着く方の灯台の、外がわのさん橋と旗
    function drawHarbor() { const p = S({ x: -state.cfg.h - 0.75, y: 0.35 }); pics.harbor(ctx, p.x, p.y, g.u, state.side, view.dpr, now); }
    function drawFan() {
      const p = pos(), o = S(p), m = midHeading(p), a0 = m - state.fan / 2, a1 = m + state.fan / 2, lit = state.lit || state.mode === 'crash';
      const rad = Math.max.apply(null, L.lights(state.cfg).map(function (l) { return dist(kit.toScreen(l), o); })) + 0.8 * g.u;
      const fl = state.stretch > 0.4 ? 0.75 + 0.25 * Math.sin(now * 40) : 1; // 道から外れそう: ちらつく
      pics.beam(ctx, o, a0, a1, rad, lit ? 0.62 * fl : 0.44, lit ? 0.18 * fl : 0.08);
      pics.beamEdges(ctx, o, a0, a1, rad, lit, lit ? fl : 0.9, g.u);
    }
    function drawKnobs() {
      if (state.mode !== 'rope') return;
      const m = midHeading(pos()), pul = !state.lit && !state.drag ? 3 * Math.sin(now * 7) : 0;
      ctx.save(); ctx.globalAlpha = state.lit ? 0.45 : 1;
      knobs().forEach(function (q, i) { pics.knob(ctx, q.x, q.y, m + ((i ? 1 : -1) * state.fan) / 2, 19 + pul); });
      ctx.restore();
    }
    // 大きな船（真上から）。まんなかのランタンの点が、船の場所。へさきは、進む向き
    function drawShip() {
      const p = pos(), s = S(p), rd = roadHere(p), t = L.roadParam(rd, p);
      const q = S({ x: p.x - Math.sin(t) * 0.1, y: p.y + Math.cos(t) * 0.1 });
      const x = s.x + (state.mode === 'crash' ? Math.sin(now * 55) * 4 * (1 - clamp01((now - state.at) / 0.6)) : 0);
      pics.ship(ctx, x, s.y, g.u, view.dpr, Math.atan2(q.y - s.y, q.x - s.x) + Math.PI / 2);
    }
    function drawKid(k) {
      const s = S(k), r = 0.44 * g.u, follow = k.mode === 'follow';
      const hop = follow ? -Math.abs(Math.sin((now - k.at) * 7)) * (now - k.at < 0.6 ? 0.5 : 0.12) * g.u : Math.sin(now * 2.2 + k.hx * 3) * 0.05 * g.u;
      const shake = k.mode === 'back' && now - k.at < 0.5 ? Math.sin(now * 45) * 4 : 0;
      pics.ripple(ctx, s.x, s.y, r);
      pics.kid(ctx, s.x + shake, s.y + hop, r, k.color, follow || k.mode === 'home' ? 'happy' : 'lost', g.u, view.dpr);
    }
    // 上のまんなか: 何問めかと、星。右上: 帰った小船
    function drawCounters() {
      art.starTray(ctx, view.w / 2, 23, V.QUESTIONS, state.q, function (i) { return kit.run.got(2, i); });
      const narrow = view.w < 1000, n = state.kids.length;
      if (n && narrow) pics.tray(ctx, view.w - 52, 34, 48, n * 42 + 6); else if (n) pics.tray(ctx, view.w - 62 - (n - 1) * 46, 50, n * 46 + 10, 46);
      state.kids.forEach(function (k, i) {
        const r = narrow ? 14 : 17, x = narrow ? view.w - 28 : view.w - 34 - (n - 1 - i) * 46, y = narrow ? 60 + i * 42 : 74;
        pics.kid(ctx, x, y, r, k.color, k.mode === 'home' ? 'happy' : 'ghost', g.u, view.dpr);
      });
    }
    function drawSparks() {
      state.sparks.forEach(function (s) {
        const t = now - s.at, k = t / s.life, p = S({ x: s.x + s.vx * t * (1 - k * 0.4), y: s.y + s.vy * t * (1 - k * 0.4) + 0.8 * t * t });
        ctx.globalAlpha = 1 - k; ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(p.x, p.y, 4.5 * (1 - k * 0.6), 0, TAU); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    // 海と陸の上に、港・ロープ・岩・道・小船・扇・灯台・船をかく（ふだと「つぎへ」は shoot.js）
    function draw() {
      now = kit.now(); g = kit.geom();
      drawHarbor();
      state.ropes.forEach(drawRope);
      state.rocks.forEach(drawRock);
      drawTrails();
      state.kids.forEach(function (k) { if (k.mode === 'wait') drawKid(k); });
      if (state.mode !== 'home' && state.mode !== 'back') drawFan();
      const df = Math.abs(seen() - state.fan), lit = state.lit || state.mode === 'crash' || state.mode === 'home';
      L.lights(state.cfg).forEach(function (l) {
        kit.drawLighthouse(l, lit);
        if (!lit && df < 0.35 && state.mode === 'rope') { // 合いそうになると、ほんのりともる
          const s = kit.toScreen(l);
          pics.almost(ctx, s.x, s.y, g.u, 1 - df / 0.35);
        }
      });
      state.kids.forEach(function (k) { if (k.mode !== 'wait') drawKid(k); });
      drawShip(); drawKnobs(); drawSparks(); drawCounters();
    }
    function hintLines() {
      const sailing = state.mode === 'sail';
      return V.hintText({ q: state.q, clear: state.clearAt !== null, kids: state.kids.length, note: state.note, sailing: sailing, launched: state.launches > (sailing ? 1 : 0), lit: state.lit });
    }

    // ---- 指（shoot.js が、押した所を画面の座標で渡す）----

    function offMid(p) { // 船から見た、扇のまんなかからの向きのずれ
      const b = pos(), o = S(b);
      let d = Math.atan2(p.y - o.y, p.x - o.x) - midHeading(b);
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      return d;
    }
    // つかんだら true
    function down(p) {
      if (state.mode !== 'rope' && state.mode !== 'sail') return false;
      const b = pos(), db = dist(p, S(b)), dk = knobs().map(function (q) { return dist(p, q); }), i = dk[0] < dk[1] ? 0 : 1;
      if (state.mode === 'rope' && dk[i] < 46 && dk[i] < db) {
        const s = i ? 1 : -1;
        state.drag = { kind: 'fan', side: s, off: s * offMid(p) - state.fan / 2 };
        return true;
      }
      if (db >= Math.max(64, 1.2 * g.u)) return false;
      const w = W(p);
      state.drag = { kind: 'boat', reach: -Infinity, dx: b.x - w.x, dy: b.y - w.y, p: b };
      return true;
    }
    function move(p) {
      const d = state.drag;
      if (!d) return;
      if (d.kind === 'boat') { const w = W(p); d.p = { x: w.x + d.dx, y: w.y + d.dy }; return; }
      const a = clamp(2 * (d.side * offMid(p) - d.off), L.MIN_FAN, L.MAX_FAN);
      if (state.lit) { if (Math.abs(a - state.fan) < 0.07) return; state.lit = false; state.rearm = false; }
      const s = seen();
      state.fan = state.rearm && (state.fan - s) * (a - s) < 0 ? s : a; // すばやく動かして通りすぎても、合う開きで止まる
    }
    function up() { state.drag = null; }

    return { state: state, start: start, step: step, draw: draw, hintLines: hintLines, down: down, move: move, up: up, knobs: knobs, pos: pos, toScreen: S, midHeading: midHeading };
  }

  Euclid.shootVoyage = { create: create };
})(typeof self !== 'undefined' ? self : this);
