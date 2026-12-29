// 「まつりの切り紙」— 折った紙をハサミで切り、開いて、祭りのかざりにする。
//
// 学びの芯（画面には出さない）: 線対称。折り目の両がわは、折り目で折り返した同じ形になる。
//
// 遊びの流れ（面1）:
//   1. 紙が半分に折られる。折り目の側はだいだいの線と「おりめ」の字、開く側は紙が2まい重なって見える
//   2. 紙のふちの点から、点をつないで切る（1本ずつ引っぱっても、一筆でなぞっても、点を順にタップしてもよい）。ふちに着くと切れて、小さいほうが落ちる
//   3. 「ひらく」で紙が開く。見本と同じなら、ひもにつるされる。ちがえば、見本のふちが点線で重なり、新しい紙でやり直す
//   はじめの1まいは見本なしで、好きに切って開く。星は、1回めに開いて見本と同じだったときにつく
//
// 遊びの流れ（面2「どこで おる？」）:
//   1. 見本を見て、折り方を下のボタンから選ぶ（たて・よこ・＼・／・4つ折り・おらない）
//   2. 切れる回数が決まっている（ハサミの札に大きな数字で出し、切るたびに減る）。見本に合う折り目を見つけないと、その回数では作れない（合う折り方は、どの問題も1つだけ）
//   3. 「ひらく」の前なら、「もどす」で折る前まで戻って選び直せる（開いていないので、星はなくならない）
//
// 遊びの流れ（面3「じゆうに つくろう」）:
//   見本も、切れる回数の決まりもない。紙の色と折り方を選び（8つおりもある）、好きに切って開く。
//   「かざる」でひもにつるす。気に入らなければ「もういちど」。6まいかざると、花火が上がって終わり。星はない
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 切っている途中は、開いた姿も、折り目の向こう側の形も見せない（見ながら直せば当たる、にしない）
//   - 見本には折り目を描かない。開いた自分の紙には、折り目を点線で残す（どこで折り返したかが見える）
//   - 開いた紙は、折り目で折り返した計算だけで描く。形を整えたり、見本へ寄せたりしない
//   - 1問めと2問めは、同じ切り方を、折り目の側と、開く側で使う（まんなかに1つ／両はしに2つ）。
//     「1回折れば、いつも2つ」「切った形がそのまま出る」にならない問題を、どの回にも入れる（fold-levels.js）
//   - 折り目の側は問題ごとに変える（いつも左、にしない）。面2では、折ったあとに残る側を問題ごとに変える
//   - 面2には、折らずに切るのが答えの見本を1つ入れる（半分回すと重なる形で、折れそうに見える）。
//     「折れば何でも作れる」「形のよいものは折れば作れる」にしない
//   - 選んだ折り方が合わないことは、切る前には言わない。開いた形で見せる
//   - 紙・台・飾りの絵の決まりは、js/fold-art.js の冒頭にある
//
// 紙の座標は fold-levels.js のまま（1辺 8）。画面への変換は sheet() だけが行う。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const geo = Euclid.geo;
  const L = Euclid.foldLevels;
  const art = Euclid.scenery;
  const pics = Euclid.foldArt;
  const mix = pics.mix;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const INK = '#4a2f14';
  const CREASE = '#ff7a00';
  const PAPERS = ['#e84a3c', '#2f7fd6', '#1fa56b', '#8a56d8', '#ec4f93', '#129aa6', '#d98200'];
  const SHOW_FLAT = 0.45; // 折る前の紙を見せる時間（秒）
  const FOLD = 0.7; // 折る時間
  const SNIP = 0.45; // ハサミが走る時間
  const FALL = 0.7; // 切れはしが落ちる時間
  const OPEN = 1.0; // 開く時間
  const HANG = 0.7; // ひもへ飛んでいく時間
  // 折った紙の、開く側の向き（下の紙をのぞかせる向き。反対が折り目の側）
  const D = Math.SQRT1_2;
  const OUT = { R: [1, 0], L: [-1, 0], B: [0, 1], T: [0, -1], A1: [D, -D], A2: [-D, D], Z1: [-D, -D], Z2: [D, D], Q1: [D, D], Q2: [-D, D], Q3: [D, -D], Q4: [-D, -D], E1: [1, 0], E2: [-1, 0], N: [0, 0] };
  const IDLE_BEFORE_DEMO = 6; // 何もしない時間がこれだけ続くと、おてほんの手を出す

  const FLAT = [L.half('N')]; // 折っていない紙

  const lastSets = []; // 面ごとの、前の回の問題（同じ切り方を続けて出さない）

  function easeInOut(t) { t = geo.clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function easeOutBack(t) { t = geo.clamp(t, 0, 1); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }

  function trace(ctx, pts) {
    pts.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
    ctx.closePath();
  }

  // おてほんの手（指先が原点）
  function drawHand(ctx, s) {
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
  }

  function create(canvas, options) {
    options = options || {};
    const random = options.random || Math.random;
    const ctx = canvas.getContext('2d');
    const view = { w: 1, h: 1, dpr: 1 };
    const state = { title: true, titleAt: 0, rounds: [], hung: [] };
    let now = 0;
    let activePointer = null;
    let rafId = 0;
    let everCut = false; // 切り方を、この子がもう知っているか
    const run = Euclid.starRun.create('fold'); // 通しの星（面1・面2の、見本のある問題に1つ）

    // ---- 面と問題 ----

    function startFace(fi) {
      state.title = false;
      state.done = false;
      state.face = fi;
      state.faceAt = now;
      state.rounds = [L.build, L.buildWays, L.buildFree][fi](random, lastSets[fi]);
      lastSets[fi] = state.rounds;
      state.hung = []; // ひもにつるした切り紙: { polys, color, star }
      startRound(0);
    }

    function making() { return !!state.round && state.round.kind === 'make'; } // 面3か

    function startRound(i) {
      state.roundIndex = i;
      state.round = state.rounds[i];
      state.tries = 0;
      newPaper();
    }

    // 新しい紙から。面1は折る動きから、面2は折り方を選ぶところから
    function newPaper() {
      state.result = null;
      if (state.round.sides) choosing();
      else foldTo(state.round.side);
    }

    function choosing() {
      state.phase = 'choose'; // （'choose' →）'fold' → 'cut' → 'open' → 'result' →（'hang' → 次の問題）
      state.at = now;
      state.way = null;
      state.countAt = now;
      clearPaper('N');
    }

    function foldTo(side) {
      state.phase = 'fold';
      state.at = now;
      clearPaper(side);
    }

    function clearPaper(side) {
      state.side = side; // 折り方（fold-levels.js）
      state.keep = L.half(side); // 折った紙の、いま残っている形
      state.history = []; // 切る前の形（「もどす」用）
      state.path = []; // 切っている途中の点の列
      state.hover = null; // 指が向いている、次の点
      state.drag = null;
      state.tap = null;
      state.snip = null; // 切っている最中: { path, at }
      state.falling = [];
      state.quietSince = now;
    }

    function creases() { return L.CREASES[state.side]; }
    function foldLength() { return state.round.sides ? FOLD * creases().length : SHOW_FLAT + FOLD; }
    function openLength() { return creases().length ? OPEN * (0.3 + 0.7 * creases().length) : 0.35; }
    function left() { return (state.round.limit || Infinity) - state.history.length; } // あと何回切れるか

    function canCut() { return !state.title && !state.done && state.phase === 'cut' && !state.snip; }
    function canOpen() { return canCut() && !state.drag && state.path.length === 0 && state.history.length > 0; }
    // 面2では、切る前の紙をもどすと、折り方を選ぶところへ戻る
    function canUndo() { return canCut() && !state.drag && (state.path.length > 0 || state.history.length > 0 || !!state.round.sides); }
    function nextReady() { return state.phase === 'result' && now - state.at > 0.6; }
    function starCount() { return state.hung.filter(function (h) { return h.star; }).length; }

    // ---- 置き場所 ----

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
    }

    // 上のひも、見本、作業の紙、下のボタンの場所
    function boxes() {
      const w = view.w, h = view.h;
      const rope = geo.clamp(h * 0.15, 64, 130);
      const band = geo.clamp(h * 0.12, 64, 104);
      const top = rope + 8;
      const bottom = h - band;
      const free = state.round && !state.round.target;
      const pal = free && making() ? 60 : 0; // 面3: 紙の色をならべる帯
      let size, cx, cy, sample = null;
      if (w > h) {
        const ss = Math.min(w * 0.24, (bottom - top) * 0.55);
        size = Math.min(bottom - top - 92, w - (free ? pal * 3 : 2 * ss) - 130);
        cx = free ? w / 2 : ss + 40 + (w - ss - 40) / 2;
        cy = top + 48 + (bottom - top - 48 - 34) / 2;
        if (!free) sample = { x: 30 + ss / 2, y: cy, size: ss * 0.82 };
      } else {
        const ss = free ? pal : Math.min((bottom - top) * 0.25, w * 0.4);
        size = Math.min(w - 76, bottom - top - ss - 92 - (free ? 0 : 16));
        cx = w / 2;
        cy = top + ss + (free ? 0 : 16) + 48 + (bottom - top - ss - (free ? 0 : 16) - 48 - 34) / 2;
        if (!free) sample = { x: w / 2, y: top + ss / 2 + 10, size: ss * 0.82 };
      }
      return { rope: rope, band: band, sheet: { x: cx, y: cy, size: size, k: size / L.N }, sample: sample };
    }

    function sheet() { return boxes().sheet; }
    function toScreen(p) { const s = sheet(); return { x: s.x + (p.x - L.C) * s.k, y: s.y + (p.y - L.C) * s.k }; }
    function toPaper(q) { const s = sheet(); return { x: (q.x - s.x) / s.k + L.C, y: (q.y - s.y) / s.k + L.C }; }

    // ひもの上の、i ばんめの切り紙の場所
    function slot(i) {
      const n = state.rounds.length || 7;
      const rope = boxes().rope;
      const left = view.w > 560 ? 110 : 40; // 左上は「ちず」ボタンの場所
      const pitch = (view.w - left - 40) / n;
      const size = Math.min(pitch * 0.8, rope * 0.62);
      const t = (i + 0.5) / n;
      return { x: left + pitch * (i + 0.5), y: 10 + ropeSag(t) + size / 2 + 6, size: size, tie: 10 + ropeSag(t) };
    }
    function ropeSag(t) { return boxes().rope * 0.18 * 4 * t * (1 - t); }

    function pill(x, w) { const b = boxes(); const h = geo.clamp(b.band * 0.62, 46, 62); return { x: x, y: view.h - b.band / 2, w: w, h: h }; }
    // 面3: 紙の色
    function paints() {
      const b = boxes(), s = b.sheet, n = PAPERS.length;
      if (view.w > view.h) {
        const pitch = Math.min((s.size + 40) / n, 62);
        return PAPERS.map(function (c, i) { return { x: s.x - s.size / 2 - 78, y: s.y + (i - (n - 1) / 2) * pitch, r: pitch * 0.38, pitch: pitch }; });
      }
      const pitch = Math.min((view.w - 24) / n, 72);
      return PAPERS.map(function (c, i) { return { x: view.w / 2 + (i - (n - 1) / 2) * pitch, y: b.rope + 36, r: Math.min(pitch * 0.38, 25), pitch: pitch }; });
    }
    function openButton() { return pill(view.w / 2 + Math.min(view.w * 0.2, 110), Math.min(view.w * 0.36, 190)); }
    function undoButton() { return pill(view.w / 2 - Math.min(view.w * 0.24, 130), Math.min(view.w * 0.3, 140)); }
    // 次へ進むボタン: ふつうは丸い▶（ほかのゲームと同じ）。面3の「かざる」と、ちがったときの「もういちど」は、選ぶ操作なので、字のある横長
    function arrowNext() { return !!state.done || (!making() && !!state.result && state.result.ok); }
    function nextButton() {
      if (!arrowNext()) return making() ? openButton() : pill(view.w / 2, 190);
      const b = boxes(), r = geo.clamp(b.band * 0.42, 30, 44);
      return { x: view.w / 2, y: view.h - Math.max(b.band / 2, r * 1.2), r: r };
    }
    function onNext(p) { const b = nextButton(); return b.r ? geo.dist(p, b) <= b.r + 14 : inPill(p, b); }
    // 面2: あと何回切れるかの札。縦長なら見本の右、横長なら紙の右
    function countCard() {
      const b = boxes(), s = b.sheet;
      if (view.w > view.h) {
        const right = s.x + s.size / 2 + Math.min(26, s.size * 0.06);
        const w = Math.min(150, (view.w - right) - 28);
        return { x: right + (view.w - right) / 2, y: s.y, w: w, h: w * 1.15 };
      }
      const right = b.sample.x + b.sample.size * 0.59;
      const w = Math.min(150, view.w - right - 24, b.sample.size * 1.02);
      return { x: right + (view.w - right) / 2, y: b.sample.y, w: w, h: w * 1.15 };
    }
    // 面2: 折り方のボタン
    function wayButtons() {
      const b = boxes();
      const keys = Object.keys(making() ? L.WAYS_MAKE : L.WAYS);
      const pitch = Math.min((view.w - 16) / keys.length, 112);
      const size = Math.min(pitch - 8, b.band - 8, 88);
      return keys.map(function (k, i) { return { key: k, x: view.w / 2 + (i - (keys.length - 1) / 2) * pitch, y: view.h - b.band / 2, w: size, h: size }; });
    }
    function titleButton() { return { x: view.w / 2, y: view.h * 0.76, r: geo.clamp(view.h * 0.062, 36, 54) }; }

    // ---- 切る ----

    function nearest(list, p, limit) {
      let bestP = null, bd = limit;
      list.forEach(function (q) { const d = geo.dist(p, q); if (d < bd) { bd = d; bestP = q; } });
      return bestP;
    }

    function dots() {
      const out = [];
      for (let x = 0; x <= L.N; x++) for (let y = 0; y <= L.N; y++) {
        const p = { x: x, y: y };
        const edge = L.onBoundary(state.keep, p);
        if (edge || L.inside(state.keep, p)) out.push({ x: x, y: y, edge: edge });
      }
      return out;
    }

    // 指のそばの、まっすぐ切れる点（無ければ null）。
    // いまの点のほうが近いあいだは、どこもねらっていない（少しずれたタップで、となりの点までのびないように）
    function aim(p) {
      const here = geo.dist(p, state.path[state.path.length - 1]);
      return nearest(dots().filter(function (q) { return L.canExtend(state.keep, state.path, q); }), p, Math.min(0.85, here));
    }

    function startAt(p) { return left() <= 0 ? null : nearest(dots().filter(function (q) { return q.edge; }), p, 1.1); }

    function extend(q) {
      state.path.push({ x: q.x, y: q.y });
      if (L.finished(state.keep, state.path)) {
        state.snip = { path: state.path, at: now };
        state.path = [];
        everCut = true;
      }
    }

    function applySnip() {
      const r = L.split(state.side, state.keep, state.snip.path);
      state.history.push(state.keep);
      state.countAt = now; // 札の数字をはずませる
      state.keep = r.keep;
      state.falling.push({ pts: r.gone, at: now, spin: random() < 0.5 ? -1 : 1 });
      state.snip = null;
      state.quietSince = now;
    }

    function undo() {
      if (state.path.length) state.path.pop();
      else if (state.history.length) { state.keep = state.history.pop(); state.countAt = now; }
      else choosing();
      state.falling = [];
    }

    function openPaper() {
      state.phase = 'open';
      state.at = now;
      state.tries++;
    }

    function judge() {
      const polys = L.unfold(state.side, state.keep);
      const target = state.round.target;
      const ok = !target || L.samePaper(polys, target);
      state.phase = 'result';
      state.at = now;
      state.result = { polys: polys, ok: ok, free: !target, star: !!target && ok && state.tries === 1 };
    }

    function goNext() {
      if (state.result.ok) { state.phase = 'hang'; state.at = now; } else newPaper();
    }

    function hangDone() {
      state.hung.push({ polys: state.result.polys, color: color(state.roundIndex), star: state.result.star, at: now });
      if (state.round.target) run.set(state.face, state.roundIndex - (state.rounds[0].target ? 0 : 1), state.result.star); // 面1のはじめの1まいは、見本が無い
      if (state.roundIndex + 1 < state.rounds.length) startRound(state.roundIndex + 1);
      else {
        state.done = true;
        state.doneAt = now;
        if (state.face === 2 && options.onClear) options.onClear(run.perfect());
      }
    }

    function showTitle() { state.title = true; state.titleAt = now; state.done = false; state.drag = null; state.tap = null; }

    function tick() {
      if (state.title || state.done) return;
      const t = now - state.at;
      if (state.phase === 'fold' && t > foldLength()) { state.phase = 'cut'; state.at = now; state.quietSince = now - (everCut ? 0 : IDLE_BEFORE_DEMO - 1.6); }
      else if (state.phase === 'open' && t > openLength()) judge();
      else if (state.phase === 'hang' && t > HANG) hangDone();
      if (state.snip && now - state.snip.at > SNIP) applySnip();
      state.falling = state.falling.filter(function (f) { return now - f.at < FALL; });
    }

    // ---- 指 ----

    function eventPoint(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function inPill(p, b) { return Math.abs(p.x - b.x) <= b.w / 2 + 8 && Math.abs(p.y - b.y) <= b.h / 2 + 8; }

    function buttonAt(p) {
      if (state.title) return geo.dist(p, titleButton()) <= titleButton().r + 14 ? 'start' : null;
      if (state.done) return now - state.doneAt > 1 && onNext(p) ? 'title' : null;
      if (nextReady() && onNext(p)) return 'next';
      if (nextReady() && making() && inPill(p, undoButton())) return 'again';
      if (making() && (state.phase === 'choose' || canCut())) {
        const i = paints().findIndex(function (q) { return Math.abs(p.x - q.x) <= Math.max(q.r + 4, view.w > view.h ? 30 : q.pitch / 2) && Math.abs(p.y - q.y) <= Math.max(q.r + 4, view.w > view.h ? q.pitch / 2 : 30); });
        if (i >= 0) return 'paint:' + i;
      }
      if (state.phase === 'choose') {
        const b = wayButtons().filter(function (q) { return Math.abs(p.x - q.x) <= q.w / 2 + 3 && Math.abs(p.y - q.y) <= q.h / 2 + 6; })[0];
        return b ? 'way:' + b.key : null;
      }
      if (canOpen() && inPill(p, openButton())) return 'open';
      if (canUndo() && inPill(p, undoButton())) return 'undo';
      return null;
    }

    function onDown(e) {
      e.preventDefault();
      if (activePointer !== null) return;
      const sp = eventPoint(e);
      const b = buttonAt(sp);
      if (b) state.tap = b;
      else if (canCut()) {
        const p = toPaper(sp);
        const before = state.path.slice();
        if (state.path.length === 0 || (state.path.length === 1 && !aim(p) && startAt(p))) {
          const s = startAt(p);
          if (!s) {
            if (left() <= 0) state.countAt = now; // もう切れないことを、札で知らせる
            return;
          }
          state.path = [{ x: s.x, y: s.y }];
          state.hover = null;
        } else state.hover = aim(p);
        state.drag = { before: before, at: p, trace: [] };
      } else return;
      state.quietSince = now;
      activePointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成イベントではつかめない */ }
    }

    function onMove(e) {
      if (e.pointerId !== activePointer || !state.drag) return;
      state.quietSince = now;
      const p = toPaper(eventPoint(e));
      const from = state.drag.at;
      // 指が速くても点を見落とさないように、前の場所からこまかく進める
      const n = Math.max(1, Math.ceil(geo.dist(from, p) / 0.15));
      for (let i = 1; i <= n && state.drag; i++) trail({ x: from.x + (p.x - from.x) * i / n, y: from.y + (p.y - from.y) * i / n });
      if (state.drag) state.hover = aim(p);
    }

    // 一筆でなぞるとき: 指の道すじが、いまの点から指までのまっすぐな線から大きく外れたら、曲がったことにする。
    // 角は、線からいちばん離れた所のそばの点のうち、「いまの点 → 角 → 指」の折れ線が道すじにいちばん合うもの。
    // 少しのゆれや、途中の点のそばを通っただけでは曲げない
    function trail(p) {
      const d = state.drag;
      d.at = p;
      d.trace.push(p);
      const last = state.path[state.path.length - 1];
      let far = -1, off = 0.6;
      d.trace.forEach(function (q, i) { const k = fromSegment(q, last, p); if (k > off) { off = k; far = i; } });
      if (far < 0) return;
      let corner = null, best = Infinity;
      dots().forEach(function (c) {
        if (geo.dist(c, d.trace[far]) > 1.2 || !L.canExtend(state.keep, state.path, c)) return;
        const miss = d.trace.reduce(function (sum, q) { return sum + Math.pow(Math.min(fromSegment(q, last, c), fromSegment(q, c, p)), 2); }, 0);
        if (miss < best) { best = miss; corner = c; }
      });
      if (!corner) { d.trace = d.trace.slice(far + 1); return; }
      // 角を過ぎてからの道すじだけを残す
      let near = 0;
      d.trace.forEach(function (q, i) { if (geo.dist(q, corner) < geo.dist(d.trace[near], corner)) near = i; });
      d.trace = d.trace.slice(near + 1);
      extend(corner);
      if (state.snip) { state.drag = null; state.hover = null; } // ふちで曲がったら、そこまでで切れる
    }

    // 点 q から、線分 ab までの長さ
    function fromSegment(q, a, b) {
      const len2 = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
      const k = len2 ? geo.clamp(((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / len2, 0, 1) : 0;
      return geo.dist(q, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    }

    function letGo() { activePointer = null; state.drag = null; state.tap = null; state.hover = null; }

    function onUp(e) {
      if (e.pointerId !== activePointer) return;
      const sp = eventPoint(e);
      const tap = state.tap;
      const drag = state.drag;
      let q = null;
      if (drag) q = aim(toPaper(sp));
      letGo();
      state.quietSince = now;
      if (drag) { if (q && canCut()) extend(q); return; }
      if (!tap || buttonAt(sp) !== tap) return;
      if (tap === 'start') { run.begin(); startFace(options.face ? options.face - 1 : 0); }
      else if (tap === 'title') { if (state.face + 1 < L.FACES) startFace(state.face + 1); else showTitle(); }
      else if (tap.slice(0, 4) === 'way:') { state.way = tap.slice(4); foldTo(state.round.sides[state.way]); }
      else if (tap === 'next') goNext();
      else if (tap === 'again') newPaper();
      else if (tap.slice(0, 6) === 'paint:') state.round.paint = Number(tap.slice(6));
      else if (tap === 'open') openPaper();
      else if (tap === 'undo') undo();
    }

    // 途中で指が取られたら、押す前にもどす
    function abandon() {
      if (state.drag) state.path = state.drag.before;
      letGo();
    }
    function onCancel(e) { if (e.pointerId === activePointer) abandon(); }
    function onHidden() { if (activePointer !== null) abandon(); }

    // ---- 絵 ----

    function color(i) { return PAPERS[making() ? state.round.paint : i % PAPERS.length]; }

    // 動かない絵（景色・台・紙のせんい）は、1度だけ描いてためておく
    const sheets = {};
    function sheetOf(name, key, w, h, paint) {
      key = [key, w, h, view.dpr].join();
      if (!sheets[name] || sheets[name].key !== key) sheets[name] = { key: key, img: art.sheet(w, h, view.dpr, paint) };
      return sheets[name].img;
    }

    // night: まつりの夜（面3のおわり）
    function sceneSheet(night) {
      const w = view.w, h = view.h;
      const o = { title: state.title, stalls: state.title || (w > h && (night || !state.done)), mast: state.title || w <= 560 ? 0 : boxes().rope * 0.42 };
      return sheetOf(night ? 'night' : 'evening', [o.title, o.stalls, o.mast].join(), w, h, function (c) { pics[night ? 'night' : 'evening'](c, w, h, o); });
    }
    function drawScene(night) { art.stamp(ctx, sceneSheet(night), 0, 0, view.dpr); }

    // ひもと、つるした切り紙
    function drawRope() {
      const n = state.rounds.length;
      const from = slot(0).x, step = slot(1).x - from;
      pics.rope(ctx, view.w, function (x) { return 10 + Math.max(-5, ropeSag(((x - from) / step + 0.5) / n)); });
      for (let i = 0; i < n; i++) {
        const s = slot(i);
        const h = state.hung[i];
        if (!h) {
          // まだの場所。いまの問題は少し明るい
          pics.vacant(ctx, s.x, s.y, s.size, i === state.roundIndex);
          ctx.save(); ctx.translate(s.x, s.tie); pics.clip(ctx, 9); ctx.restore();
          continue;
        }
        drawHung(h, s.x, s.tie, s.size, i);
      }
    }

    function drawHung(h, x, y, size, i) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(now * 1.7 + i) * 0.05);
      pics.paper(ctx, h.polys, 0, size / 2 + 6, size, h.color, { fold: !h.plain }); // 題名の紙には、折り目を見せない（問題と同じ形がある）
      pics.clip(ctx, geo.clamp(size * 0.09, 9, 15));
      if (h.star) {
        ctx.translate(size * 0.42, size * 0.95);
        pics.star(ctx, Math.max(9, size * 0.17));
      }
      ctx.restore();
    }

    // room: 使えるはば（省くと、ちぢめない）
    function text(s, x, y, size, fill, edge, align, room) {
      s = Euclid.lang.say(s);
      if (room) size = Math.min(size, room / Euclid.lang.wide(s));
      ctx.font = '800 ' + Math.round(size) + 'px ' + FONT;
      ctx.textAlign = align || 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = size * 0.28; ctx.strokeText(s, x, y); }
      ctx.fillStyle = fill;
      ctx.fillText(s, x, y);
    }

    // 紙をのせる台
    function drawMat(x, y, size, pad, name) {
      if (size < 4) return; // ごく小さい画面では、台の場所が残らない
      const m = size + pad * 4, X = Math.round((x - m / 2) * view.dpr) / view.dpr, Y = Math.round((y - m / 2) * view.dpr) / view.dpr;
      art.stamp(ctx, sheetOf(name, [size, pad].join(), m, m, function (c) { c.translate(m / 2, m / 2); pics.board(c, size, pad, name === 'board'); }), X, Y, view.dpr);
    }

    // 紙のせんい
    function grain() { const z = sheet().size; return sheetOf('grain', '', z, z, function (c) { pics.fibers(c, z); }); }

    function drawSample() {
      const s = boxes().sample;
      if (!s) return;
      drawMat(s.x, s.y, s.size, s.size * 0.09, 'sample');
      pics.paper(ctx, state.round.target, s.x, s.y, s.size, color(state.roundIndex));
      // 見本にも点をうつ（折り目は描かない）
      const k = s.size / L.N;
      for (let x = 0; x <= L.N; x++) for (let y = 0; y <= L.N; y++) {
        ctx.fillStyle = 'rgba(60, 30, 20, 0.38)';
        ctx.beginPath();
        ctx.arc(s.x + (x - L.C) * k, s.y + (y - L.C) * k, Math.max(1, k * 0.07), 0, TAU);
        ctx.fill();
      }
      const F = geo.clamp(s.size * 0.12, 15, 24);
      if (view.w > view.h) pics.tag(ctx, s.x, s.y - s.size * 0.59 - F * 0.9, 'みほん', F);
      else pics.tag(ctx, s.x - s.size * 0.62 - F * 2.1, s.y, 'みほん', F);
    }

    // 折り目の線 crease でめくっている形（m: 1 = 折ったまま、-1 = 開いた所、0 = まうえに立っている）
    function flap(crease, P, m) {
      return P.map(function (p) {
        const q = L.reflect(crease, p);
        return toScreen({ x: p.x * (1 + m) / 2 + q.x * (1 - m) / 2, y: p.y * (1 + m) / 2 + q.y * (1 - m) / 2 });
      });
    }

    function fillPoly(pts, fill) {
      ctx.beginPath();
      trace(ctx, pts);
      ctx.fillStyle = fill;
      ctx.strokeStyle = fill;
      ctx.lineWidth = 0.8;
      ctx.fill();
      ctx.stroke();
    }

    // 紙に、やわらかい光と せんいをのせる（形は変えない）
    function finish(pts) {
      const s = sheet();
      ctx.save();
      ctx.beginPath();
      trace(ctx, pts);
      ctx.clip();
      ctx.fillStyle = pics.sheen(ctx, s.x, s.y, s.size);
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      ctx.drawImage(grain(), s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      ctx.restore();
    }

    // 紙の下の かげ
    function shade(list, dx, dy) {
      ctx.beginPath();
      list.forEach(function (pts) { trace(ctx, pts.map(function (p) { return { x: p.x + dx, y: p.y + dy }; })); });
      ctx.fillStyle = 'rgba(90, 45, 20, 0.22)';
      ctx.fill();
    }

    // 折る・開く途中の紙。step: いま動いている折り目（折った順）。m は flap と同じ。おもては色、うらは白っぽい色
    function drawLayers(step, m) {
      const c = color(state.roundIndex);
      if (!creases().length) { drawPlain(c); return; }
      const polys = L.unfold(state.side, state.keep, step + 1);
      const under = step === 0 ? c : mix2(c); // 2回めの折り目では、見えているのはもう、うら
      const dark = 0.24 * (1 - Math.abs(m)), low = Math.max(2, sheet().size * 0.01);
      const still = polys.map(function (P) { return P.map(toScreen); }), moving = polys.map(function (P) { return flap(creases()[step], P, m); });
      shade(still.concat(moving), 0, low);
      still.forEach(function (pts) { fillPoly(pts, under); finish(pts); });
      moving.forEach(function (pts) { fillPoly(pts, mix(m > 0 ? mix2(c) : under, '#2a0a24', dark)); });
    }

    // 折る動き（t: はじまってからの秒）
    function drawFolding(t) {
      const n = creases().length;
      const wait = state.round.sides ? 0 : SHOW_FLAT;
      const step = geo.clamp(Math.floor((t - wait) / FOLD), 0, Math.max(0, n - 1));
      drawLayers(step, -Math.cos(Math.PI * easeInOut((t - wait) / FOLD - step)));
    }

    // 開く動き。あとに折った折り目から開く
    function drawOpening(t) {
      const n = Math.max(1, creases().length);
      const each = openLength() / n;
      const i = geo.clamp(Math.floor(t / each), 0, n - 1);
      drawLayers(n - 1 - i, Math.cos(Math.PI * easeInOut(t / each - i)));
    }
    function mix2(c) { return mix(c, '#ffffff', 0.62); } // うらの色

    // 折っていない紙（おもてのまま1まい）
    function drawPlain(c) {
      const s = sheet();
      pics.paper(ctx, [state.keep], s.x, s.y, s.size, c, { grain: grain() });
    }

    // 折った紙。開く側のふちには、下の1まいが少しのぞく
    function drawFolded() {
      const c = color(state.roundIndex);
      const s = sheet();
      const off = Math.max(3, s.k * 0.07);
      const d = OUT[state.side];
      const pts = state.keep.map(toScreen);
      if (!creases().length) { drawPlain(c); return; }
      const n = creases().length;
      shade([pts], d[0] * off * n, d[1] * off * n + off * 0.9);
      for (let i = n; i > 0; i--) { // 何回も折った紙は、下の紙を何だんか見せる
        fillPoly(pts.map(function (p) { return { x: p.x + d[0] * off * i, y: p.y + d[1] * off * i }; }), mix(c, '#000000', 0.15 + 0.14 * (i - 1)));
      }
      fillPoly(pts, mix2(c));
      finish(pts);
      ctx.beginPath();
      trace(ctx, pts);
      ctx.strokeStyle = mix(c, '#000000', 0.25);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawCrease();
    }

    // 折り目（だいだいの太い線）。切って無くなった所には描かない
    function drawCrease() {
      const side = state.side;
      if (!creases().length) return;
      const s = sheet();
      const r = L.ring(state.keep);
      ctx.strokeStyle = CREASE;
      ctx.lineWidth = Math.max(5, s.k * 0.12);
      ctx.lineCap = 'butt';
      ctx.beginPath();
      r.forEach(function (a, i) {
        const b = r[(i + 1) % r.length];
        if (!L.creaseEdge(side, a, b)) return;
        const p = toScreen(a), q = toScreen(b);
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
      });
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 226, 150, 0.75)'; // 折り目の つや
      ctx.lineWidth *= 0.3;
      ctx.stroke();
      // 「おりめ」の字は、折り目の外がわ（紙の無いほう）に出す
      const F = geo.clamp(s.k * 0.42, 14, 24);
      const at = toScreen({ x: L.C, y: L.C });
      const gap = F * 2.6;
      if (side === 'R') text('おりめ ▶', at.x - gap, at.y, F, '#c65a00', '#fff6e0');
      else if (side === 'L') text('◀ おりめ', at.x + gap, at.y, F, '#c65a00', '#fff6e0');
      else if (side === 'B') text('▼ おりめ', at.x, at.y - F * 1.2, F, '#c65a00', '#fff6e0');
      else if (side === 'T') text('▲ おりめ', at.x, at.y + F * 1.2, F, '#c65a00', '#fff6e0');
      else text('おりめ', at.x - OUT[side][0] * F * 2.3, at.y - OUT[side][1] * F * 1.6, F, '#c65a00', '#fff6e0');
    }

    function drawDots() {
      const s = sheet();
      const starting = state.path.length === 0 && left() > 0;
      dots().forEach(function (p) {
        const q = toScreen(p);
        ctx.beginPath();
        if (p.edge && starting) {
          // 切りはじめられる点
          ctx.arc(q.x, q.y, Math.max(4, s.k * (0.11 + 0.02 * Math.sin(now * 4))), 0, TAU);
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.arc(q.x, q.y, Math.max(2.5, s.k * 0.06), 0, TAU);
          ctx.fillStyle = 'rgba(60, 30, 20, 0.6)';
          ctx.fill();
        }
      });
    }

    function drawCutLine(pts, dashed) {
      const s = sheet();
      [['#fff', 0.14], ['#2b2b38', 0.07]].forEach(function (q) {
        ctx.strokeStyle = q[0];
        ctx.lineWidth = Math.max(q[1] > 0.1 ? 6 : 3, s.k * q[1]);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash(dashed ? [s.k * 0.16, s.k * 0.16] : []);
        ctx.beginPath();
        pts.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
        ctx.stroke();
      });
      ctx.setLineDash([]);
    }

    function scissorsAt(p, angle, open) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle);
      if (Math.cos(angle) < 0) ctx.scale(1, -1);
      pics.scissors(ctx, geo.clamp(sheet().k * 1.1, 38, 72), open);
      ctx.restore();
    }

    function drawCutting() {
      const s = sheet();
      if (state.snip) {
        // ハサミが線の上を走る
        const pts = state.snip.path.map(toScreen);
        const len = pts.slice(1).map(function (p, i) { return geo.dist(p, pts[i]); });
        let go = len.reduce(function (a, b) { return a + b; }, 0) * geo.clamp((now - state.snip.at) / SNIP, 0, 1);
        drawCutLine(pts);
        for (let i = 0; i < len.length; i++) {
          if (go <= len[i] || i === len.length - 1) {
            const k = Math.min(1, go / len[i]);
            const a = pts[i], b = pts[i + 1];
            scissorsAt({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, Math.atan2(b.y - a.y, b.x - a.x), Math.abs(Math.sin(now * 22)));
            return;
          }
          go -= len[i];
        }
        return;
      }
      if (!state.path.length) return;
      const pts = state.path.map(toScreen);
      const last = pts[pts.length - 1];
      if (state.hover) {
        // 放すとふちに着いて切れるときは、落ちる所をうすく見せる（折った紙の上だけ。開いた姿は見せない）
        const trial = state.path.concat([state.hover]);
        if (L.finished(state.keep, trial)) {
          ctx.beginPath();
          trace(ctx, L.split(state.side, state.keep, trial).gone.map(toScreen));
          ctx.fillStyle = 'rgba(40, 30, 50, 0.28)';
          ctx.fill();
        }
        const h = toScreen(state.hover);
        drawCutLine([last, h], true);
        ctx.strokeStyle = '#2b2b38';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(h.x, h.y, s.k * 0.34, 0, TAU);
        ctx.stroke();
      }
      if (pts.length > 1) drawCutLine(pts);
      const toward = state.hover ? toScreen(state.hover) : pts.length > 1 ? { x: 2 * last.x - pts[pts.length - 2].x, y: 2 * last.y - pts[pts.length - 2].y } : toScreen(inward(state.path[0]));
      scissorsAt(last, Math.atan2(toward.y - last.y, toward.x - last.x), 0.8);
    }

    // ふちの点から、紙の中へ向かう向き（ハサミの絵の向きだけに使う）
    function inward(p) {
      const list = dots().filter(function (q) { return L.canExtend(state.keep, [p], q); });
      return list.reduce(function (a, b) { return geo.dist(a, p) <= geo.dist(b, p) ? a : b; }, list[0] || { x: p.x + 1, y: p.y });
    }

    function drawFalling() {
      state.falling.forEach(function (f) {
        const t = (now - f.at) / FALL;
        const pts = f.pts.map(toScreen);
        const cx = pts.reduce(function (a, p) { return a + p.x; }, 0) / pts.length;
        const cy = pts.reduce(function (a, p) { return a + p.y; }, 0) / pts.length;
        ctx.save();
        ctx.globalAlpha = 1 - t * t;
        ctx.translate(cx, cy + t * t * sheet().size * 0.5);
        ctx.rotate(f.spin * t * 1.2);
        fillPoly(pts.map(function (p) { return { x: p.x - cx, y: p.y - cy }; }), mix2(color(state.roundIndex)));
        ctx.restore();
      });
    }

    // 短い線の集まりをかく（見本のふちを、自分の紙に重ねる）
    function drawOutline(polys) {
      ctx.beginPath();
      L.outline(polys).forEach(function (key) {
        const q = key.split(/[,>]/).map(Number);
        const a = toScreen({ x: q[0], y: q[1] }), b = toScreen({ x: q[2], y: q[3] });
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      });
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = '#2b2b38';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([9, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    function drawOpened() {
      const s = sheet();
      const r = state.result;
      const t = now - state.at;
      pics.paper(ctx, r.polys, s.x, s.y, s.size, color(state.roundIndex), { fold: true, grain: grain() });
      // 折り目のあと
      ctx.strokeStyle = CREASE;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 7]);
      L.lines(state.side).forEach(function (c) { creaseLine(c, toScreen); });
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (!r.ok) drawOutline(state.round.target);
      else if (t < 1.3) pics.confetti(ctx, s.x, s.y, s.size, t, PAPERS);
      if (r.star) {
        const k = easeOutBack((t - 0.15) / 0.45);
        if (t > 0.15) {
          ctx.save();
          ctx.translate(s.x + s.size * 0.46, s.y - s.size * 0.46);
          ctx.scale(k, k);
          pics.star(ctx, geo.clamp(s.size * 0.09, 24, 44));
          ctx.restore();
        }
      }
    }

    // 折り目の線を、紙のはしからはしまで引く（to: 紙の点から画面への変換）
    function creaseLine(c, to) {
      const e = { V: [[4, 0], [4, 8]], H: [[0, 4], [8, 4]], A: [[0, 0], [8, 8]], Z: [[8, 0], [0, 8]] }[c];
      const a = to({ x: e[0][0], y: e[0][1] }), b = to({ x: e[1][0], y: e[1][1] });
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // 面2: まだ折っていない紙。ボタンを押しているあいだは、折り目になる線が見える
    function drawFlat() {
      drawPlain(color(state.roundIndex));
      const key = state.tap && state.tap.slice(0, 4) === 'way:' ? state.tap.slice(4) : null;
      if (!key) return;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 9]);
      L.lines(L.WAYS_MAKE[key][0]).forEach(function (q) { creaseLine(q, toScreen); });
      ctx.setLineDash([]);
    }

    // 面2: 折り方のボタン。紙の絵に、折り目の線をかく
    function drawWays() {
      wayButtons().forEach(function (b, i) {
        const on = state.tap === 'way:' + b.key;
        const k = on ? 0.93 : 1 + 0.02 * Math.sin(now * 3 + i * 0.7);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(k, k);
        pics.card(ctx, b.w, b.h, on);
        const F = geo.clamp(b.w * 0.17, 9, 15);
        const z = b.w * 0.56;
        const oy = -F * 0.65;
        pics.paper(ctx, FLAT, 0, oy, z, color(state.roundIndex));
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = Math.max(2, z * 0.06);
        ctx.setLineDash([z * 0.13, z * 0.09]);
        L.lines(L.WAYS_MAKE[b.key][0]).forEach(function (q) { creaseLine(q, function (p) { return { x: (p.x - L.C) * z / L.N, y: oy + (p.y - L.C) * z / L.N }; }); });
        ctx.setLineDash([]);
        text({ V: 'たて', H: 'よこ', A: 'ななめ', Z: 'ななめ', Q: '4つおり', E: '8つおり', N: 'おらない' }[b.key], 0, b.h / 2 - F * 0.95, F, '#5a3d1c', '', '', b.w * 0.92);
        ctx.restore();
      });
    }

    function captionText() {
      const free = !state.round.target;
      if (making() && state.phase === 'choose') return 'すきな いろで、すきに おろう';
      if (making() && state.phase === 'cut') return state.history.length ? 'もっと きる？　ひらいて みる？' : 'すきなだけ きろう';
      if (state.phase === 'choose') return 'どこで おる？';
      if (state.phase === 'fold' && state.round.sides) return '';
      if (state.phase === 'cut' && state.round.sides) return left() > 0 ? 'みほんと おなじ かたちに きろう' : 'ひらいて みよう';
      if (state.phase === 'result' || state.phase === 'hang') {
        if (state.result.free) return 'ひらいたら、こう なった！';
        return state.result.ok ? 'みほんと ぴったり おなじ！' : 'みほん（てんてん）と ちがう ところが あるよ';
      }
      if (state.phase === 'open') return '';
      return free ? 'てんを つないで きって、ひらいて みよう' : 'みほんと おなじ きりがみを つくろう';
    }

    function drawCaption() {
      const s = captionText();
      if (!s) return;
      const b = sheet();
      const room = view.w > view.h ? 2 * Math.min(view.w - b.x, b.x - (boxes().sample ? boxes().sample.x + boxes().sample.size / 2 : 0)) - 20 : view.w - 24;
      const tone = state.phase === 'result' && !state.result.free ? (state.result.ok ? 'good' : 'no') : '';
      pics.hint(ctx, b.x, b.y - b.size / 2 - matPad(), s, geo.clamp(b.size * 0.052, 16, 25), room, tone);
    }

    // 切り方のおてほん（はじめの、見本のない紙だけ。答えにはならない）
    function drawDemo() {
      if (!canCut() || state.round.target || making() || state.path.length || state.history.length || now - state.quietSince < IDLE_BEFORE_DEMO) return;
      const pts = [[0, 1], [2, 2], [0, 3]].map(function (q) { return toScreen(L.at(state.side, q[0], q[1])); });
      const t = ((now - state.quietSince - IDLE_BEFORE_DEMO) % 3) / 0.9;
      const i = Math.min(1, Math.floor(t));
      const k = easeInOut(Math.min(1, t - i));
      const p = t >= 2 ? pts[2] : { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k };
      ctx.save();
      ctx.globalAlpha = t > 2.6 ? Math.max(0, 1 - (t - 2.6) / 0.5) : 0.9;
      drawCutLine(pts.slice(0, i + 1).concat([p]), true);
      ctx.translate(p.x, p.y);
      drawHand(ctx, geo.clamp(sheet().k * 0.95, 34, 64));
      ctx.restore();
    }

    // kind: 'main' / 'undo' / 'again'
    function drawPill(b, label, kind, pulse) { pics.pill(ctx, b, label, kind, pulse ? 1 + 0.035 * Math.sin(now * 5) : 1); }

    function drawArrow() {
      const b = nextButton(), k = 1 + 0.035 * Math.sin(now * 5);
      ctx.save(); ctx.translate(b.x, b.y); ctx.scale(k, k); art.playButton(ctx, b.r, state.tap === 'next' || state.tap === 'title'); ctx.restore();
    }

    function drawPaints() {
      const list = paints(), a = list[0], r = a.r * 1.5;
      if (view.w > view.h) {
        const last = list[list.length - 1];
        ctx.save(); ctx.translate(a.x, (a.y + last.y) / 2); pics.tray(ctx, r * 2, last.y - a.y + r * 2); ctx.restore();
      }
      list.forEach(function (q, i) { ctx.save(); ctx.translate(q.x, q.y); pics.dye(ctx, q.r, PAPERS[i], i === state.round.paint); ctx.restore(); });
    }

    // 面3のおわり: 夜になって、花火が上がる
    function drawNight(t) {
      if (t < 1.2) drawScene(false);
      ctx.save();
      ctx.globalAlpha = geo.clamp(t / 1.2, 0, 1);
      drawScene(true);
      ctx.restore();
      pics.fireworks(ctx, view.w, view.h, t);
    }

    function drawCount() {
      const c = countCard(), n = left();
      const t = (now - state.countAt) / 0.5;
      const k = t < 1 ? 1 + 0.22 * Math.sin(t * Math.PI) : 1;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(k, k);
      pics.count(ctx, c.w, c.h, n);
      ctx.restore();
    }

    function drawButtons() {
      if (state.phase === 'choose') drawWays();
      if (canOpen()) drawPill(openButton(), 'ひらく', 'main', true);
      if (canUndo()) drawPill(undoButton(), 'もどす', 'undo');
      if (making() && (state.phase === 'choose' || state.phase === 'cut')) drawPaints();
      if (nextReady() && making()) {
        drawPill(nextButton(), 'かざる', 'main', true);
        drawPill(undoButton(), 'もういちど', 'again');
      } else if (nextReady()) {
        if (arrowNext()) drawArrow(); else drawPill(nextButton(), 'もういちど', 'again', true);
      }
    }

    function matPad() { return Math.min(26, sheet().size * 0.06); } // 紙のまわりの、台の余白

    function drawWork() {
      const s = sheet();
      drawSample();
      drawMat(s.x, s.y, s.size, matPad(), 'board');
      const t = now - state.at;
      if (state.phase === 'choose') drawFlat();
      else if (state.phase === 'fold') drawFolding(t);
      else if (state.phase === 'cut') {
        drawFolded();
        drawDots();
        drawCutting();
        drawFalling();
        drawDemo();
      } else if (state.phase === 'open') drawOpening(t);
      else if (state.phase === 'result') drawOpened();
      if (making() && state.phase === 'result' && t > 0.9 && state.roundIndex === state.rounds.length - 1) sceneSheet(true); // さいごの1まいを見ているあいだに、夜の景色を描いておく
      drawCaption();
      if (state.round.limit && (state.phase === 'choose' || state.phase === 'fold' || state.phase === 'cut')) drawCount();
      drawButtons();
      if (state.phase === 'hang') {
        const k = easeInOut(t / HANG);
        const to = slot(state.roundIndex);
        pics.paper(ctx, state.result.polys, s.x + (to.x - s.x) * k, s.y + (to.y - s.y) * k, s.size + (to.size - s.size) * k, color(state.roundIndex), { fold: true, grain: grain() });
      }
    }

    // ぜんぶつるした、おわりの画面
    function drawDone() {
      const t = now - state.doneAt;
      if (state.face === 2) drawNight(t); else drawScene(false);
      const n = state.hung.length;
      const per = view.w > view.h ? 4 : 3;
      const rows = Math.ceil(n / per);
      const top = view.h * 0.2, bottom = view.h - boxes().band - 10;
      const size = Math.min((view.w - 60) / per * 0.8, (bottom - top) / rows * 0.78);
      const F = Math.min(40, view.w / 15, view.h * 0.06);
      const last = state.face + 1 === L.FACES;
      pics.heading(ctx, view.w / 2, view.h * 0.1, F, last ? 'おまつりの はじまりだ！' : 'かざりが できた！');
      if (last) { // まつりの仲間が、両がわで おどる
        const u = geo.clamp(view.h * 0.14, 1, view.w * 0.14), y = view.h - Math.max(4, view.h * 0.02), c = view.w / 2;
        const from = 95 + u * 0.5, room = c - from - u * 0.4, n = geo.clamp(Math.floor(room / (u * 0.8)) + 1, 1, 3), step = Math.min(u * 0.95, room / Math.max(1, n - 1));
        pics.friends(ctx, [0, 2, 5, 3, 4, 1].map(function (who, i) { const k = i % 3; return [c + (i < 3 ? -1 : 1) * (from + step * k), y - (k === 1 ? u * 0.12 : 0), who]; }).filter(function (_, i) { return i % 3 < n; }), u, now);
      }
      if (state.face < 2) text('★ ' + starCount() + ' / ' + state.rounds.filter(function (r) { return r.target; }).length, view.w / 2, view.h * 0.1 + F * 1.25, F * 0.7, '#ffe27a', pics.INK.dark);
      for (let r = 0; r < rows; r++) {
        const y = top + (bottom - top) / rows * r + 8;
        pics.rope(ctx, view.w, function (x) { const u = x / view.w; return y - 8 + 22 * 2 * u * (1 - u); });
        const row = state.hung.slice(r * per, (r + 1) * per);
        row.forEach(function (h, i) {
          const k = easeOutBack((t - (r * per + i) * 0.1) / 0.4);
          const u = 0.5 + (i - (row.length - 1) / 2) / per * 0.95;
          if (k > 0) drawHung(h, u * view.w, y - 8 + 22 * 2 * u * (1 - u), size * k, r * per + i);
        });
      }
      if (t > 1) drawArrow();
    }

    function drawTitle() {
      const since = now - state.titleAt;
      const cx = view.w / 2;
      const cy = view.h * 0.3;
      const W = Math.min(view.w * 0.9, view.h * 1.3, 720);
      pics.small(ctx, cx, cy - W * 0.18, W * 0.042, Euclid.workName);
      const chars = [['ま', ''], ['つ', ''], ['り', ''], ['の', ''], ['切', 'き'], ['り', ''], ['紙', 'がみ']];
      const F = W / 8;
      art.titleRows(ctx, [chars], F, 1.04, { kana: 0.9 })[0].forEach(function (c) {
        const x = cx + c.x;
        const bob = Math.sin(now * 2 + c.i * 0.6) * 2;
        ctx.save();
        ctx.translate(x, cy + bob);
        art.letter(ctx, c.ch, c.F, pics.INK);
        ctx.restore();
        if (c.ruby) pics.small(ctx, x, cy - F * 0.7 + bob, F * 0.25, c.ruby);
      });
      // 切り紙が3まい、ひもにつるしてある
      const b = titleButton();
      const top = cy + F * 0.85, bottom = b.y - b.r * 1.5;
      const size = Math.min(W * 0.2, (bottom - top) * 0.85);
      const hang = function (x) { const u = x / view.w; return top - 14 + 32 * 2 * u * (1 - u); };
      pics.rope(ctx, view.w, hang);
      const r = geo.clamp(size * 0.17, 5, 24); // 切り紙の外がわに、ちょうちん
      [[0.075, '#f0523c'], [0.19, '#f59a2c'], [0.83, '#ea4f8a'], [0.935, '#f0523c']].forEach(function (l, i) {
        const x = l[0] * view.w;
        if (Math.abs(x - cx) < size * 1.95 + r * 1.5) return;
        ctx.save(); ctx.translate(x, hang(x)); ctx.rotate(Math.sin(now * 1.3 + i * 1.7) * 0.06); pics.lantern(ctx, r, l[1], false); ctx.restore();
      });
      TITLE_PAPERS.forEach(function (polys, i) {
        const k = easeOutBack((since - i * 0.12) / 0.5);
        const x = cx + (i - 1) * size * 1.35;
        if (k > 0) drawHung({ polys: polys, color: PAPERS[[0, 1, 4][i]], star: false, plain: true }, x, hang(x), size * k, i);
      });
      const u = geo.clamp(view.h * 0.135, 1, view.w * 0.16), foot = view.h * 0.92;
      pics.friends(ctx, [[cx - W * 0.45, foot - u * 0.12, 5], [cx - W * 0.28, foot, 0], [cx + W * 0.28, foot, 2], [cx + W * 0.45, foot - u * 0.12, 4]], u, now);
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
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      if (state.done && !state.title) { drawDone(); return; }
      drawScene(false);
      if (state.title) { drawTitle(); return; }
      drawRope();
      drawWork();
      Euclid.faceBanner.draw(ctx, view.w, view.h, state.face, L.FACES, now - state.faceAt);
    }

    function frame(ts) {
      now = ts / 1000;
      tick();
      draw();
      rafId = root.requestAnimationFrame(frame);
    }

    function prevent(e) { e.preventDefault(); }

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
        state: state, view: view, run: run, boxes: boxes, toScreen: toScreen,
        openButton: openButton, undoButton: undoButton, nextButton: nextButton, titleButton: titleButton,
        wayButtons: wayButtons, paints: paints, countCard: countCard, left: left, canCut: canCut, canOpen: canOpen, canUndo: canUndo, nextReady: nextReady, starCount: starCount, caption: captionText,
      },
    };
  }

  // 題名の画面と、島の地図の絵に使う切り紙
  function sample(side, cuts) {
    return L.unfold(side, L.cutAll(side, cuts.map(function (c) { return c.map(function (q) { return L.at(side, q[0], q[1]); }); })));
  }
  const TITLE_PAPERS = [
    sample('R', [[[0, 2], [2, 4], [0, 6]], [[4, 2], [3, 3], [4, 4]]]),
    sample('R', [L.PICTURE[0].cut]),
    sample('R', [[[0, 1], [2, 2], [0, 3]], [[0, 5], [2, 5], [2, 7], [0, 7]], [[4, 3], [2, 4], [4, 5]]]),
  ];

  Euclid.games = Euclid.games || {};
  Euclid.games.fold = { create: create, drawPaper: pics.paper, iconPaper: TITLE_PAPERS[1] }; // あとの2つは、島の地図の絵にも使う
})(typeof self !== 'undefined' ? self : this);
