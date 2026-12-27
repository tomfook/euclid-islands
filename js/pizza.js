// 「カニのなわばり」（引き継ぎ書の「ピザのまんなか」。?game=pizza。はじめの題名は「われた大皿」）
// — 砂浜のカニたちから同じ遠さの場所を、えさの魚を置いてさがす。
//
// 学びの芯（画面には出さない）: 2つの点から同じ遠さの場所は、2点を結ぶ線に直角で、まんなかを通る、まっすぐな道（垂直二等分線）。
// 3つの点なら、2本の道が交わる所が3点から同じ遠さで、3本目の道もそこを通る（3点を通る輪の中心）。
//
// 遊びの流れ（仮のページで触って決めた。docs/games/pizza.md）:
//   どの面も、カニは同じ速さで走り、先に着いたカニが魚を食べる。同時に着けば「はんぶんこ」で、金の貝がらが残り、カニが喜ぶ。
//   外れた所には、先に着いたカニの色のしるしが残る。えさは少ないほどよい（上限はない）。
//   面1「2ひき」: はんぶんこの貝がらが4つたまると、貝がらを通る道がのびる。3回（1回目は左右に同じ高さ、2回目は少しかたむけ、
//     3回目は大きく動かす。カニは歩いて場所を変える）
//   面2「3びき」: 3問（1問目は答えが内がわ、2・3問目は外がわ）。同じ2ひきの貝がらが、離れて2つたまると、その2ひきの道が出る。
//     道が交わる所に置くと、3びきみんなで はんぶんこして、3びきを通る輪がかかれる
//   面3「じんとり」: 帽子の自分のカニを好きな所に置いて、「よーい ドン」。どの魚も、いちばん近いカニの子ガニが取る。
//     いちばん多く取れば勝ち。走ったあとに、なわばりの色と分かれ目の道と、3本が会う点の輪を見せる。負けたら同じ浜で置き直す。
//     置き直すときは、前の分かれ目がうすく残り、ためした所にとった数が残る。同じ浜で4回負けたら、カニと一緒に動く分かれ目を見せる
//     3回（1回目は相手1ぴき、2・3回目は相手2ひき）
//   面ごとに、えさ（面3は、ためした数）が少なければ星。もらえなかったときは、いくつまでなら星かを出す
//   おまけ: 面3のあと、魚の消えた浜で、3びきを好きに動かす。浜じゅうの子ガニが、いちばん近いカニの色になり、うつるときに跳ねる。
//     3びきから同じ遠さの所に金の貝がらが出る（浜の外に出るか、一直線に並ぶと消える）。勝ち負けは無い。
//     面3のつづきの、しめくくりの場面（夕日のトーテムのまつりと同じ）。画面では「おまけ」と言わず、動かしても、見ているだけでもよい。
//     少したつと、星の合計と矢印が出て、押すと題名に戻る
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 道は、しるしがたまるまで出さない。はんぶんこは、本当に同じ遠さの場所でだけ起こす（指のずれは pizza-levels.js の readTap だけで許す）
//   - 前に置いた所の近くには置けない。決めるのは指の場所だけで、置いたらどうなるかは見ない（見ると、置けなかったことから道の上だと分かる）。
//     面2でふさぐのは、ほぼ同じ場所（0.3歩）だけ。広くふさぐと、答えのそばの貝がらのせいで、答えのあたりに置けなくなる。
//     はんぶんこになったら、貝がらはいつも残す（寄せた先が前の貝がらに近くても、消すことはしない）
//   - 面1の2回目からは、道がかたむき、浜のまんなかを通らない。面2は、答えが3びきの外がわになる問題も出す
//   - 面3は、好きな所に置く。考えなくてもできる置き方（魚のまん中、相手のすぐとなりで魚のまん中の側）では負ける浜だけを出す
//     （はじめは7つの巣あなから選ぶ形だった。考えずに順番に入れても3〜4回で勝てるので、法則を使わずに終わる。2026-12-18 にやめた）
//   - 面3のおてほんの指は、自分のカニを少し引っぱるだけで、勝てる所へは引っぱらない（答えを指さない）
//
// 浜の四角の外がわは、海と砂を画面のはしまで広げ、岩・流木・小石を置く（えさを置けるのも、道となわばりがあるのも、その手前まで。
// 何もない砂のままだと、道が途中で終わって見え、置けそうな砂を押しても何も起きない。草むらは浜に合わないのでやめた。2026-12-18）
//
// 砂の色は、上から下へだけ、ゆるく変える。まんなかを明るくするなど、場所の目印になる変え方はしない（同じ遠さの場所の手がかりに見える）。
// 縦長の画面で海が広く空くときは、水平線と空を出す（horizon）。絵だけで、遊びには関わらない
//
// 場所は「歩」の座標（浜の左上が原点、y は下が正）で持ち、画面への変換は W2S だけが行う。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const L = Euclid.pizzaLevels;
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif';
  const W = L.W;
  const H = L.H;
  const SEA = L.SEA;
  const FACES = 3;
  const hash = L.hash;
  const TOP = 46; // 画面の上の、左上の「ちず」ボタンの分（浜をこれより下に置く）
  const RIM = 0.25; // なわばりの色を、浜の四角からこれだけ外まで作り、ふちの波うち（wob。これより小さい）で切る（歩）
  const SPEED = 5.5; // カニの走る速さ（歩/秒）。どのカニも同じ
  const REACH = 0.75; // カニは、えさのこの手前で止まる（どのカニも同じだけ手前なので、着く順は変わらない）
  const CHEER = 1.6; // 喜ぶ時間（秒）
  const WALK = 1.4; // 面1: 次の回へ、カニが歩いて移る時間（秒）
  const ROAD_GROW = 1.4; // 道がのびる時間（秒）
  const RING_GROW = 1.6; // 輪がかかれる時間（秒）
  const RESULT_GROW = 1.4; // 面3: なわばりと分かれ目が出る時間（秒）
  const BLOCK_SHOW = 1.4; // 置けなかったとき、置けない広さを見せる時間（秒）
  const BABY_T = 2.0; // 面3: 子ガニの速さ。いちばん遅い「1ばんのり」が、これだけの秒で着く（どの子ガニも同じ速さ）
  const BABY_REACH = 0.3; // 面3: 子ガニは、魚のこの手前で止まる
  const IDLE_DEMO = 2.5; // 面3・おまけ: カニをまだ動かしていないとき、これだけ触らないと、おてほんの指が出る（秒）
  const FREE = 4; // おまけの S.face
  const SPREAD = 4.2; // おまけ: はじめに、なわばりの色がカニから広がる速さ（歩/秒。どのカニも同じなので、ぶつかった所が分かれ目になる）
  const LAND = ['#f9a94e', '#86a6ff', '#86cf68']; // おまけ: なわばりの色（砂の上でにごらないよう、カニの色より明るい）
  const LAND_ALPHA = 0.5;
  const BABY = 0.36; // おまけ: 子ガニの大きさ（カニを1として）
  const BABY_IN = 0.15; // おまけ: 子ガニが、出てくる・かくれる時間（秒）
  const HOP = 0.4; // おまけ: 子ガニが、色が変わって跳ねる時間（秒）
  const FADE = 0.55; // おまけ: 面3のさいごの画面が、とけて消える時間（秒）
  const OUT_AT = 3; // おまけ: 題名へ進む矢印が出るまで（秒。夕日のトーテムのまつりと同じ）
  const DEMO_LOOP = 6; // おまけ: おてほん1回の時間（秒）
  const CRAB = [
    { body: '#f28c28', dark: '#a85400', name: 'オレンジ' },
    { body: '#4f6bd8', dark: '#2c3f96', name: 'あお' },
    { body: '#3fa34d', dark: '#1f6a2b', name: 'みどり' },
  ];
  const TITLE = 'カニのなわばり';

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  function easeOutBack(t) {
    t = clamp(t, 0, 1);
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  }

  function rrect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---- 絵（すべて原点に描く） ----

  // カニ。u: 大きさの基準（ピクセル）。k: 色の番号（0 オレンジ、1 あお、2 みどり）
  // o: { facing: 目の向き, mood: '' / 'joy' / 'sad', bob: 走るゆれ（0 なら止まっている）, cheer: 喜んでいる時間（0 なら ふつう）, hat: 帽子, t: 時刻 }
  // 喜ぶときは、はさみを上げて開け閉めし、はねる
  function drawCrab(ctx, u, k, o) {
    o = o || {};
    const facing = o.facing || { x: 0, y: 1 };
    const cheer = o.cheer || 0;
    const bob = o.bob || 0;
    const t = o.t || 0;
    const hop = cheer ? Math.abs(Math.sin(cheer * Math.PI * 3)) * u * 0.45 : 0;
    const c = CRAB[k];
    ctx.save();
    ctx.translate(0, bob * u * 0.08);
    // かげ
    ctx.fillStyle = 'rgba(120, 85, 30, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, u * 0.45, u * (0.7 - (hop / u) * 0.3), u * 0.16, 0, 0, TAU);
    ctx.fill();
    ctx.translate(0, -hop);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = u * 0.12;
    for (let sd = -1; sd <= 1; sd += 2) {
      for (let i = 0; i < 3; i++) {
        const wig = Math.sin(t * 14 + i) * (bob ? 0.12 : 0);
        ctx.beginPath();
        ctx.moveTo(sd * u * 0.45, u * (0.05 + i * 0.16));
        ctx.lineTo(sd * u * (0.85 + wig), u * (0.1 + i * 0.22));
        ctx.lineTo(sd * u * (0.95 + wig), u * (0.38 + i * 0.2));
        ctx.stroke();
      }
    }
    // はさみ
    const up = cheer ? 1 : 0;
    const snap = cheer ? 0.35 + 0.35 * Math.sin(cheer * 22) : 0;
    for (let sd = -1; sd <= 1; sd += 2) {
      const ex = sd * u * (0.62 + up * 0.22);
      const ey = -u * (0.62 + up * 0.45);
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = u * 0.13;
      ctx.beginPath();
      ctx.moveTo(sd * u * 0.4, -u * 0.2);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.save();
      ctx.translate(ex + sd * u * 0.04, ey - u * 0.16);
      ctx.rotate(sd * (0.3 + up * 0.35));
      ctx.fillStyle = c.body;
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = u * 0.07;
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 0.2, u * 0.26, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eed089';
      ctx.beginPath();
      ctx.moveTo(0, -u * 0.2);
      ctx.lineTo(u * (0.06 + snap * 0.12), u * 0.06);
      ctx.lineTo(-u * (0.06 + snap * 0.12), u * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // からだ
    ctx.fillStyle = c.body;
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = u * 0.08;
    ctx.beginPath();
    ctx.ellipse(0, u * 0.05, u * 0.6, u * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.save(); // まるみ: 上は明るく、下はこく
    ctx.clip();
    ctx.fillStyle = art.lin(ctx, 0, -u * 0.37, 0, u * 0.47, [[0, 'rgba(255, 255, 255, 0.4)'], [0.45, 'rgba(255, 255, 255, 0)'], [0.6, 'rgba(60, 10, 0, 0)'], [1, 'rgba(60, 10, 0, 0.28)']]);
    ctx.fillRect(-u, -u, u * 2, u * 2);
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0, u * 0.05, u * 0.6, u * 0.42, 0, 0, TAU);
    ctx.stroke();
    // 目
    for (let sd = -1; sd <= 1; sd += 2) {
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = u * 0.08;
      ctx.beginPath();
      ctx.moveTo(sd * u * 0.18, -u * 0.3);
      ctx.lineTo(sd * u * 0.22, -u * 0.5);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(sd * u * 0.22, -u * 0.55, u * 0.13, 0, TAU);
      ctx.fill();
      if (cheer) { // にっこり目
        ctx.strokeStyle = '#222';
        ctx.lineWidth = u * 0.06;
        ctx.beginPath();
        ctx.arc(sd * u * 0.22, -u * 0.5, u * 0.07, 1.15 * Math.PI, 1.85 * Math.PI);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.arc(sd * u * 0.22 + facing.x * u * 0.04, -u * 0.55 + facing.y * u * 0.04, u * 0.065, 0, TAU);
        ctx.fill();
      }
    }
    // 口
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = u * 0.06;
    ctx.beginPath();
    if (cheer) {
      ctx.fillStyle = '#7a1f1f';
      ctx.arc(0, u * 0.08, u * 0.17, 0.05 * Math.PI, 0.95 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (o.mood === 'joy') {
      ctx.arc(0, u * 0.08, u * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (o.mood === 'sad') {
      ctx.arc(0, u * 0.3, u * 0.14, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    } else {
      ctx.moveTo(-u * 0.1, u * 0.15);
      ctx.lineTo(u * 0.1, u * 0.15);
      ctx.stroke();
    }
    if (o.hat) {
      // じぶんのカニ: 宝の地図の たんけん家と同じ、緑の たんけん帽。目の上にのせる（目をかくさない）
      const r = u * 0.46;
      ctx.save();
      ctx.translate(0, -u * 0.6);
      ctx.fillStyle = '#6fa35a';
      ctx.strokeStyle = '#3d6330';
      ctx.lineWidth = u * 0.05;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.45, r * 1.1, r * 0.24, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.5);
      ctx.quadraticCurveTo(-r * 0.5, -r * 1.2, 0, -r * 1.18);
      ctx.quadraticCurveTo(r * 0.5, -r * 1.2, r * 0.55, -r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#6b4a2b';
      ctx.lineWidth = r * 0.14;
      ctx.beginPath();
      ctx.moveTo(-r * 0.53, -r * 0.6);
      ctx.lineTo(r * 0.53, -r * 0.6);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // 金の貝がら。r: 大きさ
  function drawShell(ctx, r) {
    ctx.fillStyle = '#ffcf3a';
    ctx.strokeStyle = '#a26b00';
    ctx.lineWidth = r * 0.18;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, r * 0.9);
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (1.05 + i * 0.1125);
      ctx.lineTo(Math.cos(a) * r * 1.1, r * 0.4 + Math.sin(a) * r * 1.3);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    for (let i = 1; i < 8; i++) {
      const a = Math.PI * (1.05 + i * 0.1125);
      ctx.moveTo(0, r * 0.8);
      ctx.lineTo(Math.cos(a) * r * 0.95, r * 0.4 + Math.sin(a) * r * 1.15);
    }
    ctx.stroke();
  }

  // えさの魚。split: はんぶんこで2つに分かれた形
  function drawFish(ctx, u, split) {
    const parts = split ? [-1, 1] : [0];
    parts.forEach(function (h) {
      ctx.save();
      ctx.translate(h * u * 0.35, 0);
      ctx.beginPath();
      const cut = h ? 0 : u * 0.4;
      if (h <= 0) {
        ctx.moveTo(-u * 0.9, 0);
        ctx.quadraticCurveTo(-u * 0.4, -u * 0.5, cut, -u * 0.25);
        ctx.lineTo(cut, u * 0.25);
        ctx.quadraticCurveTo(-u * 0.4, u * 0.5, -u * 0.9, 0);
      }
      if (h >= 0) {
        ctx.moveTo(cut, -u * 0.25);
        ctx.lineTo(u * 0.9, -u * 0.45);
        ctx.lineTo(u * 0.9, u * 0.45);
        ctx.lineTo(cut, u * 0.25);
      }
      ctx.fillStyle = '#9fb7c9';
      ctx.strokeStyle = '#4c6577';
      ctx.lineWidth = u * 0.1;
      ctx.lineJoin = 'round';
      ctx.fill();
      ctx.stroke();
      if (h <= 0) {
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.arc(-u * 0.55, -u * 0.05, u * 0.08, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  // おてほんの手（指先が原点。まつりの切り紙と同じ絵）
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

  function drawHeart(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.9);
    ctx.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.6, -r * 1.2, 0, -r * 0.4);
    ctx.bezierCurveTo(r * 0.6, -r * 1.2, r * 1.4, -r * 0.1, 0, r * 0.9);
    ctx.fill();
    ctx.stroke();
  }

  function create(canvas, options) {
    options = options || {};
    const random = options.random || Math.random;
    const ctx = canvas.getContext('2d');
    const view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0 };
    // t: ゲームの時計（秒）。動きはすべてこれで決める
    const S = { title: true, titleAt: 0, t: 0, face: 0, round: 1, crabs: [], fx: [], buttons: [], nextAt: null }; // nextAt: 次への矢印が出た時刻
    const run = Euclid.starRun.create('pizza'); // 通しの星（面ごとに1つ）
    let last = null;
    let rafId = 0;
    let shore = null; // 浜の外がわの岩や流木の絵（makeShore）
    let ground = null; // 砂を描きためたもの
    let babyPics = {}; // 子ガニの絵（babyPic）
    let pointer = null; // { id, start, button, drag }

    // ---- 画面の割りつけ ----

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = root.devicePixelRatio || 1;
      canvas.width = Math.round(view.w * view.dpr);
      canvas.height = Math.round(view.h * view.dpr);
      view.s = Math.max(1, Math.min(view.w / W, (view.h - TOP) / H));
      view.ox = (view.w - W * view.s) / 2;
      view.oy = TOP + (view.h - TOP - H * view.s) / 2;
      makeShore();
      babyPics = {};
      if (S.free) S.free.last = null; // 大きさが変わったら、前の画面の写しは使えない
    }

    function W2S(p) { return { x: view.ox + p.x * view.s, y: view.oy + p.y * view.s }; }
    function S2W(sp) { return { x: (sp.x - view.ox) / view.s, y: (sp.y - view.oy) / view.s }; }

    // ---- 面と回 ----

    function startFace(face) {
      S.title = false;
      S.face = face;
      S.faceAt = S.t;
      S.round = 1;
      S.food = 0; // 面1・面2: その面で置いたえさの数（回をまたいで足していく）
      S.tries = 0; // 面3: その面で「よーい ドン」した数
      S.crabs = [];
      startRound(false);
    }

    // walk: 前の回のカニが歩いて移る（面1）
    function startRound(walk) {
      const before = S.crabs.map(function (c) { return { x: c.x, y: c.y }; });
      S.marks = []; // 置いた所: { p, win, big, at }（win が2ひき以上なら貝がら）
      S.roads = []; // 出た道: { i, j, seg, k }
      S.ring = null;
      S.cleared = false;
      S.anim = null;
      S.fx = [];
      S.blocked = null;
      S.star = null;
      S.walk = null;
      S.kind = '';
      S.field = null;
      S.race = null;
      S.result = null;
      S.drag = null;
      if (S.face === 3) {
        setupTerritory();
        return;
      }
      if (S.face === 1) {
        S.crabs = L.face1Crabs(S.round, random, before.length === 2 ? before : null);
        if (walk && before.length === 2) S.walk = { from: before, at: S.t };
        S.msg = S.round === 1 ? 'えさを おこう。2ひきが いっしょに つけば はんぶんこ' : 'カニが うごいた。こんどは どこで はんぶんこ？';
      } else {
        S.kind = L.face2Kind(S.round);
        S.crabs = L.face2Crabs(S.kind, random, before);
        S.msg = '3びき みんなで はんぶんこ できる ばしょは？';
      }
    }

    function nextRound() {
      S.nextAt = null;
      if (S.round < L.ROUNDS) {
        S.round++;
        startRound(S.face === 1);
      } else if (S.face < FACES) {
        startFace(S.face + 1);
      } else {
        startFree();
      }
    }

    // いまの画面の写し
    function copyScreen() {
      const c = root.document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      c.getContext('2d').drawImage(canvas, 0, 0);
      return c;
    }

    // おまけ: 3びきは、面3のさいごの場所のまま。魚（S.field）は、はじめに消える
    function startFree() {
      S.face = FREE;
      S.free = {
        at: S.t,
        last: S.result ? copyScreen() : null, // 面3のさいごの画面。この上から、とけて消える
        moved: false, // 子どもが、カニを動かしたか（動かすまで、おてほんが出る）
        plan: undefined, // おてほんの道すじ（L.freeDemo。undefined なら、まださがしていない）
        babies: L.babySpots().map(function (b) { return { x: b.x, y: b.y, k: -1, at: 0, size: 0 }; }), // k: いまの色（-1 はまだ）、at: 色が変わった時刻、size: 0〜1
      };
      S.drag = null;
      S.race = null;
      S.result = null;
      S.cleared = false;
      S.star = null;
      S.msg = '';
      S.fx = [];
      S.idle = 0;
    }

    // 動作確認用（?face=4）: 面3を通らずに、おまけから始める
    function openFree() {
      startFace(FACES);
      S.round = L.ROUNDS;
      startRound(false);
      startFree();
    }

    function showTitle() {
      S.title = true;
      S.titleAt = S.t;
      S.face = 0;
      S.crabs = [];
      S.fx = [];
    }

    // ---- 面1・面2: えさを置く ----

    function growing() {
      return S.roads.some(function (r) { return r.k < 1; }) || (S.ring && S.ring.k < 1);
    }

    // えさを置けない間（走っている・歩いている・道や輪がのびている・終わった）
    function busy() {
      return S.title || S.face >= 3 || !!S.anim || S.cleared || !!S.walk || growing();
    }

    function tap(p) {
      if (busy()) return;
      if (!L.canTouch(S.crabs, p)) return;
      const read = L.readTap(S.crabs, p);
      // 前に置いた所の近くには置けない。決めるのは指の場所だけ（3びきの場所そのものは、いつでも置ける）
      const close = L.blockers(S.crabs, S.marks, p, read.all);
      if (close.length) {
        S.blocked = { marks: close, at: S.t };
        S.msg = 'ちかくに もう おいたよ。はなれた ところに おこう';
        return;
      }
      S.blocked = null;
      const r = L.race(S.crabs, read.p);
      S.food++;
      const dmin = Math.min.apply(null, r.d);
      const tFirst = (dmin - REACH) / SPEED;
      const tLast = (Math.max.apply(null, r.d) - REACH) / SPEED;
      const tie = r.win.length >= 2;
      const ret = Math.max(tLast + 0.5, tie ? tFirst + 0.2 + CHEER : 0);
      S.anim = { p: read.p, d: r.d, win: r.win, tie: tie, at: S.t, tFirst: tFirst, tLast: tLast, ret: ret, total: ret + 0.9, done: false };
      S.msg = '';
    }

    function names(ids) { return ids.map(function (i) { return CRAB[i].name; }).join('と '); }

    // 先に着いたとき
    function finish(a) {
      const n = S.crabs.length;
      if (!a.tie) {
        S.marks.push({ p: a.p, win: a.win, at: S.t });
        S.msg = CRAB[a.win[0]].name + 'が さきに ついた';
        return;
      }
      burst(a);
      const final = S.round === L.ROUNDS; // その面のさいごの回
      if (n === 3 && a.win.length === 3) {
        S.marks.push({ p: a.p, win: a.win, big: true, at: S.t });
        S.ring = { c: a.p, r: L.dist(a.p, S.crabs[0]), k: 0 };
        S.cleared = true;
        S.msg = 'みんなで はんぶんこ！ 3びき とも おなじ とおさ';
        if (final) faceDone();
        return;
      }
      const same = S.marks.filter(function (m) { return m.win.length === a.win.length && m.win.every(function (i) { return a.win.indexOf(i) >= 0; }); });
      S.marks.push({ p: a.p, win: a.win, at: S.t });
      const count = same.length + 1;
      if (n === 2) {
        if (count === L.GOAL1) {
          S.roads.push({ i: 0, j: 1, seg: L.bisectorInBeach(S.crabs[0], S.crabs[1]), k: 0 });
          S.cleared = true;
          S.msg = 'かいがらが まっすぐ ならんだ！';
          if (final) faceDone();
        } else {
          S.msg = 'はんぶんこ！ ' + count + ' / ' + L.GOAL1;
        }
        return;
      }
      const i = a.win[0];
      const j = a.win[1];
      const other = 3 - i - j;
      const known = S.roads.some(function (r) { return r.i === i && r.j === j; });
      if (!known && L.apart(same, a.p)) {
        S.roads.push({ i: i, j: j, seg: L.bisectorInBeach(S.crabs[i], S.crabs[j]), k: 0 });
        S.msg = names([i, j]) + 'の みちが できた';
      } else if (!known && count >= L.GOAL2) {
        // 貝がらどうしが近すぎて、まだ道は出ない
        S.msg = names([i, j]) + 'で はんぶんこ。もっと はなれた ところにも あるかな？';
      } else {
        S.msg = names([i, j]) + 'で はんぶんこ。' + CRAB[other].name + 'は おくれた';
      }
    }

    // 面の終わり: 星
    function faceDone() {
      const n = S.face === 3 ? S.tries : S.food;
      const star = L.starOf(S.face, n);
      run.set(S.face - 1, 0, star);
      if (S.face === FACES && options.onClear) options.onClear(run.perfect());
      S.star = { on: star, at: S.t };
      S.msg += '。面' + S.face + ' おしまい　' + (S.face === 3 ? 'ためした かず ' + n : 'えさ ' + n + 'こ') + '　' + (star ? 'ほしを ゲット！' : L.STAR_AT[S.face] + (S.face === 3 ? 'かい' : 'こ') + 'までなら ほし');
    }

    // ---- 喜ぶ ----

    function burst(a) {
      const big = a.win.length === 3;
      const n = big ? 22 : 14;
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * TAU;
        const v = 2.2 + random() * 1.6;
        S.fx.push({ kind: 'spark', x: a.p.x, y: a.p.y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 0, max: 0.8 + random() * 0.3 });
      }
      a.win.forEach(function (i) {
        const cp = a.d ? crabPos(i, a).p : S.crabs[i];
        for (let k = 0; k < 3; k++) {
          S.fx.push({ kind: 'heart', x: cp.x + (k - 1) * 0.35, y: cp.y - 0.6, vx: (k - 1) * 0.25, vy: -1.3 - random() * 0.5, life: -k * 0.25, max: 1.4, color: CRAB[i].body });
        }
      });
    }

    // ---- 進める ----

    function step(dt) {
      S.t += dt;
      const a = S.anim;
      if (a) {
        const at = S.t - a.at;
        if (!a.done && at >= a.tFirst + 0.35) {
          a.done = true;
          finish(a);
        }
        if (at >= a.total) S.anim = null;
      }
      if (S.roads) S.roads.forEach(function (r) { if (r.k < 1) r.k = Math.min(1, r.k + dt / ROAD_GROW); });
      if (S.ring && S.ring.k < 1 && !S.anim) S.ring.k = Math.min(1, S.ring.k + dt / RING_GROW);
      if (S.walk && S.t - S.walk.at >= WALK) S.walk = null;
      if (S.blocked && S.t - S.blocked.at >= BLOCK_SHOW) S.blocked = null;
      if (S.race) stepRace(dt);
      if (S.face >= 3) S.idle += dt;
      if (S.face === FREE) stepFree(dt);
      S.fx.forEach(function (f) {
        f.life += dt;
        if (f.life > 0) {
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.kind === 'spark') { f.vx *= 0.94; f.vy *= 0.94; }
        }
      });
      S.fx = S.fx.filter(function (f) { return f.life < f.max; });
    }

    // カニの今の場所（走って、もどる）
    function crabPos(i, a) {
      const c = S.crabs[i];
      const at = S.t - a.at;
      const run = Math.max(0, a.d[i] - REACH);
      const back = Math.max(0, at - a.ret) / 0.9;
      let f = Math.min(run, at * SPEED) / a.d[i];
      if (back > 0) f = (run / a.d[i]) * Math.max(0, 1 - back);
      return { p: { x: c.x + (a.p.x - c.x) * f, y: c.y + (a.p.y - c.y) * f }, moving: at < run / SPEED || (back > 0 && back < 1) };
    }

    function cheerOf(i, a) {
      if (!a.tie || a.win.indexOf(i) < 0) return 0;
      const s = S.t - a.at - (a.tFirst + 0.2);
      return s > 0 && s < CHEER ? s : 0;
    }

    // ---- 面3: じんとり ----
    // 浜の魚は、いちばん近いカニのもの（同じ遠さなら分ける）。置ける点は pizza-levels.js の SPOTS

    function setupTerritory() {
      const nr = S.round === 1 ? 1 : 2;
      if (S.round === 1) S.knows = false; // 自分のカニを動かせると、もう知っているか
      S.field = L.makeField(nr, random);
      S.crabs = [{ x: L.HOME.x, y: L.HOME.y }].concat(S.field.rivals.map(function (r) { return { x: r.x, y: r.y }; }));
      S.placed = false; // 自分のカニを浜に置いたか
      S.spots = []; // ためした所と、そこで とった数: { p, n }
      S.fails = 0; // この浜で負けた数
      S.before = []; // 前に ためしたときの分かれ目（うすく残す）
      S.idle = 0;
      S.msg = nr === 1 ? 'ぼうしの カニを すきな ところに おいて、よーい ドン。あいてより たくさん さかなを とろう' : 'こんどは あいてが 2ひき。どこに おく？';
    }

    // いまの場所は、もうためした所か
    function tried() {
      return S.spots.some(function (q) { return L.sq(q.p, S.crabs[0]) === 0; });
    }

    function dropCrab(p) {
      S.knows = true;
      S.placed = true;
      S.crabs[0] = L.placeAt(S.field, p);
      S.msg = tried() ? 'そこは もう ためしたよ。ちがう ところに おこう' : 'ここで いい？ よーい ドン を おそう';
    }

    // 置く所を考えているあいだに見せる分かれ目。何度も負けたら、カニと一緒に動く道。それまでは、前にためしたときの道をうすく
    function hintRoads() {
      if (S.race || S.result) return null;
      if (S.fails < L.HELP_AT) return { alpha: 0.4, roads: S.before };
      const me = S.drag ? L.placeAt(S.field, S.drag.p) : S.crabs[0];
      return { alpha: 0.8, roads: L.borders([me].concat(S.field.rivals)) };
    }

    // よーい ドン: どのカニも、子ガニを1ぴきずつ、どの魚へも同じ速さで走らせる。先に着いた子ガニが魚をとる
    function startRace() {
      const cs = S.crabs;
      const items = S.field.fish.map(function (f) {
        return { f: f, ds: cs.map(function (c) { return L.dist(c, f); }), w: L.owners(cs, f), done: false };
      });
      const v = Math.max.apply(null, items.map(function (it) { return it.ds[it.w[0]] - BABY_REACH; })) / BABY_T;
      items.forEach(function (it) { it.tWin = (it.ds[it.w[0]] - BABY_REACH) / v; });
      S.race = { items: items, at: S.t, v: v, end: Math.max.apply(null, items.map(function (it) { return it.tWin; })) + 0.7 };
      S.tries++;
      S.msg = '';
    }

    function stepRace(dt) {
      const r = S.race;
      const at = S.t - r.at;
      r.items.forEach(function (it) {
        if (!it.done && at >= it.tWin) {
          it.done = true;
          if (it.w.length > 1) burst({ p: it.f, win: [] });
        }
      });
      if (!S.result && at >= r.end) finishRace();
      if (S.result && S.result.k < 1) S.result.k = Math.min(1, S.result.k + dt / RESULT_GROW);
    }

    function finishRace() {
      const cs = S.crabs;
      const n = L.tally(cs, S.field.fish);
      const best = Math.max.apply(null, n.slice(1));
      const win = n[0] > best;
      const borders = L.borders(cs);
      let meet = null;
      let parallel = false;
      if (cs.length === 3) {
        const cc = L.circumcenter(cs[0], cs[1], cs[2]);
        if (!cc) parallel = true;
        else if (L.onBeach(cc, 0)) meet = { c: cc, r: L.dist(cc, cs[0]) };
      }
      S.result = { n: n, win: win, borders: borders, regions: cs.map(function (_, i) { return L.region(cs, i, RIM); }), meet: meet, parallel: parallel, k: 0 };
      S.spots.push({ p: cs[0], n: n[0] });
      S.before = borders;
      if (!win) S.fails++;
      S.msg = win ? 'かち！' : n[0] === best ? 'おしい！ おなじ かずだと かてないよ' : 'まけ… さかなが たりない';
      if (win && S.round === L.ROUNDS) faceDone();
      if (parallel) S.msg += '。わかれめが へいこうで、3ぼん あう ところが ない';
      if (win) {
        S.cleared = true;
        burst({ p: cs[0], win: [0] });
      }
    }

    function retry() {
      S.race = null;
      S.result = null;
      S.cleared = false;
      S.msg = S.fails >= L.HELP_AT ? 'おたすけ！ わかれめが みえるよ。カニを うごかして みよう' : 'カニを うごかそう。どこに おけば かてる？';
    }

    // ---- おまけ: 3びきを好きに動かす ----

    // おてほん: しばらく触らないと、指がぼうしの無いカニを本当に動かす（ひとまわりして、もとの所へもどる）。
    // 浜の色と子ガニも一緒に変わるので、動かすと何が起きるかが、字を読まなくても分かる
    function freeDemoNow() {
      if (S.face !== FREE || S.free.moved || S.drag || S.idle <= IDLE_DEMO) return null;
      if (S.free.plan === undefined) S.free.plan = L.freeDemo(S.crabs);
      const pl = S.free.plan;
      if (!pl) return null;
      const ph = (S.idle - IDLE_DEMO) % DEMO_LOOP;
      const k = clamp((ph - 0.6) / 4, 0, 1);
      return {
        i: pl.i,
        p: L.loopAt(S.crabs[pl.i], pl.r, pl.a, k * k * (3 - 2 * k)),
        moving: k > 0 && k < 1,
        alpha: ph < 0.4 ? ph / 0.4 : ph > 4.9 ? Math.max(0, 1 - (ph - 4.9) / 0.4) : 1,
      };
    }

    // 画面に見えている、いまのカニの場所（おてほんで動いている分も入れる）
    function freeCrabs() {
      const d = freeDemoNow();
      return S.crabs.map(function (c, i) { return d && d.i === i ? d.p : { x: c.x, y: c.y }; });
    }

    // 色が、カニから広がった遠さ（歩）
    function spread() { return (S.t - S.free.at) * SPREAD; }

    // 3びきから同じ遠さの所。一直線に並んでいるか、浜の外なら null
    function freeShell(cs) {
      const cc = L.circumcenter(cs[0], cs[1], cs[2]);
      return cc && L.onBeach(cc, 0) ? cc : null;
    }

    // 子ガニ。広がってきた色が届いたら、いちばん近いカニの色になる。カニと貝がらが来たら、かくれる
    function stepFree(dt) {
      const cs = freeCrabs();
      const shell = freeShell(cs);
      const R = spread();
      S.free.babies.forEach(function (b) {
        const k = L.nearest(cs, b);
        if (k !== b.k && L.dist(cs[k], b) <= R) {
          b.k = k;
          b.at = S.t;
        }
        const show = b.k >= 0 && !L.babyHidden(cs, shell, b);
        b.size = clamp(b.size + (show ? dt : -dt) / BABY_IN, 0, 1);
      });
    }

    // 指にいちばん近い、つかめるカニ（無ければ -1）
    function freeCrabAt(sp) {
      let best = -1;
      let bd = Math.max(0.9 * view.s, 30);
      freeCrabs().forEach(function (c, i) {
        const q = W2S(c);
        const d = Math.hypot(sp.x - q.x, sp.y - q.y);
        if (d < bd) { best = i; bd = d; }
      });
      return best;
    }

    function onOut(sp) {
      const b = outButton();
      return S.t - S.free.at > OUT_AT && Math.hypot(sp.x - b.x, sp.y - b.y) <= b.r + 10;
    }

    function freeDown(sp) {
      const i = onOut(sp) ? -1 : freeCrabAt(sp);
      S.crabs = freeCrabs(); // おてほんの途中なら、見えている所から続ける（もとの所へ飛ばない）
      S.free.plan = undefined;
      S.idle = 0;
      if (i < 0) return;
      const g = S2W(sp);
      S.drag = { i: i, p: S.crabs[i], dx: S.crabs[i].x - g.x, dy: S.crabs[i].y - g.y };
    }

    function freeMove(sp) {
      S.drag.p = dragPoint(sp);
      S.crabs[S.drag.i] = L.freeAt(S.crabs, S.drag.i, S.drag.p);
      // 押しただけなら、動かしたことにしない（おてほんが、また出る）
      if (Math.hypot(sp.x - pointer.start.x, sp.y - pointer.start.y) > 3) S.free.moved = true;
    }

    // ---- 入力（Pointer Events だけ。指もマウスも同じ道を通る） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function buttonAt(sp) {
      for (let i = 0; i < S.buttons.length; i++) {
        const b = S.buttons[i];
        if (sp.x >= b.x && sp.x <= b.x + b.w && sp.y >= b.y && sp.y <= b.y + b.h) return b;
      }
      return null;
    }

    // 面3: 自分のカニをつかめるか
    function canGrab(sp) {
      if (S.face !== 3 || S.race || S.result) return false;
      const c = W2S(S.crabs[0]);
      return Math.hypot(sp.x - c.x, sp.y - c.y) < Math.max(0.8 * view.s, 26);
    }

    function dragPoint(sp) {
      const g = S2W(sp);
      return { x: g.x + S.drag.dx, y: g.y + S.drag.dy };
    }

    function abandon() {
      pointer = null;
      S.drag = null;
    }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (pointer !== null) {
        if (!e.isPrimary) return;
        abandon();
      }
      e.preventDefault();
      const sp = eventPoint(e);
      pointer = { id: e.pointerId, start: sp, button: buttonAt(sp) };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成イベントでは失敗してよい */ }
      if (S.face === FREE) {
        freeDown(sp);
        return;
      }
      if (S.face === 3) S.idle = 0;
      if (!pointer.button && canGrab(sp)) {
        // つかんだ所とカニの中心のずれを保つ（つかんだだけで動かない。少しだけずらせる）
        const g = S2W(sp);
        S.drag = { p: S.crabs[0], dx: S.crabs[0].x - g.x, dy: S.crabs[0].y - g.y };
      }
    }

    function onMove(e) {
      if (!pointer || e.pointerId !== pointer.id) return;
      e.preventDefault();
      if (!S.drag) return;
      if (S.face === FREE) freeMove(eventPoint(e));
      else S.drag.p = dragPoint(eventPoint(e));
    }

    function release(e) {
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* すでに外れている */ }
    }

    function onUp(e) {
      if (!pointer || e.pointerId !== pointer.id) return;
      e.preventDefault();
      const sp = eventPoint(e);
      const p = pointer;
      if (S.face === FREE && S.drag) {
        freeMove(sp);
        S.idle = 0;
        abandon();
        release(e);
        return;
      }
      const dropAt = S.drag && dragPoint(sp);
      pointer = null;
      S.drag = null;
      release(e);
      if (S.face === 3) S.idle = 0;
      if (dropAt) {
        // 押しただけなら、置いたことにしない
        if (Math.hypot(sp.x - p.start.x, sp.y - p.start.y) > 3) dropCrab(dropAt);
        return;
      }
      if (S.title) {
        if (S.t - S.titleAt <= 0.4) return;
        run.begin();
        if (options.face === FREE) openFree();
        else startFace(clamp(options.face || 1, 1, FACES));
        return;
      }
      if (S.face === FREE) {
        if (onOut(p.start) && onOut(sp)) showTitle();
        return;
      }
      if (p.button) {
        // 押したボタンの上で離したときだけ
        const b = buttonAt(sp);
        if (b && b.label === p.button.label) b.action();
        return;
      }
      if (Math.hypot(sp.x - p.start.x, sp.y - p.start.y) > 14) return;
      tap(S2W(p.start));
    }

    function onCancel(e) {
      if (!pointer || e.pointerId !== pointer.id) return;
      release(e);
      abandon();
    }

    function onLostCapture(e) {
      if (pointer && e.pointerId === pointer.id) abandon();
    }

    function onHidden() {
      if (pointer !== null) abandon();
    }

    // ---- 描く ----

    function at(p, fn) {
      const s = W2S(p);
      ctx.save();
      ctx.translate(s.x, s.y);
      fn();
      ctx.restore();
    }

    // 画面に見えている広さ（歩）
    function seen() {
      return { x0: Math.min(0, -view.ox / view.s), x1: Math.max(W, (view.w - view.ox) / view.s), y1: Math.max(H, (view.h - view.oy) / view.s) };
    }

    // 砂。まんなかを明るくしたり、場所で色を変えたりしない（同じ遠さの場所の手がかりに見える）。上から下へだけ、ゆるく変える
    function paintGround(c) {
      const s = view.s, w = view.w, h = view.h, y0 = view.oy + SEA * s, q = art.rng(41);
      c.fillStyle = art.lin(c, 0, y0, 0, h, ['#fae6b0', '#f4d798', '#ecc983']);
      c.fillRect(0, 0, w, h);
      c.lineCap = 'round';
      c.lineWidth = Math.max(1.5, s * 0.03);
      c.strokeStyle = 'rgba(190, 138, 66, 0.13)';
      for (let i = 0; i < 60; i++) {
        const x = q() * w, y = y0 + q() * (h - y0), l = s * (0.3 + q() * 0.5);
        c.beginPath(); c.moveTo(x - l, y); c.bezierCurveTo(x - l * 0.4, y - s * 0.08, x + l * 0.3, y + s * 0.07, x + l, y); c.stroke();
      }
      const n = Math.round(w * (h - y0) / 2200);
      for (let i = 0; i < n; i++) art.disc(c, q() * w, y0 + q() * (h - y0), 0.7 + q() * 1.2, q() < 0.55 ? 'rgba(160, 110, 50, 0.22)' : 'rgba(255, 255, 255, 0.45)');
      paintSky(c);
    }

    // 水平線の高さ。縦長の画面で海が広く空くときだけ、上に空を出す（横長では 0 で、空は無い）
    function horizon() {
      const sea = view.oy + SEA * view.s;
      return sea > SEA * view.s * 2 ? Math.round(sea * 0.5) : 0;
    }
    // 空と、遠くの雲と島かげ
    function paintSky(c) {
      const y = horizon(), w = view.w, m = Math.min(w, view.h);
      if (!y) return;
      c.fillStyle = art.lin(c, 0, 0, 0, y, ['#2f9be2', '#8fd2f3', '#e9f6ee']);
      c.fillRect(0, 0, w, y + 1);
      [[0.03, 0.05], [0.2, 0.035], [0.5, 0.045], [0.72, 0.03], [0.95, 0.055]].forEach(function (q) { art.cloud(c, w * q[0], y + 2, m * q[1], 0.7); });
      c.fillStyle = 'rgba(96, 160, 178, 0.75)';
      [[0.16, 0.1, 0.05], [0.84, 0.13, 0.065]].forEach(function (q) {
        c.beginPath();
        c.moveTo((q[0] - q[1]) * w, y);
        c.quadraticCurveTo((q[0] - q[1] * 0.4) * w, y - q[2] * 1.9 * m, q[0] * w, y - q[2] * m);
        c.quadraticCurveTo((q[0] + q[1] * 0.4) * w, y - q[2] * 1.5 * m, (q[0] + q[1]) * w, y);
        c.fill();
      });
      art.cloud(c, w * 0.7, y * 0.42, m * 0.045);
      art.cloud(c, w * 0.32, y * 0.62, m * 0.032, 0.9);
    }

    // 水平線から、水ぎわ + dy（歩）までをぬる
    function fillWater(dy, fill) {
      const s = view.s, v = seen(), top = horizon();
      ctx.beginPath();
      ctx.moveTo(0, top);
      for (let x = v.x0; x <= v.x1 + 0.25; x += 0.25) ctx.lineTo(view.ox + x * s, view.oy + (SEA + dy + 0.09 * Math.sin(x * 0.9 + 0.5) + 0.05 * Math.sin(x * 2.1)) * s);
      ctx.lineTo(view.w + 1, top);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }

    function drawBeach() {
      ctx.drawImage(ground, 0, 0, view.w, view.h);
      const t = 0.07 * Math.sin(S.t * 0.8);
      fillWater(0.32, 'rgba(176, 124, 62, 0.22)'); // ぬれた砂
      fillWater(0.2, 'rgba(176, 124, 62, 0.2)');
      fillWater(t + 0.08, 'rgba(255, 255, 255, 0.95)');
      fillWater(t, '#aeeef0');
      fillWater(t * 0.6 - 0.16, art.lin(ctx, 0, horizon(), 0, view.oy + SEA * view.s, ['#1a86cb', '#2ba3d8', '#7fe0e4']));
      art.glints(ctx, [0, horizon() + 4, view.w, view.oy + (SEA - 0.3) * view.s], 14, S.t, 8, 7);
    }

    // 浜の外がわ: 小石まじりの砂と、岩・流木・海そう。えさを置けるのも、道となわばりがあるのも、この手前まで
    // （貝がらと、しるしに見える丸いものは置かない。ゲームのしるしと まぎれる）
    function drawRock(c, x, y, r, n) {
      const s = view.s;
      const cols = [['#a39a8c', '#c3bbac', '#7d7466'], ['#978c7d', '#b8ad9c', '#70675a'], ['#ada08a', '#cbbfa9', '#857a66']][n % 3];
      const flat = 0.66 + 0.14 * hash(n + 3);
      const pts = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + 0.3 * hash(n);
        const q = r * (0.84 + 0.16 * hash(n * 9 + i));
        pts.push({ x: Math.cos(a) * q, y: Math.sin(a) * q * flat });
      }
      const blob = function (k, dx, dy) {
        c.beginPath();
        pts.forEach(function (p, i) {
          const q = pts[(i + 1) % pts.length];
          const mx = dx + ((p.x + q.x) / 2) * k;
          const my = dy + ((p.y + q.y) / 2) * k;
          if (i === 0) c.moveTo(mx, my);
          const e = pts[(i + 2) % pts.length];
          c.quadraticCurveTo(dx + q.x * k, dy + q.y * k, dx + ((q.x + e.x) / 2) * k, dy + ((q.y + e.y) / 2) * k);
        });
        c.closePath();
      };
      c.save();
      c.translate(view.ox + x * s, view.oy + y * s);
      c.scale(s, s);
      c.fillStyle = 'rgba(95, 65, 25, 0.28)';
      blob(1, 0, r * 0.16);
      c.fill();
      c.fillStyle = cols[2];
      blob(1, 0, 0);
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = cols[0];
      blob(0.98, -r * 0.05, -r * 0.16);
      c.fill();
      c.fillStyle = cols[1];
      blob(0.6, -r * 0.16, -r * 0.3);
      c.fill();
      c.restore();
      if (r > 0.3) { // ひび
        c.strokeStyle = cols[2];
        c.lineWidth = 0.03;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(r * 0.3, -r * 0.3);
        c.lineTo(r * 0.42, -r * 0.02);
        c.lineTo(r * 0.3, r * 0.2);
        c.stroke();
      }
      c.restore();
    }

    // 流木（まんなか x, y、長さ len、向き ang、太さ th）
    function drawLog(c, x, y, len, ang, th, n) {
      const s = view.s;
      const h = len / 2;
      c.save();
      c.translate(view.ox + x * s, view.oy + y * s);
      c.scale(s, s);
      const body = function () {
        c.beginPath();
        c.moveTo(-h, -th * 0.42);
        c.quadraticCurveTo(-h * 0.3, -th * 0.75, h * 0.2, -th * 0.45);
        c.quadraticCurveTo(h * 0.7, -th * 0.25, h, -th * 0.3);
        c.quadraticCurveTo(h + th * 0.22, 0, h, th * 0.2);
        c.quadraticCurveTo(h * 0.4, th * 0.6, -h * 0.2, th * 0.42);
        c.quadraticCurveTo(-h * 0.7, th * 0.35, -h, th * 0.5);
        c.closePath();
      };
      const branch = function () {
        c.beginPath();
        c.moveTo(h * 0.1, -th * 0.3);
        c.quadraticCurveTo(h * 0.3, -th * 1.1, h * 0.52, -th * 1.55);
        c.lineTo(h * 0.6, -th * 1.42);
        c.quadraticCurveTo(h * 0.46, -th * 0.9, h * 0.4, -th * 0.2);
        c.closePath();
      };
      c.save();
      c.translate(0, th * 0.35);
      c.rotate(ang);
      c.fillStyle = 'rgba(95, 65, 25, 0.26)';
      body();
      c.fill();
      c.restore();
      c.rotate(ang);
      c.lineJoin = 'round';
      c.fillStyle = '#b79c7a';
      c.strokeStyle = '#84694a';
      c.lineWidth = 0.035;
      if (n % 2) { branch(); c.fill(); c.stroke(); }
      body();
      c.fill();
      c.stroke();
      c.strokeStyle = 'rgba(105, 80, 52, 0.55)'; // 木目
      c.lineWidth = 0.022;
      c.lineCap = 'round';
      [[-0.75, 0.1, -0.12], [-0.3, 0.75, 0.1], [-0.6, -0.1, 0.22]].forEach(function (g) {
        c.beginPath();
        c.moveTo(h * g[0], th * g[2]);
        c.quadraticCurveTo(h * (g[0] + g[1]) / 2, th * (g[2] - 0.12), h * g[1], th * g[2]);
        c.stroke();
      });
      c.fillStyle = '#d3bc99'; // 切り口
      c.strokeStyle = '#84694a';
      c.beginPath();
      c.ellipse(-h, th * 0.04, th * 0.2, th * 0.46, 0, 0, TAU);
      c.fill();
      c.stroke();
      c.restore();
    }

    function drawWeed(c, x, y, k, n) {
      const s = view.s;
      c.save();
      c.translate(view.ox + x * s, view.oy + y * s);
      c.scale(s * k, s * k);
      c.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = hash(n + i) * TAU;
        c.strokeStyle = i % 2 ? '#6d7440' : '#59632f';
        c.lineWidth = 0.07;
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(Math.cos(a) * 0.2, Math.sin(a) * 0.05, Math.cos(a + 1) * 0.35, Math.sin(a + 1) * 0.16, Math.cos(a) * 0.5, Math.sin(a) * 0.2);
        c.stroke();
      }
      c.restore();
    }

    // 浜のふちの波うち（歩。浜の四角から外へ）
    function wob(k) { return 0.1 + 0.05 * Math.sin(k * 1.7) + 0.03 * Math.sin(k * 4.3 + 1); }

    // なわばりの色を、浜のふちの形で切る
    function clipBeach() {
      ctx.beginPath();
      const to = function (x, y) { ctx.lineTo(view.ox + x * view.s, view.oy + y * view.s); };
      for (let y = SEA; y <= H; y += 0.2) to(-wob(y), y);
      for (let x = 0; x <= W; x += 0.2) to(x, H + wob(x + 3));
      for (let y = H; y >= SEA; y -= 0.2) to(W + wob(y + 7), y);
      to(W + wob(SEA + 7), SEA);
      ctx.clip();
    }

    function paintShore(c) {
      const v = seen();
      const s = view.s;
      const X = function (x) { return view.ox + x * s; };
      const Y = function (y) { return view.oy + y * s; };
      const side = -v.x0 > 0.05;
      const below = v.y1 - H > 0.05;
      if (!side && !below) return;
      const top = SEA + 0.5;
      // 外がわの砂（少しこい色。ふちは波うつ）
      c.fillStyle = '#dcb876';
      const band = function (pts, far) {
        c.beginPath();
        pts.concat(far).forEach(function (p) { c.lineTo(X(p.x), Y(p.y)); });
        c.closePath();
        c.fill();
      };
      const yEnd = below ? H + 0.1 : v.y1 + 1;
      if (side) {
        [-1, 1].forEach(function (d) {
          const e = function (y) { return d < 0 ? -wob(y) : W + wob(y + 7); };
          const far = d < 0 ? v.x0 - 1 : v.x1 + 1;
          const pts = [];
          for (let y = top; y <= yEnd; y += 0.2) pts.push({ x: e(y), y: y });
          band(pts, [{ x: e(yEnd), y: yEnd }, { x: far, y: yEnd }, { x: far, y: top - 0.1 }]);
        });
      }
      if (below) {
        const pts = [];
        for (let x = v.x0 - 0.5; x <= v.x1 + 0.7; x += 0.2) pts.push({ x: x, y: H + wob(x + 3) });
        band(pts, [{ x: v.x1 + 1, y: v.y1 + 1 }, { x: v.x0 - 1, y: v.y1 + 1 }]);
      }
      const things = []; // 奥（上）から順に描く
      const put = function (y, fn) { things.push({ y: y, fn: fn }); };
      const rock = function (x, y, r, n) { put(y + r * 0.6, function () { drawRock(c, x, y, r, n); }); };
      const log = function (x, y, len, ang, th, n) { put(y + 0.2, function () { drawLog(c, x, y, len, ang, th, n); }); };
      const weed = function (x, y, k, n) { put(y - 0.3, function () { drawWeed(c, x, y, k, n); }); };
      // 小石
      const pebble = function (x, y, n) {
        const r = 0.05 + 0.06 * hash(n + 0.5);
        c.fillStyle = ['#b5a88f', '#a09381', '#c9bb9e', '#8f8473'][n % 4];
        c.beginPath();
        c.ellipse(X(x), Y(y), r * s, r * 0.72 * s, hash(n) * 3, 0, TAU);
        c.fill();
      };
      let n = 0;
      if (side) {
        const m = -v.x0;
        [-1, 1].forEach(function (d) {
          const px = function (o) { return d < 0 ? -o : W + o; }; // 浜のふちから o 歩 外
          for (let i = 0; i < 70; i++) {
            n++;
            const o = 0.3 + hash(n) * hash(n + 0.3) * (m + 0.2);
            pebble(px(o), top + 0.3 + hash(n + 0.7) * (v.y1 - top), n);
          }
          // ふちの岩。まとまりと すきまを くり返す
          const plan = d < 0
            ? [[1.75, 0.42], [2.35, 0.6], [2.95, 0.3], [4.6, 0.22], [5.3, 0.5], [5.85, 0.28], [8.35, 0.34], [8.95, 0.62], [9.7, 0.4]]
            : [[1.8, 0.55], [2.5, 0.33], [3.9, 0.24], [6.1, 0.3], [6.7, 0.6], [7.35, 0.38], [9.0, 0.26], [9.65, 0.52]];
          plan.forEach(function (q, i) {
            n++;
            rock(px(q[1] + 0.12 + 0.12 * hash(n)), q[0], q[1], i + (d < 0 ? 0 : 4));
            if (q[1] > 0.45) rock(px(q[1] * 2 + 0.5 + 0.3 * hash(n)), q[0] - 0.35 + 0.5 * hash(n + 1), q[1] * (0.9 + 0.5 * hash(n + 2)), i + 11);
          });
          if (d < 0) {
            log(px(1.0), 7.15, 1.75, -0.42, 0.3, 1);
            log(px(1.25), 4.1, 1.3, 0.3, 0.2, 2);
            weed(px(0.68), 6.35, 0.8, 5);
          } else {
            log(px(1.02), 4.95, 1.8, 0.45, 0.3, 3);
            log(px(1.3), 8.35, 1.3, -0.25, 0.2, 4);
            weed(px(0.7), 3.25, 0.8, 9);
          }
          // 広い画面の、もっと外
          for (let o = 2.6; o < m + 1; o += 1.5) {
            for (let y = top + 0.9; y < v.y1 + 0.5; y += 1.6) {
              n++;
              if (hash(n) < 0.6) rock(px(o + hash(n + 1) * 0.8), y + hash(n + 2) * 0.8, 0.25 + 0.55 * hash(n + 4), n);
            }
          }
        });
      }
      if (below) {
        const d = v.y1 - H;
        for (let i = 0; i < 90; i++) {
          n++;
          pebble(v.x0 + hash(n) * (v.x1 - v.x0), H + 0.35 + hash(n + 0.3) * hash(n + 0.7) * d, n);
        }
        [[0.3, 0.6], [1.25, 0.36], [4.9, 0.26], [5.5, 0.5], [6.3, 0.3], [9.9, 0.34], [10.7, 0.6], [11.5, 0.28], [14.9, 0.4], [15.8, 0.62]].forEach(function (q, i) {
          rock(q[0], H + 0.2 + q[1] * 0.85, q[1], i + 2);
        });
        log(3.0, H + 0.72, 2.3, -0.08, 0.32, 1);
        log(13.1, H + 0.8, 2.1, 0.1, 0.3, 2);
        log(8.1, H + 0.6, 1.5, 0.14, 0.18, 3);
        weed(8.9, H + 1.1, 0.9, 5);
        weed(1.9, H + 1.35, 0.8, 8);
        for (let y = H + 2.1; y < v.y1 + 0.6; y += 1.5) {
          for (let x = 0.4; x < W + 0.6; x += 2.1) {
            n++;
            const h = hash(n);
            const qx = x + hash(n + 1) * 1.3;
            const qy = y + hash(n + 2) * 0.8;
            if (h < 0.4) rock(qx, qy, 0.2 + 0.5 * hash(n + 4), n);
            else if (h < 0.5) log(qx, qy, 1.2 + hash(n + 5), hash(n + 6) - 0.5, 0.22, n);
            else if (h < 0.58) weed(qx, qy, 0.8, n);
          }
        }
      }
      things.sort(function (a, b) { return a.y - b.y; });
      things.forEach(function (q) { q.fn(); });
    }

    // 岩や流木は動かないので、画面の大きさが決まったときに1回だけ描いておく
    function makeShore() {
      shore = root.document.createElement('canvas');
      shore.width = canvas.width;
      shore.height = canvas.height;
      const c = shore.getContext('2d');
      c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      paintShore(c);
      ground = art.sheet(view.w, view.h, view.dpr, paintGround);
    }

    function drawShore() { ctx.drawImage(shore, 0, 0, view.w, view.h); }

    function crab(p, k, o) {
      o.t = S.t;
      at(p, function () { drawCrab(ctx, view.s * 0.55 * (o.size || 1), k, o); });
    }

    function shellAt(p, r, pop) {
      at(p, function () {
        ctx.scale(pop, pop);
        drawShell(ctx, r);
      });
    }

    // 2ひきの色の点（どの2ひきの はんぶんこか）
    function pairDots(sp, ids, y, gap) {
      ids.forEach(function (i, k) {
        ctx.fillStyle = CRAB[i].body;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = view.s * 0.03;
        ctx.beginPath();
        ctx.arc(sp.x + (k - (ids.length - 1) / 2) * gap, sp.y + y, view.s * 0.08, 0, TAU);
        ctx.fill();
        ctx.stroke();
      });
    }

    function drawMark(m) {
      const s = W2S(m.p);
      if (m.win.length >= 2) {
        const pop = Math.min(1, (S.t - m.at) / 0.35);
        const e = 1 + 0.5 * Math.sin(pop * Math.PI) * (1 - pop) + (pop < 1 ? -0.4 * (1 - pop) : 0);
        const two = S.crabs.length === 3 && m.win.length === 2;
        shellAt(m.p, view.s * (m.big ? 0.42 : two ? 0.22 : 0.28), Math.max(0.2, e));
        if (two) pairDots(s, m.win, view.s * 0.33, view.s * 0.26);
      } else {
        // 先に着いたカニの色の あしあと
        ctx.fillStyle = CRAB[m.win[0]].body;
        ctx.globalAlpha = 0.75;
        [[-0.09, -0.06], [0.09, -0.06], [-0.09, 0.08], [0.09, 0.08]].forEach(function (d) {
          ctx.beginPath();
          ctx.arc(s.x + d[0] * view.s, s.y + d[1] * view.s, view.s * 0.055, 0, TAU);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
      }
    }

    // 道（貝がらの所から、両はしへ のびる）。2ひきの面では砂の色、3びきの面では2ひきの色の点線
    function drawRoads(roads) {
      roads.forEach(function (r) {
        const p0 = r.seg[0];
        const p1 = r.seg[1];
        const c = L.mid(p0, p1);
        const sa = W2S({ x: c.x + (p0.x - c.x) * r.k, y: c.y + (p0.y - c.y) * r.k });
        const sb = W2S({ x: c.x + (p1.x - c.x) * r.k, y: c.y + (p1.y - c.y) * r.k });
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255, 245, 215, 0.9)';
        ctx.lineWidth = view.s * 0.5;
        ctx.beginPath();
        ctx.moveTo(sa.x, sa.y);
        ctx.lineTo(sb.x, sb.y);
        ctx.stroke();
        const cols = S.crabs.length === 2 ? ['rgba(200, 150, 70, 0.85)', 'rgba(200, 150, 70, 0.85)'] : [CRAB[r.i].body, CRAB[r.j].body];
        const dash = view.s * 0.28;
        ctx.lineWidth = view.s * 0.09;
        ctx.lineCap = 'butt';
        cols.forEach(function (col, n) {
          ctx.strokeStyle = col;
          ctx.setLineDash([dash, dash]);
          ctx.lineDashOffset = -n * dash;
          ctx.beginPath();
          ctx.moveTo(sa.x, sa.y);
          ctx.lineTo(sb.x, sb.y);
          ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      });
    }

    // 3びきを通る輪と、まんなかから3びきへの線
    function drawRing(ring) {
      if (!ring || ring.k <= 0) return;
      const s = W2S(ring.c);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = view.s * 0.1;
      ctx.setLineDash([view.s * 0.3, view.s * 0.18]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, ring.r * view.s * Math.min(1, ring.k * 1.2), 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      if (ring.k > 0.8) {
        ctx.globalAlpha = (ring.k - 0.8) / 0.2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = view.s * 0.06;
        S.crabs.forEach(function (c) {
          const q = W2S(c);
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        });
        ctx.globalAlpha = 1;
      }
    }

    // 走ったあとの足あとと、おくれたカニの のこり（赤い点線）
    function drawRaceTrail(a) {
      const at0 = S.t - a.at;
      S.crabs.forEach(function (c, i) {
        const cp = crabPos(i, a).p;
        const len = L.dist(c, cp);
        const ux = (a.p.x - c.x) / a.d[i];
        const uy = (a.p.y - c.y) / a.d[i];
        ctx.fillStyle = CRAB[i].dark;
        ctx.globalAlpha = 0.35;
        for (let s = 0.3; s < len; s += 0.35) {
          const q = W2S({ x: c.x + ux * s, y: c.y + uy * s });
          const sd = (s * 3) % 2 < 1 ? 1 : -1;
          ctx.beginPath();
          ctx.arc(q.x - uy * view.s * 0.12 * sd, q.y + ux * view.s * 0.12 * sd, view.s * 0.05, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      });
      if (at0 < a.tFirst) return;
      S.crabs.forEach(function (c, i) {
        if (a.win.indexOf(i) >= 0) return;
        const dmin = a.d[a.win[0]];
        const k = (dmin - REACH) / a.d[i];
        const k2 = (a.d[i] - REACH) / a.d[i];
        const m = W2S({ x: c.x + (a.p.x - c.x) * k, y: c.y + (a.p.y - c.y) * k });
        const e = W2S({ x: c.x + (a.p.x - c.x) * k2, y: c.y + (a.p.y - c.y) * k2 });
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - Math.max(0, at0 - a.tFirst - 1.2) / 0.4);
        ctx.strokeStyle = '#e02020';
        ctx.lineWidth = view.s * 0.12;
        ctx.setLineDash([view.s * 0.15, view.s * 0.12]);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();
        ctx.restore();
      });
    }

    function fishAt(p, split, alpha) {
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      at(p, function () { drawFish(ctx, view.s * 0.32, split); });
      ctx.restore();
    }

    function drawFood(a) {
      const at0 = S.t - a.at;
      if (a.tie) {
        const gone = a.tFirst + 0.2 + CHEER - 0.4;
        fishAt(a.p, at0 > a.tFirst + 0.15, at0 > gone ? Math.max(0, 1 - (at0 - gone) / 0.3) : 1);
      } else if (at0 < a.tFirst + 0.35) {
        fishAt(a.p, false, 1);
      }
    }

    function drawFx() {
      S.fx.forEach(function (f) {
        if (f.life <= 0) return;
        const s = W2S(f);
        const k = f.life / f.max;
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.save();
        ctx.translate(s.x, s.y);
        if (f.kind === 'heart') {
          ctx.fillStyle = f.color;
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = view.s * 0.03;
          drawHeart(ctx, view.s * 0.16 * (0.8 + 0.4 * Math.min(1, f.life * 3)));
        } else {
          const r = view.s * 0.12 * (1 - k * 0.5);
          ctx.fillStyle = '#fff6b0';
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI) / 4 + f.life * 4;
            const rr = i % 2 ? r * 0.4 : r;
            ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          }
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      });
      ctx.globalAlpha = 1;
    }

    // ことばの帯（「。」で行を分ける）。ボタンがあるときは、左へ寄せる
    function drawMessage(hasButton) {
      if (!S.msg) return;
      const s = view.s;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold ' + Math.round(s * 0.38) + 'px ' + FONT;
      const parts = S.msg.split('。').filter(Boolean);
      const lines = parts.map(Euclid.lang.say).map(function (l, k) { return l + (k < parts.length - 1 && !/[！？!?]$/.test(l) ? Euclid.lang.say('。') : ''); });
      const tw = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
      const lh = s * 0.5;
      const y = view.oy + (H - 0.55) * s - (lines.length - 1) * lh;
      const x = hasButton ? view.ox + ((W - 4.6) * s) / 2 : view.w / 2;
      art.wood(ctx, x, y + (lines.length - 1) * lh / 2, tw + s * 0.7, s * 0.72 + (lines.length - 1) * lh, { lineWidth: 3 });
      ctx.fillStyle = '#5a3a14';
      lines.forEach(function (l, k) { ctx.fillText(l, x, y + k * lh); });
    }

    function drawCount(text) {
      text = Euclid.lang.say(text);
      ctx.font = 'bold ' + Math.round(view.s * 0.45) + 'px ' + FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0f4c7d';
      ctx.lineWidth = view.s * 0.13;
      ctx.strokeText(text, view.ox + view.s * 0.4, view.oy + view.s * 0.55);
      ctx.fillStyle = '#fff';
      ctx.fillText(text, view.ox + view.s * 0.4, view.oy + view.s * 0.55);
    }

    // 右下の横長のボタン（面3の「よーい ドン」と「もういちど おく」。次へ進むのは drawNext）
    function button(label, action) {
      const s = view.s;
      const b = { label: label, action: action, x: view.ox + (W - 4.6) * s, y: view.oy + (H - 1.05) * s, w: s * 4.3, h: Math.max(s * 0.9, 44) };
      b.y = Math.min(b.y, view.oy + H * s - b.h - 4);
      art.pill(ctx, b.x, b.y, b.w, b.h);
      ctx.fillStyle = '#5a3012';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold ' + Math.round(Math.min(b.h * 0.38, s * 0.38)) + 'px ' + FONT;
      ctx.fillText(Euclid.lang.say(label), b.x + b.w / 2, b.y + b.h / 2, b.w * 0.92);
      S.buttons.push(b);
    }

    // 次へ進む丸い矢印（ほかのゲームと同じ絵）。右下の、カニも魚も置かない段に出す。
    // 低い画面では段より大きくなるので、浜の右があいていれば、魚にかぶらないよう浜の外へ出す
    function nextButton() {
      const s = view.s;
      const r = clamp(s * 0.55, 30, 44);
      return { x: Math.min(view.w, view.ox + W * s + r * 2.6) - r * 1.3, y: Math.min(view.oy + (H - 1.05) * s + r, view.h - r * 1.2), r: r };
    }

    function drawNext() {
      if (S.nextAt === null) S.nextAt = S.t;
      const b = nextButton();
      const k = easeOutBack((S.t - S.nextAt) / 0.4);
      if (k > 0) arrowButton(b, k * (1 + 0.05 * Math.sin(S.t * 4)));
      const reach = b.r + 10; // 絵より少し外を押しても進む
      S.buttons.push({ label: 'next', action: nextRound, x: b.x - reach, y: b.y - reach, w: reach * 2, h: reach * 2 });
    }

    // 面の終わりの星（右上の海。ぽんと出る）
    function drawStarBadge() {
      if (!S.star) return;
      const k = Math.min(1, (S.t - S.star.at) / 0.5);
      const e = k < 1 ? 1 + 0.4 * Math.sin(k * Math.PI) : 1;
      ctx.save();
      ctx.translate(view.ox + (W - 1.0) * view.s, view.oy + 1.05 * view.s);
      ctx.scale(e * k, e * k);
      if (S.star.on) art.star(ctx, view.s * 0.5); else art.noStar(ctx, view.s * 0.5);
      ctx.restore();
    }

    function drawFace12() {
      drawBeach();
      drawShore();
      drawRoads(S.roads);
      drawRing(S.ring);
      S.marks.forEach(drawMark);
      if (S.blocked) {
        // 置けなかったとき: 近すぎた しるしの まわりに、置けない広さを しばらく見せる
        const k = (S.t - S.blocked.at) / BLOCK_SHOW;
        S.blocked.marks.forEach(function (m) {
          const c = W2S(m.p);
          const r = L.blockR(S.crabs, m) * view.s;
          ctx.globalAlpha = Math.max(0, 1 - k);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.beginPath();
          ctx.arc(c.x, c.y, r, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = view.s * 0.07;
          ctx.setLineDash([view.s * 0.2, view.s * 0.14]);
          ctx.beginPath();
          ctx.arc(c.x, c.y, r, 0, TAU);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        });
      }
      const a = S.anim;
      if (a) drawRaceTrail(a);
      S.crabs.forEach(function (c, i) {
        let p = c;
        const o = {};
        if (a) {
          const cp = crabPos(i, a);
          p = cp.p;
          o.facing = { x: (a.p.x - c.x) / a.d[i], y: (a.p.y - c.y) / a.d[i] };
          if (S.t - a.at >= a.tFirst) o.mood = a.win.indexOf(i) >= 0 ? 'joy' : 'sad';
          o.bob = cp.moving ? Math.sin(S.t * 30) : 0;
          o.cheer = cheerOf(i, a);
        } else if (S.walk) {
          const k = Math.min(1, (S.t - S.walk.at) / WALK);
          const e = k * k * (3 - 2 * k);
          const q = S.walk.from[i];
          p = { x: q.x + (c.x - q.x) * e, y: q.y + (c.y - q.y) * e };
          o.bob = k < 1 ? Math.sin(S.t * 30) : 0;
        } else if (S.cleared) {
          o.cheer = (S.t * 0.5) % CHEER; // 道や輪ができたら、ずっと喜ぶ
        }
        crab(p, i, o);
      });
      if (a) drawFood(a);
      drawFx();
      drawCount('えさ ' + S.food + 'こ　　' + S.round + ' / ' + L.ROUNDS + (S.face === 1 ? 'かいめ' : 'もんめ'));
      const ready = S.cleared && !S.anim && !growing();
      drawMessage(S.cleared);
      drawStarBadge();
      if (ready) drawNext();
    }

    function bubble(p, text, color, dy) {
      const s0 = W2S({ x: p.x, y: p.y - dy });
      ctx.font = 'bold ' + Math.round(view.s * 0.36) + 'px ' + FONT;
      const tw = Math.max(view.s * 0.5, ctx.measureText(text).width);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = color;
      ctx.lineWidth = view.s * 0.05;
      rrect(ctx, s0.x - tw / 2 - view.s * 0.15, s0.y - view.s * 0.26, tw + view.s * 0.3, view.s * 0.52, view.s * 0.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, s0.x, s0.y + view.s * 0.02);
    }

    // おてほん: しばらく触らないと、指がカニをつまんで少し引っぱる（勝てる所へは引っぱらない。答えを指さない）
    function demoNow() {
      if (S.face !== 3 || S.knows || S.drag || S.race || S.idle <= IDLE_DEMO) return null;
      const ph = (S.idle - IDLE_DEMO) % 3.4;
      const from = S.crabs[0];
      const to = L.demoTarget(S.field);
      const k = ph < 0.5 ? 0 : ph < 1.8 ? (ph - 0.5) / 1.3 : 1;
      const e = k * k * (3 - 2 * k);
      const pos = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
      const alpha = ph < 0.3 ? ph / 0.3 : ph > 2.4 ? Math.max(0, 1 - (ph - 2.4) / 0.5) : 1;
      return {
        at: ph < 0.5 ? { x: from.x + 0.4 * (1 - ph / 0.5), y: from.y + 0.6 * (1 - ph / 0.5) } : pos,
        crab: ph >= 0.5 && ph < 2.4 ? pos : null,
        alpha: alpha,
      };
    }

    function drawFace3() {
      drawBeach();
      const F = S.field;
      const r = S.race;
      const res = S.result;
      const s = view.s;
      if (res) {
        // なわばりと分かれ目と、3本が会う点
        const k = res.k;
        ctx.save();
        clipBeach();
        ctx.globalAlpha = 0.22 * k;
        res.regions.forEach(function (poly, i) {
          if (poly.length < 3) return;
          ctx.fillStyle = CRAB[i].body;
          ctx.beginPath();
          poly.forEach(function (p, m) {
            const q = W2S(p);
            if (m) ctx.lineTo(q.x, q.y);
            else ctx.moveTo(q.x, q.y);
          });
          ctx.closePath();
          ctx.fill();
        });
        ctx.restore();
        drawRoads(res.borders.map(function (b) { return { i: b.i, j: b.j, seg: b.seg, k: k }; }));
        drawShore(); // 分かれ目のはしも、岩の下に入る
        if (res.meet && k > 0.6) {
          drawRing({ c: res.meet.c, r: res.meet.r, k: (k - 0.6) / 0.4 });
          const c = W2S(res.meet.c);
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = '#155f8d';
          ctx.lineWidth = s * 0.05;
          ctx.beginPath();
          ctx.arc(c.x, c.y, s * 0.14, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }
      const hint = hintRoads();
      if (hint) {
        ctx.save();
        ctx.globalAlpha = hint.alpha;
        drawRoads(hint.roads.map(function (b) { return { i: b.i, j: b.j, seg: b.seg, k: 1 }; }));
        ctx.restore();
      }
      if (!res) drawShore();
      // ためした所の きろく（そこで とった数）
      S.spots.forEach(function (q) {
        const s0 = W2S(q.p);
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = CRAB[0].dark;
        ctx.lineWidth = s * 0.04;
        ctx.beginPath();
        ctx.arc(s0.x, s0.y, s * 0.24, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = CRAB[0].dark;
        ctx.font = 'bold ' + Math.round(s * 0.28) + 'px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(L.countText(q.n), s0.x, s0.y + s * 0.01);
      });
      // 魚（とったカニの色の丸。分けた魚は金の貝がら）
      F.fish.forEach(function (f, m) {
        const it = r && r.items[m];
        const sp = W2S(f);
        if (it && it.done) {
          if (it.w.length > 1) {
            shellAt(f, s * 0.26, 1);
            pairDots(sp, it.w, s * 0.36, s * 0.2);
            return;
          }
          ctx.fillStyle = CRAB[it.w[0]].body;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, s * 0.36, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        fishAt(f, false, 1);
      });
      // 子ガニ
      if (r && !res) {
        const at0 = S.t - r.at;
        r.items.forEach(function (it) {
          S.crabs.forEach(function (c, i) {
            const run = Math.max(0, it.ds[i] - BABY_REACH);
            const win = it.w.indexOf(i) >= 0;
            const tStop = win ? run / r.v : Math.min(run / r.v, it.tWin);
            const f = (Math.min(at0, tStop) * r.v) / it.ds[i];
            const alpha = win ? 1 : at0 > it.tWin ? Math.max(0, 1 - (at0 - it.tWin) / 0.4) : 1;
            if (alpha <= 0) return;
            ctx.globalAlpha = alpha;
            crab({ x: c.x + (it.f.x - c.x) * f, y: c.y + (it.f.y - c.y) * f }, i, { bob: at0 < tStop ? Math.sin(S.t * 30) : 0, size: 0.32, hat: i === 0 });
            ctx.globalAlpha = 1;
          });
        });
      }
      // まだ自分のカニを動かしたことがないとき: 足もとの輪
      const intro = !S.knows && !S.drag && !r;
      if (intro) {
        const c0 = W2S(S.crabs[0]);
        const ph = (S.t % 1.4) / 1.4;
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (1 - ph).toFixed(3) + ')';
        ctx.lineWidth = s * 0.08;
        ctx.beginPath();
        ctx.arc(c0.x, c0.y + s * 0.1, s * (0.55 + ph * 0.6), 0, TAU);
        ctx.stroke();
      }
      const demo = demoNow();
      // カニ
      S.crabs.forEach(function (c, i) {
        let p = c;
        const o = { hat: i === 0 };
        if (i === 0 && S.drag) {
          p = S.drag.p;
          o.bob = Math.sin(S.t * 30);
        }
        if (i === 0 && demo && demo.crab) { // おてほんで引っぱられている カニ（うすく）
          ctx.globalAlpha = 0.45 * demo.alpha;
          crab(demo.crab, 0, { bob: Math.sin(S.t * 30), hat: true });
          ctx.globalAlpha = 1;
        }
        if (res) {
          const best = Math.max.apply(null, res.n);
          o.mood = res.n[i] === best ? 'joy' : 'sad';
          if (i === 0 && res.win) o.cheer = (S.t * 0.5) % CHEER;
        }
        crab(p, i, o);
        if (i === 0 && intro) { // 「きみの カニ」の札
          const s0 = W2S({ x: p.x + 0.9, y: p.y - 1.25 + 0.08 * Math.sin(S.t * 4) });
          const label = Euclid.lang.say('きみの カニ');
          ctx.font = 'bold ' + Math.round(s * 0.34) + 'px ' + FONT;
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = CRAB[0].dark;
          ctx.lineWidth = s * 0.05;
          rrect(ctx, s0.x - tw / 2 - s * 0.2, s0.y - s * 0.27, tw + s * 0.4, s * 0.54, s * 0.2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(s0.x - s * 0.75, s0.y + s * 0.2);
          ctx.lineTo(s0.x - s * 0.95, s0.y + s * 0.55);
          ctx.lineTo(s0.x - s * 0.45, s0.y + s * 0.27);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = CRAB[0].dark;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, s0.x, s0.y + s * 0.02);
        }
        if (res) {
          // とった数の札は頭の上。すぐ上に別のカニがいれば、足の下
          const under = S.crabs.some(function (q) { return q.y < p.y && p.y - q.y < 2.2 && Math.abs(q.x - p.x) < 1.2; });
          bubble(p, L.countText(res.n[i]), CRAB[i].dark, under ? -0.95 : 1.05);
        }
      });
      if (demo) {
        const hp = W2S(demo.at);
        ctx.save();
        ctx.globalAlpha = demo.alpha;
        ctx.translate(hp.x, hp.y);
        drawHand(ctx, s * 0.9);
        ctx.restore();
      }
      if (S.drag) { // 放すと止まる所
        const q = W2S(L.placeAt(F, S.drag.p));
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = s * 0.07;
        ctx.setLineDash([s * 0.15, s * 0.1]);
        ctx.beginPath();
        ctx.arc(q.x, q.y, s * 0.55, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      drawFx();
      drawCount('ためした かず ' + S.tries + '　　' + S.round + ' / ' + L.ROUNDS + 'かいめ');
      let hasButton = true;
      if (res && res.k >= 1) {
        if (res.win) drawNext();
        else button('もういちど おく', retry);
      } else if (!r && S.placed && !S.drag && !tried()) {
        button('よーい ドン', startRace);
      } else {
        hasButton = false;
      }
      drawMessage(hasButton);
      drawStarBadge();
    }

    // 子ガニの絵。1こまに80ぴきほど出るので、色と目の向き（8つ）ごとに1回だけ描いておく
    function babyPic(k, dir) {
      const key = k + '-' + dir;
      if (!babyPics[key]) {
        const u = view.s * 0.55 * BABY;
        const c = root.document.createElement('canvas');
        c.width = Math.ceil(u * 2.4 * view.dpr);
        c.height = Math.ceil(u * 2.4 * view.dpr);
        const g = c.getContext('2d');
        g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
        g.translate(u * 1.2, u * 1.35);
        const a = (dir / 8) * TAU;
        drawCrab(g, u, k, { facing: { x: Math.cos(a) * 1.6, y: Math.sin(a) * 1.6 } });
        babyPics[key] = c;
      }
      return babyPics[key];
    }

    function drawBaby(b, cs) {
      const e = (S.t - b.at) / HOP;
      const q = W2S({ x: b.x, y: b.y - (e < 1 ? Math.sin(e * Math.PI) * 0.35 : 0) });
      const c = cs[b.k];
      const dir = (Math.round((Math.atan2(c.y - b.y, c.x - b.x) / TAU) * 8) + 8) % 8;
      const u = view.s * 0.55 * BABY * b.size;
      const pic = babyPic(b.k, dir);
      const dot = function (v) { return Math.round(v * view.dpr) / view.dpr; }; // 画面の点にそろえる（ぼやけないように）
      ctx.drawImage(pic, dot(q.x - u * 1.2), dot(q.y - u * 1.35), (pic.width / view.dpr) * b.size, (pic.height / view.dpr) * b.size);
    }

    function drawFree() {
      const s = view.s;
      const demo = freeDemoNow();
      const cs = freeCrabs();
      const R = spread();
      const full = R > 20; // 浜のはしからはしより遠くまで広がった
      drawBeach();
      // なわばりの色。どのカニからも同じ速さで広がり、ぶつかった所（同じ遠さの所）で止まる
      ctx.save();
      clipBeach();
      ctx.globalAlpha = LAND_ALPHA;
      cs.forEach(function (c, i) {
        const poly = L.region(cs, i, RIM);
        if (poly.length < 3) return;
        const o = W2S(c);
        ctx.save();
        ctx.beginPath();
        poly.forEach(function (p) { const q = W2S(p); ctx.lineTo(q.x, q.y); });
        ctx.closePath();
        ctx.fillStyle = LAND[i];
        if (!full) {
          ctx.clip();
          ctx.beginPath();
          ctx.arc(o.x, o.y, R * s, 0, TAU);
        }
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
      drawShore();
      const shell = freeShell(cs);
      if (shell) { // 色がそこまで広がったら出る。浜のはしでは、だんだん消える
        const edge = Math.min(shell.x, W - shell.x, shell.y - SEA, H - shell.y);
        ctx.save();
        ctx.globalAlpha = clamp(edge / 0.3, 0, 1) * clamp(R - L.dist(shell, cs[0]), 0, 1);
        shellAt(shell, s * 0.34, 1);
        ctx.restore();
      }
      S.free.babies.forEach(function (b) { if (b.size > 0) drawBaby(b, cs); });
      cs.forEach(function (c, i) {
        const held = S.drag && S.drag.i === i;
        const led = demo && demo.i === i && demo.moving;
        crab(c, i, { hat: i === 0, mood: 'joy', bob: held || led ? Math.sin(S.t * 30) : Math.sin(S.t * 5 + i * 1.7) * 0.6, size: held ? 1.12 : 1 });
      });
      if (demo) {
        const hp = W2S(demo.p);
        ctx.save();
        ctx.globalAlpha = demo.alpha;
        ctx.translate(hp.x, hp.y);
        drawHand(ctx, s * 0.9);
        ctx.restore();
      }
      drawFreeHead();
      const gone = (S.t - S.free.at) / FADE;
      if (gone >= 1) S.free.last = null;
      if (S.free.last) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1 - gone;
        ctx.drawImage(S.free.last, 0, 0);
        ctx.restore();
      }
    }

    // おまけの、題名へ進む矢印（右上の海。浜をいっぱいに使えるように）
    function outButton() {
      const r = clamp(view.s * 0.52, 22, 40);
      return { x: view.ox + (W - 0.35) * view.s - r, y: Math.min(view.oy + 0.68 * view.s, view.oy + (SEA - 0.1) * view.s - r), r: r };
    }

    // おまけの、海の上の字。矢印と星の合計は、少したってから出る（夕日のトーテムのまつりと同じ）
    function drawFreeHead() {
      const s = view.s;
      const t = S.t - S.free.at;
      const k = easeOutBack((t - 0.8) / 0.5);
      if (k > 0) {
        ctx.save();
        ctx.translate(view.ox + 6.2 * s, view.oy + 0.45 * s);
        ctx.scale(k, k);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff';
        ctx.shadowColor = 'rgba(10, 70, 110, 0.75)';
        ctx.shadowBlur = 8;
        ctx.font = '900 ' + Math.round(s * 0.62) + 'px ' + FONT;
        ctx.fillText(Euclid.lang.say('こガニたちが でてきたよ！'), 0, 0);
        ctx.font = '800 ' + Math.round(s * 0.38) + 'px ' + FONT;
        ctx.fillText(Euclid.lang.say('カニを うごかすと、いろは どうなる？'), 0, s * 0.58);
        ctx.restore();
      }
      const b = outButton();
      const e = easeOutBack((t - OUT_AT) / 0.4);
      if (e <= 0) return;
      arrowButton(b, e * (1 + 0.05 * Math.sin(S.t * 4)));
      ctx.save();
      ctx.globalAlpha = clamp((t - OUT_AT) / 0.4, 0, 1);
      const u = clamp(s * 0.27, 10, 18);
      art.starTotal(ctx, b.x - b.r - u * 3.6, b.y, run, u);
      ctx.restore();
    }

    // ---- 題名 ----

    function titleButton() {
      return { x: view.w / 2, y: view.oy + (H - 2.1) * view.s, r: clamp(view.s * 0.75, 34, 54) };
    }

    function arrowButton(b, k) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(k, k);
      art.playButton(ctx, b.r, false);
      ctx.restore();
    }

    function drawTitle() {
      const since = S.t - S.titleAt;
      drawBeach();
      drawShore();
      const hz = horizon(), bu = hz ? view.s * 0.6 : view.s * 0.36; // 沖に、子どもの船
      Euclid.titleScreenArt.afloat(ctx, view.ox + (12.6 + 0.15 * Math.sin(S.t * 0.4)) * view.s, hz ? hz + (view.oy + SEA * view.s - hz) * 0.45 : view.oy + 0.95 * view.s, bu, S.t);
      // 2ひきのカニと、えさの魚（道は出さない。種明かしになる）
      fishAt({ x: 9.4, y: 5.0 }, false, 1);
      crab({ x: 4.6, y: 6.0 }, 0, { facing: { x: 1, y: 0.3 }, bob: Math.sin(S.t * 3) * 0.6 });
      crab({ x: 12.2, y: 5.4 }, 1, { facing: { x: -1, y: 0.4 }, bob: Math.sin(S.t * 3 + 1) * 0.6 });
      const cx = view.w / 2;
      const cy = view.oy + 3.2 * view.s;
      const F = Math.min(view.s * 1.25, view.w / 8.6);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#5a3012';
      ctx.globalAlpha = 0.8;
      ctx.font = '700 ' + Math.round(F * 0.32) + 'px ' + MINCHO;
      ctx.fillText(Euclid.workName, cx, cy - F * 0.98);
      ctx.globalAlpha = 1;
      art.titleRows(ctx, [Array.from(TITLE).map(function (ch) { return [ch, '']; })], F, 1.04)[0].forEach(function (c) {
        ctx.save();
        ctx.translate(cx + c.x, cy + Math.sin(S.t * 1.6 + c.i * 0.5) * F * 0.03);
        art.letter(ctx, c.ch, c.F, { dark: '#8e2a12', mid: '#e0562c' });
        ctx.restore();
      });
      ctx.restore();
      // はじめるボタン
      const b = titleButton();
      const k = easeOutBack((since - 0.3) / 0.4) * (1 + 0.06 * Math.sin(S.t * 4));
      if (k > 0) arrowButton(b, k);
      const u = clamp(view.s * 0.3, 12, 18);
      art.starTotal(ctx, b.x, b.y - b.r - u * 1.7, run, u);
    }

    function draw() {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      S.buttons = [];
      if (S.title) {
        drawTitle();
        return;
      }
      if (S.face === FREE) {
        drawFree();
        return;
      }
      if (S.face === 3) drawFace3();
      else drawFace12();
      Euclid.faceBanner.draw(ctx, view.w, view.h, S.face - 1, FACES, S.t - S.faceAt);
    }

    function frame(ts) {
      const now = ts / 1000;
      const dt = last === null ? 0 : clamp(now - last, 0, 0.05);
      last = now;
      step(dt);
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
        state: S,
        view: view,
        run: run,
        W2S: W2S,
        S2W: S2W,
        busy: busy,
        growing: growing,
        titleButton: titleButton,
        outButton: outButton,
        nextButton: nextButton,
        buttons: function () { return S.buttons.map(function (b) { return { label: b.label, x: b.x + b.w / 2, y: b.y + b.h / 2 }; }); },
        demo: demoNow,
        hint: hintRoads,
        free: function () { const cs = freeCrabs(); return { crabs: cs, demo: freeDemoNow(), shell: freeShell(cs), spread: spread(), babies: S.free.babies, moved: S.free.moved }; },
      },
    };
  }

  Euclid.games = Euclid.games || {};
  // 絵は、島の地図でも使う
  Euclid.games.pizza = { create: create, drawCrab: drawCrab, drawShell: drawShell };
})(typeof self !== 'undefined' ? self : this);
