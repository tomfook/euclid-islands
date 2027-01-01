// 「ふたつの灯台」（円の島のボス。?game=shoot）— 夜の入り江で、船のランタンの扇に、
// 2つの灯台がぴったり収まる場所をさがして、うきを置く。
//
// 学びの芯（画面には出さない）: 2つの灯台が同じ広さに見える場所は、輪の一部になる（円周角の定理）。判定は shoot-levels.js。
//
// 題名の画面: 横から見た夜の入り江。向こうの岸に灯台が2つ（光の帯が回る）、手前にランタンの船
//
// 遊ぶ画面は、真上から見た夜の海。灯台は、岸から突き出た2つの岬の先に立つ。岬のあいだは引っこんだ入り江で、岸ぞいは岩のある浅瀬。
// 浅瀬のふちには白い波の線があり、船はそこより岸へは入れない（本物の灯台も岬に立つ）
//
// 遊びの流れ:
//   れんしゅう「おなじ ひろさ」: 真上から見た夜の入り江。岸は画面の上。船をつまんで動かすと、ランタンから決まった広さの扇が、
//     2つの灯台のまんなかへ向かって出る。灯台が扇の内がわなら、ふちとのあいだに しまもようの「あまり」、
//     灯台への線が扇の外なら、赤い「はみ出し」が出る。ぴったりなら灯台が光り、指をはなすと、うきが置かれる。
//     前のうきに近すぎると置けない。近すぎる うきが光って「ちかいよ！」と言い、置けない所が赤くぬられる。船がはなれると消える
//     （なにに近いのかが分かるように）
//     5つ置いたら「つぎへ」で面1へ
//     （うきとうきは、線で結ばない。D20）
//   面1・面2「まいごの こぶね」: 本体は js/shoot-rescue.js。扇の開きを自分で変えて灯台をともし、ともしたまま、まいごの小船を連れて帰る。
//     面1は3せき（道は1つ）、面2は5せき（道は2つ）
//   面3「いわの あいだを とおれ」: 本体は js/shoot-voyage.js。大きな船を、岩のすきまを通して港へ帰す。3問。
//     さいごの問題で港に着いた瞬間に options.onClear を呼び、「つぎへ」で題名に戻る
//   れんしゅうは面に数えず、番号のふだも出さない（水かがみの入り江と同じ）
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - うきは、本当に同じ広さに見える場所（輪の上）にだけ置く。指のずれは shoot-levels.js の place の寄せだけで許す
//   - 扇はいつも2つの灯台のまんなかへ向ける（片方の灯台に合わせると、その灯台が特別に見える）
//   - 輪・輪の中心・灯台からの遠さ・角度の数字を、れんしゅうの画面に出さない
//   - 船は灯台のまん前からは始めない（合うのはまん前だけ、と思わせない）
//   - 浅瀬は、船が止まるだけの所。座礁で負けにしない（危ない所を「岸から何歩」の帯にすると、「岸から遠ければ安全」と覚えてしまう）
//
// 絵は js/shoot-art.js（飾りを置かない所などの決まりは、そのファイルの冒頭）。
// 場所は「歩」の座標（灯台のまんなかが原点、y は沖へ向かって正）で持ち、画面への変換は toScreen だけが行う。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const L = Euclid.shootLevels;
  const VL = Euclid.shootVoyageLevels;
  const art = Euclid.scenery;
  const pics = Euclid.shootArt;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const LAND = 2.5; // 岸から上の陸の高さ（歩）。灯台の塔と屋根がおさまる
  const DROP = 0.35; // うきが置かれる動き（秒）
  const DONE_WAIT = 1.0; // さいごのうきを置いてから、「つぎへ」が出るまで（秒）
  const SEA_WAIT = 1.6; // 面1〜面3で、船がみんな帰ってから、「つぎへ」が出るまで（秒）

  function easeOutBack(t) { t = Math.max(0, Math.min(1, t)); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function clamp01(t) { return Math.max(0, Math.min(1, t)); }

  function create(canvas, options) {
    options = options || {};
    const random = options.random || Math.random;
    const ctx = canvas.getContext('2d');
    let back = null; // 描きためた海と陸 { key, img }
    let front = null; // 描きためた題名の景色 { key, sky, land }
    const view = { w: 1, h: 1, dpr: 1 };
    const state = { title: true, titleAt: 0 };
    let g = null; // いまの問題の置き場所（layoutRound が作る）
    let now = 0;
    let activePointer = null;
    let rafId = 0;

    // ---- 面と問題 ----

    // fi: 0 = れんしゅう、1〜3 = 面の番号
    function startFace(fi) {
      state.title = false;
      state.face = fi;
      state.faceAt = now;
      state.tap = null;
      if (fi === L.FACES) { startVoyage(0); return; }
      if (fi > 0) { // 面1・面2: まいごの小船
        state.cfg = L.rescueConfig(random);
        layoutRound();
        rescue.start(fi, state.cfg);
        return;
      }
      state.rounds = L.buildFace1(random);
      startRound(0);
    }

    // 面3の q 問め（0 から）
    function startVoyage(q) {
      state.cfg = L.rescueConfig(random);
      layoutRound();
      voyage.start(q, state.cfg);
    }
    // 面1〜面3の本体（れんしゅうは null）
    function sea() { return state.face === 0 ? null : state.face === L.FACES ? voyage : rescue; }

    function startRound(i) {
      state.roundIndex = i;
      state.round = state.rounds[i];
      state.cfg = state.round.cfg;
      state.fan = L.fanAngle(state.cfg);
      state.floats = [];
      state.near = null; // 近すぎて置けなかったとき: { floats: 近すぎる うき, at: 時刻 }
      state.drag = null;
      state.tap = null;
      go('play');
      layoutRound();
      state.boat = L.clamp(state.round.boat, g.box);
      state.fit = false;
    }

    function go(phase) { state.phase = phase; state.at = now; }

    // 指をはなしたとき: ぴったりなら、うきを置く
    function release() {
      if (state.phase !== 'play' || !state.fit) return;
      const near = L.tooClose(state.floats, state.boat);
      if (near.length) { state.near = { floats: near, at: now }; return; }
      state.near = null;
      state.floats.push({ x: state.boat.x, y: state.boat.y, at: now });
      if (state.floats.length >= L.FLOATS) go('done');
    }

    function next() {
      if (state.face === L.FACES && voyage.state.q < VL.QUESTIONS - 1) startVoyage(voyage.state.q + 1);
      else if (state.face < L.FACES) startFace(state.face + 1);
      else showTitle();
    }

    function showTitle() { state.title = true; state.titleAt = now; state.tap = null; state.drag = null; }

    // ---- 置き場所 ----

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      if (state.title) return;
      layoutRound();
      if (state.face === 0) {
        const r = L.place(state.cfg, state.boat, g.box);
        state.boat = r.p;
        state.fit = r.fit;
      }
    }

    // g: { u: 1歩の大きさ, X0: 原点の画面の x, shore: 岸の画面の y, box: 船の動ける広さ（歩） }
    function layoutRound() {
      const w = view.w, h = view.h, top = Euclid.hintPlate.bottom(w, h);
      const far = L.farY(state.cfg) + 1.2;
      const u = Math.max(8, Math.min((h - top - 12) / (far + LAND), (w - 40) / (2 * (L.R + 2))));
      const shore = top + LAND * u;
      g = { u: u, X0: w / 2, shore: shore, box: { xmax: (w / 2 - 0.5 * u) / u, ymax: (h - 0.5 * u - shore) / u } };
      setPlace();
    }

    function setScreen() { ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); }
    function toScreen(p) { return { x: g.X0 + p.x * g.u, y: g.shore + p.y * g.u }; }
    function toWorld(x, y) { return { x: (x - g.X0) / g.u, y: (y - g.shore) / g.u }; }
    function button() { return { x: view.w - 74, y: view.h - 76, r: Math.max(36, Math.min(46, view.h * 0.055)) }; }
    function titleButton() { return { x: view.w / 2, y: view.h * 0.88, r: Math.max(38, Math.min(54, view.h * 0.062)) }; }
    function grabRadius() { return Math.max(44, g.u * 0.9); }
    // 「つぎへ」が出る時刻。まだ終わっていなければ null
    function nextAt() {
      if (state.face > 0) return sea().state.clearAt === null ? null : sea().state.clearAt + SEA_WAIT;
      return state.phase === 'done' ? state.at + DONE_WAIT : null;
    }
    function nextShown() { return nextAt() !== null && now >= nextAt(); }

    // ---- 海と陸（ためておく）----

    // 岸の線（歩）。2つの灯台は岬の先。岬のあいだは引っこんだ入り江（浅瀬）、外がわは岩の多い岸
    function coastY(x) {
      const h = state.cfg.h, ax = Math.abs(x);
      const wig = -0.12 * Math.sin(x * 1.7) - 0.08 * Math.cos(x * 2.9);
      const OUT = -0.7; // 外がわの岸
      const base = ax >= h ? OUT + wig * 0.6 : OUT - 1.4 * (1 - (ax / h) * (ax / h)) + wig * 0.4;
      const d = Math.abs(ax - h);
      return d < 1.25 ? Math.max(base, OUT + 1.2 * Math.cos((Math.PI / 2) * (d / 1.25))) : base; // 岬（先は灯台の少し沖）
    }
    // 浅瀬のふち（白い波の線。0.12 歩ゆれる）。船のランタン（船の場所）は、ここより沖の L.YMIN までしか岸へ寄れない
    const MOUTH = L.YMIN - 0.18;

    // 海と陸を描きためる（大きさと灯台の置き方が同じなら、前のを使う）
    function setPlace() {
      const key = [view.w, view.h, view.dpr, g.u, g.shore, state.cfg.h].join();
      if (back && back.key === key) return;
      back = { key: key, img: pics.place(view.w, view.h, view.dpr, { u: g.u, X0: g.X0, shore: g.shore, half: state.cfg.h, coastY: coastY, mouth: MOUTH }) };
    }
    function setTitlePlace() {
      const key = [view.w, view.h, view.dpr].join();
      if (front && front.key === key) return;
      front = { key: key, sky: pics.titleSky(view.w, view.h, view.dpr), land: pics.titleLand(view.w, view.h, view.dpr) };
    }

    // ---- 絵 ----

    // 灯台（横から見た塔。根もとの点が、はかる点）
    function drawLighthouse(p, lit) { const s = toScreen(p); pics.lighthouse(ctx, s.x, s.y, g.u, view.dpr, lit, now); }

    // 船のランタンの扇。返す値: 扇のまんなかの向き（画面）
    function drawFan() {
      const p = state.boat, o = toScreen(p), lights = L.lights(state.cfg);
      const ls = toScreen(lights[0]), rs = toScreen(lights[1]);
      // 画面では、左の灯台への向き aL から、右の灯台への向き aR へ、角がふえる（海の側では、どちらも −π と 0 のあいだ）
      const aL = Math.atan2(ls.y - o.y, ls.x - o.x), aR = Math.atan2(rs.y - o.y, rs.x - o.x);
      const mid = (aL + aR) / 2, fL = mid - state.fan / 2, fR = mid + state.fan / 2;
      const dL = Math.hypot(ls.x - o.x, ls.y - o.y), dR = Math.hypot(rs.x - o.x, rs.y - o.y);
      const rad = Math.max(dL, dR) + 1.2 * g.u;
      pics.beam(ctx, o, fL, fR, rad, 0.66, 0.16);
      if (!state.fit) {
        const gaps = [], overs = [];
        if (aL > fL) gaps.push([fL, aL]); else overs.push([aL, fL, dL]);
        if (aR < fR) gaps.push([aR, fR]); else overs.push([fR, aR, dR]);
        gaps.forEach(function (q) { pics.spare(ctx, o, q[0], q[1], rad); }); // 光の中で、灯台の線の外がわ（あまり）
        overs.forEach(function (q) { pics.over(ctx, o, q[0], q[1], q[2]); }); // 灯台の線が、扇からはみ出した（船・灯台・扇のふちの三角）
      }
      pics.beamEdges(ctx, o, fL, fR, rad, state.fit, 1, g.u);
      if (!state.fit) { // 灯台へ向かう線
        ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3; ctx.setLineDash([8, 9]);
        [ls, rs].forEach(function (t) { ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(t.x, t.y); ctx.stroke(); });
        ctx.setLineDash([]);
      }
      return mid;
    }

    // 船（真上から）。ランタンの点が船の場所
    function drawBoat(p, heading) { const s = toScreen(p); pics.boat(ctx, s.x, s.y, g.u, view.dpr, heading + Math.PI / 2); }

    // うき（横から見た形。底の点が、置いた場所）
    function drawBuoy(f) {
      const s = toScreen(f), r = 0.42 * g.u, k = easeOutBack((now - f.at) / DROP);
      const ring = clamp01((now - f.at) / 0.8);
      ctx.strokeStyle = 'rgba(205,236,255,' + (0.6 * (1 - ring) + 0.4).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, r * (1.2 + ring * 0.6), r * (0.4 + ring * 0.2), 0, 0, TAU); ctx.stroke();
      if (k <= 0) return;
      ctx.save();
      ctx.translate(s.x, s.y); ctx.scale(k, k);
      pics.buoy(ctx, 0, 0, r, g.u, view.dpr);
      ctx.restore();
    }
    // 右上の、うきの数。横にならべると説明の札にかかる画面では、下へたてに並べる
    function drawBuoyCounter() {
      const small = view.w < 600, r = small ? 13 : 18, gap = small ? 38 : 46, n = L.FLOATS - 1;
      const plate = 12 * Math.max(14, Math.min(22, Math.min(view.w, view.h) * 0.03)); // 説明の札の、幅の半分（js/hint-plate.js の字の大きさから）
      const column = small || view.w / 2 + plate > view.w - 58 - gap * n;
      const x0 = column ? view.w - (small ? 30 : 36) : view.w - 32 - gap * n, y0 = small ? 126 : column ? 100 : 90;
      if (small) pics.tray(ctx, view.w - 50, y0 - 36, 46, gap * n + 46);
      else if (column) pics.tray(ctx, x0 - 26, y0 - 44, 52, gap * n + 54);
      else pics.tray(ctx, x0 - 26, y0 - 46, gap * n + 53, 56);
      for (let i = 0; i <= n; i++) pics.buoy(ctx, column ? x0 : x0 + i * gap, column ? y0 + i * gap : y0, r, g.u, view.dpr, i >= state.floats.length);
    }

    // 近すぎて置けないとき、うきのまわりの「置けない所」（海の上だけ）。
    // ふちの線は引かない。うきが乗る輪と見まちがえないように、うすくぬるだけにする
    function drawNearZone() {
      if (!state.near) return;
      const k = clamp01((now - state.near.at) / 0.25), rad = L.MIN_GAP * g.u * (0.6 + 0.4 * k);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, g.shore + MOUTH * g.u, view.w, view.h); ctx.clip();
      ctx.globalAlpha = k;
      ctx.beginPath();
      state.near.floats.forEach(function (f) { const s = toScreen(f); ctx.moveTo(s.x + rad, s.y); ctx.arc(s.x, s.y, rad, 0, TAU); });
      ctx.fillStyle = 'rgba(255, 120, 90, 0.38)'; ctx.fill();
      ctx.restore();
    }
    // 近すぎる うきを光らせる
    function drawNearFloat(f) {
      const s = toScreen(f), t = now - state.near.at, r = 0.42 * g.u;
      const pulse = 0.5 + 0.5 * Math.sin(t * 7);
      pics.glow(ctx, s.x, s.y - r * 0.6, r * (2.6 + 0.4 * pulse), '255, 245, 170', 0.95);
    }
    function drawNearBubble(f) {
      const s = toScreen(f), r = 0.42 * g.u, k = easeOutBack((now - state.near.at) / 0.3), fs = Math.max(15, Math.min(22, g.u * 0.4));
      if (k <= 0) return;
      ctx.save();
      ctx.font = '800 ' + fs + 'px ' + FONT;
      const text = Euclid.lang.say('ちかいよ！'), w = ctx.measureText(text).width + fs * 1.2, h = fs * 1.8;
      const side = state.boat.x > f.x ? -1 : 1; // 船のいない側に出す
      const cx = Math.max(w / 2 + 6, Math.min(view.w - w / 2 - 6, s.x + side * (w / 2 + r * 0.9)));
      const cy = s.y - r * 2.6;
      ctx.translate(s.x, s.y - r); ctx.scale(k, k); ctx.translate(-s.x, -(s.y - r));
      pics.bubble(ctx, text, fs, cx, cy, w, h, s, side, r);
      ctx.restore();
    }

    function hintLines() {
      if (state.face > 0) return sea().hintLines();
      return L.hintText({ done: state.phase === 'done', near: !!state.near, floats: state.floats.length });
    }

    function nextButton() {
      const b = button(), k = easeOutBack((now - nextAt()) / 0.4);
      if (k <= 0) return;
      ctx.save();
      ctx.translate(b.x, b.y); ctx.scale(k, k);
      art.playButton(ctx, b.r, state.tap === 'next');
      ctx.restore();
    }

    function drawPlay() {
      setScreen();
      art.stamp(ctx, back.img, 0, 0, view.dpr);
      pics.shine(ctx, view.w, view.h, g.shore + (MOUTH + 0.3) * g.u, now);
      if (state.face > 0) sea().draw();
      else {
        const mid = drawFan(), near = state.near ? state.near.floats : [];
        drawNearZone();
        L.lights(state.cfg).forEach(function (l) { drawLighthouse(l, state.fit); });
        near.forEach(drawNearFloat);
        drawBuoyCounter(); // 船より先にかく（せまい画面では、たてに並んだ札が、船の場所にかかる）
        drawBoat(state.boat, mid);
        state.floats.forEach(drawBuoy); // 船の上にかく（うきは船の場所に置くので、下だと、置いたうきがかくれる）
        near.forEach(drawNearBubble);
        pics.label(ctx, view.w / 2, 23, 'れんしゅう');
      }
      Euclid.hintPlate.draw(ctx, view.w, view.h, hintLines());
      if (nextShown()) nextButton();
      if (state.face > 0) Euclid.faceBanner.draw(ctx, view.w, view.h, state.face - 1, L.FACES, now - state.faceAt);
    }

    // ---- 題名の画面（横から見た夜の入り江）----

    function drawTitle() {
      setTitlePlace();
      setScreen();
      const w = view.w, h = view.h, since = now - state.titleAt;
      art.stamp(ctx, front.sky, 0, 0, view.dpr);
      pics.twinkle(ctx, w, h, now);
      pics.titleBeams(ctx, w, h, now);
      pics.stampLand(ctx, front.land, view.dpr);
      pics.titleGlow(ctx, w, h, now);
      art.glints(ctx, [0, h * 0.62, w, h], 12, now * 0.7, 8, 5);
      pics.sideBoat(ctx, w * 0.5, h * 0.72 + Math.sin(now * 2.1) * 3, Math.min(w, h) * 0.12, now);
      // 作品名と題名。漢字にはふりがなを付ける
      const cx = w / 2, cy = h * 0.22, Wt = Math.min(w * 0.9, 680, h * 1.05);
      pics.small(ctx, cx, cy - Wt * 0.17, Wt * 0.042, Euclid.workName);
      const chars = [['ふ', ''], ['た', ''], ['つ', ''], ['の', ''], ['灯', 'とう'], ['台', 'だい']];
      const F = Wt / 7.2;
      art.titleRows(ctx, [chars], F, 1.06, { kana: 0.86 })[0].forEach(function (c) {
        const x = cx + c.x, bob = Math.sin(now * 1.6 + c.i * 0.5) * F * 0.03;
        ctx.save();
        ctx.translate(x, cy + F * 0.15 + bob);
        art.letter(ctx, c.ch, c.F, { dark: '#0b1c4c', mid: '#2a57a8' });
        ctx.restore();
        if (c.ruby) pics.small(ctx, x, cy - F * 0.57 + bob, F * 0.24, c.ruby);
      });
      // はじめるボタン
      const b = titleButton(), bk = easeOutBack((since - 0.3) / 0.4) * (1 + 0.06 * Math.sin(now * 4));
      if (bk > 0) {
        ctx.save();
        ctx.translate(b.x, b.y); ctx.scale(bk, bk);
        art.playButton(ctx, b.r, state.tap === 'start');
        ctx.restore();
      }
      art.starTotal(ctx, b.x + b.r + 16, b.y, run, 16, { left: true });
    }

    function draw() {
      if (state.title) drawTitle();
      else drawPlay();
    }

    // ---- 指 ----

    function eventPoint(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

    // 押したもの: 'start' | 'next' | 'boat' | null
    function targetAt(p) {
      if (state.title) { const b = titleButton(); return Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 14 ? 'start' : null; }
      if (nextShown()) { const b = button(); if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 12) return 'next'; }
      if (state.face > 0) return null; // 船と扇のふちは、sea().down が見分ける
      const s = toScreen(state.boat);
      return Math.hypot(p.x - s.x, p.y - s.y) <= grabRadius() ? 'boat' : null;
    }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      if (activePointer !== null) return;
      const p = eventPoint(e);
      const t = targetAt(p), held = !t && !state.title && state.face > 0 && sea().down(p);
      if (!t && !held) return;
      activePointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成イベントではつかめない */ }
      if (held) return;
      if (t === 'boat') {
        const w = toWorld(p.x, p.y);
        state.drag = { dx: state.boat.x - w.x, dy: state.boat.y - w.y };
        return;
      }
      state.tap = t;
    }

    function onMove(e) {
      if (e.pointerId !== activePointer) return;
      if (!state.title && state.face > 0) { sea().move(eventPoint(e)); return; }
      if (!state.drag) return;
      const p = eventPoint(e), w = toWorld(p.x, p.y);
      const r = L.place(state.cfg, { x: w.x + state.drag.dx, y: w.y + state.drag.dy }, g.box);
      state.boat = r.p;
      state.fit = r.fit;
      if (state.near && L.farEnough(state.near.floats, state.boat)) state.near = null; // はなれるまでは、つかんでいる間も出しておく
    }

    function letGo() { activePointer = null; state.drag = null; state.tap = null; rescue.up(); voyage.up(); }

    function onUp(e) {
      if (e.pointerId !== activePointer) return;
      const tap = state.tap, dragging = !!state.drag;
      const same = tap && targetAt(eventPoint(e)) === tap;
      letGo();
      if (dragging) { release(); return; }
      if (!same) return;
      if (tap === 'start') { run.begin(); startFace(options.face || 0); }
      else if (tap === 'next') next();
    }

    function onCancel(e) { if (e.pointerId === activePointer) letGo(); }
    function onHidden() { if (activePointer !== null) letGo(); }
    function prevent(e) { e.preventDefault(); }

    function frame(ts) {
      const dt = Math.max(0, Math.min(0.05, ts / 1000 - now)); // 止まっていたあとに、船がとばないように
      now = ts / 1000;
      if (!state.title && state.face > 0) sea().step(dt);
      draw();
      rafId = root.requestAnimationFrame(frame);
    }

    const run = Euclid.starRun.create('shoot'); // 通しの星（面1・面2は1つずつ、面3は1問に1つ）
    const kit = {
      ctx: ctx, view: view, random: random, now: function () { return now; }, geom: function () { return g; },
      toScreen: toScreen, toWorld: toWorld, drawLighthouse: drawLighthouse, drawBoat: drawBoat, run: run,
    };
    const rescue = Euclid.shootRescue.create(Object.assign({
      onClear: function (star) { run.set(state.face - 1, 0, star); },
    }, kit));
    const voyage = Euclid.shootVoyage.create(Object.assign({
      onClear: function (q, star) {
        run.set(L.FACES - 1, q, star);
        if (q === VL.QUESTIONS - 1 && options.onClear) options.onClear(run.perfect());
      },
    }, kit));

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
        state: state, view: view, run: run, rescue: rescue, voyage: voyage,
        geom: function () { return g; }, toScreen: toScreen, toWorld: toWorld,
        button: button, titleButton: titleButton, nextShown: nextShown, hintLines: hintLines,
      },
    };
  }

  Euclid.games = Euclid.games || {};
  Euclid.games.shoot = { create: create };
})(typeof self !== 'undefined' ? self : this);
