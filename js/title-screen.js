// 「タイトル画面」— ページを開くと、はじめに出る。3つの島と、子どもの乗った船。
// はじめるボタンを押すと、船が島へ進み、島が近づいて、「島の地図」に変わる。
//
// 決まり:
//   - 出すのは、ページを開いたときだけ（ゲームから「ちず」で戻ると、地図が出る。js/main.js）
//   - 水に映る島は、同じ大きさで上下に返す（縮めると、「水かがみの入り江」で学ぶことと食いちがう）。さざ波では、横にだけゆらす
//   - 島・空・海は描きためて、毎コマは写すだけにする（絵は title-screen-art.js と scenery.js）
//   - 海をさわると波紋が出る。ほかに、遊びの決まりは無い
//
// 地図への切りかえ: 船が着くころに onArrive を呼ぶ（main.js が、下に地図を作る）。そのあとも、消えきるまで上に残り、
// さわった指を受け止める（まだよく見えない地図の場所が、始まらないように）。消えきると onGone を呼ぶ（main.js が片づける）。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const data = Euclid.titleScreenData;
  const art = Euclid.scenery;
  const pics = Euclid.titleScreenArt;

  const TAU = Math.PI * 2;
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif';
  const CLOUDS = [{ x: 0.1, y: 0.1, r: 1 }, { x: 0.88, y: 0.16, r: 1.2 }, { x: 0.64, y: 0.42, r: 0.6 }, { x: 0.3, y: 0.4, r: 0.7 }];

  function smooth(x) {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  }
  function easeOutBack(x) { return x <= 0 ? 0 : Euclid.games.treasureMap.art.easeOutBack(Math.min(1, x)); }

  // options.onGo: はじめるボタンを押したとき。options.onArrive: 地図を下に出すとき。options.onGone: 消えきったとき
  function create(canvas, options) {
    options = options || {};
    const ctx = canvas.getContext('2d');
    const view = { w: 1, h: 1, dpr: 1 };
    // goAt: はじめるボタンを押した時刻、fadeAt: 消えはじめた時刻（まだなら null）
    const state = { openedAt: null, goAt: null, arrived: false, fadeAt: null, gone: false, pressed: false, ripples: [] };
    let lay = null;
    let now = 0;
    let activePointer = null;
    let rafId = 0;

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      lay = data.layout(view.w, view.h);
      paintSheets();
    }

    function buttonShown() {
      return state.goAt === null && state.openedAt !== null && now - state.openedAt >= data.BUTTON_AT;
    }

    // ---- 入力（Pointer Events だけ） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (activePointer !== null) return;
      e.preventDefault();
      activePointer = e.pointerId;
      const p = eventPoint(e);
      state.pressed = buttonShown() && data.onButton(lay, p);
      if (!state.pressed && state.goAt === null && p.y > lay.horizon) state.ripples.push({ x: p.x, y: p.y, at: now });
    }

    function onUp(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      activePointer = null;
      if (state.pressed && data.onButton(lay, eventPoint(e))) {
        state.goAt = now;
        if (options.onGo) options.onGo();
      }
      state.pressed = false;
    }

    function onCancel(e) {
      if (e.pointerId !== activePointer) return;
      activePointer = null;
      state.pressed = false;
    }

    // ---- 描画 ----

    function gradient(y0, y1, colors) {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      colors.forEach(function (c, i) { g.addColorStop(i / (colors.length - 1), c); });
      return g;
    }

    let sheets = null; // 描きためた絵

    // 動かない絵（空と海の地・島・映った島・雲）を描きためる
    function paintSheets() {
      const w = view.w, h = view.h, H = lay.horizon, dpr = view.dpr, S = lay.islands[0].s;
      const sun = { x: w / 2, y: H - S * 0.62 }; // 2つの山のあいだ
      const back = art.sheet(w, h, dpr, function (g) {
        g.fillStyle = art.lin(g, 0, 0, 0, H, [[0, '#1f8fdc'], [0.4, '#63bff0'], [0.75, '#bfe6f3'], [1, '#ffeec2']]);
        g.fillRect(0, 0, w, H + 1);
        g.fillStyle = art.rad(g, sun.x, sun.y, 0, Math.max(w, h) * 0.5, [[0, 'rgba(255, 246, 196, 0.95)'], [0.25, 'rgba(255, 236, 170, 0.5)'], [1, 'rgba(255, 236, 170, 0)']]);
        g.fillRect(0, 0, w, H + 1);
        // 遠くの雲と、かすんだ島かげ
        const q = art.rng(3);
        for (let i = 0; i < 9; i++) art.cloud(g, w * (i / 8 + (q() - 0.5) * 0.06), H + 2, S * (0.09 + q() * 0.08), 0.55);
        g.fillStyle = 'rgba(120, 170, 200, 0.45)';
        [[0.05, 0.1, 0.16], [0.345, 0.07, 0.12], [0.655, 0.08, 0.15], [0.96, 0.1, 0.2]].forEach(function (m) { g.beginPath(); g.moveTo((m[0] - m[1]) * w, H); g.quadraticCurveTo((m[0] - m[1] * 0.3) * w, H - S * m[2] * 2.4, m[0] * w, H - S * m[2]); g.quadraticCurveTo((m[0] + m[1] * 0.5) * w, H - S * m[2] * 1.6, (m[0] + m[1]) * w, H); g.fill(); });
        // 海
        g.fillStyle = art.lin(g, 0, H, 0, h, [[0, '#b9ecee'], [0.1, '#66cbe2'], [0.45, '#259fd4'], [1, '#0f6db0']]);
        g.fillRect(0, H, w, h - H);
        // 日の光の道
        g.fillStyle = art.rad(g, sun.x, H, 0, (h - H) * 0.95, [[0, 'rgba(255, 246, 200, 0.75)'], [0.35, 'rgba(255, 246, 200, 0.22)'], [1, 'rgba(255, 246, 200, 0)']]);
        g.fillRect(0, H, w, h - H);
      });
      const IW = S * 2.6, IH = S * 1.25;
      const islands = lay.islands.map(function (isl, i) {
        return art.sheet(IW, IH, dpr * 1.5, function (g) { g.translate(IW / 2, IH); pics.island(g, i, S); });
      });
      const c = Math.min(w, h) * 0.034;
      const clouds = [1, 1.25, 0.72, 0.85].map(function (k) { const r = c * k; return { r: r, img: art.sheet(r * 6, r * 2.6, dpr, function (g) { art.cloud(g, r * 3, r * 2.5, r); }) }; });
      const flips = lay.islands.map(function (isl, i) { // 上下に返した島（同じ大きさ）
        return art.sheet(IW, IH, dpr, function (g) { g.translate(IW / 2, 0); g.scale(1, -1); pics.island(g, i, S); });
      });
      sheets = { flips: flips, sun: sun, back: back, islands: islands, IW: IW, IH: IH, clouds: clouds };
    }

    function drawSky() {
      const w = view.w, H = lay.horizon, s = sheets.sun, S = lay.islands[0].s;
      art.stamp(ctx, sheets.back, 0, 0, view.dpr);
      // 日の光のすじ（ゆっくり回る）と、日
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, H); ctx.clip();
      const R = Math.max(w, H) * 0.75;
      ctx.fillStyle = art.rad(ctx, s.x, s.y, S * 0.2, R, [[0, 'rgba(255, 255, 235, 0.42)'], [0.5, 'rgba(255, 255, 235, 0.14)'], [1, 'rgba(255, 255, 235, 0)']]);
      ctx.beginPath();
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + now * 0.02; ctx.moveTo(s.x, s.y); ctx.arc(s.x, s.y, R, a, a + 0.2); ctx.closePath(); }
      ctx.fill();
      const p = 1 + 0.03 * Math.sin(now * 1.5);
      art.disc(ctx, s.x, s.y, S * 0.5 * p, art.rad(ctx, s.x, s.y, S * 0.12, S * 0.5 * p, ['rgba(255, 250, 210, 0.9)', 'rgba(255, 240, 170, 0)']));
      art.disc(ctx, s.x, s.y, S * 0.19, '#fffbe2');
      CLOUDS.forEach(function (c, i) {
        // 画面の外まで出てから、反対がわへ回る
        const x = (((c.x + 0.2 + now * 0.004 * (1 + i * 0.3)) % 1.4) - 0.2) * w, m = sheets.clouds[i % 4];
        ctx.globalAlpha = i < 2 ? 1 : 0.8;
        ctx.drawImage(m.img, x - m.r * 3, c.y * H, m.r * 6, m.r * 2.6);
      });
      ctx.restore();
    }

    // still: 近づいていくあいだは、映った島をゆらさない（帯の継ぎ目が、拡大で見えるため）
    function drawSea(still) {
      const w = view.w, H = lay.horizon, IW = sheets.IW, IH = sheets.IH;
      lay.islands.forEach(function (isl, i) {
        // 映った島。同じ大きさで上下に返す。横にだけ、さざ波でゆれる
        // 描きためた絵を、画面の点にそろえた帯に分けて、横にずらして描く（帯の継ぎ目が見えず、毎コマの描き直しも要らない）
        const f = sheets.flips[i], dpr = view.dpr, x0 = Math.round((isl.x - IW / 2) * dpr) / dpr, y0 = Math.round(isl.y * dpr) / dpr;
        ctx.save();
        ctx.globalAlpha = 0.42;
        if (still) art.stamp(ctx, f, x0, y0, dpr);
        else {
          const step = Math.round(3 * dpr);
          for (let sy = 0; sy < f.height; sy += step) {
            const n = Math.min(step, f.height - sy), t = sy / f.height;
            const dx = Math.sin(t * 36 + now * 1.6 + i) * isl.s * 0.01 * (0.4 + t * 1.4);
            ctx.drawImage(f, 0, sy, f.width, n, x0 + dx, y0 + sy / dpr, f.width / dpr, n / dpr);
          }
        }
        ctx.restore();
        ctx.drawImage(sheets.islands[i], isl.x - IW / 2, isl.y - IH, IW, IH);
        // 水ぎわの白い波
        [[1.17, 0.9], [1.26, 0.45]].forEach(function (f, k) {
          const b = 1 + 0.02 * Math.sin(now * 1.3 + i + k);
          ctx.strokeStyle = 'rgba(255, 255, 255, ' + f[1] + ')';
          ctx.lineWidth = Math.max(1.2, isl.s * (k ? 0.012 : 0.022));
          ctx.beginPath(); ctx.ellipse(isl.x, isl.y - isl.s * 0.015, isl.s * f[0] * b, isl.s * (k ? 0.075 : 0.04) * b, 0, 0.04, Math.PI - 0.04); ctx.stroke();
        });
      });
      // 波（手前ほど大きい）
      ctx.lineCap = 'round';
      for (let i = 0; i < 34; i++) {
        const d = (i * 0.7548 + 0.05) % 1;
        const x = ((i * 0.618 + 0.1) % 1) * w + Math.sin(now * 0.8 + i) * 8;
        const y = H + (view.h - H) * (0.16 + d * 0.84);
        const l = 7 + d * 30;
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.22 + 0.2 * Math.sin(now * 0.9 + i * 2)).toFixed(3) + ')';
        ctx.lineWidth = 1.2 + d * 2;
        ctx.beginPath();
        ctx.moveTo(x - l, y);
        ctx.quadraticCurveTo(x - l / 2, y - l * 0.25, x, y);
        ctx.quadraticCurveTo(x + l / 2, y + l * 0.25, x + l, y);
        ctx.stroke();
      }
      // 日の光の道のきらめきと、海ぜんたいのきらめき
      art.glints(ctx, [w * 0.41, H + 4, w * 0.59, H + (view.h - H) * 0.6], 26, now, 11, 9);
      art.glints(ctx, [0, H + (view.h - H) * 0.15, w, view.h], 26, now, 12, 8);
      // さわった所の波紋
      state.ripples = state.ripples.filter(function (p) { return now - p.at < 1; });
      ctx.lineWidth = 3;
      state.ripples.forEach(function (p) {
        const age = now - p.at;
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (1 - age) + ')';
        [0, 0.25].forEach(function (d) {
          if (age <= d) return;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, (age - d) * 70, (age - d) * 26, 0, 0, TAU);
          ctx.stroke();
        });
      });
    }

    // 手前の葉と花（画面のすみ）。はじめるボタンを押すと、外へ流れていく
    function drawFront(zoom) {
      const w = view.w, h = view.h, m = Math.min(w, h), out = zoom * m * 0.7;
      const sway = Math.sin(now * 0.9) * 0.03;
      [[0, 0, 1, 1, 0.23], [w, 0, -1, 1, 0.23], [0, h, 1, -1, 0.25], [w, h, -1, -1, 0.25]].forEach(function (c, i) {
        ctx.save();
        ctx.translate(c[0] - c[2] * out, c[1] - c[3] * out);
        ctx.scale(c[2], c[3]);
        art.cornerFronds(ctx, m * c[4], sway * (i % 2 ? 1 : -1));
        ctx.restore();
        if (i < 2) return;
        [[0.062, 0.05, 0.052, '#ff7d92', '#d3204f'], [0.135, 0.035, 0.036, '#ffd05a', '#f07f1e'], [0.034, 0.128, 0.034, '#ffffff', '#f08aa8']].slice(i === 2 ? 0 : 1).forEach(function (f, k) {
          ctx.save();
          ctx.translate(c[0] + c[2] * (f[0] * m - out), c[1] + c[3] * (f[1] * m - out));
          art.hibiscus(ctx, f[2] * m, k * 0.9 + i + sway * 2, f[3], f[4]);
          ctx.restore();
        });
      });
    }

    // sail: 0 で はじめの所、1 で島に着いた所（遠くなるので小さい）
    function drawBoatAt(sail) {
      const b = lay.boat;
      const x0 = b.x + Math.sin(now * 0.5) * view.w * data.DRIFT;
      const x = x0 + (lay.dock.x - x0) * sail;
      const y = b.y + (lay.dock.y - b.y) * sail;
      const u = b.u * (1 - 0.6 * sail);
      pics.afloat(ctx, x, y, u, now);
    }

    function drawGull() {
      const g = lay.gull;
      ctx.save();
      ctx.translate(g.x + Math.sin(now * 0.4) * view.w * 0.03, g.y + Math.sin(now * 0.9) * view.h * 0.01);
      ctx.scale(-1, 1);
      Euclid.games.water.drawGull(ctx, lay.boat.u * 0.75, 0.35 + 0.6 * Math.sin(now * 4), false);
      ctx.restore();
    }

    function drawName(since, alpha) {
      const t = lay.title;
      const F = t.F;
      const chars = Euclid.workNameChars;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      art.titleRows(ctx, [chars], F, data.PITCH, { text: Euclid.workName })[0].forEach(function (c, i) {
        const k = easeOutBack((since - 0.15 - i * 0.48 / data.CHARS) / 0.45);
        if (k <= 0) return;
        ctx.save();
        ctx.translate(t.x + c.x, t.y + Math.sin(now * 1.6 + i * 0.6) * F * data.BOB);
        ctx.scale(k, k);
        art.letter(ctx, c.ch, c.F);
        if (c.ruby) {
          ctx.font = '900 ' + Math.max(11, F * data.RUBY.size) + 'px ' + MINCHO;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.lineWidth = F * 0.05;
          ctx.strokeText(c.ruby, 0, -F * data.RUBY.up);
          ctx.fillStyle = '#0f4c7d';
          ctx.fillText(c.ruby, 0, -F * data.RUBY.up);
        }
        ctx.restore();
      });
      ctx.restore();
    }

    function drawButton(since) {
      if (!buttonShown()) return;
      const b = lay.button;
      const k = easeOutBack((since - data.BUTTON_AT) / 0.4) * (state.pressed ? 0.93 : 1 + 0.06 * Math.sin(now * 4));
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(k, k);
      const q = (now * 0.6) % 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.7 * (1 - q)).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, b.r * (1 + 0.45 * q), 0, TAU); ctx.stroke();
      art.playButton(ctx, b.r, state.pressed);
      ctx.restore();
    }

    function draw() {
      const since = now - state.openedAt;
      const went = state.goAt === null ? 0 : now - state.goAt;
      const zoom = smooth(went / data.ZOOM);
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx.save();
      // 水平線のまんなかへ近づく
      ctx.translate(view.w / 2, lay.horizon);
      ctx.scale(1 + 1.6 * zoom, 1 + 1.6 * zoom);
      ctx.translate(-view.w / 2, -lay.horizon);
      drawSky();
      drawSea(zoom > 0);
      ctx.restore();
      drawBoatAt(smooth(went / data.SAIL));
      drawGull();
      drawFront(zoom);
      drawName(since, 1 - zoom);
      drawButton(since);
    }

    function frame(ts) {
      now = ts / 1000;
      if (state.openedAt === null) state.openedAt = now;
      draw();
      rafId = root.requestAnimationFrame(frame);
      if (state.goAt === null) return;
      const went = now - state.goAt;
      if (!state.arrived && went >= data.ARRIVE) {
        state.arrived = true;
        if (options.onArrive) options.onArrive();
        return;
      }
      if (!state.arrived) return;
      // 消えはじめるのは、地図ができた次のコマから（地図を作るのに時間がかかっても、消えていく動きが飛ばない）
      if (state.fadeAt === null) state.fadeAt = now;
      const faded = (now - state.fadeAt) / data.FADE;
      canvas.style.opacity = String(1 - smooth(faded));
      if (!state.gone && faded >= 1) {
        state.gone = true;
        if (options.onGone) options.onGone(); // この中で destroy が呼ばれる
      }
    }

    function prevent(e) { e.preventDefault(); }

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('contextmenu', prevent);
    canvas.addEventListener('selectstart', prevent);
    root.addEventListener('resize', layout);

    layout();
    rafId = root.requestAnimationFrame(frame);

    return {
      destroy: function () {
        root.cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onCancel);
        canvas.removeEventListener('contextmenu', prevent);
        canvas.removeEventListener('selectstart', prevent);
        root.removeEventListener('resize', layout);
      },
      // 動作確認用の窓。遊びのロジックからは使わない
      debug: {
        state: state,
        view: view,
        layout: function () { return lay; },
        buttonShown: buttonShown,
      },
    };
  }

  Euclid.games = Euclid.games || {};
  Euclid.games.titleScreen = { create: create };
})(typeof self !== 'undefined' ? self : this);
