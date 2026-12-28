// 「宝石の神殿」— 神殿の床の、金のくいのまわりを、正多角形の宝石でぴったりうめる。
// 石だたみではなく宝石にしたのは、子どもが喜びそうだから。
// ファイル名と ?game=tile、コメントの「石」「広場」は、そのまま使う（石 = 宝石、広場 = 神殿の床）。
//
// 学びの芯（画面には出さない）: 1点のまわりは360度。集まる角の和がちょうど360度のときだけ、ぴったりうまる。
// くいのまわりがうまっても、その並べ方のまま床ぜんぶに続くとは限らない。
//
// 石の置き方（どの面も同じ）: 盆の石を指で引っぱって、広場へ運んで放す（タップでは置かれない）。
//   広場のどこで放しても、次の場所へ行く。盆の上で放すと、盆へもどる。石は辺どうしをくっつけて順に並ぶ。
//   置くと角の和が360度をこえる石は、はじめの石にかさなるのが見えて、盆へ帰る。「もどす」で1まいずつ外せる
//
// 遊びの流れ（面1。「すきまにはまる石はどれ？」）:
//   1. くいのまわりに石が置いてあり、すきまが1つある。盆に石が3しゅるいある。問題は6つで、遊ぶたびにちがう
//   2. すきまをぴったりうめる石をえらんで運ぶ（はじめは1まいでうまる問題、あとは2しゅるいの石を合わせる問題）。
//      星は、かさなり・もどす・こたえが一度もなく、うめたときにつく（置いて直せば当たる遊びにしない）。
//      はまらない石は、かさなるか、すきまを残す。「もどす」でやり直せる。どの問題もうめられる
//   「こたえ」ボタン: うめ方を1つ見せる
//
// 遊びの流れ（面2。「もようさがし」。D27）:
//   1. くいのまわりは空。盆に、正三角形・正方形・正六角形・正十二角形がある。好きな組み合わせ・順番で並べる
//   2. ぴったりうまると、「どのかども この並べ方でしきつめられるか」をゲームが判定する
//        できる並べ方（10）… 画面が引いて、同じ並べ方のまま石が外へ広がる（もようが浮かび上がる）
//        できない並べ方（4）… 石がふるえて「この ならべかたの ままでは しきつめられない」と出る
//   3. しきつめられる並べ方だけを集める。上に「みつけた もよう n / 10」と、見つけた並べ方の絵が入る10の枠。
//      できない並べ方は、数にも枠にも入れない。
//      10こ見つけると終わり。途中でやめるボタンはない（「おわる」は押しまちがえるので、なくした。
//      やめるときは、地図から入ったときに出る左上の「ちず」）
//
// 面2のつづき（「ゆかを つくろう」。state.mode === 'build'）: 10こめで「クリア！」と出て、「ゆかで あそぶ」か「おわる」をえらぶ（D40）。
//   「ゆかで あそぶ」なら、もようが外がわから消えて、
//   くいのまわりの宝石だけが残る。そこへ、好きな宝石を、好きな辺にくっつけていく。中身は js/tile-floor.js、計算は js/tile-floor-levels.js
//
// 1しゅるいの石を順にはめる面は、はじめにあったが、なくした（D27）。
// 角の数字は出さない。盆の石には、形の名前（正三角形 など）を添える。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - うまるかは角の和の整数で決める（tile-levels.js）。石を寄せたり、すきまを閉じたりしない
//   - 石は、運ぶ途中も置いたあとも、形と辺の長さを変えない（盆の絵だけは小さい。盆から出るあいだに本当の大きさになる）
//   - 石を置く場所は、子どもが決めない（次の場所は1つに決まっている）。吸いつく先は、うまるかどうかに関係なく同じ決まりで出す
//   - 面1では、石を放す前に、はまるかどうかが見えないようにする: 次の場所の点線も吸いつきも出さず、
//     持っている石は盆の絵の向きのまま。放すと、回りながら次の場所へ入る（持ち上げて見くらべてから放せば当たる、にしない）
//   - かさなる石は置けない。かさなった所を赤く見せてから、盆へ帰す（「だいたいうまった」にしない）
//   - 面1では「床ぜんぶがしけた」とは言わない。くいのまわりがうまっても、同じ並べ方で床ぜんぶに続くとは限らない（面2のできない4つ）。
//     床が広がる絵は、テストで確かめた並び（tile-levels.js の TILINGS）だけ出す。くいのまわりと同じ並び（順番も同じ）が
//     どのかどにも出る並び。子どもが置いた石と床が重なることも、テストで確かめてある
//   - 面2の「できない」は、かならず「この ならべかたの ままでは」と言う。同じ石でも順番を変えるとできることがあり
//     （3・3・6・6 はできず、3・6・3・6 はできる）、ちがう並びのかどをまぜた床もある。「この石ではしきつめられない」とは言わない。
//     できないわけは見せない（三角形のまわりのかどを順にうめて見せていたが、わかりにくいのでやめた。D27）
//   - 運び方のおてほんの手は、面1では特定の石を指さない（盆の石を順にかえる。答えを教えたり、まちがいへさそったりしない）
//   - 面2の盆は 3・4・6・12 角形だけ（八角や五角をまぜると、15度や9度のすきまができて「うまった」に見える）
//   - 石を出す向きは組ごとに変える（いつも同じ向きの同じ絵にしない）
//   - 宝石の絵の決まり（カット面・外の形・色）と、床や飾りの決まりは、js/tile-art.js の冒頭にある
//
// 石の座標は、くいを原点、辺の長さを 1 とする。画面への変換は view だけが行う。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const geo = Euclid.geo;
  const levels = Euclid.tileLevels;
  const art = Euclid.scenery;
  const pics = Euclid.tileArt;

  const TAU = Math.PI * 2;
  const RAD = Math.PI / 180;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const TEXT = '#fff3d0'; // 神殿の床（暗い色）の上の、点線の色
  const FLY = 0.38; // 石がくいのまわりの置き場所へ動く時間（秒。近くで放すと、もっと短い）
  const OVER_HOLD = 0.95; // かさなった石を見せておく時間
  const OVER_BACK = 0.3; // かさなった石が盆へ帰る時間
  const REMOVE = 0.2; // 石を外す時間
  const RESULT_SHOW = 1.1; // 結果を見せてから、次へのボタンが出るまで
  const CLEAR_READY = 0.95; // 「クリア！」が出はじめてから、2つのボタンが出そろって、押せるようになるまで（drawNext の動きに合わせる）
  const AUTO_GAP = 0.3; // 「こたえ」で、石を自動で置くあいだの間
  const ZOOM = 0.9; // 面2: 画面が引く時間
  const SPREAD = 2.6; // 面2: 石が広がりきるまでの時間
  const SPREAD_AGAIN = 1.2; // 面2: もう見つけた並べ方のとき
  const SHAKE = 0.7; // 面2: しきつめられない並べ方で、石がふるえる時間
  const DEMO = 1.9; // おてほんの手が1回動く時間
  const MELT = 1.3; // 10こめのあと、もようが外がわから消えきるまでの時間
  const SPREAD_VIEW = 6.5; // 面2: 広がるとき、くいからこの長さまでが見える大きさに、画面が引く（辺の長さ 1）
  // スマホの横向きの置き方。left は左わき（面1はボタン、面2は見つけたもようの枠）、pick・free は右わき（宝石箱）の幅。
  // pillars は、床の両はしの柱のぶん。foot は、床の下のふち
  const SIDE = { left: 112, pick: 116, free: 184, build: 176, pillars: 80, foot: 12, top: 82, r: 32 };
  const IDLE_BEFORE_DEMO = 5; // 何もしない時間がこれだけ続くと、おてほんの手を出す（秒）

  // 前の回に出した、面1の問題（同じ問題を続けて出さない。地図へもどって入り直しても覚えている）
  let lastPick = [];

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
    ctx.roundRect(x, y, w, h, r);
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
    const view = { w: 1, h: 1, dpr: 1, scale: 1, cx: 0, cy: 0, left: 0, right: 0, top: 0, band: 0, trayH: 0, boardR: 1 };
    const state = { title: true, titleAt: 0 };
    let now = 0;
    let activePointer = null;
    let rafId = 0;
    let everPlaced = false; // 石の置き方を、この子がもう知っているか
    const run = Euclid.starRun.create('tile'); // 通しの星（面1の問題に1つ）
    const build = Euclid.tileFloor.create({
      ctx: ctx, view: view, random: random, run: run, slots: traySlots, onFloor: onFloor, sideways: sideways, undoButton: undoButton, hand: drawHand, done: showTitle,
    });
    const ways = levels.freeWays(levels.DEFS[1].tray).filter(function (w) { return w.floor; }); // 面2: 集める並べ方（しきつめられるものだけ）

    // ---- 面と組 ----

    function startFace(fi) {
      state.title = false;
      state.face = fi;
      state.faceAt = now; // 面が始まった時刻（「いま何面か」のふだを出す）
      state.mode = levels.DEFS[fi].mode; // 'pick'（すきまにはまる石をえらぶ）/ 'free'（好きに並べる）
      state.rounds = levels.build(levels.DEFS[fi], random, lastPick);
      if (state.mode === 'pick') lastPick = state.rounds.map(levels.roundKey);
      state.found = {}; // 面2: 見つけた並べ方（並びの文字 → true）
      state.stars = state.rounds.map(function () { return null; });
      startRound(0);
    }

    // 面2のつづき「ゆかを つくろう」へ。くいのまわりの並べ方 seq と、その向き（度）を引きつぐ
    function startBuild(seq, turn) {
      const from = view.scale;
      state.title = false;
      state.face = levels.DEFS.length - 1;
      state.mode = 'build';
      state.round = { start: [], tray: Euclid.tileFloorLevels.TRAY, solutions: [], turn: turn };
      state.added = [];
      state.anim = state.fl = state.result = state.drag = null;
      state.queue = [];
      state.meltAt = -1;
      state.demo = false;
      build.enter(seq, turn * RAD, now, from);
      layout();
    }

    function startRound(i) {
      state.roundIndex = i;
      state.round = state.rounds[i];
      state.added = []; // 子どもが足した石（角の数）。くいのまわりに、はじめの石のあとへ順に並ぶ
      state.fl = null; // 面2: 判定している並べ方。{ key, yes, isNew, cells（広がる石） }。ぴったりうまったときに作る
      state.judging = false; // 面2: しきつめられるかを、確かめて見せている最中か
      state.meltAt = -1; // 10こめのあと、もようが消えはじめた時刻
      state.spreadAt = -1; // 面2: 広がり（またはふるえ）はじめる時刻
      state.clean = true; // 面1: かさなり・もどす・こたえが、まだ一度もないか
      // 面2は、並べるたびに石の向きを変える
      if (state.mode === 'free') state.round.turn = Math.floor(random() * 24) * 15;
      state.enterAt = now;
      state.anim = null; // 飛んでいる石: { type: 'add' | 'over' | 'remove', n, at, from }
      state.result = null;
      state.queue = []; // 「こたえ」で自動で行う手
      state.queueAt = 0;
      state.revealed = false;
      state.drag = null;
      state.tap = null;
      state.demoN = null;
      state.demoUntil = -1; // 盆をタップしただけのとき、運び方のおてほんを出しておく時刻
      state.quietSince = !everPlaced ? now + 1.2 - IDLE_BEFORE_DEMO : now;
      layout();
    }

    function tiles() { return state.round.start.concat(state.added); }
    function sum() { return levels.total(tiles()); }
    function busy() { return !!state.anim || state.queue.length > 0; }
    function canPlace() { return !state.result && !state.judging && !busy(); }
    function canUndo() { return canPlace() && state.added.length > 0; }
    // 「こたえ」は面1だけ
    function canReveal() { return state.mode === 'pick' && !state.result && !state.revealed; }
    function foundCount() { return Object.keys(state.found).length; }
    function nextReady() { return !!state.result && state.meltAt < 0 && now - state.result.at > RESULT_SHOW; }

    // i ばんめの石が始まる向き（ラジアン）。はじめの石の向きは組ごとに決まっている
    function startAngle(i) {
      const t = tiles();
      let a = state.round.turn;
      for (let k = 0; k < i; k++) a += levels.angle(t[k]);
      return a * RAD;
    }

    // ---- 置き場所 ----

    // スマホの横向き。高さが足りないので、宝石箱・ボタン・もようの枠を、下と上ではなく左右のわきに置き、床を高くする
    function sideways() { return !state.title && view.w > view.h && view.h < 500 && view.w >= 480; }

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      if (sideways()) {
        view.left = SIDE.left;
        view.right = SIDE[state.mode];
        view.top = SIDE.top;
        view.band = SIDE.foot;
        view.trayH = 0;
      } else {
        view.left = view.right = 0;
        view.top = 78;
        if (state.mode === 'free') {
          const g = gallery();
          view.top = g[g.length - 1].y + g[0].size / 2 + 6;
        }
        view.band = geo.clamp(view.h * 0.16, 100, 150);
        view.trayH = geo.clamp(view.h * 0.12, 84, 118);
      }
      if (!state.round) return;
      zoom();
    }

    // 面2: 見つけた並べ方の絵が入る枠の場所（ways と同じ順）
    function gallery() {
      if (sideways()) { // 左わきに、2列で5段
        const pitch = Math.min(52, (view.h - SIDE.top - SIDE.foot - 14) / 5), mid = (SIDE.top + view.h - SIDE.foot) / 2;
        return ways.map(function (w, i) {
          return { x: SIDE.left / 2 - 1 + (i % 2 ? 25 : -25), y: mid + (Math.floor(i / 2) - 2) * pitch, size: Math.min(45, pitch - 5) };
        });
      }
      // 横長なら1段、縦長なら2段にして大きく出す
      const per = view.w > view.h ? ways.length : Math.ceil(ways.length / 2);
      const size = Math.min(view.w > view.h ? 52 : 76, (view.w - 30) / per - 5);
      return ways.map(function (w, i) {
        const row = Math.floor(i / per);
        return { x: view.w / 2 + ((i % per) - (per - 1) / 2) * (size + 5), y: 80 + size / 2 + row * (size + 5), size: size };
      });
    }

    // 石の大きさ（1辺の長さのピクセル）を決める。面2は、しきつめられる並べ方のとき、広がりが見えるところまで画面が引く
    function zoom() {
      // くいから、いちばん遠くまで出る石の長さ（石はどの向きにも出るので、円で場所をとる）
      if (state.mode === 'build') { // 引きは build が決める（もようの大きさから、だんだん近づく）
        view.cx = (view.left + view.w - view.right) / 2;
        view.cy = view.top + boardH() / 2;
        view.scale = build.scale(scaleFor(build.NEAR), now);
        return;
      }
      let far = 1;
      state.round.start.concat(state.round.tray).forEach(function (n) { far = Math.max(far, levels.reach(n)); });
      if (state.fl && state.fl.cells) far += (SPREAD_VIEW - far) * easeInOut((now - state.spreadAt) / ZOOM);
      view.boardR = far + 0.3;
      view.scale = scaleFor(view.boardR);
      view.cx = (view.left + view.w - view.right) / 2;
      view.cy = view.top + boardH() / 2;
    }

    // 石を置く場所の高さ
    function boardH() { return view.h - view.top - view.band - view.trayH - 8; }

    // くいから boardR までが、石を置く場所におさまる大きさ（1辺の長さのピクセル）
    function scaleFor(boardR) {
      return Math.max(1, Math.min((view.w - view.left - view.right - (sideways() ? SIDE.pillars : 24)) / (2 * boardR), boardH() / (2 * boardR), 120)); // ごく小さい画面でも、負にしない
    }

    // 面2: 画面が引き終わったとき、床のかどまで石が届く広さ（下のはしは、石を置く場所より 8 だけ下）
    function floorFar() { return levels.floorFar((view.w - view.left - view.right) / 2, boardH() / 2 + 8, scaleFor(SPREAD_VIEW + 0.3)); }

    function toScreen(p) { return { x: view.cx + p.x * view.scale, y: view.cy + p.y * view.scale }; }

    // 盆の石の場所（画面）
    function traySlots() {
      const tray = state.round.tray;
      if (sideways()) { // 右わきに、3つなら縦1列、4つなら2列で2段（下に「もどす」が入る）
        const x = view.w - view.right / 2 + 2, y0 = view.top + 10;
        if (tray.length < 4) {
          const high = view.h - SIDE.foot - y0 - 6, z = Math.min(84, high / tray.length - 9);
          return tray.map(function (n, i) { return { n: n, x: x, y: y0 + high / 2 + (i - (tray.length - 1) / 2) * (z + 9), size: z, r: z * 0.29 }; });
        }
        if (tray.length > 4) { // 6つなら、2列で3段（「もどす」は左わき）
          const high = view.h - SIDE.foot - y0 - 8, z = Math.min(74, high / 3 - 9);
          return tray.map(function (n, i) { return { n: n, x: x + (i % 2 ? 0.5 : -0.5) * (z + 8), y: y0 + high / 2 + (Math.floor(i / 2) - 1) * (z + 9), size: z, r: z * 0.29 }; });
        }
        const z = Math.min(74, (undoButton().y - SIDE.r - 8 - y0 - 15) / 2);
        return tray.map(function (n, i) { return { n: n, x: x + (i % 2 ? 0.5 : -0.5) * (z + 8), y: y0 + 8 + z + (i > 1 ? 0.5 : -0.5) * (z + 9), size: z, r: z * 0.29 }; });
      }
      const size = Math.min(view.trayH - 10, (view.w - 24) / tray.length - 10, 108);
      const pitch = size + Math.min(26, (view.w - 24 - size * tray.length) / Math.max(1, tray.length));
      const y = view.h - view.band - view.trayH / 2;
      return tray.map(function (n, i) {
        return { n: n, x: view.w / 2 + (i - (tray.length - 1) / 2) * pitch, y: y, size: size, r: size * 0.29 };
      });
    }

    // 下の2つのボタンの場所（左が「もどす」、右が「こたえ」）。スマホの横向きでは、面1は左わきの上下、面2は宝石箱の下に1つ
    function sideButton(side) {
      if (sideways()) {
        if (state.mode === 'build') return { x: view.left / 2 - 2, y: view.h - SIDE.foot - 42, r: SIDE.r };
        if (state.mode === 'free') return { x: view.w - view.right / 2, y: view.h - SIDE.foot - 42, r: SIDE.r };
        return { x: view.left / 2 - 2, y: view.top + (view.h - SIDE.foot - view.top) * (side < 0 ? 0.28 : 0.74), r: SIDE.r };
      }
      const r = geo.clamp(view.band * 0.3, 32, 46);
      return { x: view.w / 2 + side * Math.min(view.w * 0.22, r * 3.4), y: view.h - view.band / 2 - 8, r: r * 0.86 };
    }

    function undoButton() { return sideButton(-1); }

    function revealButton() { return sideButton(1); }

    function nextButton() {
      if (sideways()) { const b = sideButton(1); return { x: b.x, y: b.y, r: 36 }; }
      return { x: view.w / 2, y: view.h - view.band / 2 - 4, r: geo.clamp(view.band * 0.3, 32, 46) };
    }

    // 10こめを見つけたあとの「クリア！」の帯と、2つのボタン（play: ゆかで あそぶ、out: おわる）。
    // スマホの横向きでは、わきにボタンを置く所が無いので、帯の中に入れる
    function clearPlan() {
      const x = view.left, w = view.w - view.left - view.right, high = view.h - view.top - view.band - view.trayH, mid = view.top + high / 2, cx = x + w / 2;
      const pair = function (y, bw, bh) { return { play: { x: cx - bw / 2 - 8, y: y, w: bw, h: bh }, out: { x: cx + bw / 2 + 8, y: y, w: bw, h: bh } }; };
      const F = Math.min(w * 0.13, high * 0.24, 104);
      if (sideways()) { const b = pair(mid + F * 1.35, Math.min(170, w * 0.36), 48); return { x: x, w: w, y: mid - F * 1.45, h: F * 3.4, cy: mid - F * 0.45, F: F, play: b.play, out: b.out }; }
      const b = pair(view.h - view.band / 2 - 4, Math.min(210, view.w * 0.44), geo.clamp(view.band * 0.42, 46, 58));
      return { x: x, w: w, y: mid - F * 1.05, h: F * 2.1, cy: mid, F: F, play: b.play, out: b.out };
    }

    // 見えていないボタンを、連打で押してしまわないように、出そろうまで押せない
    function clearReady() { return nextReady() && now - state.result.at > RESULT_SHOW + CLEAR_READY; }

    function inWide(sp, b) { return Math.abs(sp.x - b.x) <= b.w / 2 + 6 && Math.abs(sp.y - b.y) <= b.h / 2 + 8; }

    function titleButton() {
      return { x: view.w / 2, y: view.h * 0.72, r: geo.clamp(view.h * 0.062, 36, 54) };
    }

    // ---- 遊びの手 ----

    function touched() { state.quietSince = now; }

    function slotCenter(n) {
      const s = traySlots().filter(function (x) { return x.n === n; })[0];
      return { x: s.x, y: s.y };
    }

    // 盆のいちばん上（これより上が広場。石を放すと置かれる）
    function trayTop() { return view.h - view.band - view.trayH; }

    // 指が、宝石箱の外（広場）にあるか。ここで石を放すと置かれる
    function onFloor(p) { return sideways() ? p.x < view.w - view.right : p.y < trayTop(); }

    // 石 n が次に置かれる場所の、まんなか（画面）
    function nextSlot(n) { return toScreen(levels.center(n, startAngle(tiles().length), 1)); }

    // 引っぱっている石の、いまの場所と大きさ。次の場所の近くまで来たら、そこへ吸いつく
    function dragPose(d) {
      const slot = nextSlot(d.n);
      const k0 = iconRatio(d.n);
      // 面1では吸いつかない（放す前に、はまるかどうかを見せない）
      const snapped = state.mode !== 'pick' && d.moved && onFloor(d.pos) && geo.dist(d.pos, slot) < Math.max(view.scale * 0.7, 44);
      if (snapped) return { c: slot, k: 1, snapped: true };
      return { c: d.pos, k: k0 + (1 - k0) * geo.clamp(geo.dist(d.pos, d.start) / 70, 0, 1), snapped: false };
    }

    // 石 n を、くいのまわりの次の場所へ置こうとする。from は動きはじめる場所（画面）、k0 はそのときの大きさの比。なければ盆から
    function place(n, from, k0, turn) {
      if (!canPlaceNow()) return false;
      const kind = levels.addKind(sum(), n);
      const f = from || slotCenter(n);
      const dur = FLY * geo.clamp(geo.dist(f, nextSlot(n)) / (view.scale * 2.5), 0.3, 1);
      state.anim = { type: kind === 'over' ? 'over' : 'add', n: n, at: now, from: f, k0: k0 || iconRatio(n), dur: turn ? Math.max(dur, FLY * 0.7) : dur, turn: !!turn, closes: kind === 'close' };
      if (kind !== 'over') state.added.push(n);
      everPlaced = true;
      return true;
    }

    // 自動の手（こたえ）の最中は、子どもの手ではなく、自動の手だけが石を置ける
    function canPlaceNow() { return !state.result && !state.judging && !state.anim; }

    function undo() {
      if (!state.added.length || state.anim) return;
      const i = tiles().length - 1;
      const n = state.added[state.added.length - 1];
      state.anim = { type: 'remove', n: n, at: now, a: startAngle(i) };
      state.clean = false;
      state.added.pop();
    }

    // 面1: ぴったりうまった。かさなり・もどす・こたえが一度もなければ星
    function finish() {
      state.stars[state.roundIndex] = state.clean;
      run.set(state.face, state.roundIndex, state.clean);
      state.result = { closed: true, at: now, correct: state.clean };
      state.queue = [];
      state.drag = null;
    }

    // 飛んでいる石が着いたあとの始末
    function animDone() {
      const a = state.anim;
      state.anim = null;
      if (a.type === 'add') {
        if (a.closes) {
          if (state.mode === 'free') judge();
          else finish();
        }
        return;
      }
      if (a.type === 'over') state.clean = false;
    }

    // 面2: ぴったりうまった並べ方を、どのかども同じ並べ方でしきつめられるか、確かめて見せる
    function judge() {
      const seq = tiles();
      const key = levels.canon(seq);
      const yes = levels.canFloor(seq);
      state.fl = { key: key, yes: yes, isNew: !state.found[key], cells: yes ? levels.floorCells(seq, state.round.turn * RAD, floorFar()).cells : null };
      state.judging = true;
      state.spreadAt = now + 0.45;
    }

    function judged() {
      const fl = state.fl;
      if (fl.yes) state.found[fl.key] = true; // できない並べ方は集めない
      state.result = { closed: fl.yes, at: now, isNew: fl.isNew, all: fl.yes && foundCount() === ways.length, other: !fl.isNew && otherOrder(fl.key) };
      if (state.result.all && options.onClear) options.onClear(run.perfect()); // 面2が、さいごの面
    }

    // 同じ石で、順番だけちがうもようが、まだ見つかっていないか（「じゅんばんを かえると？」と声をかける）
    function otherOrder(key) {
      const bag = levels.keyOf(key.split('.').map(Number));
      return ways.some(function (w) { return !state.found[w.key] && levels.keyOf(w.seq) === bag; });
    }

    // 「こたえ」: うめ方を1つ見せる
    function reveal() {
      if (!canReveal() || state.anim) return;
      state.revealed = true;
      state.clean = false;
      const q = [];
      // いま置いてある石から続けられるうめ方があれば、それを使う
      let pick = null;
      state.round.solutions.forEach(function (s) {
        if (pick) return;
        const rest = s.slice();
        if (state.added.every(function (n) { const k = rest.indexOf(n); if (k < 0) return false; rest.splice(k, 1); return true; })) pick = rest;
      });
      if (!pick) {
        q.push({ type: 'clear' });
        pick = state.round.solutions[0];
      }
      pick.forEach(function (n) { q.push({ type: 'add', n: n }); });
      state.queue = q;
      state.queueAt = now + 0.2;
    }

    function goNext() {
      if (state.mode === 'free' && !state.result.all) {
        startRound(0); // ぜんぶ見つけるまで、また並べる
        return;
      }
      if (state.roundIndex + 1 < state.rounds.length) {
        startRound(state.roundIndex + 1);
        return;
      }
      startFace(state.face + 1);
    }

    function showTitle() {
      state.title = true;
      state.titleAt = now;
    }

    function animLength(a) {
      return a.type === 'add' ? a.dur : a.type === 'over' ? a.dur + OVER_HOLD + OVER_BACK : REMOVE;
    }

    function spreadTime() { return state.fl.isNew ? SPREAD : SPREAD_AGAIN; }

    function tick() {
      if (state.title) return;
      if (state.mode === 'build') { build.tick(now); return; }
      if (state.meltAt >= 0) {
        if (now - state.meltAt > MELT) { build.keep(canvas); startBuild(tiles(), state.round.turn); }
        return;
      }
      if (state.anim && now - state.anim.at >= animLength(state.anim)) animDone();
      if (state.queue.length && !state.anim && !state.result && now >= state.queueAt) {
        const step = state.queue.shift();
        if (step.type === 'clear') state.added = [];
        else place(step.n);
        state.queueAt = now + AUTO_GAP + (step.type === 'clear' ? 0.25 : 0);
      }
      if (state.judging && !state.result) {
        zoom();
        const t = now - state.spreadAt;
        const len = state.fl.yes ? ZOOM * 0.5 + spreadTime() + 0.5 : SHAKE + 0.1;
        if (t >= len) judged();
      }
      // 石の運び方をまだ知らないうちと、盆をタップしただけのときは、盆から広場へ運ぶ手を出す
      state.demo = canPlace() && !(state.drag && state.drag.moved) && ((!everPlaced && now - state.quietSince > IDLE_BEFORE_DEMO) || now < state.demoUntil);
    }

    // ---- 入力（Pointer Events だけ。指もマウスも同じ道を通る） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function slotAt(sp) {
      const hit = traySlots().filter(function (s) {
        return Math.abs(sp.x - s.x) <= s.size / 2 + 6 && Math.abs(sp.y - s.y) <= s.size / 2 + 6;
      });
      return hit.length ? hit[0] : null;
    }

    function abandon() {
      if (state.mode === 'build') build.cancel();
      state.drag = null;
      state.tap = null;
      activePointer = null;
    }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (activePointer !== null) {
        // 宝石を運んでいる途中に、ほかの指や手のひらが触れても、運びつづける（「ゆかを つくろう」で持っている宝石は build が覚えている）
        if ((state.mode === 'build' ? build.state.drag : state.drag) && !e.isPrimary) return;
        abandon();
      }
      e.preventDefault();
      activePointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成イベントでは失敗してよい */ }
      const sp = eventPoint(e);
      touched();
      state.tap = { start: sp };
      if (state.title) return;
      if (state.mode === 'build') { build.down(sp, now); return; }
      const slot = slotAt(sp);
      // 盆の石をつかむ（広場へ運んで放すと置かれる）
      if (slot && canPlace()) state.drag = { n: slot.n, start: sp, pos: sp, moved: false };
    }

    function onMove(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      touched();
      if (state.mode === 'build' && !state.title) { build.move(eventPoint(e), now); return; }
      if (!state.drag) return;
      const sp = eventPoint(e);
      state.drag.pos = sp;
      if (geo.dist(sp, state.drag.start) > 10) state.drag.moved = true;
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
      if (state.mode === 'build' && !state.title) { build.up(sp, now); return; }
      if (drag) {
        drag.pos = sp;
        if (!drag.moved) {
          // タップしただけでは置かれない。運び方のおてほんを出す
          state.demoUntil = now + 3.2;
          state.demoAt = now;
          state.demoN = drag.n; // おてほんは、タップした石で見せる
        } else if (canPlace() && onFloor(sp)) {
          const pose = dragPose(drag);
          place(drag.n, pose.c, pose.k, state.mode === 'pick');
        }
        return;
      }
      if (tap && geo.dist(tap.start, sp) <= 14) handleTap(sp);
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

    function hit(sp, b, pad) { return geo.dist(sp, b) <= b.r + (pad || 12); }

    // はじめるボタン。動作確認用（?face=2 で面2、?face=3 で「ゆかを つくろう」）でなければ、面1から
    function begin() {
      if (options.face === 3) startBuild(ways[Math.floor(random() * ways.length)].seq, Math.floor(random() * 24) * 15);
      else startFace(options.face === 2 ? 1 : 0);
    }

    function handleTap(sp) {
      if (state.title) {
        // どこをタップしても始まる（ボタンを外しても困らないように）
        if (now - state.titleAt > 0.4) { run.begin(); begin(); }
        return;
      }
      if (state.result) {
        if (state.result.all) { // もう攻略した。つづきで遊ぶか、終わるかをえらぶ（D40）
          if (!clearReady()) return;
          if (inWide(sp, clearPlan().play)) state.meltAt = now; // もようが消えたら、つづきへ（tick）
          else if (inWide(sp, clearPlan().out)) showTitle();
        } else if (nextReady() && hit(sp, nextButton(), 14)) goNext();
        return;
      }
      if (canUndo() && hit(sp, undoButton())) {
        undo();
        return;
      }
      if (canReveal() && !state.anim && hit(sp, revealButton())) reveal();
    }

    // ---- 描画 ----

    // 動かない絵（広間・題名の広間・両わきの柱）は、1度だけ描いてためておく
    const sheets = {};
    function sheet(name, key, make) {
      if (!sheets[name] || sheets[name].key !== key) sheets[name] = { key: key, img: make() };
      return sheets[name].img;
    }

    // 広間の割りつけ。床の下のはしは、石を放すと置かれる境目（trayTop）
    function hallView() {
      const slots = traySlots(), last = slots[slots.length - 1];
      const half = Math.max(last.x + last.size / 2 - view.w / 2, undoButton().r + view.w / 2 - undoButton().x);
      return { w: view.w, h: view.h, left: view.left, right: view.right, top: view.top, step: Math.max(view.top + 1, trayTop()), foot: view.h - view.band + 2, half: half };
    }

    function drawBackground() {
      const V = hallView();
      art.stamp(ctx, sheet('back', [V.w, V.h, V.left, V.right, V.top, V.half, view.dpr].join(), function () { return art.sheet(V.w, V.h, view.dpr, function (c) { pics.hall(c, V, view.dpr); }); }), 0, 0, view.dpr);
    }

    // 両わきのたいまつの火。もようが広がるときは、宝石の上へ、柱をかさねる
    function drawSides() {
      const V = hallView();
      [-1, 1].forEach(function (d) {
        if (state.mode === 'build' || (state.fl && state.fl.cells)) {
          const p = sheet('pillar' + d, [V.w, V.h, V.left, V.right, V.top, view.dpr].join(), function () { return pics.pillarSheet(V, d, view.dpr); });
          art.stamp(ctx, p.img, p.x, p.y, view.dpr);
        }
        const f = pics.sidePillar(V, d).fire;
        pics.torchFire(ctx, f.x, f.y, f.s, now, d);
      });
    }

    // 石を1まい描く。pts は画面の頂点
    function drawStone(pts, n, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      pics.drawGem(ctx, pts, n, now);
      ctx.restore();
    }

    // くいのまわりに置いた石の頂点（画面）
    function stonePoints(n, a) {
      return levels.polygon(n, a, 1).map(toScreen);
    }

    // 飛んでいる石の頂点: まんなかが from から置き場所へ動き、大きさが盆の絵から本当の大きさになる。形と向きは変えない
    // turn が true なら、盆の絵の向き（底の辺が水平）から始めて、動くあいだに置く向きまで回る（面1で、指で運んだ石）
    function flyingPoints(n, a, from, t, k0, turn) {
      const pts = stonePoints(n, a);
      const c = toScreen(levels.center(n, a, 1));
      const e = easeInOut(t);
      const k = k0 + (1 - k0) * e;
      const cx = from.x + (c.x - from.x) * e;
      const cy = from.y + (c.y - from.y) * e;
      let rot = 0;
      if (turn) {
        // 置く向き（まんなかから見た、くいの頂点の向き）と、盆の絵の向きの差。正 n 角形は 360/n 度回すと重なるので、近いほうへ回る
        const step = TAU / n;
        const placed = Math.atan2(pts[0].y - c.y, pts[0].x - c.x);
        let d = (placed - (Math.PI / 2 + Math.PI / n)) % step;
        if (d > step / 2) d -= step;
        if (d < -step / 2) d += step;
        rot = -d * (1 - e);
      }
      const cs = Math.cos(rot), sn = Math.sin(rot);
      return pts.map(function (p) {
        const x = (p.x - c.x) * k, y = (p.y - c.y) * k;
        return { x: cx + x * cs - y * sn, y: cy + x * sn + y * cs };
      });
    }

    // 盆の絵の大きさと、本当の大きさの比
    function iconRatio(n) {
      const slot = traySlots()[0];
      const R = (view.scale * 0.5) / Math.sin(Math.PI / n);
      return Math.min(1, slot.r / R);
    }

    function wedge(a0, a1, r) {
      ctx.beginPath();
      ctx.moveTo(view.cx, view.cy);
      ctx.arc(view.cx, view.cy, r, a0, a1);
      ctx.closePath();
    }

    // 面2: 同じ並べ方のまま、近い石から順に広がる
    // 出終わった宝石は、別の canvas（floor）に1度だけ描いてためておく（数百の宝石を毎コマ描き直すと重い）。
    // 画面が引き終わる前と、画面の大きさが変わったときは、ためた絵を捨てて描き直す
    const floor = { canvas: document.createElement('canvas'), fl: null, key: '', count: 0, gems: {} };

    // 広がるとちゅうの宝石は、形と向きごとに1まい描いておいて写す（数百の宝石を毎コマ描き直すと重い）。
    // 出終わったら、floor に、頂点どおりに描く
    function gemStamp(cell, c) {
      const step = TAU / cell.n, a = Math.atan2(cell.pts[0].y - cell.c.y, cell.pts[0].x - cell.c.x);
      const key = cell.n + ':' + (Math.round((((a % step) + step) % step) / RAD) % (360 / cell.n));
      if (!floor.gems[key]) {
        const k = view.scale, R = levels.circumR(cell.n) * k + 3;
        const pts = cell.pts.map(function (p) { return { x: R + (p.x - cell.c.x) * k, y: R + (p.y - cell.c.y) * k }; });
        floor.gems[key] = { k: k, R: R, img: art.sheet(R * 2, R * 2, view.dpr, function (g) { pics.drawGem(g, pts, cell.n, now, 'still'); }) };
      }
      const g = floor.gems[key], z = view.scale / g.k, w = (g.img.width / view.dpr) * z;
      ctx.drawImage(g.img, c.x - g.R * z, c.y - g.R * z, w, w);
    }

    function drawSpread() {
      const fl = state.fl;
      if (!fl || !fl.cells) return;
      const t = now - state.spreadAt - ZOOM * 0.5;
      if (t <= 0) return;
      const far = Math.hypot(view.w, view.h) / 2 / view.scale + 2;
      const rim = state.meltAt < 0 ? far : far * (1 - (now - state.meltAt) / MELT); // これより外がわの宝石は、もう消えた
      const keep = now - state.spreadAt > ZOOM;
      const key = [keep, view.w, view.h, view.dpr, view.scale, view.cx, view.cy].join(); // ためはじめるときは、かならず新しくする
      const fc = floor.canvas.getContext('2d');
      if (floor.fl !== fl) floor.gems = {};
      if (floor.fl !== fl || floor.key !== key) {
        floor.fl = fl;
        floor.key = key;
        floor.count = 0;
        if (keep) {
          floor.canvas.width = canvas.width; // 大きさを入れ直すと、絵も消える
          floor.canvas.height = canvas.height;
          fc.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
        }
      }
      const grown = function (cell) { return geo.clamp((t - (cell.d / far) * spreadTime()) / 0.3, 0, 1); };
      // 石は近い順。画面に入らない石と、まだ出ていない石からあとは描かない
      const shown = function (i) { return i < fl.cells.length && fl.cells[i].d <= rim && grown(fl.cells[i]) > 0; };
      ctx.save();
      ctx.beginPath();
      ctx.rect(view.left, view.top, view.w - view.left - view.right, view.h - view.top - view.band - view.trayH);
      ctx.clip();
      if (keep) {
        while (shown(floor.count) && grown(fl.cells[floor.count]) >= 1) {
          const cell = fl.cells[floor.count++];
          pics.drawGem(fc, cell.pts.map(toScreen), cell.n, now, 'still');
        }
        while (floor.count && fl.cells[floor.count - 1].d > rim) { // 消えた宝石のぶんだけ、ためた絵をけずる
          fc.save();
          fc.globalCompositeOperation = 'destination-out';
          fc.beginPath();
          fl.cells[--floor.count].pts.map(toScreen).forEach(function (p) { fc.lineTo(p.x, p.y); });
          fc.closePath();
          fc.fill();
          fc.lineWidth = 2.6;
          fc.stroke();
          fc.restore();
        }
        if (floor.count) ctx.drawImage(floor.canvas, 0, 0, canvas.width / view.dpr, canvas.height / view.dpr);
      }
      for (let i = 0; shown(i); i++) {
        const cell = fl.cells[i];
        const c = toScreen(cell.c);
        const r = levels.circumR(cell.n) * view.scale;
        if (c.x < -r || c.x > view.w + r || c.y < view.top - r || c.y > view.h + r) continue;
        if (i >= floor.count) {
          ctx.globalAlpha = grown(cell);
          gemStamp(cell, c);
        }
        // きらめきは3つに1つ（ぜんぶ光らせると、うるさくて重い）
        if (i % 3 === 0) pics.drawGlint(ctx, cell.pts.map(toScreen), cell.n, now);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    function drawStones() {
      const t = tiles();
      // 面2: しきつめられない並べ方のとき、石が横にふるえる
      const st = state.fl && !state.fl.yes ? now - state.spreadAt : -1;
      const shake = st > 0 && st < SHAKE ? Math.sin(st * 38) * 9 * (1 - st / SHAKE) : 0;
      const a = state.anim;
      const startN = state.round.start.length;
      for (let i = 0; i < t.length; i++) {
        const a0 = startAngle(i);
        const flying = a && a.type === 'add' && i === t.length - 1;
        if (flying) continue;
        const enter = i < startN ? easeOutBack((now - state.enterAt - i * 0.08) / 0.4) : 1;
        if (enter <= 0) continue;
        drawStone(stonePoints(t[i], a0).map(function (p) { return { x: p.x + shake, y: p.y }; }), t[i], Math.min(1, enter));
      }
      if (!a) return;
      const el = now - a.at;
      if (a.type === 'add') {
        const a0 = startAngle(t.length - 1);
        drawStone(flyingPoints(a.n, a0, a.from, el / a.dur, a.k0, a.turn), a.n, 1);
      } else if (a.type === 'remove') {
        const k = 1 - el / REMOVE;
        if (k > 0) drawStone(stonePoints(a.n, a.a), a.n, k * 0.8);
      } else {
        // かさなる石: 置き場所まで動き、かさなった所を赤く見せてから、盆へ帰る
        const a0 = startAngle(t.length);
        // 帰りは、放した所ではなく盆へ
        if (el > a.dur + OVER_HOLD) drawStone(flyingPoints(a.n, a0, slotCenter(a.n), 1 - (el - a.dur - OVER_HOLD) / OVER_BACK, iconRatio(a.n)), a.n, 0.62);
        else drawStone(flyingPoints(a.n, a0, a.from, el / a.dur, a.k0, a.turn), a.n, 0.62);
        if (el > a.dur && el <= a.dur + OVER_HOLD) {
          const over = sum() + levels.angle(a.n) - levels.FULL;
          const s0 = state.round.turn * RAD;
          const blink = 0.8 + 0.15 * Math.sin((el - a.dur) * 14);
          ctx.save();
          ctx.globalAlpha = blink;
          ctx.fillStyle = '#e63946';
          wedge(s0, s0 + over * RAD, Math.min(levels.reach(a.n), 1.0) * view.scale);
          ctx.fill();
          // 白いふち: どの色の宝石の上でも、かさなった所が分かるように
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
          const mid = s0 + (over * RAD) / 2;
          // ふきだしは、赤い所の先に出す（赤い所をかくさない）。上の説明の札にかかる せまい画面では、横に出す
          const by = view.cy + Math.sin(mid) * (view.scale + 36);
          if (by > view.top + 20) bubble(view.cx + Math.cos(mid) * (view.scale + 80), by, 'かさなる', '#c1121f', 1);
          else bubble(view.cx + (Math.cos(mid) < 0 ? -1 : 1) * (view.scale * 2 + 80), view.top + 26, 'かさなる', '#c1121f', 1);
        }
      }
    }

    // くい
    function drawPeg() {
      pics.drawStud(ctx, view.cx, view.cy, Math.max(5, view.scale * 0.075));
    }

    // 面1: うめるすきまを、白い点線の扇で見せておく（石を運んでいるあいだも）
    function drawGapHint() {
      if (state.mode !== 'pick' || state.result) return;
      const a = state.anim;
      const n = tiles().length - (a && a.type === 'add' ? 1 : 0);
      const a0 = startAngle(n);
      const a1 = state.round.turn * RAD + TAU;
      if (a1 - a0 < 1e-6) return;
      const k = easeOut((now - state.enterAt - 0.4) / 0.4);
      if (k <= 0) return;
      ctx.save();
      ctx.globalAlpha = k * (0.4 + 0.15 * Math.sin(now * 3));
      ctx.fillStyle = '#fff';
      wedge(a0, a1, view.scale * 1.0);
      ctx.fill();
      ctx.globalAlpha = k * 0.95;
      ctx.strokeStyle = TEXT;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      wedge(a0, a1, view.scale * 1.0);
      ctx.stroke();
      ctx.restore();
    }

    function bubble(x, y, text, color, alpha) {
      if (alpha <= 0) return;
      text = Euclid.lang.say(text);
      ctx.save();
      ctx.globalAlpha = geo.clamp(alpha, 0, 1);
      const fs = geo.clamp(view.w * 0.034, 16, 26);
      ctx.font = '800 ' + Math.round(fs) + 'px ' + FONT;
      const w = Math.max(ctx.measureText(text).width + fs * 0.9, fs * 1.6);
      x = geo.clamp(x, w / 2 + 6, view.w - w / 2 - 6);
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

    // 上の文: いま何をするか・結果
    function drawCaption() {
      let text = '';
      let tone;
      const res = state.result;
      if (state.mode === 'free') {
        if (res) {
          // 「できない」は、かならず「この ならべかたの ままでは」と言う（順番を変えたり、ちがう並びのかどをまぜたりするとできることがある）
          text = res.closed ? 'しきつめられた！ どの かども おなじ ならべかた' : 'この ならべかたの ままでは しきつめられない';
          if (res.all) text = 'ぜんぶ みつけた！';
          else if (!res.isNew) text = res.other ? 'もう みつけた。おなじ ほうせきで じゅんばんを かえると？' : 'もう みつけた もよう';
          tone = res.closed || res.all ? 'good' : 'no';
        } else if (state.judging) text = 'この ならべかたで しきつめられる？';
        else text = 'すきな ほうせきで くいの まわりを うめよう';
      } else if (res) {
        text = 'ぴったり うまった！';
        tone = 'good';
      } else if (state.queue.length) {
        text = 'こう ならべると…';
      } else {
        text = 'ほうせきを はこんで すきまを ぴったり うめよう';
      }
      pics.hint(ctx, view.w, text, tone);
    }

    function drawBox(slots) {
      // 宝石箱。中の宝石だけを毎コマ描く
      const top = sideways() ? 0 : trayTop() - 6, high = sideways() ? view.h : view.trayH + 16;
      art.stamp(ctx, sheet('box', [view.w, view.h, view.dpr, slots[0].size, slots.map(function (s) { return s.n; })].join(), function () {
        return art.sheet(view.w, high, view.dpr, function (c) { c.translate(0, -top); pics.jewelBox(c, slots, slots.map(function (s) { return Euclid.lang.say(levels.NAME[s.n] || Euclid.tileFloorLevels.NAME[s.n]); })); });
      }), 0, top, view.dpr);
    }

    function drawTray() {
      const slots = traySlots();
      const active = canPlace();
      drawBox(slots);
      slots.forEach(function (s, i) {
        const held = state.drag && state.drag.n === s.n && state.drag.moved;
        const bob = active ? Math.sin(now * 3 + i * 1.1) * 2 : 0;
        ctx.save();
        ctx.translate(s.x, s.y + bob - s.size * 0.1);
        ctx.globalAlpha = held ? 0.3 : state.result || state.judging ? 0.5 : 1;
        pics.drawGem(ctx, pics.iconPoints(s.n, s.r), s.n, now);
        ctx.restore();
      });
      // 引っぱっている石: 本当の大きさで指についてくる。面2では、置く向きで、次の場所を点線で見せ、近くまで来ると吸いつく。
      // 面1では、盆の絵の向きのままで、点線も吸いつきも出さない
      if (state.drag && state.drag.moved) {
        const d = state.drag;
        const a0 = startAngle(tiles().length);
        const pose = dragPose(d);
        const pick = state.mode === 'pick';
        if (!pick) {
          ctx.save();
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = TEXT;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          stonePoints(d.n, a0).forEach(function (p) { ctx.lineTo(p.x, p.y); });
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
        drawStone(flyingPoints(d.n, a0, pose.c, 0, pose.k, pick), d.n, pose.snapped ? 0.95 : 0.85);
      }
      // おてほん: 盆の石から、次の場所へ運ぶ手
      if (state.demo) {
        const since = now - (state.demoUntil > now ? state.demoAt : state.quietSince + IDLE_BEFORE_DEMO);
        const turn = Math.max(0, Math.floor(since / DEMO));
        const t = Math.max(0, since / DEMO - turn);
        // タップした石があれば、その石で見せる。なければ、1回ごとに盆の石をかえる（特定の石を指さない）
        const s0 = (state.demoUntil > now && slots.filter(function (x) { return x.n === state.demoN; })[0]) || slots[turn % slots.length];
        const to = demoTarget(s0.n);
        const m = easeInOut((t - 0.15) / 0.6);
        const fade = t < 0.1 ? t / 0.1 : t > 0.85 ? (1 - t) / 0.15 : 1;
        ctx.save();
        ctx.globalAlpha = geo.clamp(fade, 0, 1) * 0.9;
        ctx.strokeStyle = 'rgba(255, 243, 208, 0.6)';
        ctx.lineWidth = 3;
        ctx.setLineDash([2, 8]);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s0.x, s0.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.translate(s0.x + (to.x - s0.x) * m, s0.y + (to.y - s0.y) * m);
        drawHand(ctx, geo.clamp(s0.size * 0.55, 40, 60));
        ctx.restore();
      }
    }

    // おてほんの手が行く先。面1では、どの石でも、すきまのまんなか
    function demoTarget(n) {
      if (state.mode !== 'pick') return nextSlot(n);
      const mid = (startAngle(tiles().length) + state.round.turn * RAD + TAU) / 2;
      return { x: view.cx + Math.cos(mid) * view.scale * 0.8, y: view.cy + Math.sin(mid) * view.scale * 0.8 };
    }

    function drawButtons() {
      const res = state.result;
      // 面1: かさなり・もどす・こたえが一度もなくうめたら、まんなかに星
      if (state.mode === 'pick' && res && res.correct && !nextReady()) {
        const nb = nextButton();
        const pb = sideways() ? { x: nb.x, y: nb.y, r: 30 } : { x: view.w / 2, y: view.h - view.band / 2 - 8, r: undoButton().r * 0.8 };
        ctx.save();
        ctx.translate(pb.x, pb.y);
        const k = easeOutBack((now - res.at) / 0.5);
        ctx.scale(k, k);
        pics.star(ctx, pb.r * 0.95, 2);
        ctx.restore();
      }
      if (res) {
        drawNext();
        return;
      }
      if (state.judging) return;
      pics.textButton(ctx, undoButton(), 'もどす', canUndo());
      if (state.mode === 'pick') pics.textButton(ctx, revealButton(), 'こたえ', canReveal() && !state.anim);
    }

    function drawNext() {
      if (!nextReady()) return;
      if (state.result.all) {
        const p = clearPlan(), t = now - state.result.at - RESULT_SHOW;
        pics.cleared(ctx, p, run, t);
        pics.wideButton(ctx, p.play, 'ゆかで あそぶ', false, easeOutBack((t - 0.45) / 0.4));
        pics.wideButton(ctx, p.out, 'おわる', true, easeOutBack((t - 0.55) / 0.4));
        return;
      }
      const b = nextButton();
      pics.playButton(ctx, b, easeOutBack((now - state.result.at - RESULT_SHOW) / 0.4) * (1 + 0.05 * Math.sin(now * 4)));
    }

    // うまったとき、くいのまわりに光の輪を出す
    function drawClosedGlow() {
      const res = state.result;
      if (!res || state.mode === 'free') return;
      const t = now - res.at;
      if (t > 1.2) return;
      ctx.save();
      ctx.globalAlpha = (1 - t / 1.2) * 0.8;
      const r = view.scale * (0.3 + easeOut(t / 1.2) * 1.4);
      [['rgba(255, 190, 60, 0.45)', 14], ['#ffd95a', 6], ['#fffbe0', 2]].forEach(function (l) {
        ctx.strokeStyle = l[0];
        ctx.lineWidth = l[1];
        ctx.beginPath();
        ctx.arc(view.cx, view.cy, r, 0, TAU);
        ctx.stroke();
      });
      ctx.fillStyle = '#fff3b8';
      for (let i = 0; i < 9; i++) pics.spark(ctx, view.cx + Math.cos(i * 2.4) * r * (0.75 + (i % 3) * 0.22), view.cy + Math.sin(i * 2.4) * r * (0.75 + (i % 3) * 0.22), view.scale * (0.1 + 0.05 * (i % 2)));
      ctx.restore();
    }

    // 面2の上の列: 見つけた数と、見つけた並べ方の絵
    function drawGallery() {
      ctx.save();
      pics.count(ctx, view.w, 'みつけた もよう  ' + foundCount() + ' / ' + ways.length);
      gallery().forEach(function (g, i) {
        const w = ways[i];
        const on = !!state.found[w.key];
        // いま見つけた（または、もう見つけてあった）並べ方の枠は、はずんで光る
        const since = state.result && state.fl.key === w.key ? now - state.result.at : 9;
        ctx.save();
        ctx.translate(Math.round(g.x * view.dpr) / view.dpr, Math.round(g.y * view.dpr) / view.dpr); // 画面の点にそろえる（絵がぼけない）
        if (since < 0.5) { const k = 1 + 0.45 * Math.sin((since / 0.5) * Math.PI); ctx.scale(k, k); }
        const r = Math.ceil(g.size / 2) + 2;
        art.stamp(ctx, sheet('niche' + i, [g.size, on, view.dpr].join(), function () {
          return art.sheet(r * 2, r * 2, view.dpr, function (c) { c.translate(r, r); pics.niche(c, g.size, on); if (on) drawMini(c, w, g.size * 0.43); });
        }), -r, -r, view.dpr);
        if (since < 9) pics.nicheRing(ctx, g.size);
        ctx.restore();
      });
      ctx.restore();
    }

    // 並べ方の小さい絵。原点から半径 r の中におさめる
    function drawMini(c, w, r) {
      const cells = levels.chain(w.seq, -Math.PI / 2);
      const pts = [].concat.apply([], cells.map(function (c) { return c.pts; }));
      const xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
      const cx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, cy = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
      const k = r / Math.max.apply(null, pts.map(function (p) { return Math.hypot(p.x - cx, p.y - cy); }));
      cells.forEach(function (cell) {
        pics.drawGem(c, cell.pts.map(function (p) { return { x: (p.x - cx) * k, y: (p.y - cy) * k }; }), cell.n, now, 'plain');
      });
    }

    function drawTitle() {
      const since = now - state.titleAt, w = view.w, h = view.h, tall = w < h, cx = w / 2;
      const chars = [['宝', 'ほう'], ['石', 'せき'], ['の', ''], ['神', 'しん'], ['殿', 'でん']];
      const F = Math.max(8, tall ? Math.min(w * 0.165, h * 0.115) : Math.min(w * 0.095, h * 0.15)), ty = h * (tall ? 0.2 : 0.25);
      const b = titleButton();
      // くいのまわりに石が3まい（六角2まいと、三角1まい。1か所あいている）
      // 絵の大きさと場所は、題名の下から「はじめる」ボタンの上までのあきで決める（絵の高さは、辺の約3.6倍）
      const roomTop = ty + F * 0.72, roomBottom = b.y - b.r * 1.25;
      const s = Math.max(8, Math.min(w * 0.13, 84, (roomBottom - roomTop) / 3.9));
      const py = (roomTop + roomBottom) / 2 + s * 0.08;
      const plan = pics.titlePlan(w, h, py);
      art.stamp(ctx, sheet('title', [w, h, view.dpr].join(), function () { return art.sheet(w, h, view.dpr, function (c) { pics.titleHall(c, w, h, py); }); }), 0, 0, view.dpr);
      [1, 0].forEach(function (i) { [-1, 1].forEach(function (d) { const t = pics.titleTorch(plan[i], cx, d); pics.torchFire(ctx, t.x, t.y, t.s, now, d * (i + 1)); }); });
      const k = easeOutBack(since / 0.6);
      let a = -150;
      if (k > 0.01) [6, 6, 3].forEach(function (n) {
        drawStone(levels.polygon(n, a * RAD, s * k).map(function (p) { return { x: cx + p.x, y: py + p.y }; }), n, 1);
        a += levels.angle(n);
      });
      pics.drawStud(ctx, cx, py, Math.max(3, s * 0.1));
      pics.title(ctx, cx, ty, F, chars, now);
      pics.playButton(ctx, b, easeOutBack((since - 0.3) / 0.4) * (1 + 0.06 * Math.sin(now * 4)));
      art.starTotalUnder(ctx, b, run, h);
    }

    function draw() {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      if (state.title) {
        drawTitle();
        return;
      }
      if (state.mode === 'build') {
        zoom();
        drawBackground();
        build.drawFloor(now);
        drawSides();
        drawBox(traySlots());
        build.drawOver(now);
        return;
      }
      drawBackground();
      drawSpread();
      drawSides();
      drawStones();
      drawGapHint();
      drawClosedGlow();
      drawPeg();
      drawCaption();
      drawTray();
      drawButtons();
      if (state.mode === 'free') drawGallery();
      else pics.marks(ctx, view.w, state.stars, state.roundIndex);
      pics.faceDots(ctx, view.w, state.face, levels.DEFS.length);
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
        traySlots: traySlots,
        trayTop: trayTop,
        sideways: sideways,
        dragPose: function () { return state.drag ? dragPose(state.drag) : null; },
        nextSlot: nextSlot,
        undoButton: undoButton,
        revealButton: revealButton,
        nextButton: nextButton,
        titleButton: titleButton,
        tiles: tiles,
        sum: sum,
        busy: busy,
        canPlace: canPlace,
        canUndo: canUndo,
        canReveal: canReveal,
        nextReady: nextReady,
        startAngle: startAngle,
        run: run,
        foundCount: foundCount,
        ways: ways,
        gallery: gallery,
        demoTarget: demoTarget,
        build: build,
        clearPlan: clearPlan,
      },
    };
  }

  Euclid.games = Euclid.games || {};
  Euclid.games.tile = { create: create, drawGem: pics.drawGem, iconPoints: pics.iconPoints }; // あとの2つは、島の地図の絵にも使う
})(typeof self !== 'undefined' ? self : this);
