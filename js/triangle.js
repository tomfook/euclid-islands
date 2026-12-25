// 「流木の三角」（引き継ぎ書の「三角形できるかな」）— 流木3本で三角形ができるかを予想してから、組んで確かめる。
//
// 学びの芯（画面には出さない）: 2本の和は、残りの1本より必ず長い。まっすぐがいちばん遠くまで届く。
//
// 遊びの流れ:
//   1. 棒が3本、横にならんで出る（目もりで長さを数えられる）
//   2. 予想: 「できる」「できない」のどちらかをタップする（予想するまで組めない）
//   3. 組む: 土台の棒の左はしに、2本の腕を鎖のようにつないだものがつく。鎖の先を引っぱって、
//      土台の右はしにつなぐ。棒の長さは変わらないので、遠すぎると鎖はまっすぐ伸びきって止まり、
//      近すぎると折り返しきって止まる
//   4. 結果: 三角形 / ぺちゃんこ（先はつながるが一直線で、中に何も入らない）/ とどかない / はみだす。
//      予想が合えば星（最初に組んだ結果で決める）
//   つなぎかえ（「できる」「できない」のすぐ上のボタン。低い横長の画面では右上。組の始めから出ている）: 予想の前も、組んでいる最中も、結果のあとも、
//      どの棒を土台にするかを替えて、何度でも試せる（予想の前は、ならびの下の段が土台になる）。
//      ためしたつなぎ方と結果は、ボタンの横にならぶ（どのつなぎ方でも、結果とすきまは同じになる）
//   5. くらべる（ボタンで始める）: いちばん長い1本と、残り2本をまっすぐつないだものを上下にならべる
//      （どの組でも同じくらべ方。土台にした棒ではなく、いちばん長い棒とくらべる）
//
// 面1は腕を3と4のまま土台を 5 → 9 → 8 → 7 → 6 と変える（すきまが 2 → 1 → 0 と縮み、境目に気づく。山場）。
// 面2・面3は組み合わせを変え、順番も遊ぶたびに変える（triangle-levels.js）。
// 面1だけ「つなぎかえる」が出る。面2・面3には出ない。面3は、棒の長さやすきまの数字も出さず、長さを目でくらべる
// （棒の目もりのもようは残る。作者の判断、2026-12-14）。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 組めるかは棒の長さの整数で決める（triangle-levels.js の classify）。指のずれを許すのは
//     「右はしをねらったか」の読み取りだけで、届かない組の先を右はしへ寄せることはしない
//   - 棒は、運ぶ途中も組む途中も長さを変えない（飛ぶときは、まんなかの場所と向きだけを動かす）
//   - 棒の色と太さは棒ごとに決まっていて、つなぎかえても変わらない（どの棒が土台になったかを目で追える）
//   - 「つなぎ方を変えればできる」に答えられるよう、面1では、つなぎかえはいつでもできる
//   - ぺちゃんこは三角形ではない。予想は「できない」が正しい
//   - 届かない組の先は、右はしのしるしと重なって見えない大きさで描く（すきまは最小で1目もり）
//
// 状態はすべて「目もり」の座標で持ち、画面への変換は view だけが行う。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const geo = Euclid.geo;
  const levels = Euclid.triangleLevels;
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  // 棒の色: 0 = 土台、1 = 腕1、2 = 腕2。目もりごとに main と light を交互にぬる
  const STICK = [
    { main: '#ee8a2a', light: '#ffe1bd', edge: '#9a5212' },
    { main: '#1d9b88', light: '#c5f1e8', edge: '#0f5c50' },
    { main: '#7b5bd8', light: '#e1d8ff', edge: '#45308f' },
  ];
  // 棒の太さの比。土台がいちばん太く、腕2がいちばん細い。ぺちゃんこや折り返しで3本が1本の線に重なっても、
  // 位置をずらさずに3本とも見える（ずらすと、細い三角形に見えてしまう）
  const STICK_W = [1, 0.6, 0.36];
  const END_SNAP = 0.8; // 組める組で、鎖の先がこれだけ右はしに近ければ、ちょうど右はしへつなぐ（目もり。1 より小さく）
  const FLY = 0.8; // 棒がならびから組む場所へ飛ぶ時間（秒）
  const RESULT_SHOW = 0.9; // 結果を見せてから「くらべる」ボタンが出るまで（秒）
  const CMP_FLY = 0.9;
  const IDLE_BEFORE_DEMO = 6; // 何もしない時間がこれだけ続くと、おてほんを出す（秒）
  const DEMO_LEN = 2.4;
  const ROW_TRAY = [0, -1.25, -2.5]; // ならべたときの段（土台が下）
  const ROW_CMP = [1.9, 3.15]; // くらべるときの段（上: いちばん長い棒、下: 残り2本）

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

  function seg(p, q) { return { p: { x: p.x, y: p.y }, q: { x: q.x, y: q.y } }; }

  // 棒を、長さを変えずに s0 から s1 へ動かす（まんなかの場所と向きだけを補う）
  function segLerp(s0, s1, t) {
    const c0 = { x: (s0.p.x + s0.q.x) / 2, y: (s0.p.y + s0.q.y) / 2 };
    const c1 = { x: (s1.p.x + s1.q.x) / 2, y: (s1.p.y + s1.q.y) / 2 };
    const a0 = Math.atan2(s0.q.y - s0.p.y, s0.q.x - s0.p.x);
    const a1 = Math.atan2(s1.q.y - s1.p.y, s1.q.x - s1.p.x);
    let da = a1 - a0;
    while (da > Math.PI) da -= TAU;
    while (da < -Math.PI) da += TAU;
    const half = geo.dist(s0.p, s0.q) / 2;
    const c = { x: c0.x + (c1.x - c0.x) * t, y: c0.y + (c1.y - c0.y) * t };
    const a = a0 + da * t;
    return { p: { x: c.x - Math.cos(a) * half, y: c.y - Math.sin(a) * half }, q: { x: c.x + Math.cos(a) * half, y: c.y + Math.sin(a) * half } };
  }

  function create(canvas, options) {
    options = options || {};
    const random = options.random || Math.random;
    const ctx = canvas.getContext('2d');
    const beach = Euclid.triangleBeach.create();
    const view = { w: 1, h: 1, dpr: 1, scale: 1, ox: 0, oy: 0, top: 0, band: 0 };
    const state = { title: true, titleAt: 0 };
    let now = 0;
    let activePointer = null;
    let rafId = 0;
    let everBuilt = false; // 鎖の引き方を、この子がもう知っているか
    let everRearranged = false; // つなぎかえを、この子がもう使ったか
    const run = Euclid.starRun.create('triangle'); // 通しの星（予想が合ったら1つ）

    // ---- 面と組 ----

    function startFace(fi) {
      state.title = false;
      state.face = fi;
      state.faceAt = now; // 面が始まった時刻（「いま何面か」のふだを出す）
      state.rounds = levels.build(levels.DEFS[fi], random);
      state.allowRearrange = !!levels.DEFS[fi].rearrange; // この面で「つなぎかえる」を出すか
      state.showNumbers = !!levels.DEFS[fi].numbers; // この面で、長さやすきまの数字を出すか
      state.stars = state.rounds.map(function () { return null; });
      startRound(0);
    }

    function startRound(i) {
      const r = state.rounds[i];
      state.roundIndex = i;
      // 棒ごとの長さ（棒の番号 0〜2 は、面データの土台・腕1・腕2の順）。色と太さは棒ごとに決まっていて、つなぎかえても変わらない
      state.stickLens = [r.base, r.arms[0], r.arms[1]];
      setArrangement([0, 1, 2]);
      state.phase = 'predict'; // 'predict' → 'build' → 'result'
      state.predict = null; // true = できる、false = できない
      state.predictAt = -10;
      state.enterAt = now;
      state.buildAt = -10; // 棒が組む場所へ飛びはじめた時刻
      state.pose = initialPose(r);
      state.snapped = false; // 先が右はしにつながっているか（組める組だけ）
      state.result = null;
      state.drag = null;
      state.tap = null;
      state.demo = null;
      state.wiggleAt = -10;
      state.settle = null; // 届かない組で、放したあとに鎖を右はしのほうへ回している最中
      state.flyFrom = null; // つなぎかえたとき、棒が飛びはじめる場所（棒ごと）
      state.trayFlyAt = -1; // 予想の前につなぎかえたとき、ならびの中で棒が動きはじめた時刻
      state.tries = []; // 組んだ結果（つなぎ方ごと）: { base: 土台にした棒の番号, kind, gap }
      state.compareAt = -1; // 「くらべる」を始めた時刻
      state.quietSince = now;
      computeBounds();
      layout();
    }

    // つなぎ方を決める。ids は [土台, 腕1, 腕2] にする棒の番号。state.lengths は役わりの順（土台・腕1・腕2）の長さ
    function setArrangement(ids) {
      state.ids = ids.slice();
      state.round = levels.arrange(state.stickLens, ids);
      state.lengths = ids.map(function (i) { return state.stickLens[i]; });
    }

    function reachable() { return state.round.kind === 'tri' || state.round.kind === 'flat'; }

    // 組む前の鎖の形: 腕1は左上へ立ち、腕2は右へ伸びる（先は右はしから離しておく）。
    // 関節が「左はし → 先」の線の上がわにあるので、先を右はしへまっすぐ引くと、関節は土台の上がわのまま組める
    function initialPose(r) {
      const a1 = r.arms[0];
      const a2 = r.arms[1];
      const t1 = (-115 * Math.PI) / 180;
      const t2 = (-10 * Math.PI) / 180;
      const elbow = { x: r.A.x + a1 * Math.cos(t1), y: r.A.y + a1 * Math.sin(t1) };
      return { elbow: elbow, end: { x: elbow.x + a2 * Math.cos(t2), y: elbow.y + a2 * Math.sin(t2) } };
    }

    // 結果の形: 組める組はつないだ形、届かない組は右はしへ向けていちばん近づけた形
    function finalPose(prev, rr) {
      const r = rr || state.round;
      const reachable = r.kind === 'tri' || r.kind === 'flat';
      if (reachable) return levels.close(r.A, r.B, r.base, r.arms[0], r.arms[1], prev);
      return levels.bestTry(r.A, r.B, r.arms[0], r.arms[1], prev);
    }

    function trayPose() {
      const L = Math.max.apply(null, state.lengths);
      const x0 = -L / 2;
      return state.lengths.map(function (len, i) {
        return seg({ x: x0, y: ROW_TRAY[i] }, { x: x0 + len, y: ROW_TRAY[i] });
      });
    }

    function buildPose(pose, rr) {
      const r = rr || state.round;
      return [seg(r.A, r.B), seg(r.A, pose.elbow), seg(pose.elbow, pose.end)];
    }

    // くらべる: 上の段にいちばん長い棒、下の段に残り2本をまっすぐつなぐ。左はしをそろえる
    function comparePose() {
      const c = levels.compare(state.lengths);
      const x0 = -Math.max(c.longLen, c.restSum) / 2;
      const out = [];
      out[c.longest] = seg({ x: x0, y: ROW_CMP[0] }, { x: x0 + c.longLen, y: ROW_CMP[0] });
      const l0 = state.lengths[c.rest[0]];
      out[c.rest[0]] = seg({ x: x0, y: ROW_CMP[1] }, { x: x0 + l0, y: ROW_CMP[1] });
      out[c.rest[1]] = seg({ x: x0 + l0, y: ROW_CMP[1] }, { x: x0 + c.restSum, y: ROW_CMP[1] });
      return { segs: out, x0: x0, info: c };
    }

    // 画面の大きさは、どのつなぎ方でも組む前の形・結果の形が収まるように決める（つなぎかえても、画面の縮尺は変わらない）
    function computeBounds() {
      let segs = trayPose().concat(comparePose().segs);
      const arrs = [state.ids];
      let ids = state.ids;
      for (let k = 0; k < 3; k++) {
        ids = levels.nextIds(state.stickLens, ids);
        arrs.push(ids);
      }
      arrs.forEach(function (a) {
        const rr = levels.arrange(state.stickLens, a);
        segs = segs.concat(buildPose(initialPose(rr), rr)).concat(buildPose(finalPose(null, rr), rr));
      });
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      segs.forEach(function (s) {
        [s.p, s.q].forEach(function (p) {
          x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
          y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
        });
      });
      state.bounds = { x0: x0 - 0.9, x1: x1 + 1.7, y0: y0 - 1.0, y1: y1 + 1.2 };
    }

    // 低い横長の画面（スマホの横向き）か。下にボタンの段を取ると、棒が小さくなり、「つなぎかえる」が棒に重なるので、
    // ボタンを左右のわきに置く（左: できる・できない、右: つなぎかえる・くらべる・次へ）。どの面でも同じ
    function sideways() { return view.w > view.h && view.h < 500 && view.w >= 480; }
    const SIDE = { x: 95, r: 34, bar: 340 }; // x: 画面のはしからボタンのまんなかまで、bar: 棒を置かない はば（左右の合計）
    function sideY(i) { return i ? view.h - 96 : view.top + 40; } // 上・下のボタン（下は、左下の面のしるしに字がかからない高さ）

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      view.top = Euclid.hintPlate.bottom(view.w, view.h); // 説明のふだの下から
      view.band = sideways() ? 12 : geo.clamp(view.h * 0.2, 112, 190); // 下にあける、ボタンの段
      if (!state.bounds) return;
      const b = state.bounds;
      const bw = view.w - (sideways() ? SIDE.bar : 32);
      const bh = view.h - view.top - view.band;
      view.scale = Math.min(bw / (b.x1 - b.x0), bh / (b.y1 - b.y0), 92);
      view.ox = view.w / 2 - ((b.x0 + b.x1) / 2) * view.scale;
      view.oy = view.top + bh / 2 - ((b.y0 + b.y1) / 2) * view.scale;
    }

    function toScreen(p) { return { x: view.ox + p.x * view.scale, y: view.oy + p.y * view.scale }; }
    function toWorld(s) { return { x: (s.x - view.ox) / view.scale, y: (s.y - view.oy) / view.scale }; }

    // 棒の太さ（ピクセル）
    function thick() { return Math.max(view.scale * 0.3, 7); }
    // 鎖の先の取っ手の大きさ。届かない組でも、右はしのしるしと重ならない大きさ（すきまは最小で1目もり）
    function knobR() { return Math.min(view.scale * 0.34, 20); }
    function grabRadiusPx() { return Math.max(view.scale * 0.8, 34); }
    function dragStartPx() { return Math.max(view.scale * 0.3, 10); }
    // 「右はしをねらった」とみなす近さ（目もり）。組める組では、ここまで近ければ右はしへ寄せる
    function tryRadius() { return Math.max(1.0, 44 / view.scale); }

    // ---- ボタン ----

    function predictButtons() {
      if (sideways()) return [true, false].map(function (v, i) { return { x: SIDE.x, y: sideY(i), r: SIDE.r, value: v }; });
      const r = geo.clamp(view.band * 0.3, 34, 54);
      const y = view.h - view.band / 2 - 8;
      const gap = Math.min(view.w * 0.22, r * 3.4);
      return [
        { x: view.w / 2 - gap, y: y, r: r, value: true },
        { x: view.w / 2 + gap, y: y, r: r, value: false },
      ];
    }

    // 「くらべる」ボタン（結果のあと、予想のボタンのあいだに出る。低い横長では右下）
    function compareButton() {
      if (sideways()) return { x: view.w - SIDE.x, y: sideY(1), r: SIDE.r };
      const b = predictButtons();
      return { x: view.w / 2, y: b[0].y, r: geo.clamp(b[0].r * 0.8, 28, 42) };
    }

    // 「つなぎかえ」ボタン: 「できる」「できない」のすぐ上のまんなか（どの組・どのつなぎ方でも同じ場所）。
    // 組んでいるあいだ、土台より下は「くらべる」の段のためにあけてあるので、棒とは重ならない。
    // くらべるを始めると、このボタンは消える。低い横長では右上
    function rearrangeButton() {
      if (sideways()) return { x: view.w - SIDE.x, y: sideY(0), r: SIDE.r };
      const r = geo.clamp(view.scale * 0.65, 38, 52);
      return { x: view.w / 2, y: view.h - view.band - r - 26, r: r };
    }

    function nextButton() {
      if (sideways()) return { x: view.w - SIDE.x, y: sideY(1), r: 38 };
      return { x: view.w / 2, y: view.h - view.band / 2, r: geo.clamp(view.band * 0.27, 32, 46) };
    }

    function titleButton() {
      return { x: view.w / 2, y: view.h * 0.72, r: geo.clamp(view.h * 0.062, 36, 54) };
    }

    // ---- 時間の流れ ----

    function flyT() { return state.buildAt < 0 ? 0 : easeInOut((now - state.buildAt) / FLY); }
    function canBuild() { return state.phase === 'build' && now - state.buildAt >= FLY && !state.result && !state.settle; }
    function compareT() { return state.compareAt >= 0 ? easeInOut((now - state.compareAt) / CMP_FLY) : 0; }
    function nextReady() { return state.compareAt >= 0 && now - state.compareAt > CMP_FLY + 0.2; }
    function compareReady() { return !!state.result && state.compareAt < 0 && now - state.result.at > RESULT_SHOW; }
    // つなぎかえのボタンは、組の始めから「くらべる」を始めるまで出しておく（使えないあいだは、うすく出す）
    function rearrangeVisible() { return !state.title && state.allowRearrange && state.compareAt < 0; }
    // つなぎかえられるのは、予想の前（ならびの下の段が土台になる）、組んでいる最中（鎖を引いていないとき）、
    // 結果のあと「くらべる」を始めるまで。棒が飛んでいるあいだは待つ
    function canRearrange() {
      if (!rearrangeVisible() || state.drag || state.settle) return false;
      if (state.phase === 'predict') return now - state.enterAt > 0.6 && trayFlyT() >= 1;
      if (flyT() < 1) return false;
      return !state.result || now - state.result.at > RESULT_SHOW;
    }
    function trayFlyT() { return state.trayFlyAt < 0 ? 1 : easeInOut((now - state.trayFlyAt) / (FLY * 0.7)); }

    // つなぎかえ: 次の棒を土台にして、鎖を組む前の形にもどす。棒は長さを変えずに飛んでいく
    function rearrange() {
      const from = [];
      const segs = currentSegs();
      state.ids.forEach(function (id, role) { from[id] = segs[role]; });
      setArrangement(levels.nextIds(state.stickLens, state.ids));
      state.pose = initialPose(state.round);
      state.snapped = false;
      state.result = null;
      state.flyFrom = from;
      if (state.phase === 'predict') state.trayFlyAt = now; // 予想の前: ならびの中で段を入れかえる
      else state.buildAt = now;
      state.demo = null;
      everRearranged = true;
      touched();
    }

    function touched() { state.quietSince = now; }

    function choose(value) {
      state.flyFrom = null; // 組む場所へは、ならびから飛ぶ
      state.predict = value;
      state.predictAt = now;
      state.phase = 'build';
      state.buildAt = now + 0.35;
      // 鎖の引き方をまだ知らないうちは、組めるようになったらすぐにおてほんを出す
      state.quietSince = everBuilt ? now + 0.35 + FLY : now + 0.35 + FLY + 0.6 - IDLE_BEFORE_DEMO;
    }

    function finish() {
      const r = state.round;
      // 予想は、最初に組んだ結果で決める（つなぎかえても、三角形になるかどうかは変わらない）
      const correct = state.predict === r.triangle;
      if (state.stars[state.roundIndex] === null) {
        state.stars[state.roundIndex] = correct;
        run.set(state.face, state.roundIndex, correct);
      }
      state.result = { kind: r.kind, gap: r.gap, at: now, correct: correct };
      state.tries.push({ base: state.ids[0], kind: r.kind, gap: r.gap });
      state.drag = null;
      state.demo = null;
      everBuilt = true;
      if (state.face + 1 === levels.DEFS.length && state.roundIndex + 1 === state.rounds.length && options.onClear) options.onClear(run.perfect());
    }

    function goNext() {
      if (state.roundIndex + 1 < state.rounds.length) {
        startRound(state.roundIndex + 1);
        return;
      }
      if (state.face + 1 < levels.DEFS.length) startFace(state.face + 1);
      else showTitle();
    }

    function showTitle() {
      state.title = true;
      state.titleAt = now;
    }

    // ---- 入力（Pointer Events だけ。指もマウスも同じ道を通る） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function grabbable(sp) {
      if (!canBuild()) return false;
      const end = toScreen(state.pose.end);
      if (geo.dist(sp, end) <= grabRadiusPx()) return true;
      // 腕2の先がわ半分をつかんでもよい
      const el = toScreen(state.pose.elbow);
      for (let k = 5; k <= 10; k++) {
        const t = k / 10;
        if (geo.dist(sp, { x: el.x + (end.x - el.x) * t, y: el.y + (end.y - el.y) * t }) <= thick() * 1.4) return true;
      }
      return false;
    }

    function updateDrag(sp) {
      const drag = state.drag;
      if (!drag.active && geo.dist(drag.start, sp) > dragStartPx()) {
        drag.active = true;
        state.demo = null;
      }
      if (!drag.active) return;
      const r = state.round;
      // 指が先から少しずれた場所をつかんでいても、先が指についてくるように、つかんだときのずれを保つ
      const w = toWorld({ x: sp.x + drag.offset.x, y: sp.y + drag.offset.y });
      drag.world = w;
      const free = levels.reach(r.A, r.arms[0], r.arms[1], w, state.pose.elbow);
      // ぺちゃんこの組は、鎖がまっすぐ伸びきったときだけ右はしに届く。指を右はしより先へ引くと、
      // 指は右はしから遠くても、鎖の先は右はしの上に来る。だから指だけでなく、鎖の先の近さでも判定する。
      // 寄せる近さ（END_SNAP）は1目もりより小さい: 届かない組の先は、右はしに1目もり以上近づかない
      if (reachable() && (geo.dist(w, r.B) <= tryRadius() || geo.dist(free.end, r.B) <= END_SNAP)) {
        // 組める組だけ: 右はしの近くなら、ちょうど右はしへつなぐ（右はしは本当に届く場所）。
        // 関節はいつも土台の上がわ（下がわに組むと、下に出す「くらべる」と重なる）
        state.pose = finalPose(null);
        state.snapped = true;
      } else {
        state.pose = free;
        state.snapped = false;
      }
    }

    function abandon() {
      // 途中で取り上げられた操作は、なかったことにする（鎖は、そのときの形のまま残す）
      if (state.drag && state.snapped) {
        state.pose = levels.reach(state.round.A, state.round.arms[0], state.round.arms[1], state.drag.world || state.pose.end, state.pose.elbow);
        state.snapped = false;
      }
      state.drag = null;
      state.tap = null;
      activePointer = null;
    }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (activePointer !== null) {
        // 鎖を引いている最中だけ、ほかの指を無視する。それ以外なら、新しい指に操作をゆずる
        if (state.drag && state.drag.active && !e.isPrimary) return;
        abandon();
      }
      e.preventDefault();
      activePointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成イベントでは失敗してよい */ }
      const sp = eventPoint(e);
      touched();
      state.tap = { start: sp };
      if (state.title) return;
      if (grabbable(sp)) {
        const end = toScreen(state.pose.end);
        state.drag = { start: sp, active: false, offset: { x: end.x - sp.x, y: end.y - sp.y }, world: null };
      }
    }

    function onMove(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      touched();
      if (state.drag) updateDrag(eventPoint(e));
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
      if (drag && drag.active) {
        updateDragEnd(drag);
        return;
      }
      if (tap && geo.dist(tap.start, sp) <= dragStartPx()) handleTap(sp, !!drag);
    }

    // 放したとき: 右はしをねらっていたら結果を出す。ねらっていなければ、鎖はそのまま
    function updateDragEnd(drag) {
      const r = state.round;
      if (state.snapped) {
        finish();
        return;
      }
      if (reachable()) return;
      // 届かない組: 次のどれかで放したら、鎖を右はしのほうへゆっくり回し、いちばん近づけた形ですきま（はみだし）を見せる
      //   - 鎖が限界まで伸びきって（折り返しきって）いた（それ以上は伸びない・縮まないことを、手で感じてから放している）
      //   - 指が右はしの近くで放された
      //   - 鎖の先が右はしのすぐ近くにあった（伸びきった先は右はしの gap 目もり手前で止まる）
      const atLimit = !!state.pose.taut;
      const byFinger = drag.world && geo.dist(drag.world, r.B) <= tryRadius();
      const byChain = geo.dist(state.pose.end, r.B) <= r.gap + 0.6;
      if (atLimit || byFinger || byChain) startSettle(drag.world || state.pose.end);
    }

    // 鎖を、長さを変えずに右はしのほうへ回す。引っぱる点を、左はしのまわりの角度と距離で右はしまで動かす
    function startSettle(w) {
      const r = state.round;
      const e = state.pose.end;
      const phi0 = Math.atan2(e.y - r.A.y, e.x - r.A.x);
      const phi1 = Math.atan2(r.B.y - r.A.y, r.B.x - r.A.x);
      let dphi = phi1 - phi0;
      while (dphi > Math.PI) dphi -= TAU;
      while (dphi < -Math.PI) dphi += TAU;
      state.settle = {
        at: now,
        phi0: phi0,
        dphi: dphi,
        r0: geo.dist(w, r.A),
        r1: r.base,
        dur: geo.clamp(Math.abs(dphi) / 2.6, 0.3, 1.0),
      };
      state.demo = null;
    }

    function tickSettle() {
      const st = state.settle;
      const r = state.round;
      const t = (now - st.at) / st.dur;
      if (t >= 1) {
        state.pose = finalPose(state.pose.elbow);
        state.settle = null;
        finish();
        return;
      }
      const k = easeInOut(t);
      const phi = st.phi0 + st.dphi * k;
      const rr = st.r0 + (st.r1 - st.r0) * k;
      const target = { x: r.A.x + Math.cos(phi) * rr, y: r.A.y + Math.sin(phi) * rr };
      state.pose = levels.reach(r.A, r.arms[0], r.arms[1], target, state.pose.elbow);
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

    function handleTap(sp, onKnob) {
      if (state.title) {
        // どこをタップしても始まる（ボタンを外しても困らないように）
        if (now - state.titleAt > 0.4) { run.begin(); startFace(0); }
        return;
      }
      const rb0 = rearrangeButton();
      if (canRearrange() && geo.dist(sp, rb0) <= rb0.r + 12) {
        rearrange();
        return;
      }
      if (state.phase === 'predict') {
        if (now - state.enterAt < 0.5) return;
        predictButtons().forEach(function (b) {
          if (geo.dist(sp, b) <= b.r + 12) choose(b.value);
        });
        return;
      }
      if (state.result) {
        if (state.compareAt < 0) {
          const cb = compareButton();
          if (compareReady() && geo.dist(sp, cb) <= cb.r + 12) {
            state.compareAt = now;
            state.demo = null;
          }
          return;
        }
        const b = nextButton();
        if (nextReady() && geo.dist(sp, b) <= b.r + 14) goNext();
        return;
      }
      if (onKnob) {
        // 取っ手をタップしただけ: ゆれて、引き方を見せる
        state.wiggleAt = now;
        startDemo();
      }
    }

    // ---- おてほん（指の絵）: 鎖の先をつかんで、右はしのほうへ動かす手。鎖は動かさない ----

    function startDemo() {
      if (!canBuild()) return;
      const from = toScreen(state.pose.end);
      const B = toScreen(state.round.B);
      state.demo = { at: now, len: DEMO_LEN, from: from, to: { x: from.x + (B.x - from.x) * 0.7, y: from.y + (B.y - from.y) * 0.7 } };
    }

    function tick() {
      if (state.title) return;
      if (state.settle) tickSettle();
      if (state.demo && now - state.demo.at > state.demo.len) {
        state.demo = null;
        touched();
      }
      if (!everBuilt && canBuild() && !state.demo && !state.drag && now - state.quietSince > IDLE_BEFORE_DEMO) startDemo();
      if (everBuilt && canBuild() && !state.demo && !state.drag && now - state.quietSince > IDLE_BEFORE_DEMO * 2) startDemo();
    }

    // ---- 描画 ----

    function drawBackground() {
      beach.draw(ctx, view, state.title ? view.h * 0.15 : Math.min(view.top * 0.72, view.h * 0.15), now);
    }

    // 棒を1本描く。目もりごとに色を変えるので、長さを数えられる
    // badge: 数字を出す場所。'mid'（棒のまんなか）/ 'above' / 'below' / なし
    // idx は役わり（0 = 土台、1 = 腕1、2 = 腕2）。色と太さは、その役わりについている棒で決まる
    function drawStick(s, idx, alpha, badge) {
      const len = state.lengths[idx];
      const id = state.ids[idx];
      const col = STICK[id];
      const p = toScreen(s.p);
      const q = toScreen(s.q);
      const L = geo.dist(p, q);
      const th = Math.max(thick() * STICK_W[id], 4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(q.y - p.y, q.x - p.x));
      ctx.shadowColor = 'rgba(80, 50, 10, 0.25)';
      ctx.shadowOffsetY = th * 0.25;
      ctx.shadowBlur = th * 0.4;
      roundRect(ctx, 0, -th / 2, L, th, th * 0.3);
      ctx.fillStyle = col.main;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.save();
      roundRect(ctx, 0, -th / 2, L, th, th * 0.3);
      ctx.clip();
      const unit = L / len;
      for (let k = 1; k < len; k += 2) {
        ctx.fillStyle = col.light;
        ctx.fillRect(k * unit, -th / 2, unit, th);
      }
      ctx.fillStyle = art.lin(ctx, 0, -th / 2, 0, th / 2, [[0, 'rgba(255, 255, 255, 0.42)'], [0.35, 'rgba(255, 255, 255, 0.05)'], [0.6, 'rgba(60, 30, 0, 0)'], [1, 'rgba(60, 30, 0, 0.24)']]);
      ctx.fillRect(0, -th / 2, L, th);
      // 流木の木目（長さの目もりは消さない、うすい線）
      ctx.strokeStyle = 'rgba(60, 35, 10, 0.18)';
      ctx.lineWidth = Math.max(1, th * 0.07);
      ctx.lineCap = 'round';
      [-0.22, 0.12, 0.3].forEach(function (f, k) {
        ctx.beginPath();
        ctx.moveTo(L * (0.06 + k * 0.05), th * f);
        ctx.quadraticCurveTo(L * 0.5, th * (f + (k % 2 ? 0.08 : -0.08)), L * (0.94 - k * 0.07), th * f);
        ctx.stroke();
      });
      ctx.restore();
      roundRect(ctx, 0, -th / 2, L, th, th * 0.3);
      ctx.strokeStyle = col.edge;
      ctx.lineWidth = Math.max(1.5, th * 0.12);
      ctx.stroke();
      ctx.restore();
      if (badge && state.showNumbers) {
        const br = Math.max(thick() * 0.85, 11);
        const off = badge === 'above' ? -(th / 2 + br + 3) : badge === 'below' ? th / 2 + br + 3 : 0;
        const c = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + off };
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = col.edge;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(c.x, c.y, br, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = col.edge;
        ctx.font = '800 ' + Math.round(br * 1.25) + 'px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(len), c.x, c.y + br * 0.06);
        ctx.restore();
      }
    }

    function pin(p, r, fill, stroke) {
      const s = toScreen(p);
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(1.5, r * 0.3);
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }

    // いまの棒の場所（ならび → 組む → くらべる、のあいだを飛ぶ）
    function currentSegs() {
      const tray = trayPose();
      const built = buildPose(state.pose);
      if (state.phase === 'predict') {
        const tt = trayFlyT();
        if (tt >= 1 || !state.flyFrom) return tray;
        return tray.map(function (s, i) { return segLerp(state.flyFrom[state.ids[i]], s, tt); });
      }
      const ft = flyT();
      let segs = built.map(function (s, i) {
        if (ft >= 1) return s;
        // 最初はならびから、つなぎかえたあとは前のつなぎ方の場所から飛ぶ
        const from = state.flyFrom ? state.flyFrom[state.ids[i]] : tray[i];
        return segLerp(from, s, ft);
      });
      const ct = compareT();
      if (ct > 0) {
        const cmp = comparePose().segs;
        segs = segs.map(function (s, i) { return segLerp(s, cmp[i], ct); });
      }
      return segs;
    }

    function drawFill() {
      const res = state.result;
      if (!res) return;
      const r = state.round;
      const A = toScreen(r.A);
      const B = toScreen(r.B);
      const E = toScreen(state.pose.elbow);
      const since = now - res.at;
      const ghost = compareT() > 0 ? 0.45 : 1;
      if (res.kind === 'tri') {
        ctx.save();
        ctx.globalAlpha = ghost * easeOut(since / 0.5);
        ctx.fillStyle = 'rgba(255, 200, 70, 0.55)';
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(E.x, E.y);
        ctx.lineTo(B.x, B.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (compareT() > 0) {
        // 組んだ形を、うすく残す（くらべるのと見くらべられるように）
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = '#7a5a2a';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(B.x, B.y);
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(E.x, E.y);
        const End = toScreen(state.pose.end);
        ctx.lineTo(End.x, End.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 結果のしるし（組んだ場所で）
    function drawResultMarks() {
      const res = state.result;
      if (!res || compareT() > 0.05) return;
      const r = state.round;
      const since = now - res.at;
      const th = thick();
      const A = toScreen(r.A);
      const B = toScreen(r.B);
      const ux = (B.x - A.x) / geo.dist(A, B);
      const uy = (B.y - A.y) / geo.dist(A, B);
      const unit = view.scale;
      if (res.kind === 'short' || res.kind === 'long') {
        // 足りない目もり（とどかない）か、はみだした目もり（はみだす）を、1目もりずつ箱で見せる
        const end = toScreen(state.pose.end);
        const from = res.kind === 'short' ? end : B;
        const k = easeOut(since / 0.5);
        for (let i = 0; i < res.gap; i++) {
          const x = from.x + ux * unit * i;
          const y = from.y + uy * unit * i;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.atan2(uy, ux));
          ctx.globalAlpha = k;
          roundRect(ctx, unit * 0.06, -th * 0.75, unit * 0.88, th * 1.5, th * 0.3);
          if (res.kind === 'short') {
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = '#b3261e';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(214, 69, 47, 0.28)';
            ctx.fill();
            ctx.strokeStyle = '#b3261e';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
          ctx.restore();
        }
        // 目もりの数
        const mid = { x: from.x + ux * unit * res.gap / 2, y: from.y + uy * unit * res.gap / 2 };
        bubble(mid.x, mid.y - th * 2.6, String(res.gap), '#b3261e', k);
      } else if (res.kind === 'flat') {
        // ぺちゃんこ: 3本とも1本の線の上。中に何も入らない
        const k = since < 0.6 ? Math.sin((since / 0.6) * Math.PI) : 0;
        ctx.save();
        ctx.globalAlpha = k;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = th * 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(B.x, B.y);
        ctx.stroke();
        ctx.restore();
        // ほこり
        for (let i = 0; i < 8; i++) {
          const t = geo.clamp((since - 0.1) / 0.9, 0, 1);
          if (t <= 0 || t >= 1) continue;
          const sx = A.x + (B.x - A.x) * ((i + 0.5) / 8);
          const up = (i % 2 === 0 ? -1 : 1) * th * (0.8 + 2.2 * t);
          ctx.fillStyle = 'rgba(150, 110, 60,' + (0.45 * (1 - t)) + ')';
          ctx.beginPath();
          ctx.arc(sx, A.y + up, th * 0.45 * (1 + t), 0, TAU);
          ctx.fill();
        }
        bubble((A.x + B.x) / 2, A.y - th * 3, 'ぺちゃんこ', '#7a5a2a', easeOut((since - 0.3) / 0.4));
      } else if (res.kind === 'tri') {
        const E = toScreen(state.pose.elbow);
        for (let i = 0; i < 7; i++) {
          const t = geo.clamp((since - i * 0.06) / 0.8, 0, 1);
          if (t <= 0 || t >= 1) continue;
          const a = (i / 7) * TAU;
          ctx.save();
          ctx.translate(E.x + Math.cos(a) * th * 4 * t, E.y + Math.sin(a) * th * 4 * t);
          ctx.globalAlpha = 1 - t;
          ctx.fillStyle = '#ffd34d';
          drawStar(ctx, th * 0.7);
          ctx.restore();
        }
      }
    }

    // 数字のふきだし（すきまの大きさなど）。数字を出さない面では、かかない
    function bubble(x, y, text, color, alpha) {
      if (alpha <= 0 || (!state.showNumbers && /^-?\d+$/.test(text))) return;
      text = Euclid.lang.say(text);
      ctx.save();
      ctx.globalAlpha = geo.clamp(alpha, 0, 1);
      const fs = geo.clamp(view.scale * 0.5, 16, 30);
      ctx.font = '800 ' + Math.round(fs) + 'px ' + FONT;
      const w = Math.max(ctx.measureText(text).width + fs * 0.9, fs * 1.6);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      roundRect(ctx, x - w / 2, y - fs * 0.8, w, fs * 1.6, fs * 0.6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + fs * 0.04);
      ctx.restore();
    }

    // くらべる: 上の段の右はしに縦の線を引き、下の段があまるか、ぴったりか、足りないかを見せる
    function drawCompareMarks() {
      const ct = compareT();
      if (ct < 1) return;
      const k = easeOut((now - state.compareAt - CMP_FLY) / 0.4);
      const cp = comparePose();
      const c = cp.info;
      const th = thick();
      const xEnd = toScreen({ x: cp.x0 + c.longLen, y: 0 }).x;
      const yTop = toScreen({ x: 0, y: ROW_CMP[0] }).y;
      const yBot = toScreen({ x: 0, y: ROW_CMP[1] }).y;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.strokeStyle = '#4a2f14';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(xEnd, yTop - th * 1.4);
      ctx.lineTo(xEnd, yBot + th * 1.4);
      ctx.stroke();
      ctx.setLineDash([]);
      const unit = view.scale;
      if (c.diff > 0) {
        // あまる: 2本をまっすぐつなぐと、いちばん長い棒より長い。曲げる分がある
        for (let i = 0; i < c.diff; i++) {
          roundRect(ctx, xEnd + unit * (i + 0.06), yBot - th * 0.85, unit * 0.88, th * 1.7, th * 0.3);
          ctx.strokeStyle = '#1f8a4c';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        bubble(xEnd + unit * c.diff + unit * 0.75, yBot, String(c.diff), '#1f8a4c', k);
      } else if (c.diff < 0) {
        // 足りない: まっすぐつないでも、いちばん長い棒に届かない
        for (let i = 0; i < -c.diff; i++) {
          roundRect(ctx, xEnd - unit * (i + 0.94), yBot - th * 0.85, unit * 0.88, th * 1.7, th * 0.3);
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = '#b3261e';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.setLineDash([]);
        }
        bubble(xEnd + unit * 0.75, yBot, String(-c.diff), '#b3261e', k);
      } else {
        // ぴったり同じ長さ: あまりもすきまも 0（星は「予想が合った」に使うので、ここでは出さない）
        bubble(xEnd + unit * 0.75, yBot, '0', '#7a5a2a', k);
      }
      ctx.restore();
    }

    function drawPegs() {
      if (state.phase === 'predict' || flyT() < 1 || compareT() > 0) return;
      const r = state.round;
      const th = thick();
      // 右はし: ここにつなぐ。組めるかどうかにかかわらず、同じしるし
      const B = toScreen(r.B);
      if (!state.result && !state.snapped) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 4);
        ctx.strokeStyle = 'rgba(230, 150, 20,' + (0.35 + 0.4 * pulse) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(B.x, B.y, Math.min(th * 0.6 + 2 + pulse * 3, view.scale * 0.36), 0, TAU);
        ctx.stroke();
      }
      pin(r.B, Math.min(th * 0.42, view.scale * 0.2), '#ffcf4a', '#8a5a00');
      pin(r.A, th * 0.38, '#5b4220', '#2d1f0c');
      pin(state.pose.elbow, th * 0.3, '#fff', '#444');
      if (state.result) return;
      // 鎖の先の取っ手
      const end = toScreen(state.pose.end);
      const wig = now - state.wiggleAt < 0.4 ? Math.sin((now - state.wiggleAt) * 40) * 3 : 0;
      const bob = !everBuilt && !state.drag ? 1 + 0.12 * Math.sin(now * 5) : 1;
      const kr = knobR() * bob;
      ctx.fillStyle = state.snapped ? 'rgba(255, 215, 80, 0.85)' : 'rgba(255, 255, 255, 0.75)';
      ctx.strokeStyle = state.snapped ? '#a86d00' : '#5b4220';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(end.x + wig, end.y, kr, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }

    function drawSticks() {
      const segs = currentSegs();
      // 太い棒を先に描き、細い棒を上に重ねる（ぺちゃんこや折り返しでも、どの棒も見える）
      const order = [0, 1, 2].sort(function (a, b) { return STICK_W[state.ids[b]] - STICK_W[state.ids[a]]; });
      order.forEach(function (i) {
        let s = segs[i];
        // 出てくるときは、上から落ちてくる（長さは変えない）
        const appear = state.phase === 'predict' ? easeOut((now - state.enterAt - i * 0.08) / 0.45) : 1;
        if (appear < 1) {
          const dy = (1 - appear) * -0.9;
          s = { p: { x: s.p.x, y: s.p.y + dy }, q: { x: s.q.x, y: s.q.y + dy } };
        }
        // 組んでいる間は数字を隠す（腕どうしが重なっても見やすいように）。ならびと、くらべるでは出す。
        // くらべるでは、上の段は上に、下の段は下に出す（まんなかの縦線や目もりの箱と重ねない）
        let badge = null;
        if (state.phase === 'predict' && appear >= 1) badge = 'mid';
        else if (compareT() >= 1) badge = i === levels.compare(state.lengths).longest ? 'above' : 'below';
        drawStick(s, i, geo.clamp(appear, 0, 1), badge);
      });
    }

    // 予想のボタン。三角形の絵（できる）と、先が合わない絵（できない）
    function drawPredictIcon(b, closed) {
      const s = b.r * 0.62;
      const A = { x: b.x - s, y: b.y + s * 0.55 };
      const B = { x: b.x + s, y: b.y + s * 0.55 };
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(4, b.r * 0.13);
      ctx.strokeStyle = STICK[0].main;
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(B.x, B.y);
      ctx.stroke();
      if (closed) {
        const T = { x: b.x, y: b.y - s * 0.85 };
        ctx.strokeStyle = STICK[1].main;
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(T.x, T.y);
        ctx.stroke();
        ctx.strokeStyle = STICK[2].main;
        ctx.beginPath();
        ctx.moveTo(T.x, T.y);
        ctx.lineTo(B.x, B.y);
        ctx.stroke();
      } else {
        ctx.strokeStyle = STICK[1].main;
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(b.x - s * 0.3, b.y - s * 0.7);
        ctx.stroke();
        ctx.strokeStyle = STICK[2].main;
        ctx.beginPath();
        ctx.moveTo(B.x, B.y);
        ctx.lineTo(b.x + s * 0.3, b.y - s * 0.7);
        ctx.stroke();
      }
    }

    function drawButtons() {
      drawRearrange();
      drawTries();
      if (state.compareAt >= 0) {
        drawNext();
        return;
      }
      if (compareReady()) drawCompareButton();
      const bs = predictButtons();
      const since = now - state.enterAt;
      bs.forEach(function (b, i) {
        const chosen = state.predict === b.value;
        let alpha = 1;
        let k = easeOutBack((since - 0.3 - i * 0.12) / 0.4);
        if (state.predict !== null && !chosen) alpha = 0.3;
        if (state.phase === 'predict') k *= 1 + 0.05 * Math.sin(now * 4 + i * 1.3);
        if (k <= 0) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(b.x, b.y);
        // 予想が外れたら、選んだボタンがゆれる
        if (state.result && chosen && !state.result.correct) {
          const t = now - state.result.at;
          if (t < 0.6) ctx.translate(Math.sin(t * 30) * 6 * (1 - t / 0.6), 0);
        }
        ctx.scale(k, k);
        ctx.translate(-b.x, -b.y);
        ctx.save();
        ctx.translate(b.x, b.y);
        if (alpha < 1) art.disc(ctx, 0, 0, b.r * 1.04, '#fff'); // 選ばなかったほう（うすくするので、厚みを重ねない）
        else art.button(ctx, b.r * 1.04, { flat: true, edge: chosen ? '#b56b00' : '#8a5a2b', rim: chosen ? '#ffb703' : '#d79f5c', face: chosen ? ['#fffbe6', '#ffe9a6'] : ['#ffffff', '#fdf1d3'] });
        ctx.restore();
        drawPredictIcon(b, b.value);
        ctx.fillStyle = '#4a2f14';
        ctx.font = '800 ' + Math.round(geo.clamp(b.r * 0.36, 13, 19)) + 'px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255, 248, 224, 0.95)'; ctx.lineWidth = 5;
        const word = Euclid.lang.say(b.value ? 'できる' : 'できない');
        ctx.strokeText(word, b.x, b.y + b.r * 1.16 + 4);
        ctx.fillText(word, b.x, b.y + b.r * 1.16 + 4);
        ctx.restore();
        // 予想が合ったら星
        if (state.result && chosen && state.result.correct) {
          const t = now - state.result.at - 0.4;
          if (t > 0) {
            ctx.save();
            ctx.translate(b.x + b.r * 0.75, b.y - b.r * 0.75);
            const sk = easeOutBack(t / 0.4);
            ctx.scale(sk, sk);
            ctx.fillStyle = '#ffc83d';
            ctx.strokeStyle = '#b07800';
            ctx.lineWidth = 2;
            drawStar(ctx, b.r * 0.5);
            ctx.stroke();
            ctx.restore();
          }
        }
        // 外れたら、正しいほうのボタンを光らせる
        if (state.result && !state.result.correct && b.value === state.round.triangle) {
          const t = now - state.result.at - 0.5;
          if (t > 0) {
            ctx.save();
            ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6);
            ctx.strokeStyle = '#ffc83d';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r + 7, 0, TAU);
            ctx.stroke();
            ctx.restore();
          }
        }
      });
    }

    // 「くらべる」ボタン: 長い棒1本の下に、短い棒2本をつないだ絵
    function drawCompareButton() {
      const b = compareButton();
      const k = easeOutBack((now - state.result.at - RESULT_SHOW) / 0.4) * (1 + 0.05 * Math.sin(now * 4));
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(k, k);
      art.button(ctx, b.r * 1.05);
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(4, b.r * 0.16);
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(-b.r * 0.5, -b.r * 0.2);
      ctx.lineTo(b.r * 0.45, -b.r * 0.2);
      ctx.moveTo(-b.r * 0.5, b.r * 0.25);
      ctx.lineTo(-b.r * 0.08, b.r * 0.25);
      ctx.moveTo(b.r * 0.06, b.r * 0.25);
      ctx.lineTo(b.r * 0.55, b.r * 0.25);
      ctx.stroke();
      ctx.restore();
    }

    // 「つなぎかえ」ボタン: まわる矢じるし
    function drawRearrange() {
      if (!rearrangeVisible()) return;
      const b = rearrangeButton();
      const usable = canRearrange();
      // 結果が出たのに、まだつなぎかえを使ったことがなければ、そっとゆれる（急かさない）
      const pulse = state.result && !everRearranged ? 1 + 0.07 * Math.sin(now * 4) : 1;
      ctx.save();
      ctx.globalAlpha = usable ? 1 : 0.4;
      ctx.translate(b.x, b.y);
      ctx.scale(pulse, pulse);
      if (usable) art.button(ctx, b.r, { flat: true, edge: '#b56b00', rim: '#ffb703', face: ['#ffffff', '#fdf1d3'] });
      else art.disc(ctx, 0, 0, b.r, '#fff');
      ctx.strokeStyle = '#4a2f14';
      ctx.fillStyle = '#4a2f14';
      ctx.lineWidth = Math.max(3, b.r * 0.13);
      ctx.lineCap = 'round';
      const ah = b.r * 0.22; // 矢じりの大きさ
      for (let k = 0; k < 2; k++) {
        const a0 = k * Math.PI + 0.35;
        const a1 = a0 + Math.PI * 0.75;
        const rr = b.r * 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, rr, a0, a1);
        ctx.stroke();
        const tx = Math.cos(a1) * rr;
        const ty = Math.sin(a1) * rr;
        const tang = a1 + Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(tx + Math.cos(tang) * ah, ty + Math.sin(tang) * ah);
        ctx.lineTo(tx + Math.cos(tang + 2.4) * ah, ty + Math.sin(tang + 2.4) * ah);
        ctx.lineTo(tx + Math.cos(tang - 2.4) * ah, ty + Math.sin(tang - 2.4) * ah);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // ことば（ボタンの下）
      ctx.save();
      ctx.globalAlpha = usable ? 1 : 0.4;
      ctx.fillStyle = '#4a2f14';
      ctx.font = '800 ' + Math.round(geo.clamp(b.r * 0.4, 15, 19)) + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(Euclid.lang.say('つなぎかえる'), b.x, b.y + b.r * 1.12 + 6);
      ctx.restore();
    }

    // ためした結果の札 i の場所（つなぎかえのボタンの右に、横にならべる。低い横長では、ボタンの左に、たてにならべる）
    function tryBox(i) {
      const b = rearrangeButton(), w = 58, h = 30;
      return sideways()
        ? { x: b.x - b.r - 24 - w, y: b.y - 31 + i * (h + 4), w: w, h: h }
        : { x: b.x + b.r + 14 + i * (w + 6), y: b.y - h / 2, w: w, h: h };
    }

    // 結果の札は、つなぎかえた結果を見くらべるための物なので、つなぎかえのボタンが出ている間だけ出す。
    // つなぎかえの無い面2・面3では出さない（面3は数字を出さない面）。くらべるのあいだも、棒や数字と重なるので出さない
    function triesVisible() { return state.tries.length > 0 && rearrangeVisible(); }

    // ためしたつなぎ方: 土台にした棒（色と長さの数）と、その結果。ためした順にならべる
    function drawTries() {
      if (!triesVisible()) return;
      const n = state.tries.length;
      for (let i = 0; i < n; i++) {
        const t = state.tries[i];
        const box = tryBox(i);
        const x = box.x;
        const y = box.y + box.h / 2;
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        roundRect(ctx, box.x, box.y, box.w, box.h, 10);
        ctx.fill();
        // 土台にした棒
        const col = STICK[t.base];
        ctx.fillStyle = col.main;
        ctx.beginPath();
        ctx.arc(x + 15, y, 11, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '800 13px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(state.stickLens[t.base]), x + 15, y + 1);
        // 結果
        const rx = x + 42;
        if (t.kind === 'tri') {
          ctx.fillStyle = 'rgba(240, 170, 40, 0.9)';
          ctx.beginPath();
          ctx.moveTo(rx - 9, y + 7);
          ctx.lineTo(rx + 9, y + 7);
          ctx.lineTo(rx - 2, y - 8);
          ctx.closePath();
          ctx.fill();
        } else if (t.kind === 'flat') {
          ctx.strokeStyle = '#7a5a2a';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(rx - 10, y + 3);
          ctx.lineTo(rx + 10, y + 3);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#b3261e';
          ctx.font = '800 16px ' + FONT;
          ctx.fillText(String(t.gap), rx, y + 1);
        }
        ctx.restore();
      }
    }

    function drawNext() {
      if (!nextReady()) return;
      const b = nextButton();
      const k = easeOutBack((now - state.compareAt - CMP_FLY - 0.2) / 0.4) * (1 + 0.05 * Math.sin(now * 4));
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(k, k);
      art.playButton(ctx, b.r, false);
      ctx.restore();
    }

    // 上の列: この面の組ごとのしるし（星 = 予想が合った）
    function drawRoundMarks() {
      const n = state.rounds.length;
      const gap = 30;
      const x0 = view.w / 2 - ((n - 1) * gap) / 2;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * gap;
        const y = 24;
        const s = state.stars[i];
        if (s === true) {
          ctx.save();
          ctx.translate(x, y);
          ctx.fillStyle = '#ffc83d';
          ctx.strokeStyle = '#b07800';
          ctx.lineWidth = 1.5;
          drawStar(ctx, 11);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.fillStyle = s === false ? 'rgba(255, 255, 255, 0.6)' : i === state.roundIndex ? '#ffffff' : 'rgba(255, 255, 255, 0.4)';
          ctx.strokeStyle = 'rgba(10, 70, 120, 0.55)'; ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, y, i === state.roundIndex && s === null ? 7 : 5.5, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }
      // 面の番号（いくつめの面か）
      art.wood(ctx, 20 + (levels.DEFS.length - 1) * 9, view.h - 18, levels.DEFS.length * 18 + 10, 20, { lineWidth: 1.5 });
      for (let i = 0; i < levels.DEFS.length; i++) {
        ctx.fillStyle = i === state.face ? 'rgba(120, 90, 40, 0.8)' : 'rgba(120, 90, 40, 0.3)';
        ctx.beginPath();
        ctx.arc(20 + i * 18, view.h - 18, 5, 0, TAU);
        ctx.fill();
      }
    }

    function drawDemo() {
      const d = state.demo;
      if (!d) return;
      const t = (now - d.at) / d.len;
      const move = easeInOut((t - 0.15) / 0.6);
      const x = d.from.x + (d.to.x - d.from.x) * move;
      const y = d.from.y + (d.to.y - d.from.y) * move;
      const fade = t < 0.1 ? t / 0.1 : t > 0.85 ? (1 - t) / 0.15 : 1;
      ctx.save();
      ctx.globalAlpha = geo.clamp(fade, 0, 1) * 0.9;
      // 行き先への点線
      ctx.strokeStyle = 'rgba(74, 47, 20, 0.5)';
      ctx.lineWidth = 3;
      ctx.setLineDash([2, 8]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.from.x, d.from.y);
      ctx.lineTo(d.to.x, d.to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.translate(x, y);
      drawHand(ctx, geo.clamp(view.scale * 1.1, 46, 70));
      ctx.restore();
    }

    function drawTitle() {
      const since = now - state.titleAt;
      const INK = '#4a2f14';
      const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif';
      const cx = view.w / 2;
      const cy = view.h * 0.36;
      const W = Math.min(view.w * 0.86, 660);
      ctx.save();
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = 0.75;
      ctx.font = '700 ' + Math.round(W * 0.045) + 'px ' + MINCHO;
      ctx.fillText(Euclid.workName, cx, cy - W * 0.205);
      ctx.globalAlpha = 1;
      // 題名。漢字にはふりがなを付ける（対象の学年がまだ決まっていないため）
      const chars = [['流', 'りゅう'], ['木', 'ぼく'], ['の', ''], ['三', 'さん'], ['角', 'かく']];
      const F = W / 6.4;
      art.titleRows(ctx, [chars], F, 1.04, { kana: 0.82 })[0].forEach(function (c) {
        const x = cx + c.x;
        const bob = Math.sin(now * 2 + c.i * 0.6) * 2;
        ctx.save();
        ctx.translate(x, cy + bob);
        art.letter(ctx, c.ch, c.F, { dark: '#5a3012', mid: '#9c5f2a', face: [[0, '#ffffff'], [0.5, '#fffbe6'], [0.56, '#ffe9a8'], [1, '#ffc861']] });
        ctx.restore();
        ctx.fillStyle = INK;
        if (c.ruby) {
          ctx.font = '900 ' + Math.round(F * 0.24) + 'px ' + MINCHO;
          ctx.fillText(c.ruby, x, cy - F * 0.74 + bob);
        }
      });
      ctx.restore();
      // 棒3本の三角形の絵
      const s = Math.min(W * 0.13, 84);
      const by = cy + F * 1.35;
      const k = easeOutBack(since / 0.6);
      ctx.save();
      ctx.translate(cx, by);
      ctx.scale(k, k);
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(6, s * 0.16);
      const P = [{ x: -s * 1.2, y: s * 0.5 }, { x: s * 1.2, y: s * 0.5 }, { x: -s * 0.3, y: -s * 0.7 }];
      [[0, 1, 0], [0, 2, 1], [2, 1, 2]].forEach(function (e) {
        const a = P[e[0]], b = P[e[1]], c = STICK[e[2]], L = Math.hypot(b.x - a.x, b.y - a.y), th = s * 0.24;
        ctx.save();
        ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        ctx.fillStyle = 'rgba(110, 70, 20, 0.25)'; roundRect(ctx, -th / 2, -th * 0.2, L + th, th, th * 0.4); ctx.fill();
        roundRect(ctx, -th / 2, -th / 2, L + th, th, th * 0.4); ctx.fillStyle = c.main; ctx.fill();
        ctx.fillStyle = art.lin(ctx, 0, -th / 2, 0, th / 2, ['rgba(255, 255, 255, 0.5)', 'rgba(255, 255, 255, 0)', 'rgba(60, 30, 0, 0.22)']); ctx.fill();
        ctx.strokeStyle = c.edge; ctx.lineWidth = Math.max(1.5, th * 0.13); ctx.stroke();
        ctx.restore();
      });
      P.forEach(function (p) { art.disc(ctx, p.x, p.y, s * 0.075, '#5a3012'); art.disc(ctx, p.x - s * 0.015, p.y - s * 0.015, s * 0.045, '#ffe2a0'); });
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
      return levels.hintText({ phase: state.phase, result: state.result && state.result.kind, comparing: state.compareAt >= 0, rearrange: state.allowRearrange });
    }

    function draw() {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      drawBackground();
      if (state.title) {
        drawTitle();
        return;
      }
      drawFill();
      drawSticks();
      drawPegs();
      drawResultMarks();
      drawCompareMarks();
      drawDemo();
      drawButtons();
      drawRoundMarks();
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
        predictButtons: predictButtons,
        nextButton: nextButton,
        titleButton: titleButton,
        canBuild: canBuild,
        nextReady: nextReady,
        compareButton: compareButton,
        compareReady: compareReady,
        rearrangeButton: rearrangeButton,
        canRearrange: canRearrange,
        rearrangeVisible: rearrangeVisible,
        tryBox: tryBox,
        triesVisible: triesVisible,
        reachable: reachable,
        tryRadius: tryRadius,
        knobR: knobR,
        thick: thick,
        hintLines: hintLines,
        run: run,
      },
    };
  }

  Euclid.games = Euclid.games || {};
  Euclid.games.triangle = { create: create };
})(typeof self !== 'undefined' ? self : this);
