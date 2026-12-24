// 「ふたつの灯台」の面1・面2「まいごの こぶね」。js/shoot.js が、れんしゅうのあとに呼び出す。
//
// 決まりは1つ: 2つの灯台が両方とも光のふちに合っている（ともっている）あいだだけ、まいごの小船がついてくる。
// 光が消えると、小船ははぐれて、もとの所へもどる。だから、開きを変えずに、ともしたまま進める道をさがすことになる。その道が輪になる。
//   面1: 小船が3せき、道は1つ。面2: 小船が5せき、開きのちがう道が2つ（ユーザーが触って決めた。2026-12-22）
//
// 遊び方: 船をつまんで小船の横へ → 光のふちの丸をつまんで開きを変え、2つの灯台に合わせる → ともったまま、灯台のふもとまで進む
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - ともるのは、その場所から2つの灯台を見る広さと、扇の開きが同じときだけ。道の計算は shoot-levels.js の roadOf
//   - 道は、船が通ったあとにだけ出す（先に見せると、線をなぞるだけの遊びになる）
//   - 近道をすると、はぐれる（「うきとうきを、まっすぐ結んだ所でも合う」と思わせない）。はぐれても負けにはしない
//   - 輪・角度のことばや数字は、画面に出さない
//
// kit（shoot.js が渡す）: { ctx, view, random, now(), geom(), toScreen, toWorld, drawLighthouse, drawBoat, run: 通しの星, onClear(star) }
//   星: 連れている小船を、1回も帰してしまわずに（ひかりを消さずに）、全部連れて帰れば1つ
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const L = Euclid.shootLevels;
  const pics = Euclid.shootArt;
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const SPEED = 7; // 船のはやさ（歩／秒）
  const HOLD = 1.3; // ともっているあいだ、指が道からこれより離れると、船が道を外れる（歩）
  const PICK = 0.6; // ともった船がこれより近づくと、小船がついてくる（歩）
  const GAP = 0.85; // 列の、船どうしのあいだ（歩）
  const COLORS = ['#ff9ac1', '#6fd3ff', '#9be36b', '#ffd84a', '#ffa24d'];

  function easeOutBack(t) { t = Math.max(0, Math.min(1, t)); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function easeInOut(t) { t = Math.max(0, Math.min(1, t)); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function clamp01(t) { return Math.max(0, Math.min(1, t)); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  function create(kit) {
    const ctx = kit.ctx, view = kit.view, random = kit.random;
    const toScreen = kit.toScreen, toWorld = kit.toWorld;
    // boat, fan: 船の場所と、扇の開き。lit: いまともっている道 { a, c, r, t, trail }（ともっていなければ null）
    // kids: { hx, hy: もとの所, x, y, road, color, mode: 'wait' | 'follow' | 'back' | 'home' }。train: ついてくる小船の列
    const state = {};
    let g = null, now = 0;

    function rnd(a, b) { return a + (b - a) * random(); }

    // fi: 面（1 = 面1、2 = 面2）。灯台の置き方 cfg は、shoot.js が先に決めて、海をかいておく
    function start(fi, cfg) {
      now = kit.now(); g = kit.geom();
      const w = L.buildRescue(fi, cfg, random);
      state.face = fi;
      state.cfg = cfg;
      state.roads = w.roads;
      state.kids = w.kids.map(function (k, i) { return { hx: k.x, hy: k.y, x: k.x, y: k.y, road: k.road, color: COLORS[i], mode: 'wait', at: now + 0.12 * i }; });
      state.lit = null;
      state.rearm = true; // 道を外れたあと、いちど開きがずれるまで、またともらせない
      state.trails = []; state.sparks = []; state.works = []; state.path = []; state.train = [];
      state.clearAt = null; state.drag = null; state.lostAt = null; state.missed = false; state.trips = 0; state.stretch = 0;
      state.boat = L.clamp(w.boat, g.box);
      state.fan = w.fan;
    }

    // 扇のまんなかの向き（2つの灯台のまんなか）
    function midHeading(p) {
      const o = toScreen(p), ls = L.lights(state.cfg).map(toScreen);
      return (Math.atan2(ls[0].y - o.y, ls[0].x - o.x) + Math.atan2(ls[1].y - o.y, ls[1].x - o.x)) / 2;
    }
    function seen() { return L.seenAngle(state.cfg, state.boat); }
    function knobs() {
      const o = toScreen(state.boat), m = midHeading(state.boat), r = Math.max(82, 1.9 * g.u);
      return [-1, 1].map(function (s) { const a = m + (s * state.fan) / 2; return { x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r }; });
    }
    function spark(x, y, n, colors, v, life) {
      for (let i = 0; i < n; i++) { const a = random() * TAU, q = v * (0.4 + 0.6 * random()); state.sparks.push({ x: x, y: y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, at: now, life: life * (0.6 + 0.4 * random()), color: colors[i % colors.length] }); }
    }

    // ---- 遊びの動き ----

    // 開きが合った: 灯台がともる
    function light() {
      let a = seen();
      state.roads.forEach(function (rd) { if (Math.abs(rd.a - a) < L.SAME_ROAD) a = rd.a; }); // 小船のいる道とほとんど同じなら、その道に乗る
      const rd = L.roadOf(state.cfg, a);
      state.fan = a;
      state.lit = { a: a, c: rd.c, r: rd.r, t: 0, at: now };
      const e = L.roadRange(rd);
      state.lit.t = Math.max(e[0], Math.min(e[1], L.roadParam(rd, state.boat)));
      let tr = state.trails.find(function (q) { return Math.abs(q.a - a) < 1e-9; });
      if (!tr) { tr = { a: a, c: rd.c, r: rd.r, t0: state.lit.t, t1: state.lit.t }; state.trails.push(tr); }
      else if (state.lit.t < tr.t0 - 0.05 || state.lit.t > tr.t1 + 0.05) { tr = { a: a, c: rd.c, r: rd.r, t0: state.lit.t, t1: state.lit.t }; state.trails.push(tr); }
      state.lit.trail = tr;
      L.lights(state.cfg).forEach(function (l) { spark(l.x, l.y - 2, 10, ['#fff6c8', '#ffe27a'], 2.4, 0.7); });
      state.lostAt = null;
    }
    function unlight() {
      if (!state.lit) return;
      // 光が道からわずかにずれて残った点は、ひとつの点の道として残さない
      state.trails = state.trails.filter(function (q) { return q.t1 - q.t0 > 0.12; });
      state.lit = null; state.rearm = false; state.stretch = 0;
      if (state.train.length) {
        state.train.forEach(function (q) { q.mode = 'back'; q.at = now; q.fx = q.x; q.fy = q.y; });
        state.train = []; state.lostAt = now; state.missed = true;
      }
    }
    function toward(p, q, step) { const d = dist(p, q); return d <= step ? { x: q.x, y: q.y } : { x: p.x + ((q.x - p.x) * step) / d, y: p.y + ((q.y - p.y) * step) / d }; }

    function step(dt) {
      now = kit.now(); g = kit.geom();
      const d = state.drag, was = state.boat;
      if (d && d.kind === 'boat') {
        if (state.lit) {
          const e = L.roadRange(state.lit), t = Math.max(e[0], Math.min(e[1], L.roadParam(state.lit, d.p))), off = dist(L.roadAt(state.lit, t), d.p);
          state.stretch = clamp01((off - 0.5) / (HOLD - 0.5));
          if (off > HOLD) unlight();
          else {
            const m = (SPEED * dt) / state.lit.r;
            state.lit.t += Math.max(-m, Math.min(m, t - state.lit.t));
          }
        }
        if (!state.lit) {
          const k = state.kids.find(function (q) { return q.mode === 'wait' && dist(q, d.p) < 0.5; });
          state.boat = toward(state.boat, L.clamp(k || d.p, g.box), SPEED * dt);
        }
      } else {
        state.stretch = 0;
        if (!state.lit && !d) { // 小船のそばで指をはなすと、すっと横につく
          const k = state.kids.find(function (q) { return q.mode === 'wait' && dist(q, state.boat) < 0.9; });
          if (k) state.boat = toward(state.boat, k, SPEED * 0.5 * dt);
        }
      }
      if (state.lit) {
        state.boat = toward(state.boat, L.roadAt(state.lit, state.lit.t), SPEED * 1.6 * dt);
        state.lit.trail.t0 = Math.min(state.lit.trail.t0, state.lit.t); state.lit.trail.t1 = Math.max(state.lit.trail.t1, state.lit.t);
      } else {
        const df = Math.abs(seen() - state.fan);
        if (df > 0.06) state.rearm = true;
        else if (state.rearm && df < L.SNAP_ANGLE && state.clearAt === null) { light(); if (d && d.kind === 'fan') { state.drag = null; } }
      }
      const mv = dist(was, state.boat);
      if (mv > 1e-4) {
        const p = state.path[0];
        if (!p || dist(p, state.boat) > 0.08) { state.path.unshift({ x: state.boat.x, y: state.boat.y }); if (state.path.length > 160) state.path.pop(); }
      }
      if (state.lit) state.kids.forEach(function (q) {
        if (q.mode !== 'wait' || dist(q, state.boat) > PICK) return;
        q.mode = 'follow'; q.at = now; state.train.push(q);
        spark(q.x, q.y, 14, [q.color, '#fff'], 3, 0.6);
      });
      state.train.forEach(function (q, i) { // 船の通ったあとを、列になってついてくる
        let left = GAP * (i + 1), prev = state.boat, to = null;
        for (let k = 0; k < state.path.length; k++) { const s = dist(prev, state.path[k]); if (s >= left) { to = toward(prev, state.path[k], left); break; } left -= s; prev = state.path[k]; }
        const p = toward(q, to || prev, SPEED * 1.3 * dt);
        q.x = p.x; q.y = p.y;
      });
      state.kids.forEach(function (q) {
        if (q.mode === 'back') { const k = easeInOut((now - q.at - 0.5) / 1.0); q.x = mix(q.fx, q.hx, k); q.y = mix(q.fy, q.hy, k); if (k >= 1) { q.mode = 'wait'; q.at = now; } }
        if (q.mode === 'home') { const k = easeInOut((now - q.at) / 0.8); q.x = mix(q.fx, q.tx, k); q.y = mix(q.fy, q.ty, k); }
      });
      // 灯台のふもとに着いた
      if (state.lit && state.train.length) {
        const e = L.roadRange(state.lit), side = state.lit.t < e[0] + 0.03 ? 1 : state.lit.t > e[1] - 0.03 ? -1 : 0;
        if (side) {
          const n0 = state.kids.filter(function (q) { return q.mode === 'home' && q.side === side; }).length, h = state.cfg.h;
          state.train.forEach(function (q, i) {
            const n = n0 + i; q.mode = 'home'; q.side = side; q.at = now + i * 0.15; q.fx = q.x; q.fy = q.y;
            q.tx = side * (h + 0.95 + 0.8 * (n % 3)); q.ty = 0.25 - 0.62 * Math.floor(n / 3);
          });
          state.trips++;
          for (let i = 0; i < state.train.length; i++) state.works.push({ at: now + 0.25 + i * 0.3, x: side * h + rnd(-1, 1), y: rnd(-1.6, -0.6), color: state.train[i].color });
          state.train = [];
        }
      }
      state.works.forEach(function (w) { if (!w.done && now >= w.at) { w.done = true; spark(w.x, w.y, 34, [w.color, '#fff', '#ffe27a'], 4.6, 1.1); } });
      state.works = state.works.filter(function (w) { return !w.done; });
      state.sparks = state.sparks.filter(function (s) { return now - s.at < s.life; });
      if (state.clearAt === null && state.kids.every(function (q) { return q.mode === 'home'; })) { state.clearAt = now; state.drag = null; kit.onClear(!state.missed); }
    }

    // ---- かく ----

    function drawTrails() {
      state.trails.forEach(function (q) {
        const c = toScreen({ x: 0, y: q.c }), on = state.lit && state.lit.trail === q, end = state.clearAt !== null;
        const e = L.roadRange(q), a0 = end ? mix(q.t0, e[0], clamp01((now - state.clearAt) / 0.8)) : q.t0, a1 = end ? mix(q.t1, e[1], clamp01((now - state.clearAt) / 0.8)) : q.t1;
        pics.trail(ctx, c.x, c.y, q.r * g.u, a0, a1, on || end, false, 0.45, g.u);
      });
    }
    function drawFan() {
      const o = toScreen(state.boat), m = midHeading(state.boat), a0 = m - state.fan / 2, a1 = m + state.fan / 2, lit = !!state.lit;
      const ls = L.lights(state.cfg).map(toScreen), rad = Math.max.apply(null, ls.map(function (s) { return Math.hypot(s.x - o.x, s.y - o.y); })) + 0.8 * g.u;
      const fl = lit && state.stretch > 0.4 ? 0.75 + 0.25 * Math.sin(now * 40) : 1; // 道から外れそう: ちらつく
      pics.beam(ctx, o, a0, a1, rad, lit ? 0.72 * fl : 0.44, lit ? 0.24 * fl : 0.08);
      pics.beamEdges(ctx, o, a0, a1, rad, lit, lit ? fl : 0.9, g.u);
    }
    function knobsShown() { return !state.train.length && state.clearAt === null; }
    function drawKnobs() {
      if (!knobsShown()) return;
      const near = !state.lit && state.kids.some(function (q) { return q.mode === 'wait' && dist(q, state.boat) < 0.2; });
      const m = midHeading(state.boat), pul = near && !state.drag ? 4 * Math.sin(now * 7) : 0;
      ctx.save(); ctx.globalAlpha = state.lit ? 0.45 : 1;
      knobs().forEach(function (q, i) { pics.knob(ctx, q.x, q.y, m + ((i ? 1 : -1) * state.fan) / 2, 19 + pul); });
      ctx.restore();
    }
    function drawKid(q) {
      if (now < q.at && q.mode === 'wait') return;
      const s = toScreen(q), r = 0.44 * g.u, pop = q.mode === 'wait' ? easeOutBack((now - q.at) / 0.35) : 1;
      if (q.mode === 'wait') { // 船が横についたら、かくれないように、少しよける
        const side = q.x > 0 ? 1 : -1, near = 1 - clamp01(dist(q, state.boat) / 0.8);
        s.x += side * near * 0.85 * g.u; s.y += near * 0.15 * g.u;
      }
      let hop = Math.sin(now * 2.2 + q.hx * 3) * 0.05 * g.u;
      if (q.mode === 'follow') hop = -Math.abs(Math.sin((now - q.at) * 7)) * (now - q.at < 0.6 ? 0.5 : 0.12) * g.u;
      if (q.mode === 'home') hop = -Math.abs(Math.sin(now * 6 + q.tx * 2)) * (state.clearAt !== null ? 0.35 : 0.08) * g.u;
      const shake = q.mode === 'back' && now - q.at < 0.5 ? Math.sin(now * 45) * 4 : 0;
      pics.ripple(ctx, s.x, s.y, r);
      ctx.save(); ctx.translate(s.x + shake, s.y + hop); ctx.scale(pop, pop); pics.kid(ctx, 0, 0, r, q.color, q.mode === 'follow' || q.mode === 'home' ? 'happy' : 'lost', g.u, view.dpr); ctx.restore();
      if (q.mode === 'back' && now - q.at < 0.9) { ctx.font = '900 ' + r * 1.3 + 'px system-ui'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#8c2a1c'; ctx.lineWidth = r * 0.16; ctx.strokeText('！', s.x, s.y - r * 1.6); ctx.fillStyle = '#fff'; ctx.fillText('！', s.x, s.y - r * 1.6); }
    }
    function drawSparks() {
      state.sparks.forEach(function (s) {
        const t = now - s.at, k = t / s.life, p = toScreen({ x: s.x + s.vx * t * (1 - k * 0.4), y: s.y + s.vy * t * (1 - k * 0.4) + 0.8 * t * t });
        ctx.globalAlpha = 1 - k; ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(p.x, p.y, 4.5 * (1 - k * 0.6), 0, TAU); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    // 上のまんなか: この面の星。右上: 帰った小船
    function drawCounter() {
      art.starTray(ctx, view.w / 2, 23, 1, 0, function () { return kit.run.got(state.face - 1, 0); });
      const nar = view.w < 1000, r = nar ? 14 : 17, n = state.kids.length, home = state.kids.filter(function (q) { return q.mode === 'home'; });
      if (nar) pics.tray(ctx, view.w - 52, 34, 48, n * 42 + 6); else pics.tray(ctx, view.w - 62 - (n - 1) * 46, 50, n * 46 + 10, 46);
      for (let i = 0; i < n; i++) {
        const x = nar ? view.w - 28 : view.w - 34 - (n - 1 - i) * 46, y = nar ? 60 + i * 42 : 74;
        pics.kid(ctx, x, y, r, home[i] ? home[i].color : '', home[i] ? 'happy' : 'ghost', g.u, view.dpr);
      }
    }
    function hintLines() {
      return L.rescueHint({
        face: state.face, clear: state.clearAt !== null, lost: state.lostAt !== null && now - state.lostAt < 2.6,
        train: state.train.length, trips: state.trips, lit: !!state.lit,
        beside: state.kids.some(function (q) { return q.mode === 'wait' && dist(q, state.boat) < 0.2; }),
      });
    }
    // 海と陸の上に、道・小船・扇・灯台・船をかく（ふだと「つぎへ」は shoot.js）
    function draw() {
      now = kit.now(); g = kit.geom();
      drawTrails();
      state.kids.forEach(function (q) { if (q.mode === 'wait') drawKid(q); });
      const df = Math.abs(seen() - state.fan);
      if (state.clearAt === null) drawFan();
      L.lights(state.cfg).forEach(function (l) {
        kit.drawLighthouse(l, !!state.lit || state.clearAt !== null);
        if (!state.lit && df < 0.35 && state.clearAt === null) { // 合いそうになると、ほんのりともる
          const s = toScreen(l);
          pics.almost(ctx, s.x, s.y, g.u, 1 - df / 0.35);
        }
      });
      state.kids.forEach(function (q) { if (q.mode !== 'wait') drawKid(q); });
      kit.drawBoat(state.boat, midHeading(state.boat));
      drawKnobs(); drawSparks(); drawCounter();
    }

    // ---- 指（shoot.js が、押した所を画面の座標で渡す）----

    function offMid(p) { // 船から見た、扇のまんなかからの向きのずれ
      const o = toScreen(state.boat);
      let d = Math.atan2(p.y - o.y, p.x - o.x) - midHeading(state.boat);
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      return d;
    }
    // つかんだら true
    function down(p) {
      if (state.clearAt !== null) return false;
      const db = dist(p, toScreen(state.boat)), dk = knobs().map(function (q) { return dist(p, q); }), i = dk[0] < dk[1] ? 0 : 1;
      if (knobsShown() && dk[i] < 46 && dk[i] < db) {
        const s = i ? 1 : -1;
        state.drag = { kind: 'fan', side: s, off: s * offMid(p) - state.fan / 2 };
        return true;
      }
      if (db >= Math.max(64, 1.1 * g.u)) return false;
      const w = toWorld(p.x, p.y);
      state.drag = { kind: 'boat', dx: state.boat.x - w.x, dy: state.boat.y - w.y, p: { x: state.boat.x, y: state.boat.y } };
      return true;
    }
    function move(p) {
      const d = state.drag;
      if (!d) return;
      if (d.kind === 'boat') { const w = toWorld(p.x, p.y); d.p = { x: w.x + d.dx, y: w.y + d.dy }; return; }
      const a = Math.max(L.MIN_FAN, Math.min(L.MAX_FAN, 2 * (d.side * offMid(p) - d.off)));
      if (state.lit) { if (Math.abs(a - state.fan) < 0.07) return; unlight(); }
      const s = seen();
      state.fan = state.rearm && (state.fan - s) * (a - s) < 0 ? s : a; // すばやく動かして通りすぎても、合う開きで止まる
    }
    function up() { state.drag = null; }

    return { state: state, start: start, step: step, draw: draw, hintLines: hintLines, down: down, move: move, up: up, knobs: knobs, midHeading: midHeading };
  }

  Euclid.shootRescue = { create: create };
})(typeof self !== 'undefined' ? self : this);
