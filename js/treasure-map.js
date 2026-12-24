// 「宝の地図」— 題名、面1（手がかりが1つ・2つの地図）、面2（手がかりが3つの地図3まい）。
// 面3（海ぞくと きょうそう）は、地図なしで掘る面。js/treasure-dig.js にあり、ここから呼び出す。
//
// 学びの芯（画面には出さない）: 円は1点から等距離の点の集まり。
//
// 手がかりが1つなら輪、2つなら2か所、3つなら1か所、と順にしぼれる。面1と面2は同じ画面・同じ操作（ユーザーの判断、2026-12-20）。
//
// 面1の遊びの流れ（地図2まい）:
//   地図1（shell）: 目印はヤシの木だけ。3歩の所なら、どこを掘っても貝がらが出る。5こ見つけると、木から3歩の線が
//     1しゅうして、のこりの貝がらも出てくる（山場: ばらばらの貝がらが輪になる）
//   地図2（pair）: 目印は木と岩。両方に合う所は2か所で、どちらにも宝がある。1つ見つけると地図の×が2つになり、
//     2つとも見つけると輪が2本出て、どちらの輪も通る所が2か所だと見える
//   面1は、タップのずれを面2より広く許す（FIRST_SNAP）。地図2でも、はずれが重なると輪の道具が使える
//
// 面2の遊びの流れ（地図3まい）:
//   1. 地図に3つの手がかり（目印ごとの歩数）が1行ずつ書きこまれる
//   2. 考える: 島をタップして「ここかな？」と確かめる。各目印から、手がかりの歩数ちょうどの
//      足あとがその場所へ向かって歩き、着けば合う、届かない・通りすぎるなら合わない。
//      足あとが着いた場所にはしるしが残る
//   3. はずれが重なると、輪の道具が1つずつ使えるようになる（助け舟）。輪を手がかりの歩数まで
//      引くと、それまでのしるしが全部その輪の上に乗る（山場: ばらばらのしるしが輪になる）
//   4. 輪が2本あれば×が2つ出る。×もタップで確かめられる。3本目を引けば、片方だけを通る
//   5. 輪を引かずに宝を見つけると、星がもらえる。輪を引くか、はずれが6回になると、星はなくなる
//      （タップし続けるだけで、星を取れないように）
//
// 面1の、誤った理解を招かないための決まり（くずさないこと）:
//   - 貝がらが出るのは、木からちょうど3歩の所だけ。外れると、足あとの終わり（3歩の所）にしるしが残る
//   - 木は島のまんなかからずらす（輪が島の形のせいに見えないように）
//   - 「合う所には必ず宝がある」と思いこまないか: 面2では、2つに合っても3つめに合わない所が、はずれになる
//
// 面2の、誤った理解を招かないための決まり（くずさないこと）:
//   3本の輪が1点でまじわるのは「必ずそうなる」のではない。宝が1か所にあり、
//   手がかりがどれも「宝からその目印までの歩数」だから、そこでまじわる。
//   - 目印も手がかりも、3つとも最初から見せる（都合のよい物が、都合のよい時に現れない）
//   - 「合う」のしるしと、足あとが着いた場所のしるしは、本当にその歩数ちょうどの場所にだけ出す。
//     指のずれを許すのは「どこをタップしたか」の読み取りだけ（近ければ、ちょうどの場所へ寄せる）
//   - 輪は、手がかりと違う歩数ではどの×も通らないのが見える（通ったときだけ×が光る）
//   - ×を出すのは、手がかりどおりの輪どうしがまじわる場所だけ。近いだけの点を1つにまとめない
//
// 問題文（taskText。js/treasure-map-levels.js）は、どの地図でも島の上に、解き終えるまで出しておく（ユーザーの判断、2026-12-21）。
// 貝がらが輪になることと、地図2の宝が2つあることは、先に言わない。
//
// 海と島の絵は js/isle.js（島の上に飾りを置かない決まりも、そこにある）。
// 状態はすべて「歩」の座標で持ち、画面への変換は view だけが行う。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const geo = Euclid.geo;
  const levels = Euclid.treasureLevels;
  const scenery = Euclid.scenery;

  const TAU = Math.PI * 2;
  const MAX_STEPS = 9;
  const TINT = { palm: '#1f9d62', rock: '#4f63d8', flag: '#e2503a' };
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';

  const SAME_SPOT = 0.02; // これより近い点だけを「同じ場所」とみなす（歩）
  const DEMO_LEN = 3.2; // おてほん1回の長さ（秒）
  const TAP_DEMO_LEN = 2.6; // 「島をタップする」おてほんの長さ（秒）
  const IDLE_BEFORE_DEMO = 5; // 何もしない時間がこれだけ続くと、おてほんを出す（秒）
  // 確かめの足あとの速さ。意味を味わえるよう、ゆっくり歩かせる
  const WALK = 0.85; // ×を掘ったとき: 1本ずつ順に歩く。1本ぶんの時間（秒）
  const WALK_GAP = 0.2;
  const HOLD_AFTER_WALK = 1.2;
  const GUESS_WALK = 0.9; // 「ここかな？」のとき: 3本が少しずつずれて歩く。1本ぶんの時間（秒）
  const GUESS_STAGGER = 0.45; // 次の1本が歩きだすまでの間
  const GUESS_HOLD = 1.0; // 歩き終えてから、結果を見せておく時間
  const SNAP = 0.3; // 宝のこれより近くをタップすれば、宝の場所に寄せる（歩）
  const FIRST_SNAP = 0.4; // 面1は、少し広く許す
  const NEAR_SHELL = 0.55; // 見つけた貝がらのこれより近くは、同じ貝がらとみなす（歩）
  const SWEEP = 2.2; // 貝がらの輪が、1しゅう出てくる時間（秒）
  const FACES = 3; // 面1: 手がかりが1つ・2つの地図、面2: 手がかりが3つの地図（3まい）、面3: 海ぞくと きょうそう

  function easeOutBack(t) {
    t = geo.clamp(t, 0, 1);
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  }

  function easeOut(t) {
    t = geo.clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOut(t) {
    t = geo.clamp(t, 0, 1);
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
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

  // ---- 絵（すべて原点を足もとに置いて描く。u は大きさの基準） ----

  function drawPalm(ctx, u) { scenery.palm(ctx, u * 1.12, 0.12); }

  function drawRock(ctx, u) {
    const pts = [[-0.52, 0.22], [-0.46, -0.2], [-0.16, -0.5], [0.24, -0.44], [0.52, -0.1], [0.5, 0.22]];
    const face = function (list, fill) {
      ctx.beginPath();
      list.forEach(function (p) { ctx.lineTo(p[0] * u, p[1] * u); });
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    scenery.oval(ctx, u * 0.06, u * 0.24, u * 0.62, u * 0.12, 'rgba(110, 70, 20, 0.25)');
    face(pts, scenery.lin(ctx, 0, -u * 0.5, 0, u * 0.22, ['#aab4c6', '#7c879b']));
    face([[-0.46, -0.2], [-0.16, -0.5], [0.02, -0.18], [-0.26, 0.02]], 'rgba(255, 255, 255, 0.42)');
    face([[0.24, -0.44], [0.52, -0.1], [0.5, 0.22], [0.2, 0.22], [0.02, -0.18]], 'rgba(60, 70, 110, 0.22)');
    ctx.beginPath();
    pts.forEach(function (p) { ctx.lineTo(p[0] * u, p[1] * u); });
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#59637a';
    ctx.lineWidth = u * 0.05;
    ctx.stroke();
  }

  function drawFlag(ctx, u) {
    scenery.oval(ctx, u * 0.05, 0, u * 0.24, u * 0.07, 'rgba(110, 70, 20, 0.25)');
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = u * 0.09;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -u * 1.12); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -u * 1.1);
    ctx.quadraticCurveTo(u * 0.3, -u * 1.08, u * 0.64, -u * 0.84);
    ctx.quadraticCurveTo(u * 0.3, -u * 0.74, 0, -u * 0.58);
    ctx.closePath();
    ctx.fillStyle = scenery.lin(ctx, 0, 0, u * 0.64, 0, ['#f0654e', '#d8402b']);
    ctx.fill();
    scenery.disc(ctx, 0, -u * 1.14, u * 0.07, '#ffd35c');
  }

  // 貝がら（おうぎの形）。原点がまんなか
  function drawShell(ctx, u) {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = '#b4476a'; ctx.lineWidth = u * 0.08;
    ctx.fillStyle = '#ffc2d1';
    ctx.beginPath(); ctx.moveTo(0, u * 0.42);
    ctx.lineTo(-u * 0.5, -u * 0.08);
    for (let i = 0; i < 5; i++) {
      const a0 = Math.PI * (1.08 + i * 0.168), a1 = a0 + Math.PI * 0.168, am = (a0 + a1) / 2;
      ctx.quadraticCurveTo(Math.cos(am) * u * 0.64, Math.sin(am) * u * 0.6, Math.cos(a1) * u * 0.5, Math.sin(a1) * u * 0.46);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = u * 0.05;
    [-0.28, 0, 0.28].forEach(function (x) { ctx.beginPath(); ctx.moveTo(0, u * 0.34); ctx.lineTo(x * u, -u * 0.32); ctx.stroke(); });
    ctx.restore();
  }
  const ICONS = { palm: drawPalm, rock: drawRock, flag: drawFlag };

  function drawFoot(ctx, size, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, size * 0.12, size * 0.24, size * 0.36, 0, 0, TAU);
    ctx.fill();
    const toes = [[-0.2, -0.3, 0.085], [-0.05, -0.4, 0.095], [0.11, -0.38, 0.085], [0.24, -0.27, 0.075]];
    for (let i = 0; i < toes.length; i++) {
      ctx.beginPath();
      ctx.arc(toes[i][0] * size, toes[i][1] * size, toes[i][2] * size, 0, TAU);
      ctx.fill();
    }
  }

  function drawCheck(ctx, r) {
    ctx.fillStyle = '#22a35a';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = r * 0.32;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, 0);
    ctx.lineTo(-r * 0.1, r * 0.35);
    ctx.lineTo(r * 0.48, -r * 0.3);
    ctx.stroke();
  }

  // 「この歩数ではない」のしるし: 数字に赤い斜線。
  // ×印は「掘る場所」の意味で使っているので、合わないことを×では表さない
  function drawStrike(ctx, r) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = r * 0.42;
    ctx.beginPath();
    ctx.moveTo(-r * 0.95, r * 0.7);
    ctx.lineTo(r * 0.95, -r * 0.7);
    ctx.stroke();
    ctx.strokeStyle = '#d23b2e';
    ctx.lineWidth = r * 0.24;
    ctx.stroke();
  }

  function drawCross(ctx, a) {
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? '#fff' : '#b3261e';
      ctx.lineWidth = pass === 0 ? a * 0.75 : a * 0.4;
      ctx.beginPath();
      ctx.moveTo(-a, -a);
      ctx.lineTo(a, a);
      ctx.moveTo(a, -a);
      ctx.lineTo(-a, a);
      ctx.stroke();
    }
  }

  function drawHole(ctx, u) {
    ctx.fillStyle = '#d9b36a';
    ctx.beginPath();
    ctx.ellipse(0, 0, u * 0.46, u * 0.26, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4a321c';
    ctx.beginPath();
    ctx.ellipse(0, 0, u * 0.36, u * 0.18, 0, 0, TAU);
    ctx.fill();
  }

  function drawCrab(ctx, u) {
    ctx.strokeStyle = '#d6452f';
    ctx.lineWidth = u * 0.07;
    ctx.lineCap = 'round';
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(side * u * 0.2, -u * 0.05);
      ctx.lineTo(side * u * 0.36, -u * 0.26);
      ctx.stroke();
      ctx.fillStyle = '#d6452f';
      ctx.beginPath();
      ctx.arc(side * u * 0.38, -u * 0.32, u * 0.09, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ee5a40';
    ctx.beginPath();
    ctx.ellipse(0, 0, u * 0.26, u * 0.17, 0, 0, TAU);
    ctx.fill();
    for (let side = -1; side <= 1; side += 2) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(side * u * 0.09, -u * 0.17, u * 0.06, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.arc(side * u * 0.09, -u * 0.17, u * 0.028, 0, TAU);
      ctx.fill();
    }
  }

  function drawChest(ctx, u) {
    const w = u * 0.9;
    const h = u * 0.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#5a3513';
    ctx.lineWidth = u * 0.06;
    ctx.fillStyle = '#a5651f';
    roundRect(ctx, -w / 2, -h, w, h, u * 0.06);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c17a2a';
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h);
    ctx.quadraticCurveTo(-w / 2, -h - u * 0.36, 0, -h - u * 0.36);
    ctx.quadraticCurveTo(w / 2, -h - u * 0.36, w / 2, -h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(-u * 0.07, -h - u * 0.34, u * 0.14, h + u * 0.34);
    ctx.beginPath();
    ctx.arc(0, -h, u * 0.11, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  function drawStar(ctx, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 === 0 ? r : r * 0.35;
      const a = (i * TAU) / 8;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  }

  // 星（まんなかが原点）。もらえないときは、星のあとだけ
  function drawStarSeat(ctx, r, on) { if (on) scenery.star(ctx, r); else scenery.noStar(ctx, r); }

  // 指さす手。指先を原点に置く
  function drawHand(ctx, s) {
    ctx.save();
    ctx.rotate(-0.3);
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = s * 0.07;
    // こぶし
    roundRect(ctx, -s * 0.2, s * 0.5, s * 0.82, s * 0.62, s * 0.2);
    ctx.fill();
    ctx.stroke();
    // 親指
    ctx.beginPath();
    ctx.ellipse(-s * 0.26, s * 0.74, s * 0.15, s * 0.22, -0.5, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // 人さし指（こぶしとの継ぎ目の線は白で消す）
    roundRect(ctx, -s * 0.17, 0, s * 0.34, s * 0.78, s * 0.17);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-s * 0.135, s * 0.52, s * 0.27, s * 0.3);
    ctx.restore();
  }

  // ---- 宝の地図の切れはし（手がかりは、この1枚に3つとも描いてある） ----

  // ちぎれた紙のふちの形を、種から決める（毎フレーム同じ形になるように、面のはじめに1回だけ作る）
  function makeScrap(seed) {
    let a = seed >>> 0;
    const rnd = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const edge = function (n) {
      const out = [];
      for (let i = 0; i < n; i++) out.push(rnd());
      return out;
    };
    const stains = [];
    for (let i = 0; i < 6; i++) stains.push({ u: rnd(), v: rnd(), r: 0.12 + rnd() * 0.2 });
    return { top: edge(12), right: edge(9), bottom: edge(12), left: edge(9), tilt: (rnd() - 0.5) * 0.04, stains: stains };
  }

  function scrapPath(ctx, cw, ch, shape) {
    const m = geo.clamp(ch * 0.05, 5, 11); // ふちのぎざぎざの深さ
    const nx = shape.top.length - 1;
    const ny = shape.right.length + 1;
    ctx.beginPath();
    for (let i = 0; i <= nx; i++) {
      const x = geo.clamp((i / nx) * cw, m * 0.6, cw - m * 0.6);
      const y = shape.top[i] * m;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let k = 1; k < ny; k++) ctx.lineTo(cw - shape.right[k - 1] * m, (k / ny) * ch);
    for (let i = nx; i >= 0; i--) ctx.lineTo(geo.clamp((i / nx) * cw, m * 0.6, cw - m * 0.6), ch - shape.bottom[i] * m);
    for (let k = ny - 1; k >= 1; k--) ctx.lineTo(shape.left[k - 1] * m, (k / ny) * ch);
    ctx.closePath();
  }

  // 古い紙: 日に焼けた色、こげたふち、しみ
  function drawPaper(ctx, cw, ch, shape) {
    ctx.save();
    ctx.lineJoin = 'round';
    scrapPath(ctx, cw, ch, shape);
    ctx.shadowColor = 'rgba(40,25,5,0.4)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    const g = ctx.createLinearGradient(0, 0, cw, ch);
    g.addColorStop(0, '#f8eac4');
    g.addColorStop(0.55, '#f1dcaa');
    g.addColorStop(1, '#e6c98b');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.clip();
    shape.stains.forEach(function (st) {
      ctx.fillStyle = 'rgba(150, 100, 40, 0.06)';
      ctx.beginPath();
      ctx.arc(st.u * cw, st.v * ch, st.r * Math.min(cw, ch), 0, TAU);
      ctx.fill();
    });
    scrapPath(ctx, cw, ch, shape);
    const m = geo.clamp(ch * 0.05, 5, 11);
    ctx.strokeStyle = 'rgba(120, 72, 22, 0.2)';
    ctx.lineWidth = m * 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(92, 52, 14, 0.5)';
    ctx.lineWidth = m * 0.8;
    ctx.stroke();
    ctx.restore();
  }

  // 地図に描く赤い×（筆で2本）。島の上の×と同じ「掘る場所」のしるし
  function drawInkCross(ctx, a) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = a * 0.42;
    ctx.beginPath();
    ctx.moveTo(-a, -a * 0.9);
    ctx.quadraticCurveTo(-a * 0.1, a * 0.1, a, a);
    ctx.moveTo(a * 0.95, -a);
    ctx.quadraticCurveTo(a * 0.1, -a * 0.05, -a * 0.9, a * 0.95);
    ctx.stroke();
    ctx.restore();
  }

  // ---- ゲーム本体 ----

  function create(canvas, options) {
    options = options || {};
    const random = options.random || Math.random;
    const ctx = canvas.getContext('2d');
    const isle = Euclid.isle.create();
    const view = { w: 1, h: 1, dpr: 1, scale: 1, cx: 0, cy: 0, bar: 0, top: 0, icon: 40 };
    const state = {};
    let now = 0;
    let activePointer = null;
    let rafId = 0;
    let everDrewRing = false; // 輪の引き方を、この子がもう知っているか
    const run = Euclid.starRun.create('treasure'); // 通しの星（地図ごとに1つ。面3は、海ぞくに1回も負けずに勝てば1つ）
    let digging = null; // 面3（動いている間だけ）
    const titleScrap = makeScrap(Math.floor(random() * 4294967296));

    // 地図ごとの、はじめの状態
    function resetCommon() {
      state.drag = null;
      state.tap = null;
      state.check = null; // 確かめている最中の場所
      state.lastResult = null;
      state.demo = null; // 指のおてほん
      state.wiggle = null;
      state.wonAt = -1;
      state.title = false; // タイトル画面を出しているか
      state.titleAt = -10;
      state.startAt = null;
      state.quietSince = null; // 最後に何かが起きた時刻（おてほんを出すかの判断に使う）
      state.shorePhase = random() * TAU;
      state.scrap = makeScrap(Math.floor(random() * 4294967296));
      state.spots = []; // 確かめ終えた場所
      state.dots = []; // 足あとが着いた場所のしるし（その目印から、ちょうど手がかりの歩数）
      state.tokenAt = -10;
      state.guesses = 0; // 確かめて、はずれだった回数
      state.starAt = -10; // 星がなくなった時刻
      state.found = []; // 見つけた貝がら・宝
      state.foundWiggle = null; // 見つけた物を、もう一度タップしたときのゆれ
    }

    // face: 面の番号（1 から）
    function startFace(face) {
      if (face === 3) startRace();
      else startLevel(face, 0);
    }

    // 面3を始める。その間、このファイルは絵をかかず、指も受けない
    function startRace() {
      abandon();
      state.title = false;
      digging = Euclid.treasureDig.create(canvas, {
        random: random, faceIndex: FACES - 1, faces: FACES,
        onWin: function (star) {
          run.set(2, 0, star);
          if (options.onClear) options.onClear(run.perfect());
        },
        onEnd: function () {
          digging.destroy();
          digging = null;
          showTitle(); // 星の合計が出る
        },
      });
    }

    // その面の地図の数
    function mapCount(face) { return face === 1 ? levels.FIRST.length : levels.DEFS.length; }

    // 地図を始める。index: その面の何まいめか（0 から）
    function startLevel(face, index) {
      const lv = face === 1 ? levels.FIRST[index](random) : levels.build(levels.DEFS[index], { angle: random() * TAU, mirror: random() < 0.5 });
      resetCommon();
      state.face = face;
      state.kind = face === 1 ? lv.kind : 'map';
      state.levelIndex = index;
      state.faceAt = index === 0 ? now : -100; // 面が始まった時刻（「いま何面か」のふだは、1まいめの地図だけに出す）
      state.landmarks = lv.landmarks.map(function (m) {
        return {
          id: m.id,
          pos: m.pos,
          steps: m.steps,
          radius: 0, // 引き終えた輪の歩数。0 はまだ引いていない
          ringAt: -1, // この目印にはじめて輪を引いた時刻（-1 はまだ）
          doneAt: -1,
        };
      });
      state.goals = face === 1 ? lv.goals : [lv.treasure]; // 宝の場所（貝がらの地図では空）
      state.treasure = state.goals[0] || null; // 見つけたときに、宝箱を出す場所
      state.decoys = lv.decoys;
      // 輪の道具（助け舟）: はずれが unlocks[i] 回たまると、i+1 個めが使えるようになる
      state.unlocks = lv.unlocks;
      state.tokens = 0; // 使えるようになった輪の道具の数

      // 島は、目印と「2つ以上の手がかりに合う場所」4か所がすべて陸に入る大きさにする
      const pts = state.landmarks.map(function (m) { return m.pos; })
        .concat(state.goals)
        .concat(lv.decoys.map(function (d) { return d.pos; }));
      const xs = pts.map(function (p) { return p.x; });
      const ys = pts.map(function (p) { return p.y; });
      state.center = lv.center || {
        x: (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2,
        y: (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2,
      };
      state.islandRadius = lv.radius || Math.max.apply(null, pts.map(function (p) { return geo.dist(p, state.center); })) + 1.4;
      layout();
    }

    // いま宝（貝がら）を見つけ終えたら、星がもらえるか
    function starNow() { return state.kind === 'shell' ? levels.shellStar(state.guesses) : levels.ringStar(ringCount(), state.guesses); }

    // 星とボタンを出すのを、貝がらの輪が出終わるまで待つ時間
    function winDelay() { return state.kind === 'shell' ? SWEEP + 0.3 : 0; }

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      // 地図の紙の置き場: 横長の画面では島の左、縦長の画面では島の上
      const SHEET_ASPECT = 4.9; // 紙の幅 ÷ 1行の高さ
      const sheet = {};
      const rows = state.landmarks.length;
      let mapX = 0;
      if (view.w >= view.h * 1.2) {
        const panel = geo.clamp(view.w * 0.26, 220, 340);
        sheet.w = panel - 24;
        sheet.rh = sheet.w / SHEET_ASPECT;
        sheet.pad = sheet.rh * (rows < 3 ? 0.4 : 0.3);
        sheet.h = sheet.rh * rows + sheet.pad * 2;
        sheet.x = 14;
        sheet.y = (view.h - sheet.h) / 2;
        view.bar = 0;
        mapX = panel;
      } else {
        view.bar = geo.clamp(view.h * 0.2, 120, 230);
        sheet.rh = (view.bar - 18) / 3.6;
        // 貝がらの地図は右に丸が5つならぶので、せまい画面では紙を小さくする
        if (state.kind === 'shell') sheet.rh = Math.min(sheet.rh, (view.w * 0.42) / SHEET_ASPECT);
        sheet.h = sheet.rh * (rows + 0.6);
        sheet.pad = sheet.rh * 0.3;
        sheet.w = Math.min(sheet.rh * SHEET_ASPECT, view.w - 20);
        sheet.x = (view.w - sheet.w) / 2;
        sheet.y = 12 + (view.bar - 18 - sheet.h) / 2;
      }
      view.sheet = sheet;
      // 輪の道具と星の置き場: 横長では地図の下、縦長では地図の右
      const wide = state.kind === 'shell' ? 13.5 : 10; // 貝がらの地図は、丸が5つならぶ
      let hr = geo.clamp(Math.min(view.w, view.h) * 0.028, 15, 21);
      if (view.bar === 0 && state.kind === 'shell') hr = Math.min(hr, sheet.w / wide);
      let hudW = hr * wide;
      if (view.bar !== 0 && state.kind === 'shell') {
        hr = Math.min(hr, (view.w - 20 - sheet.w) / (wide + 1.2));
        hudW = hr * wide;
      }
      // 面2の紙をまんなかに置くと星が重なるせまい画面では、紙を小さくして、星と横にならべる
      const tight = view.bar !== 0 && state.kind === 'map' && sheet.x + sheet.w + hr * 1.2 + hudW > view.w - 6;
      if (tight) {
        sheet.rh = Math.min(sheet.rh, (view.bar - 50) / (rows + 0.6));
        sheet.h = sheet.rh * (rows + 0.6);
        sheet.pad = sheet.rh * 0.3;
        sheet.w = sheet.rh * SHEET_ASPECT;
      }
      const beside = view.bar !== 0 && (state.kind !== 'map' || tight); // 紙と星を、ひとまとまりで中央に置く
      if (beside) sheet.x = Math.max(10, (view.w - sheet.w - hudW - hr * 1.2) / 2);
      if (beside && sheet.x < 90) sheet.y = Math.max(sheet.y, 46); // 「ちず」ボタンの下に置く
      view.hud = view.bar === 0
        ? { x: sheet.x + (sheet.w - hudW) / 2, y: sheet.y + sheet.h + hr * 2.9, r: hr }
        : { x: Math.min(sheet.x + sheet.w + hr * 1.2, view.w - hudW - 6), y: sheet.y + sheet.h / 2, r: hr };
      // 横長の画面では、左下の海に子どもの船。星や輪の道具にかかるほどせまければ、出さない
      const bu = view.h * 0.048, by = view.h * 0.875;
      view.boat = view.bar === 0 && by - bu * 2 > view.hud.y + hr * 1.4 ? { x: sheet.x + sheet.w / 2, y: by, u: bu } : null;
      const mapW = view.w - mapX;
      // 問題文の置き場: 島の上（縦長の画面では、地図の紙と島の間）
      const fs = geo.clamp(Math.min(mapW * 0.034, view.h * 0.036), 15, 26);
      view.task = { x: mapX + mapW / 2, y: view.bar + 8, w: mapW - 20, fs: fs };
      view.top = view.bar + fs * 3.9; // 島を置ける範囲の上の端
      const mapH = view.h - view.top;
      // 岸のゆらぎ（最大 +6%）と波打ちぎわまで画面に収める
      view.scale = Math.min(mapW, mapH) / (2 * (state.islandRadius * 1.06 + 0.5));
      view.cx = mapX + mapW / 2;
      view.cy = view.top + mapH / 2;
      view.icon = geo.clamp(view.scale * 0.95, 30, 78);
    }

    function toScreen(p) {
      return {
        x: view.cx + (p.x - state.center.x) * view.scale,
        y: view.cy + (p.y - state.center.y) * view.scale,
      };
    }

    function toWorld(s) {
      return {
        x: (s.x - view.cx) / view.scale + state.center.x,
        y: (s.y - view.cy) / view.scale + state.center.y,
      };
    }

    // 島の岸までの距離（歩）。中心から見た向き a ごとに少しゆらぐ
    function shoreRadius(a) {
      const wob = 1 + 0.035 * Math.sin(3 * a + state.shorePhase) + 0.025 * Math.sin(5 * a + state.shorePhase * 2);
      return state.islandRadius * wob;
    }

    // 海の中は掘れない。岸から少し内側までを陸とする
    function onLand(p) {
      const a = Math.atan2(p.y - state.center.y, p.x - state.center.x);
      return geo.dist(p, state.center) <= shoreRadius(a) - 0.25;
    }

    // 輪を引いた目印の数。1本でも引くと、星はもらえない
    function ringCount() {
      return state.landmarks.filter(function (m) { return m.radius > 0; }).length;
    }
    // その目印から輪を引けるか: すでに輪がある目印は引き直せる。
    // 新しい目印に引くには、まだ使っていない輪の道具がいる
    function canDraw(m) { return state.kind !== 'shell' && (m.radius > 0 || ringCount() < state.tokens); }
    // 手がかりどおりの歩数で輪が引けている
    function isDone(m) { return m.radius === m.steps; }
    // じっくり見せる確かめ（×を掘ったとき・宝に当たったとき）の最中と、クリア後は、ほかの操作を受けない
    function busy() { return state.title || (state.check !== null && (state.check.slow || state.check.win)) || state.wonAt >= 0; }

    // おてほんを見せる目印（輪を引ける目印のうち、地図の行の順で、まだの最初の1つ）
    function focusMark() {
      for (let i = 0; i < state.landmarks.length; i++) {
        const m = state.landmarks[i];
        if (canDraw(m) && !isDone(m)) return m;
      }
      return null;
    }

    // 掘る候補（×）: 手がかりどおりの輪どうしがまじわる場所。
    // 好きな歩数で引いた輪のまじわりは候補にしない（手がかりに合う場所ではないから）。
    // except を渡すと、その目印の輪を除いて数える（引き直している最中の見せ方に使う）。
    function crossings(except) {
      const out = [];
      const ms = state.landmarks.filter(function (m) { return isDone(m) && m !== except; });
      for (let i = 0; i < ms.length; i++) {
        for (let j = i + 1; j < ms.length; j++) {
          const hits = geo.circleIntersections(ms[i].pos, ms[i].radius, ms[j].pos, ms[j].radius);
          for (let k = 0; k < hits.length; k++) {
            const p = hits[k];
            const dup = out.some(function (q) { return geo.dist(p, q) < SAME_SPOT; });
            const dug = state.spots.some(function (s) { return geo.dist(p, s.pos) < SAME_SPOT; });
            const checking = state.check && geo.dist(p, state.check.pos) < SAME_SPOT;
            const got = state.found.some(function (f) { return geo.dist(p, f.pos) < SAME_SPOT; }); // もう見つけた宝
            if (!dup && !dug && !checking && !got && onLand(p)) out.push(p);
          }
        }
      }
      return out;
    }

    // いま目に見えている「輪になりかけ」: 引いている最中の輪、またはおてほんの輪
    function liveRing() {
      const drag = state.drag && state.drag.active ? state.drag : null;
      if (drag && drag.steps >= 1) return { mark: drag.mark, steps: drag.steps };
      return null;
    }

    // 画面に出す×。引いている最中の輪がちょうど通っている×には glow を立てる
    function candidates() {
      const live = liveRing();
      return crossings(live ? live.mark : null).map(function (p) {
        const glow = !!live && Math.abs(geo.dist(live.mark.pos, p) - live.steps) < SAME_SPOT;
        return { pos: p, glow: glow };
      });
    }

    // 「ここかな？」で置いた場所を、きりのよい場所に寄せる。
    // 寄せた先はどれも本当にその歩数ちょうどの場所なので、「合う」のしるしがうそにならない。
    function snapGuess(w) {
      let best = null;
      let bestD = state.face === 1 ? FIRST_SNAP : SNAP;
      state.goals.forEach(function (g) {
        const d = geo.dist(w, g);
        if (d <= bestD) {
          best = g;
          bestD = d;
        }
      });
      if (best) return { x: best.x, y: best.y };
      bestD = 0.25;
      state.decoys.forEach(function (dc) {
        const d = geo.dist(w, dc.pos);
        if (d <= bestD) {
          best = dc.pos;
          bestD = d;
        }
      });
      if (best) return { x: best.x, y: best.y };
      let ring = null;
      let ringErr = state.kind === 'shell' ? FIRST_SNAP : 0.15;
      state.landmarks.forEach(function (m) {
        const e = Math.abs(geo.dist(m.pos, w) - m.steps);
        if (e <= ringErr) {
          ring = m;
          ringErr = e;
        }
      });
      if (ring) {
        const d = geo.dist(ring.pos, w);
        return { x: ring.pos.x + ((w.x - ring.pos.x) * ring.steps) / d, y: ring.pos.y + ((w.y - ring.pos.y) * ring.steps) / d };
      }
      return w;
    }

    // 指は太いので、当たり判定は「歩」と「ピクセル」の大きいほうで取る。
    function grabRadiusPx() { return Math.max(view.scale * 0.6, 30); }
    function digRadiusPx() { return Math.max(view.scale * 0.55, 26); }
    // これより動いていない押しは「タップ」。輪は引かない（目印に触れただけで輪が変わらないように）
    function dragStartPx() { return Math.max(view.scale * 0.35, 12); }
    function knobRadiusPx() { return geo.clamp(view.scale * 0.3, 17, 25); }

    // おてほんや取っ手が伸びる向き（島のまんなかへ。まんなかに近い目印は右下へ）
    function pullAngle(m) {
      const dx = state.center.x - m.pos.x;
      const dy = state.center.y - m.pos.y;
      return Math.hypot(dx, dy) > 0.8 ? Math.atan2(dy, dx) : 0.5;
    }

    // 取っ手の「引っぱって」のゆれ（0〜1）
    function knobBob() {
      const t = (now % 1.9) / 1.9;
      if (t < 0.5) return easeOut(t / 0.5);
      if (t < 0.7) return 1;
      return 1 - easeInOut((t - 0.7) / 0.3);
    }

    function knobPos(m) {
      const base = toScreen(m.pos);
      // 取っ手がゆれて誘うのは、輪の引き方をまだ知らないうちだけ（輪は使わないほうがえらいので、急かさない）
      if (everDrewRing || focusMark() !== m || state.demo || state.drag) return base;
      const a = pullAngle(m);
      const len = knobBob() * 0.55 * view.scale;
      return { x: base.x + Math.cos(a) * len, y: base.y + Math.sin(a) * len };
    }

    function landmarkAt(sp) {
      let best = null;
      let bestD = Infinity;
      const reach = grabRadiusPx();
      state.landmarks.forEach(function (m) {
        const base = toScreen(m.pos);
        // 絵は足もとから上へ伸びるので、絵の胴体をつかんでも反応させる。ゆれている取っ手も同じ
        const body = { x: base.x, y: base.y - view.icon * 0.55 };
        const d = Math.min(geo.dist(sp, base), geo.dist(sp, body), geo.dist(sp, knobPos(m)));
        if (d <= reach && d < bestD) {
          best = m;
          bestD = d;
        }
      });
      return best;
    }

    function nextButton() {
      const r = geo.clamp(view.h * 0.055, 34, 46);
      // 面1では、輪や宝をかくさないよう、海の上（右下のすみ）に出す
      if (state.face === 1) return { x: view.w - r * 1.4, y: view.h - r * 1.4, r: r };
      return { x: view.cx, y: view.h - Math.max(58, view.h * 0.09), r: r };
    }

    function touched() {
      state.quietSince = now;
    }

    // タイトル画面: 面2の1まいめの島を背景に、題名とはじめるボタンを出す
    function showTitle() {
      startLevel(2, 0);
      state.title = true;
      state.titleAt = now;
    }

    function titleButton() {
      const t = titleLayout();
      return { x: view.w / 2, y: t.y + t.h / 2 + geo.clamp(view.h * 0.12, 70, 110), r: geo.clamp(view.h * 0.062, 36, 54) };
    }

    function titleLayout() {
      const w = Math.min(view.w * 0.8, 640);
      return { w: w, h: w * 0.48, x: view.w / 2, y: view.h * 0.38 };
    }

    function startPullDemo(mark) {
      state.demo = { kind: 'pull', mark: mark, at: now, len: DEMO_LEN };
    }

    // 「島をタップして確かめる」おてほんの場所。目印からも、答えの近くからも離す（答えを教えないため）
    function startTapDemo() {
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * TAU;
        const r = Math.random() * state.islandRadius * 0.7;
        const p = { x: state.center.x + Math.cos(a) * r, y: state.center.y + Math.sin(a) * r };
        if (!onLand(p)) continue;
        if (state.landmarks.some(function (m) { return geo.dist(m.pos, p) < 1.3; })) continue;
        if (state.goals.some(function (g) { return geo.dist(p, g) < 1.6; })) continue;
        if (state.kind === 'shell' && Math.abs(geo.dist(p, state.landmarks[0].pos) - state.landmarks[0].steps) < 0.7) continue;
        state.demo = { kind: 'tap', pos: p, at: now, len: TAP_DEMO_LEN };
        return;
      }
    }

    // ---- 入力（Pointer Events だけ。指もマウスも同じ道を通る） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function updateDrag(sp) {
      const drag = state.drag;
      const w = toWorld(sp);
      if (!drag.active && geo.dist(drag.start, sp) > dragStartPx()) {
        drag.active = true;
        state.demo = null; // 自分で引きはじめたら、おてほんは引っこめる
      }
      drag.steps = geo.snapSteps(geo.dist(drag.mark.pos, w), MAX_STEPS);
      drag.angle = Math.atan2(w.y - drag.mark.pos.y, w.x - drag.mark.pos.x);
      drag.finger = sp;
    }

    function abandon() {
      // 途中で取り上げられた操作は、なかったことにする（前の輪は残す）
      state.drag = null;
      state.tap = null;
      activePointer = null;
    }

    function onDown(e) {
      if (digging) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (activePointer !== null) {
        // 輪を引いている最中だけ、ほかの指を無視する。
        // それ以外（置きっぱなしの手のひら・動いていない指）なら、新しい指に操作をゆずる。
        // 引いている最中でも、新しい「1本目」が来たなら、前の指は終わりの合図なしに
        // 消えている（端末やブラウザが取り上げた）ので、やり直す
        const drawing = state.drag && state.drag.active;
        if (drawing && !e.isPrimary) return;
        abandon();
      }
      e.preventDefault();
      activePointer = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成イベントでは失敗してよい */ }
      const sp = eventPoint(e);
      touched();
      state.tap = { start: sp, last: sp, mark: null };
      if (busy()) return;
      const mark = landmarkAt(sp);
      if (!mark) return;
      state.tap.mark = mark;
      // 輪を引けるのは、輪の道具が使えるとき
      if (canDraw(mark)) {
        state.demo = null; // 自分で触ったら、おてほんは引っこめる（タップで終われば、あらためて見せる）
        state.drag = { mark: mark, steps: 0, angle: 0, finger: sp, start: sp, active: false, at: now };
        updateDrag(sp);
      }
    }

    function onMove(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      const sp = eventPoint(e);
      touched();
      if (state.tap) state.tap.last = sp;
      if (state.drag) updateDrag(sp);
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
        if (drag.steps >= 1) commitCircle(drag.mark, drag.steps);
        return;
      }
      if (tap && geo.dist(tap.start, sp) <= dragStartPx()) handleTap(sp, tap.mark);
    }

    function onCancel(e) {
      if (e.pointerId !== activePointer) return;
      release(e);
      abandon();
    }

    function onLostCapture(e) {
      // pointerup のあとにも届く（そのときは activePointer がもう空なので何もしない）
      if (e.pointerId === activePointer) abandon();
    }

    function onHidden() {
      if (activePointer !== null) abandon();
    }

    function commitCircle(mark, steps) {
      state.demo = null;
      const before = starNow();
      if (mark.radius === 0) mark.ringAt = now;
      everDrewRing = true;
      mark.radius = steps;
      if (starNow() !== before) state.starAt = now; // 輪を引くと、星がなくなる
      mark.doneAt = isDone(mark) ? now : -1;
    }

    function handleTap(sp, pressedMark) {
      if (state.title) {
        // どこをタップしても始まる（ボタンを外しても困らないように）
        if (now - state.titleAt > 0.4) { run.begin(); startFace(options.face || 1); }
        return;
      }
      if (state.wonAt >= 0) {
        const b = nextButton();
        if (now - state.wonAt > 1.1 + winDelay() && geo.dist(sp, b) <= b.r + 12) {
          if (state.levelIndex + 1 < mapCount(state.face)) startLevel(state.face, state.levelIndex + 1);
          else startFace(state.face + 1);
        }
        return;
      }
      if (state.check) {
        if (state.check.slow || state.check.win) return;
        finishCheck(); // 手早い確かめの途中で次をタップしたら、前のぶんはすぐ片づける
      }
      let best = null;
      let bestD = Infinity;
      crossings().forEach(function (p) {
        const d = geo.dist(sp, toScreen(p));
        if (d <= digRadiusPx() && d < bestD) {
          best = p;
          bestD = d;
        }
      });
      if (best) {
        startCheck(best, true);
        return;
      }
      // もう見つけた貝がら・宝をタップしたら、ゆれるだけ（はずれに数えない）
      const w = toWorld(sp);
      const again = state.found.find(function (f) { return geo.dist(f.pos, w) < (state.kind === 'shell' ? NEAR_SHELL : 0.8); });
      if (again) {
        state.foundWiggle = { found: again, at: now };
        return;
      }
      if (pressedMark) {
        // 目印をタップしただけでは輪は変わらない。輪を引けるなら「ここから引っぱる」を見せる
        if (canDraw(pressedMark) && !isDone(pressedMark)) startPullDemo(pressedMark);
        else state.wiggle = { mark: pressedMark, at: now };
        return;
      }
      // 「ここかな？」: 島のどこでも確かめられる
      if (!onLand(w)) return;
      const spot = snapGuess(w);
      const same = state.kind === 'shell' && state.found.find(function (f) { return geo.dist(f.pos, spot) < NEAR_SHELL; });
      if (same) {
        state.foundWiggle = { found: same, at: now };
        return;
      }
      startCheck(spot, false);
    }

    // その場所が手がかりに合うかを、足あとで確かめる。
    // 各目印から、その場所の向きへ、手がかりの歩数ちょうどだけ歩く。
    // 足あとの終わりがその場所に着けば「合う」。届かなかったり通りすぎたりすれば「合わない」。
    // 手がかりは「宝からその目印までの歩数」なので、3つとも着く場所が宝。
    function startCheck(pos, fromCross) {
      const results = state.landmarks.map(function (m) {
        const d = geo.dist(m.pos, pos);
        const angle = Math.atan2(pos.y - m.pos.y, pos.x - m.pos.x);
        return {
          mark: m,
          dist: d,
          angle: angle,
          ok: Math.abs(d - m.steps) < SAME_SPOT,
          // 足あとが着く場所。その目印から、ちょうど手がかりの歩数
          end: { x: m.pos.x + Math.cos(angle) * m.steps, y: m.pos.y + Math.sin(angle) * m.steps },
        };
      });
      const hit = results.every(function (r) { return r.ok; }); // 手がかりに全部合う。どの地図でも、そこには宝（貝がら）がある
      const win = hit && (state.kind === 'shell' ? state.found.length + 1 === levels.SHELLS : state.found.length + 1 === state.goals.length);
      state.demo = null;
      state.lastResult = null;
      state.check = { pos: pos, at: now, results: results, hit: hit, win: win, fromCross: fromCross, slow: state.kind !== 'shell' && (fromCross || hit) };
    }

    function walkStart(i) {
      const c = state.check;
      return c.at + 0.12 + i * (c.slow ? WALK + WALK_GAP : GUESS_STAGGER);
    }

    function walkLen() { return state.check.slow ? WALK : GUESS_WALK; }

    function walkProgress(i) {
      if (!state.check) return 0;
      return geo.clamp((now - walkStart(i)) / walkLen(), 0, 1);
    }

    function finishCheck() {
      const check = state.check;
      if (!check || check.win) return;
      if (check.hit) {
        state.found.push({ pos: check.pos, at: now });
        state.check = null;
        touched();
        return;
      }
      const before = starNow();
      state.spots.push({ pos: check.pos, at: now, crab: check.fromCross });
      check.results.forEach(function (r) {
        const dup = state.dots.some(function (d) { return d.mark === r.mark && geo.dist(d.pos, r.end) < 0.05; });
        if (!dup) state.dots.push({ mark: r.mark, pos: r.end, at: now });
      });
      state.lastResult = { ok: check.results.map(function (r) { return r.ok; }), at: now };
      state.check = null;
      state.guesses += 1;
      if (starNow() !== before) state.starAt = now;
      touched();
      // はずれがたまると、輪の道具が1つ使えるようになる
      const tokens = state.unlocks.filter(function (n) { return state.guesses >= n; }).length;
      if (tokens > state.tokens) {
        state.tokens = tokens;
        state.tokenAt = now + 0.2;
        // 輪の引き方をまだ知らないうちは、すぐにおてほんを見せる
        if (!everDrewRing) state.quietSince = now - IDLE_BEFORE_DEMO + 1.0;
      }
    }

    function tick() {
      if (state.title || digging) return; // タイトルと面3のあいだは、地図の面を進めない
      if (state.startAt === null) {
        state.startAt = now;
        // 1まいめの地図は、見せ終えたらすぐにおてほんを出す（やることが新しいので）
        state.quietSince = state.levelIndex === 0 ? now - IDLE_BEFORE_DEMO + 2.2 : now;
      }
      const check = state.check;
      if (check && state.wonAt < 0) {
        const walked = walkStart(check.results.length - 1) + walkLen();
        if (check.win) {
          if (now >= walked + 0.15) {
            state.wonAt = now; // 足あとは、宝といっしょに残す
            state.found.push({ pos: check.pos, at: now });
            state.treasure = check.pos;
            run.set(state.face - 1, state.levelIndex, starNow());
          }
        } else if (now >= walked + (check.hit ? 0.12 : check.slow ? HOLD_AFTER_WALK : GUESS_HOLD)) {
          finishCheck();
        }
      }
      if (state.demo && now - state.demo.at > state.demo.len) {
        state.demo = null;
        touched();
      }
      if (!state.demo && !state.drag && !state.check && state.wonAt < 0 && now - state.quietSince > IDLE_BEFORE_DEMO) {
        // おてほんは、やり方をまだ知らないことにだけ出す
        if (!everDrewRing && focusMark()) startPullDemo(focusMark());
        else if (state.guesses === 0 && ringCount() === 0) startTapDemo();
        else touched();
      }
      if (state.foundWiggle && now - state.foundWiggle.at > 0.4) state.foundWiggle = null;
      if (state.wiggle && now - state.wiggle.at > 0.4) state.wiggle = null;
    }

    // ---- 描画 ----

    function drawIsland() {
      isle.draw(ctx, view, { x: view.cx, y: view.cy, u: view.scale, r: function (a) { return shoreRadius(a) * view.scale; } }, now);
      if (view.boat) Euclid.titleScreenArt.afloat(ctx, view.boat.x + Math.sin(now * 0.4) * view.boat.u * 0.3, view.boat.y, view.boat.u, now);
    }

    function strokeCircle(center, steps, color, solid, alpha) {
      const c = toScreen(center);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = solid ? 7 : 5;
      ctx.setLineDash(solid ? [] : [10, 9]);
      ctx.beginPath();
      ctx.arc(c.x, c.y, steps * view.scale, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = solid ? 4 : 3;
      ctx.stroke();
      ctx.restore();
    }

    function drawCircles() {
      state.landmarks.forEach(function (m) {
        if (m.radius === 0) return;
        if (state.drag && state.drag.active && state.drag.mark === m) return; // 引き直し中は新しい輪だけ見せる
        // 手がかりと違う歩数の輪は、点線のまま残す（どの×も通らないのが見える）
        strokeCircle(m.pos, m.radius, TINT[m.id], isDone(m), isDone(m) ? 1 : 0.6);
        if (m.doneAt >= 0 && now - m.doneAt < 0.6) {
          const t = (now - m.doneAt) / 0.6;
          const c = toScreen(m.pos);
          ctx.save();
          ctx.globalAlpha = 1 - t;
          ctx.strokeStyle = TINT[m.id];
          ctx.lineWidth = 10 * (1 - t) + 2;
          ctx.beginPath();
          ctx.arc(c.x, c.y, m.radius * view.scale + t * 14, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
      });
    }

    // 足あとが着いた場所のしるし。どれも、その目印からちょうど手がかりの歩数のところにある。
    // 輪（またはおてほんの輪）がちょうどその歩数になると、しるしが全部その輪の上に乗る
    function drawDots() {
      if (state.kind === 'shell' && state.wonAt >= 0) return; // しるしは、貝がらの輪に置きかわる
      const live = liveRing();
      const demo = state.demo && state.demo.kind === 'pull' ? state.demo : null;
      state.dots.forEach(function (d) {
        const m = d.mark;
        const dragging = live && live.mark === m;
        if (isDone(m) && !dragging) return; // 輪がそろえば、しるしは輪に置きかわる
        const s = toScreen(d.pos);
        let glow = dragging && live.steps === m.steps;
        if (demo && demo.mark === m && demoSteps() === m.steps) glow = true;
        const pop = easeOutBack((now - d.at) / 0.3);
        ctx.save();
        ctx.translate(s.x, s.y);
        const age = now - d.at;
        if (age < 1.8) {
          // できたばかりのしるしは、波紋で目を引く（「足あとはここに着いた」）
          const rt = (age * 1.1) % 1;
          ctx.save();
          ctx.globalAlpha = 0.8 * (1 - rt) * (1 - age / 1.8);
          ctx.strokeStyle = TINT[m.id];
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 8 + rt * 18, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
        ctx.scale(pop, pop);
        if (glow) {
          ctx.fillStyle = 'rgba(255, 221, 87, 0.9)';
          ctx.beginPath();
          ctx.arc(0, 0, 17 + Math.sin(now * 9) * 2.5, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = TINT[m.id];
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
    }

    function drawSpots() {
      state.spots.forEach(function (spot) {
        const s = toScreen(spot.pos);
        const t = easeOut((now - spot.at) / 0.45);
        ctx.save();
        ctx.translate(s.x, s.y);
        if (spot.crab) {
          drawHole(ctx, view.icon);
          ctx.translate(0, -view.icon * 0.22 * t + Math.sin(now * 5 + s.x) * 1.5);
          ctx.scale(t, t);
          drawCrab(ctx, view.icon);
        } else {
          // 確かめて、ちがった場所のあと
          ctx.globalAlpha = 0.75;
          drawHole(ctx, view.icon * 0.42);
        }
        ctx.restore();
      });
      if (state.check && state.wonAt < 0) {
        const s = toScreen(state.check.pos);
        const t = easeOutBack((now - state.check.at) / 0.25);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.scale(t, t);
        drawHole(ctx, view.icon * (state.check.slow ? 1 : 0.6));
        ctx.restore();
      }
    }

    function drawFootsteps(center, angle, steps, color, reach) {
      const c = toScreen(center);
      const size = geo.clamp(view.scale * 0.42, 14, 30);
      for (let k = 1; k <= steps; k++) {
        if (reach !== undefined && k - 0.5 > reach) break;
        const along = (k - 0.5) * view.scale;
        const side = (k % 2 === 0 ? 1 : -1) * view.scale * 0.13;
        ctx.save();
        ctx.translate(c.x + Math.cos(angle) * along - Math.sin(angle) * side, c.y + Math.sin(angle) * along + Math.cos(angle) * side);
        ctx.rotate(angle + Math.PI / 2);
        drawFoot(ctx, size, color);
        ctx.restore();
      }
    }

    function drawBubble(x, y, r, steps, color, filled) {
      ctx.save();
      ctx.fillStyle = filled ? color : '#fff';
      ctx.strokeStyle = filled ? '#fff' : color;
      ctx.lineWidth = r * 0.15;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = filled ? '#fff' : color;
      ctx.font = '800 ' + Math.round(r * 1.15) + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(steps), x, y + r * 0.08);
      ctx.restore();
    }

    // 確かめ: 各目印から、手がかりの歩数ちょうどの足あとが、その場所へ向かって歩く
    function drawWalks() {
      const check = state.check;
      if (!check) return;
      const target = toScreen(check.pos);
      check.results.forEach(function (r, i) {
        const p = walkProgress(i);
        if (p <= 0) return;
        const m = r.mark;
        const from = toScreen(m.pos);
        const end = toScreen(r.end);
        const reach = m.steps * easeInOut(p);
        const hx = from.x + Math.cos(r.angle) * reach * view.scale;
        const hy = from.y + Math.sin(r.angle) * reach * view.scale;
        ctx.save();
        ctx.strokeStyle = TINT[m.id];
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 3;
        ctx.setLineDash([2, 8]);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.restore();
        drawFootsteps(m.pos, r.angle, m.steps, TINT[m.id], reach);
        if (p < 1) {
          ctx.fillStyle = TINT[m.id];
          ctx.beginPath();
          ctx.arc(hx, hy, 6, 0, TAU);
          ctx.fill();
          return;
        }
        const since = now - walkStart(i) - walkLen();
        const pop = easeOutBack(since / 0.25);
        if (!r.ok) {
          // 足あとの終わりと、確かめている場所とのずれ
          ctx.save();
          ctx.strokeStyle = 'rgba(90,90,90,0.75)';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(end.x, end.y);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
          ctx.restore();
          ctx.save();
          ctx.translate(end.x, end.y);
          ctx.scale(pop, pop);
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(0, 0, 7.5, 0, TAU);
          ctx.fill();
          ctx.fillStyle = TINT[m.id];
          ctx.beginPath();
          ctx.arc(0, 0, 5.2, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        if (check.slow) {
          const mx = (from.x + end.x) / 2 - Math.sin(r.angle) * view.scale * 0.42;
          const my = (from.y + end.y) / 2 + Math.cos(r.angle) * view.scale * 0.42;
          const br = geo.clamp(view.scale * 0.26, 14, 20);
          ctx.save();
          ctx.translate(mx, my);
          ctx.scale(pop, pop);
          drawBubble(0, 0, br, m.steps, r.ok ? TINT[m.id] : '#8a8a8a', r.ok);
          ctx.restore();
        }
      });
    }

    function drawCandidates() {
      if (state.wonAt >= 0 || (state.check && state.check.slow)) return; // じっくり確かめるあいだは、その場所だけを見せる
      const a = geo.clamp(view.scale * 0.2, 10, 16);
      candidates().forEach(function (c, i) {
        const s = toScreen(c.pos);
        ctx.save();
        ctx.translate(s.x, s.y);
        if (c.glow) {
          // 引いている輪が、いまこの×をちょうど通っている
          ctx.fillStyle = 'rgba(255, 221, 87, 0.85)';
          ctx.beginPath();
          ctx.arc(0, 0, a * 2.1 + Math.sin(now * 9) * 2, 0, TAU);
          ctx.fill();
        }
        const beat = c.glow ? 1.25 : 1 + 0.08 * Math.sin(now * 4 + i);
        ctx.save();
        ctx.scale(beat, beat);
        drawCross(ctx, a);
        ctx.restore();
        if (!c.glow) {
          const bob = Math.sin(now * 3 + i * 1.7) * 3;
          ctx.font = '800 ' + Math.round(a * 2) + 'px ' + FONT;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.lineWidth = 5;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = '#fff';
          ctx.strokeText('?', 0, -a * 1.5 + bob);
          ctx.fillStyle = '#7a4b12';
          ctx.fillText('?', 0, -a * 1.5 + bob);
        }
        ctx.restore();
      });
    }

    function drawKnob(x, y, r, color, big) {
      ctx.save();
      ctx.translate(x, y);
      if (big) ctx.scale(1.15, 1.15);
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.rotate(0.2);
      drawFoot(ctx, r * 1.25, '#fff');
      ctx.restore();
    }

    // 向きを示す小さな矢じり（引っぱる向き）
    function drawChevrons(x, y, angle, size, color, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass === 0 ? '#fff' : color;
        ctx.lineWidth = pass === 0 ? size * 0.5 : size * 0.26;
        for (let i = 0; i < 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * size * 0.75 - size * 0.3, -size * 0.45);
          ctx.lineTo(i * size * 0.75 + size * 0.15, 0);
          ctx.lineTo(i * size * 0.75 - size * 0.3, size * 0.45);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 地図の行が現れるのに合わせて、島の目印も1つずつはねる（どの絵がどの目印かをつなぐ）
    function introHop(idx) {
      if (state.startAt === null) return 0;
      const t = (now - state.startAt - 0.3 - idx * 0.5) / 0.5;
      return t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
    }

    function drawLandmarks() {
      const focus = focusMark();
      state.landmarks.forEach(function (m, idx) {
        const s = toScreen(m.pos);
        const drag = state.drag && state.drag.mark === m ? state.drag : null;
        const pressed = drag && !drag.active;
        const wig = state.wiggle && state.wiggle.mark === m ? Math.sin((now - state.wiggle.at) * 40) * 0.12 * (1 - (now - state.wiggle.at) / 0.4) : 0;
        const hop = introHop(idx);

        if (hop > 0) {
          ctx.save();
          ctx.globalAlpha = 0.6 * hop;
          ctx.strokeStyle = TINT[m.id];
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(s.x, s.y - view.icon * 0.4, view.icon * (0.8 + 0.25 * hop), 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
        if (pressed) {
          // 押しているあいだ、足もとから輪が広がる（「ここから引っぱると輪になる」の合図）
          for (let i = 0; i < 2; i++) {
            const t = ((now - drag.at) * 0.9 + i * 0.5) % 1;
            ctx.save();
            ctx.globalAlpha = 0.75 * (1 - t);
            ctx.strokeStyle = TINT[m.id];
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 10 + t * view.scale * 1.1, 0, TAU);
            ctx.stroke();
            ctx.restore();
          }
        }

        ctx.save();
        ctx.translate(s.x, s.y - hop * view.icon * 0.28);
        ctx.rotate(wig);
        if (pressed) ctx.scale(1.08, 0.92);
        ICONS[m.id](ctx, view.icon);
        ctx.restore();

        // 輪の中心がどこかを、小さな杭で示す
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 7, 0, TAU);
        ctx.fill();
        ctx.fillStyle = TINT[m.id];
        ctx.beginPath();
        ctx.arc(s.x, s.y, 4.5, 0, TAU);
        ctx.fill();

        // 取っ手: 輪を引ける目印のうち、まだ輪がそろっていないものに付く
        const demoHere = state.demo && state.demo.kind === 'pull' && state.demo.mark === m;
        if (!canDraw(m) || isDone(m) || (drag && drag.active) || demoHere || busy()) return;
        const r = knobRadiusPx() * easeOutBack((now - state.tokenAt) / 0.35);
        if (r <= 0) return;
        if (pressed) {
          drawKnob(drag.finger.x, drag.finger.y, r, TINT[m.id], true);
          return;
        }
        const k = knobPos(m);
        if (!everDrewRing && m === focus && !state.demo && !state.drag) {
          // 輪の引き方をまだ知らないうちは、取っ手が引っぱる向きへ行ったり来たりする
          const a = pullAngle(m);
          ctx.save();
          ctx.strokeStyle = TINT[m.id];
          ctx.globalAlpha = 0.7;
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.setLineDash([1, 9]);
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(k.x, k.y);
          ctx.stroke();
          ctx.restore();
          drawChevrons(k.x + Math.cos(a) * (r + 12), k.y + Math.sin(a) * (r + 12), a, 12, TINT[m.id], 0.35 + 0.6 * knobBob());
        }
        drawKnob(k.x, k.y, r, TINT[m.id], false);
      });
    }

    function drawRingPreview(m, steps, angle, alpha) {
      const color = TINT[m.id];
      strokeCircle(m.pos, steps, color, true, alpha);
      const c = toScreen(m.pos);
      const ex = c.x + Math.cos(angle) * steps * view.scale;
      const ey = c.y + Math.sin(angle) * steps * view.scale;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha * 0.5;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = alpha;
      drawFootsteps(m.pos, angle, steps, color);
      ctx.restore();
      return { x: ex, y: ey };
    }

    function drawDrag() {
      const drag = state.drag;
      if (!drag || !drag.active || drag.steps < 1) return;
      const m = drag.mark;
      const end = drawRingPreview(m, drag.steps, drag.angle, 0.95);
      drawKnob(end.x, end.y, knobRadiusPx() * 0.8, TINT[m.id], false);
      // 数字は指に隠れないよう、指の上（画面の上端では下）に出す
      const above = drag.finger.y - 70 > view.top + 10;
      drawBubble(geo.clamp(drag.finger.x, 34, view.w - 34), drag.finger.y + (above ? -70 : 78), 26, drag.steps, TINT[m.id], drag.steps === m.steps);
    }

    // 引き方のおてほんが、いま何歩ぶん引いているか
    function demoSteps() {
      const demo = state.demo;
      if (!demo || demo.kind !== 'pull') return 0;
      return geo.snapSteps(easeInOut((now - demo.at - 0.75) / 1.5) * demo.mark.steps, MAX_STEPS);
    }

    // 指のおてほん（文字で説明しないため）
    //   tap : 島をタップして「ここかな？」と確かめる
    //   pull: 取っ手を押さえて、歩数ぶん引っぱると輪になる
    function drawDemo() {
      const demo = state.demo;
      if (!demo || (state.drag && state.drag.active) || busy()) return;
      const t = now - demo.at;
      const fade = geo.clamp(Math.min(1, t / 0.25, (demo.len - t) / 0.4), 0, 1);
      const handSize = geo.clamp(view.icon * 0.95, 44, 70);
      const approach = 1 - easeOut(t / 0.55);
      const pressing = t > 0.55;
      ctx.save();
      ctx.globalAlpha = fade;
      if (demo.kind === 'tap') {
        const s = toScreen(demo.pos);
        if (pressing) {
          for (let i = 0; i < 2; i++) {
            const rt = ((t - 0.55) * 1.1 + i * 0.5) % 1;
            ctx.save();
            ctx.globalAlpha = fade * 0.8 * (1 - rt);
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 8 + rt * view.scale * 0.7, 0, TAU);
            ctx.stroke();
            ctx.restore();
          }
          const bob = Math.sin(now * 4) * 3;
          ctx.font = '800 ' + Math.round(view.icon * 0.7) + 'px ' + FONT;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.lineWidth = 6;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = '#fff';
          ctx.strokeText('?', s.x, s.y - view.icon * 0.45 + bob);
          ctx.fillStyle = '#7a4b12';
          ctx.fillText('?', s.x, s.y - view.icon * 0.45 + bob);
        }
        const dip = pressing && (t - 0.55) % 0.9 < 0.18 ? 5 : 0; // とん、とん、と押す
        ctx.translate(s.x + approach * 46, s.y + approach * 60 + dip);
        drawHand(ctx, handSize);
        ctx.restore();
        return;
      }
      const m = demo.mark;
      const a = pullAngle(m);
      const c = toScreen(m.pos);
      const len = easeInOut((t - 0.75) / 1.5) * m.steps; // 0.75秒で押さえ、1.5秒かけて引く
      const steps = demoSteps();
      const tipX = c.x + Math.cos(a) * len * view.scale;
      const tipY = c.y + Math.sin(a) * len * view.scale;
      if (steps >= 1) drawRingPreview(m, steps, a, 0.75 * fade);
      drawKnob(tipX, tipY, knobRadiusPx(), TINT[m.id], pressing);
      if (steps >= 1) {
        const above = tipY - 64 > view.top + 10;
        drawBubble(geo.clamp(tipX, 34, view.w - 34), tipY + (above ? -64 : 96), 22, steps, TINT[m.id], steps === m.steps);
      }
      ctx.translate(tipX + approach * 46, tipY + approach * 60 + (pressing ? 0 : -6));
      drawHand(ctx, handSize);
      ctx.restore();
    }

    // 見つけた貝がらと宝
    function drawFound() {
      state.found.forEach(function (f, i) {
        if (state.kind !== 'shell' && state.wonAt >= 0 && i === state.found.length - 1) return; // さいごの宝は drawWin が描く
        const s = toScreen(f.pos);
        const k = easeOutBack((now - f.at) / 0.4);
        const w = state.foundWiggle && state.foundWiggle.found === f ? now - state.foundWiggle.at : 9;
        ctx.save();
        ctx.translate(s.x, s.y);
        if (state.kind !== 'shell') drawHole(ctx, view.icon);
        if (w < 0.4) ctx.rotate(Math.sin(w * 40) * 0.2 * (1 - w / 0.4));
        ctx.scale(k, k);
        if (state.kind === 'shell') drawShell(ctx, view.scale * 0.72);
        else drawChest(ctx, view.icon * 0.9);
        ctx.restore();
      });
    }

    // 貝がらを5こ見つけたら、木から3歩の線が1しゅうして、のこりの貝がらも出てくる（どこも木から3歩）
    function drawSweep() {
      if (state.kind !== 'shell' || state.wonAt < 0) return;
      const m = state.landmarks[0];
      const c = toScreen(m.pos);
      const last = state.found[state.found.length - 1].pos;
      const a0 = Math.atan2(last.y - m.pos.y, last.x - m.pos.x);
      const p = easeInOut((now - state.wonAt - 0.2) / SWEEP);
      const R = m.steps * view.scale;
      ctx.save();
      ctx.lineCap = 'round';
      [['rgba(255,255,255,0.85)', 9], [TINT[m.id], 5]].forEach(function (st) {
        ctx.strokeStyle = st[0];
        ctx.lineWidth = st[1];
        ctx.beginPath();
        ctx.arc(c.x, c.y, R, a0, a0 + p * TAU);
        ctx.stroke();
      });
      // 見つけた貝がらのあいだを、ほぼ同じ間隔でうめる
      const on = state.found.map(function (f) { return (Math.atan2(f.pos.y - m.pos.y, f.pos.x - m.pos.x) - a0 + TAU * 2) % TAU; })
        .map(function (v) { return v > TAU - 1e-6 ? 0 : v; }).sort(function (x, y) { return x - y; }).concat([TAU]);
      const turns = [];
      for (let i = 0; i + 1 < on.length; i++) {
        const n = Math.max(1, Math.round((on[i + 1] - on[i]) / 0.26));
        for (let j = 1; j < n; j++) turns.push(on[i] + ((on[i + 1] - on[i]) * j) / n);
      }
      for (let i = 0; i < turns.length; i++) {
        const turn = turns[i];
        if (turn > p * TAU) break;
        const pos = { x: m.pos.x + Math.cos(a0 + turn) * m.steps, y: m.pos.y + Math.sin(a0 + turn) * m.steps };
        const s = toScreen(pos);
        const k = easeOutBack(geo.clamp((p * TAU - turn) / 0.5, 0, 1));
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.scale(k, k);
        drawShell(ctx, view.scale * 0.6);
        ctx.restore();
      }
      ctx.restore();
      if (p < 1) {
        const a = a0 + p * TAU;
        ctx.save();
        ctx.strokeStyle = TINT[m.id];
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(a) * R, c.y + Math.sin(a) * R);
        ctx.stroke();
        ctx.restore();
        drawFootsteps(m.pos, a, m.steps, TINT[m.id]);
      }
    }

    // 宝を2つとも見つけたら、2つの輪を見せる（どちらの輪も通る所が、ちょうど2か所ある）
    function drawPairRings() {
      if (state.kind !== 'pair' || state.wonAt < 0) return;
      state.landmarks.forEach(function (m, i) {
        if (isDone(m)) return;
        const k = geo.clamp((now - state.wonAt - 0.3 - i * 0.4) / 0.6, 0, 1);
        if (k > 0) strokeCircle(m.pos, m.steps * easeOut(k), TINT[m.id], true, k);
      });
    }

    // 問題文。島の上に、その地図を解き終えるまで出しておく
    function drawTask() {
      if (state.wonAt >= 0) return;
      const t = view.task;
      const lines = levels.taskText(state.kind, state.landmarks, state.found.length);
      let fs = t.fs;
      ctx.save();
      ctx.font = '800 ' + fs + 'px ' + FONT;
      let w = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
      const room = t.w - fs * 1.4;
      if (w > room) { // 長い文は、幅におさまる大きさにする
        fs *= room / w;
        w = room;
        ctx.font = '800 ' + fs + 'px ' + FONT;
      }
      const lh = fs * 1.45;
      const bh = lh * lines.length + fs * 0.7;
      scenery.wood(ctx, t.x, t.y + bh / 2, w + fs * 1.6, bh, { lineWidth: 3 });
      ctx.fillStyle = '#5a3d1c';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach(function (l, i) { ctx.fillText(l, t.x, t.y + fs * 0.35 + lh * (i + 0.5)); });
      ctx.restore();
    }

    function drawWin() {
      if (state.wonAt < 0) return;
      if (state.kind !== 'shell') drawWonChest();
      drawWinButtons(now - state.wonAt - winDelay());
    }

    function drawWonChest() {
      const t = now - state.wonAt;
      const s = toScreen(state.treasure);
      const rise = easeOutBack(t / 0.6);
      ctx.save();
      ctx.translate(s.x, s.y);
      drawHole(ctx, view.icon);
      ctx.save();
      ctx.rotate(now * 0.8);
      ctx.globalAlpha = 0.9 * geo.clamp(t / 0.4, 0, 1);
      ctx.fillStyle = '#ffe680';
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        const rr = view.icon * (0.95 + 0.12 * Math.sin(now * 4 + i));
        ctx.save();
        ctx.translate(Math.cos(a) * rr, Math.sin(a) * rr);
        drawStar(ctx, view.icon * 0.16);
        ctx.restore();
      }
      ctx.restore();
      ctx.translate(0, -view.icon * 0.2 * rise);
      ctx.scale(rise, rise);
      drawChest(ctx, view.icon);
      ctx.restore();
    }

    // t: 星とボタンを出しはじめてからの秒数
    function drawWinButtons(t) {
      // 星（もらえなかったときは、星のあと）
      const mt = (t - 0.7) / 0.45;
      if (mt > 0) {
        const b = nextButton();
        ctx.save();
        // 宝箱に重ならないよう、「つぎへ」の左どなりに出す。
        // 面1では、さいごに出る輪にも重ならないよう、小さくして、横長の画面ではボタンの上、縦長では左の下ぎわに出す
        let mr = geo.clamp(view.h * 0.045, 26, 38);
        if (state.face !== 1) ctx.translate(b.x - b.r * 2.5, b.y - b.r * 0.1);
        else if (view.bar === 0) {
          mr *= 0.85;
          ctx.translate(b.x, b.y - b.r - 6 - mr * 1.5);
        } else {
          mr *= 0.65;
          ctx.translate(b.x - b.r - 6 - mr * 1.1, view.h - 8 - mr * 1.5);
        }
        const k = easeOutBack(mt);
        ctx.scale(k, k);
        ctx.rotate(Math.sin(now * 2.2) * 0.06);
        drawStarSeat(ctx, mr * 1.15, starNow());
        ctx.restore();
      }

      const bt = (t - 1.1) / 0.35;
      if (bt > 0) {
        const b = nextButton();
        const k = easeOutBack(bt);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(k, k);
        scenery.playButton(ctx, b.r, false);
        ctx.restore();
      }
    }

    // 手がかりは、宝の地図の切れはし1枚。3つの目印から、同じ1つの×へ点線の道がのびている。
    // 数は、×（宝）からその目印までの歩数。×が1つなのは、宝が1か所だから。
    // 面のはじめに、3行が1行ずつ書きこまれる（まず条件をぜんぶ見せて、考えさせる）
    function drawHints() {
      const sh = view.sheet;
      const rh = sh.rh;
      const pad = sh.pad;
      const shape = state.scrap;
      const INK = '#4a2f14';
      const crossX = sh.w - pad - rh * 0.6;
      const crossY = sh.h / 2;
      const crossA = rh * 0.3;
      const sinceStart = state.startAt === null ? 0 : now - state.startAt;
      // 面1の地図2: 1つ見つけると、×が2つになる（この地図に合う所は、2か所ある）
      const split = state.kind === 'pair' && state.found.length ? easeOut((now - state.found[0].at) / 0.5) * rh * 0.5 : 0;
      const crossYs = split ? [crossY - split, crossY + split] : [crossY];

      ctx.save();
      ctx.translate(sh.x + sh.w / 2, sh.y + sh.h / 2);
      ctx.rotate(shape.tilt);
      ctx.translate(-sh.w / 2, -sh.h / 2);
      drawPaper(ctx, sh.w, sh.h, shape);

      state.landmarks.forEach(function (m, idx) {
        const yc = pad + rh * (idx + 0.5);
        const startX = pad + rh * 2.5;
        const done = isDone(m);
        const reveal = geo.clamp((sinceStart - 0.3 - idx * 0.5) / 0.45, 0, 1);
        if (reveal <= 0) return;
        const pop = 0.8 + 0.2 * easeOutBack((sinceStart - 0.3 - idx * 0.5) / 0.45);

        // 行のしるしは「確かめた場所が、この手がかりに合ったか」だけを表す
        let badge = '';
        let shakeX = 0;
        if (state.check) {
          if (idx < state.check.results.length && walkProgress(idx) >= 1) {
            badge = state.check.results[idx].ok ? 'ok' : 'miss';
            const st = now - walkStart(idx) - walkLen();
            if (badge === 'miss' && st < 0.5) shakeX = Math.sin(st * 44) * 6 * (1 - st / 0.5);
          }
        } else if (state.lastResult && now - state.lastResult.at < 1.6 && idx < state.lastResult.ok.length) {
          badge = state.lastResult.ok[idx] ? 'ok' : 'miss';
        }

        // 目印から×へつづく、インクの点線の道（どの行の道も、同じ×に着く）
        ctx.save();
        ctx.fillStyle = INK;
        const endX = crossX - crossA * 1.5;
        const midX = (startX + endX) / 2;
        const dots = 7;
        ctx.globalAlpha = 0.75;
        crossYs.forEach(function (cy) {
          const endY = cy + (yc - cy) * 0.22;
          for (let i = 0; i <= dots; i++) {
            if (i / dots > reveal) break;
            const t = i / dots;
            const px = (1 - t) * (1 - t) * startX + 2 * (1 - t) * t * midX + t * t * endX;
            const py = (1 - t) * (1 - t) * yc + 2 * (1 - t) * t * yc + t * t * endY;
            ctx.beginPath();
            ctx.arc(px, py, rh * 0.036, 0, TAU);
            ctx.fill();
          }
        });
        ctx.restore();

        ctx.save();
        ctx.translate(shakeX, 0);
        ctx.globalAlpha = reveal;
        if (done) {
          // 手がかりどおりの輪が引けた行は、色の帯
          ctx.save();
          ctx.globalAlpha = 0.3;
          ctx.fillStyle = TINT[m.id];
          roundRect(ctx, pad * 0.45, yc - rh * 0.45, rh * 2.45, rh * 0.9, rh * 0.3);
          ctx.fill();
          ctx.restore();
        }
        ctx.translate(pad + rh * 1.2, yc);
        ctx.scale(pop, pop);
        ctx.translate(-(pad + rh * 1.2), -yc);

        // 目印の絵
        ctx.save();
        ctx.translate(pad + rh * 0.6, m.id === 'rock' ? yc + rh * 0.08 : yc + rh * 0.38);
        ICONS[m.id](ctx, rh * (m.id === 'palm' ? 0.56 : 0.66));
        ctx.restore();

        // 足あとと歩数
        ctx.save();
        ctx.translate(pad + rh * 1.36, yc);
        ctx.rotate(0.25);
        drawFoot(ctx, rh * 0.6, TINT[m.id]);
        ctx.restore();
        ctx.fillStyle = badge === 'miss' ? 'rgba(74,47,20,0.4)' : INK;
        ctx.font = '700 italic ' + Math.round(rh * 0.78) + 'px Georgia, "Times New Roman", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(m.steps), pad + rh * 2.0, yc + rh * 0.03);
        if (badge === 'miss') {
          ctx.save();
          ctx.translate(pad + rh * 2.0, yc);
          drawStrike(ctx, rh * 0.36);
          ctx.restore();
        }
        if (badge === 'ok') {
          ctx.translate(pad * 0.4 + rh * 0.14, yc - rh * 0.2);
          drawCheck(ctx, rh * 0.2);
        }
        ctx.restore();
      });

      // 宝の場所の×（貝がらの地図では、貝がら）。見つけた宝は、宝箱の絵に変わる
      const crossSince = sinceStart - 0.15;
      if (crossSince > 0) {
        const k = easeOutBack(crossSince / 0.35);
        crossYs.forEach(function (cy, i) {
          ctx.save();
          ctx.translate(crossX, cy);
          ctx.scale(k, k);
          if (state.kind === 'shell') drawShell(ctx, rh * 0.72);
          else if (state.kind === 'pair' && i < state.found.length) {
            ctx.translate(0, rh * 0.28);
            drawChest(ctx, rh * 0.62);
          } else drawInkCross(ctx, crossA);
          ctx.restore();
        });
      }
      ctx.restore();
    }

    // 輪の道具と、いま宝を見つけたらもらえる星。
    // 輪を引くと、道具が1つ減って、星がなくなるのが見える
    function drawTools() {
      const hud = view.hud;
      const r = hud.r;
      const used = state.landmarks.filter(function (m) { return m.radius > 0; })
        .sort(function (a, b) { return a.ringAt - b.ringAt; });
      // 星
      const since = now - state.starAt;
      ctx.save();
      ctx.translate(hud.x + r * 1.1, hud.y - r * 0.2);
      if (since < 0.5) {
        ctx.rotate(Math.sin(since * 40) * 0.25 * (1 - since / 0.5));
        const k = 1 + 0.25 * Math.sin((since / 0.5) * Math.PI);
        ctx.scale(k, k);
      }
      drawStarSeat(ctx, r * 1.1, starNow());
      ctx.restore();
      if (state.kind === 'shell') {
        // 見つけた貝がらの数
        for (let i = 0; i < levels.SHELLS; i++) {
          const full = i < state.found.length;
          ctx.save();
          ctx.translate(hud.x + r * 3.7 + i * r * 2.15, hud.y);
          ctx.fillStyle = full ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.18)';
          ctx.strokeStyle = full ? '#fff' : 'rgba(255,255,255,0.6)';
          ctx.lineWidth = 2.5;
          if (!full) ctx.setLineDash([4, 5]);
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.9, 0, TAU);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          if (full) drawShell(ctx, r * 1.15);
          ctx.restore();
        }
        return;
      }
      // 輪の道具（目印の数だけ）
      for (let i = 0; i < state.landmarks.length; i++) {
        const x = hud.x + r * 3.9 + i * r * 2.5;
        const y = hud.y;
        ctx.save();
        ctx.translate(x, y);
        if (i < used.length) {
          // 使った道具: その輪の色
          ctx.fillStyle = TINT[used[i].id];
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.lineWidth = r * 0.16;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.55, 0, TAU);
          ctx.stroke();
        } else if (i < state.tokens) {
          // 使える道具
          const k = easeOutBack((now - state.tokenAt) / 0.4) * (1 + 0.06 * Math.sin(now * 4 + i));
          ctx.scale(Math.max(k, 0.01), Math.max(k, 0.01));
          ctx.shadowColor = 'rgba(0,0,0,0.25)';
          ctx.shadowBlur = 6;
          ctx.shadowOffsetY = 2;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, TAU);
          ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.strokeStyle = '#3a3a3a';
          ctx.lineWidth = r * 0.16;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.55, 0, TAU);
          ctx.stroke();
          ctx.fillStyle = '#3a3a3a';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.13, 0, TAU);
          ctx.fill();
        } else {
          // まだ使えない道具
          ctx.setLineDash([4, 5]);
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.9, 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawTitle() {
      const t = titleLayout();
      const since = now - state.titleAt;
      const INK = '#4a2f14';
      const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif';
      // 後ろの島を少し沈める
      const m = Math.min(view.w, view.h), sway = Math.sin(now * 0.9) * 0.03;
      [[view.w, 0, -1, 1], [0, view.h, 1, -1], [view.w, view.h, -1, -1]].forEach(function (c, i) {
        ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(c[2], c[3]); scenery.cornerFronds(ctx, m * 0.23, sway * (i % 2 ? 1 : -1)); ctx.restore();
        if (!i) return;
        [[0.06, 0.05, 0.05, '#ff7d92', '#d3204f'], [0.13, 0.035, 0.034, '#ffd05a', '#f07f1e']].slice(i - 1).forEach(function (f, k) {
          ctx.save(); ctx.translate(c[0] + c[2] * f[0] * m, c[1] + c[3] * f[1] * m); scenery.hibiscus(ctx, f[2] * m, k + i, f[3], f[4]); ctx.restore();
        });
      });

      const k = 0.85 + 0.15 * easeOutBack(since / 0.5);
      ctx.save();
      ctx.translate(t.x, t.y + Math.sin(now * 1.4) * 4);
      ctx.rotate(titleScrap.tilt * 0.8);
      ctx.scale(k, k);
      ctx.translate(-t.w / 2, -t.h / 2);
      drawPaper(ctx, t.w, t.h, titleScrap);

      // シリーズ名
      ctx.fillStyle = INK;
      ctx.globalAlpha = 0.75;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 ' + Math.round(t.h * 0.1) + 'px ' + MINCHO;
      ctx.fillText(Euclid.workName, t.w / 2, t.h * 0.15);
      ctx.globalAlpha = 1;

      // 題名「宝の地図」。漢字にはふりがなを付ける（対象の学年がまだ決まっていないため）
      const F = t.h * 0.3;
      const chars = [['宝', 'たから'], ['の', ''], ['地', 'ち'], ['図', 'ず']];
      const pitch = F * 1.12;
      const x0 = t.w / 2 - (pitch * (chars.length - 1)) / 2;
      const ty = t.h * 0.52;
      chars.forEach(function (c, i) {
        const x = x0 + i * pitch;
        ctx.font = '900 ' + Math.round(c[1] ? F : F * 0.8) + 'px ' + MINCHO;
        ctx.fillStyle = INK;
        ctx.fillText(c[0], x, ty + (c[1] ? 0 : F * 0.06));
        if (c[1]) {
          ctx.font = '700 ' + Math.round(F * 0.24) + 'px ' + MINCHO;
          ctx.fillText(c[1], x, ty - F * 0.68);
        }
      });

      // 木から×へつづく点線の道
      const ax = t.w * 0.2, bx = t.w * 0.5, cx2 = t.w * 0.78;
      const ay = t.h * 0.86, by = t.h * 0.74, cy2 = t.h * 0.84;
      ctx.fillStyle = INK;
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        const px = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * bx + u * u * cx2;
        const py = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * by + u * u * cy2;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(px, py, t.h * 0.012, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(t.w * 0.14, t.h * 0.92);
      drawPalm(ctx, t.h * 0.15);
      ctx.restore();
      ctx.save();
      ctx.translate(t.w * 0.84, t.h * 0.84);
      drawInkCross(ctx, t.h * 0.055);
      ctx.restore();
      ctx.restore();

      // はじめるボタン
      const b = titleButton();
      const bk = easeOutBack((since - 0.3) / 0.4) * (1 + 0.06 * Math.sin(now * 4));
      if (bk > 0) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(bk, bk);
        scenery.playButton(ctx, b.r, false);
        ctx.restore();
      }

      scenery.starTotalUnder(ctx, b, run, view.h);
    }

    // 左下の丸: その面の、何まいめの地図か
    function drawLevelDots() {
      for (let i = 0; i < mapCount(state.face); i++) {
        const x = 24 + i * 30;
        const y = view.h - 26;
        const got = run.got(state.face - 1, i);
        if (got) {
          ctx.save();
          ctx.translate(x, y - 1);
          scenery.star(ctx, 10);
          ctx.restore();
        } else if (got === false) scenery.disc(ctx, x, y, 7, '#ff9a3d');
        else {
          ctx.fillStyle = i === state.levelIndex ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.5)';
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, TAU);
          ctx.fill();
        }
      }
    }

    function draw() {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      if (state.title) {
        drawIsland();
        drawLandmarks();
        drawTitle();
        return;
      }
      drawIsland();
      drawCircles();
      drawPairRings();
      drawSweep();
      drawSpots();
      drawDots();
      drawFound();
      drawWalks();
      drawCandidates();
      drawLandmarks();
      drawDrag();
      drawDemo();
      drawWin();
      drawHints();
      drawTools();
      drawLevelDots();
      drawTask();
      Euclid.faceBanner.draw(ctx, view.w, view.h, state.face - 1, FACES, now - state.faceAt);
    }

    function frame(ts) {
      now = ts / 1000;
      tick();
      if (!digging) draw();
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
        if (digging) digging.destroy();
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
        crossings: crossings,
        candidates: candidates,
        snapGuess: snapGuess,
        onLand: onLand,
        ringCount: ringCount,
        canDraw: canDraw,
        run: run,
        dig: function () { return digging && digging.debug; },
        starNow: starNow,
        isDone: isDone,
        focusMark: focusMark,
        nextButton: nextButton,
        titleButton: titleButton,
      },
    };
  }

  Euclid.games = Euclid.games || {};
  // art は、面3（js/treasure-dig.js）と、タイトル画面（js/title-screen.js）、カニのなわばり（js/pizza.js）が使う
  Euclid.games.treasureMap = {
    create: create,
    art: { easeOutBack: easeOutBack, easeOut: easeOut, easeInOut: easeInOut, drawHole: drawHole, drawChest: drawChest, drawStar: drawStar, drawStarSeat: drawStarSeat, drawHand: drawHand },
  };
})(typeof self !== 'undefined' ? self : this);
