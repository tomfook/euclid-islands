// 「島の地図」— 遊ぶゲームを選ぶ入口。海に島が3つあり、島の上の場所をタップするとゲームが始まる。
//
// 決まり:
//   - 遊べる場所だけに、絵と題名を出す。ボスは、開くまで名前を出さず、閉じた石のとびらで描く（タップしても、ゆれるだけ）
//   - 攻略したゲームの札には、金のはたを立てる。通しで全部の星を取ったゲーム（options.perfect）は、赤い布に金の星の、特別なはた。
//     とびらのくぼみは、その島で攻略した数だけ光る（あといくつで開くかが、文字なしで分かる）。
//     くぼみが全部光っても、ボスを作るまでは開かない（island-map-data.js の open）
//   - 開いたとびら: 石のわくはそのままで、とびら2まいが左右の外がわへ開き、中にそのボスの景色が見える。光る玉は、わくの上のふちに並ぶ。
//     下に題名の札が出る（2026-12-21、作者が静止画で選んだ）
//   - 開く動きは、options.opening にあるボスだけ、地図を開いたときに1回見せる（どのボスを見せるかは main.js が決める）。
//     全部光った閉じたとびらを少し見せてから、とびらがすぐ開き、上のふちの玉がふわっと出て、題名の札が出る（2026-12-21、仮のページの A）
//   - 11本を全部攻略すると、左上の海に、エンディングの船が来る（options.ship）。はじめの1回は、さいごのはたが立ち、はたが順に光ってから
//     船が来る。まだ見おわっていなければ、船が光って待つ。見おわると、帆を張った船が残り、いつでももう一度見られる
//     （11本とも特別なはたなら、その船は金になる）
//   - 遊ぶ順番はしばらない（遊べる場所は、どれでも選べる）
//   - 定理の名前や用語は出さない。漢字にはふりがなを付ける
//   - ゲームに入るのは、指を離したとき（押したときに切りかえると、残りの「離す」が次の画面に届く）
//
// 場所・題名・はた・船の置き場所は island-map-data.js の layout が決める（画面の座標）。海と島の絵は island-land.js、木の札や題字は scenery.js。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const data = Euclid.islandMapData;
  const landData = Euclid.islandLandData;
  const land = Euclid.islandLand;
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif';

  const SHIP = '(ship)'; // 押しているのが、場所ではなくエンディングの船のとき

  // とびらが開く動き（秒）。CLOSED: 全部光った閉じたとびらを見せる、SWING: とびらが開く、LABEL: 題名の札が出はじめる
  const CLOSED = 0.9;
  const SWING = [0.25, 1.35];
  const LABEL = 1.45;

  // エンディングの船が来る動き（秒）。FLAG: さいごのはたが立つ、SWEEP: はたが地図の順に光りはじめる（STEP ごと）、SAIL〜ARRIVE: 船が来る
  const COMING = { FLAG: 0.9, SWEEP: 1.5, STEP: 0.13, SAIL: 2.7, ARRIVE: 4.5 };

  // options: onPick(key): 場所が選ばれたとき、cleared: 攻略したゲームの key の列（攻略した順）、perfect: そのうち、通しで全部の星を取ったゲーム、opening: 開く動きを見せるボスの key の列、
  //   ship: エンディングの船（'coming' これから来る、'waiting' 来て待っている、'home' もう見た。無ければ出さない）、onShip: 船が選ばれたとき
  function create(canvas, options) {
    options = options || {};
    const cleared = options.cleared || [];
    const perfect = options.perfect || [];
    const opening = options.opening || [];
    const ctx = canvas.getContext('2d');
    const view = { w: 1, h: 1, dpr: 1 };
    const state = { press: null, wobble: null, startAt: -1, shipAt: -1 }; // shipAt: 船のある地図を描きはじめた時刻
    let lay = null;
    let base = null; // 動かない絵（海と島）を描きためたもの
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
      base = land.sheet(lay, view.w, view.h, view.dpr);
    }

    // ---- 入力（Pointer Events だけ） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    // 点 p が、エンディングの船に乗っているか（船が来てから）
    function onShip(p) { return !!options.ship && shipTime() >= COMING.ARRIVE - 0.6 && data.onShip(view.w, view.h, p); }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (activePointer !== null) return;
      e.preventDefault();
      activePointer = e.pointerId;
      const p = eventPoint(e);
      const s = data.spotAt(lay, p);
      state.press = s ? s.key : onShip(p) ? SHIP : null;
    }

    function onUp(e) {
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      activePointer = null;
      const p = eventPoint(e);
      const s = data.spotAt(lay, p);
      const key = state.press;
      state.press = null;
      if (key === SHIP) {
        if (onShip(p) && options.onShip) options.onShip();
        return;
      }
      if (!s || s.key !== key) return;
      if (s.built && (!s.boss || data.open(s.key, cleared))) {
        if (options.onPick) options.onPick(s.key);
      } else {
        // ボスのとびら: 少しゆれるだけ
        state.wobble = { key: s.key, at: now };
      }
    }

    function onCancel(e) {
      if (e.pointerId !== activePointer) return;
      activePointer = null;
      state.press = null;
    }

    // ---- 描画 ----

    // 文字の列を、ふりがなつきで横に並べて描く（まんなかが cx）
    function ruby(chars, cx, y, F, font, color) {
      const pitch = F * 1.04;
      const x0 = cx - (pitch * (chars.length - 1)) / 2;
      ctx.save();
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      chars.forEach(function (c, i) {
        const x = x0 + i * pitch;
        ctx.font = '900 ' + Math.round(c[1] ? F : F * 0.88) + 'px ' + font;
        ctx.fillText(c[0], x, y);
        if (c[1]) {
          ctx.font = '700 ' + Math.max(8, Math.round(F * 0.36)) + 'px ' + font;
          ctx.fillText(c[1], x, y - F * 0.76);
        }
      });
      ctx.restore();
    }

    // 島の名前（木の札）
    function drawName(isl) {
      const n = landData.nameSign(isl);
      art.wood(ctx, n.x, n.y, n.w, n.h, { dark: true, line: '#7d4c22' });
      ruby(isl.name, n.x, n.y + n.h * (Euclid.lang.now() === 'ja' ? 0.16 : 0.03), n.F * (Euclid.lang.now() === 'ja' ? 1 : 1.12), MINCHO, '#fff8e2'); // 英語は、ふりがなが無いのでまんなかに
    }

    // 題名の札
    function drawLabel(b, title) {
      const box = function (dy) { ctx.beginPath(); ctx.roundRect(b.box.x, b.box.y + dy, b.box.w, b.box.h, b.F * 0.5); };
      ctx.fillStyle = 'rgba(70, 40, 10, 0.3)';
      box(2.5);
      ctx.fill();
      ctx.fillStyle = '#fffaec';
      ctx.strokeStyle = '#b98543';
      ctx.lineWidth = 1.5;
      box(0);
      ctx.fill();
      ctx.stroke();
      ruby(title, b.cx, b.y, b.F, FONT, '#4a3115');
    }

    // ゲームごとの絵（半径 r の丸の中）
    function drawIcon(key, r) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (key === 'treasure') {
        // 地図の×と、点線の道
        ctx.strokeStyle = '#8a6a3a';
        ctx.lineWidth = r * 0.09;
        ctx.setLineDash([r * 0.02, r * 0.2]);
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, r * 0.4);
        ctx.quadraticCurveTo(-r * 0.1, r * 0.5, r * 0.15, -r * 0.05);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#d63a2f';
        ctx.lineWidth = r * 0.16;
        ctx.beginPath();
        ctx.moveTo(r * 0.02, -r * 0.42);
        ctx.lineTo(r * 0.5, r * 0.06);
        ctx.moveTo(r * 0.5, -r * 0.42);
        ctx.lineTo(r * 0.02, r * 0.06);
        ctx.stroke();
      } else if (key === 'triangle') {
        // 流木3本の三角
        const P = [{ x: -r * 0.55, y: r * 0.38 }, { x: r * 0.58, y: r * 0.38 }, { x: r * 0.1, y: -r * 0.5 }];
        const col = ['#8a5a2b', '#b07a3e', '#6e4a26'];
        for (let i = 0; i < 3; i++) {
          const a = P[i];
          const b = P[(i + 1) % 3];
          ctx.strokeStyle = col[i];
          ctx.lineWidth = r * 0.15;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      } else if (key === 'laser') {
        // 洞窟の暗がりに、はね返る光と、光の花
        ctx.fillStyle = '#3d3128';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.74, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#ffe27a';
        ctx.lineWidth = r * 0.1;
        ctx.beginPath();
        ctx.moveTo(-r * 0.5, -r * 0.22);
        ctx.lineTo(0, r * 0.32);
        ctx.lineTo(r * 0.4, -r * 0.12);
        ctx.stroke();
        ctx.strokeStyle = '#d8e6ff';
        ctx.lineWidth = r * 0.09;
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, r * 0.36);
        ctx.lineTo(r * 0.3, r * 0.36);
        ctx.stroke();
        ctx.save();
        ctx.translate(r * 0.4, -r * 0.2);
        Euclid.laserTargets.draw(ctx, 'flower', r * 0.2, 1, 0);
        ctx.restore();
      } else if (key === 'tile') {
        // 神殿の暗がりに、宝石が1つ
        ctx.fillStyle = '#35245f';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.74, 0, TAU);
        ctx.fill();
        const tile = Euclid.games.tile;
        tile.drawGem(ctx, tile.iconPoints(6, r * 0.56), 6, now);
      } else if (key === 'fold') {
        // ハートの穴があいた切り紙
        const fold = Euclid.games.fold;
        fold.drawPaper(ctx, fold.iconPaper, 0, 0, r * 1.05, '#e84a3c');
      } else if (key === 'water') {
        // しずかな水に映ったカモメ（道は出さない。種明かしになる）
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.74, 0, TAU);
        ctx.clip();
        ctx.fillStyle = '#c9ecfa';
        ctx.fillRect(-r, -r, r * 2, r * 2);
        const gull = function () {
          ctx.save();
          ctx.translate(-r * 0.04, -r * 0.3);
          Euclid.games.water.drawGull(ctx, r * 0.95, 0.75, false);
          ctx.restore();
        };
        ctx.fillStyle = '#3f9fc6';
        ctx.fillRect(-r, r * 0.06, r * 2, r);
        ctx.save();
        ctx.beginPath();
        ctx.rect(-r, r * 0.06, r * 2, r);
        ctx.clip();
        ctx.translate(0, r * 0.12);
        ctx.scale(1, -1);
        gull();
        ctx.restore();
        ctx.fillStyle = 'rgba(63, 159, 198, 0.55)';
        ctx.fillRect(-r, r * 0.06, r * 2, r);
        gull();
        ctx.restore();
      } else if (key === 'pizza') {
        // 砂浜のカニと、はんぶんこの金の貝がら（道は出さない。種明かしになる）
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.74, 0, TAU);
        ctx.clip();
        ctx.fillStyle = '#eed089';
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.save();
        ctx.translate(r * 0.38, r * 0.3);
        Euclid.games.pizza.drawShell(ctx, r * 0.14);
        ctx.restore();
        ctx.save();
        ctx.translate(-r * 0.1, r * 0.04);
        Euclid.games.pizza.drawCrab(ctx, r * 0.5, 0, { cheer: 0.25 });
        ctx.restore();
        ctx.restore();
      } else if (key === 'shadow') {
        // 夕日のなかのトーテムと、長い影
        const u = r * 0.5;
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.74, 0, TAU);
        ctx.clip();
        ctx.fillStyle = '#f7b267';
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.fillStyle = '#e3c08a';
        ctx.fillRect(-r, r * 0.3, r * 2, r);
        ctx.fillStyle = 'rgba(45, 35, 75, 0.5)';
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, r * 0.36);
        ctx.lineTo(r * 0.5, r * 0.36);
        ctx.lineTo(r * 0.66, r * 0.43);
        ctx.lineTo(r * 0.5, r * 0.5);
        ctx.lineTo(-r * 0.4, r * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.translate(-r * 0.24, r * 0.43);
        [0, 2].forEach(function (k, i) {
          ctx.save();
          ctx.translate(0, -i * u);
          Euclid.games.shadow.drawBlock(ctx, u, k, i === 1);
          ctx.restore();
        });
        ctx.restore();
      }
    }

    // はたのさお。x: 布の左のはし、top・foot: 上と下のはし
    function pole(x, top, foot, color, width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x, foot);
      ctx.lineTo(x, top);
      ctx.stroke();
    }

    // 攻略のはた（s のまんなかが原点）。布の場所は data.flagBox と合わせる
    function drawFlag(s) {
      const r = s.r;
      const special = perfect.indexOf(s.key) >= 0;
      const b = data.flagBox(lay, s, special);
      const x = b.x - s.x;
      const y = b.y - s.y;
      const w = b.w;
      const h = b.h;
      const foot = y + h + r * 0.4;
      const thick = Math.max(2.5, r * 0.08);
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (special) drawStarCloth(x, y, w, h, foot, thick, r);
      else {
        pole(x, y + h * 0.12, foot, '#6b4a22', thick);
        ctx.fillStyle = '#ffc928';
        ctx.strokeStyle = '#a86a00';
        ctx.lineWidth = Math.max(1.5, r * 0.04);
        ctx.beginPath();
        ctx.moveTo(x, y + h * 0.18);
        ctx.quadraticCurveTo(x + w * 0.33, y - h * 0.06, x + w * 0.6, y + h * 0.2);
        ctx.quadraticCurveTo(x + w * 0.79, y + h * 0.36, x + w, y + h * 0.24);
        ctx.lineTo(x + w * 0.91, y + h * 0.95);
        ctx.quadraticCurveTo(x + w * 0.7, y + h * 1.03, x + w * 0.52, y + h * 0.88);
        ctx.quadraticCurveTo(x + w * 0.27, y + h * 0.69, x, y + h * 0.91);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 完璧に攻略したゲームの、特別なはた: 赤い布に金の星と金のおび、先は つばめの尾、さおも金
    function drawStarCloth(x, y, w, h, foot, thick, r) {
      pole(x, y + h * 0.12, foot, '#8a5a00', thick * 1.25);
      pole(x, y + h * 0.12, foot, '#ffd23f', thick * 0.7);
      const cloth = function () {
        ctx.beginPath();
        ctx.moveTo(x, y + h * 0.16);
        ctx.quadraticCurveTo(x + w * 0.3, y - h * 0.06, x + w * 0.58, y + h * 0.16);
        ctx.quadraticCurveTo(x + w * 0.79, y + h * 0.32, x + w, y + h * 0.18);
        ctx.lineTo(x + w * 0.76, y + h * 0.6);
        ctx.lineTo(x + w * 0.98, y + h);
        ctx.quadraticCurveTo(x + w * 0.74, y + h * 1.1, x + w * 0.52, y + h * 0.95);
        ctx.quadraticCurveTo(x + w * 0.27, y + h * 0.77, x, y + h * 0.97);
        ctx.closePath();
      };
      cloth();
      ctx.fillStyle = art.lin(ctx, x, y, x + w, y + h * 0.3, ['#e8332a', '#ff6a55', '#d3261f']);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(x, y - h, w * 0.17, h * 3);
      ctx.restore();
      cloth();
      ctx.strokeStyle = '#8a4a00';
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.stroke();
      ctx.save();
      ctx.translate(x + w * 0.47, y + h * 0.55);
      art.star(ctx, h * 0.27);
      ctx.restore();
      art.disc(ctx, x, y + h * 0.08, r * 0.1, '#ffe14a');
      ctx.strokeStyle = '#8a5a00';
      ctx.lineWidth = Math.max(1.2, r * 0.035);
      ctx.stroke();
    }

    // 上が丸い門の形（横は ±w、てっぺんが top、下が bottom）
    function arch(w, top, bottom) {
      ctx.beginPath();
      ctx.moveTo(-w, bottom);
      ctx.lineTo(-w, top + w);
      ctx.arc(0, top + w, w, Math.PI, 0);
      ctx.lineTo(w, bottom);
      ctx.closePath();
    }

    // とびらのくぼみ。攻略した数だけ光る
    function drawHollow(x, y, g, lit) {
      if (lit) {
        const glow = ctx.createRadialGradient(x, y, g * 0.4, x, y, g * 2.3);
        glow.addColorStop(0, 'rgba(255, 220, 90, 0.95)');
        glow.addColorStop(1, 'rgba(255, 220, 90, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, g * 2.3, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = lit ? '#ffd84a' : '#3b342b';
      ctx.strokeStyle = lit ? '#fff6c8' : '#282219';
      ctx.lineWidth = Math.max(1.2, g * 0.27);
      ctx.beginPath();
      ctx.arc(x, y, g, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }

    function clamp01(v) { return Math.max(0, Math.min(1, v)); }
    function easeInOut(t) { t = clamp01(t); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function easeOutBack(t) { t = clamp01(t); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }

    // 「ふたつの灯台」の景色: 夜の海に灯台が2つと、手前にランタンの船（題名の画面と同じ。2026-12-22、作者が静止画の3案から選んだ）
    function drawNightLights(r) {
      const hz = r * 0.16; // 水平線
      const sky = ctx.createLinearGradient(0, -r, 0, hz);
      sky.addColorStop(0, '#0f1f47');
      sky.addColorStop(1, '#3a5f96');
      ctx.fillStyle = sky;
      ctx.fillRect(-r, -r, 2 * r, r + hz);
      const sea = ctx.createLinearGradient(0, hz, 0, r);
      sea.addColorStop(0, '#2a5580');
      sea.addColorStop(1, '#17335a');
      ctx.fillStyle = sea;
      ctx.fillRect(-r, hz, 2 * r, r - hz);
      ctx.fillStyle = '#fff8dc';
      [[-0.12, -0.6, 0.03], [0.16, -0.48, 0.024], [-0.02, -0.36, 0.02], [0.3, -0.62, 0.02], [-0.32, -0.56, 0.02]].forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0] * r, p[1] * r, p[2] * r, 0, TAU); ctx.fill();
      });
      // 岬と灯台
      [-1, 1].forEach(function (k) {
        ctx.fillStyle = '#29483a';
        ctx.strokeStyle = '#1a3027';
        ctx.lineWidth = Math.max(1, r * 0.02);
        ctx.beginPath(); ctx.ellipse(k * 0.56 * r, 0.2 * r, 0.4 * r, 0.12 * r, 0, 0, TAU); ctx.fill(); ctx.stroke();
      });
      [-1, 1].forEach(function (k) {
        const x = k * 0.4 * r, y = 0.15 * r, h = 0.38 * r, wb = h * 0.17, wt = h * 0.11, top = y - h, lamp = top - h * 0.13;
        const glow = ctx.createRadialGradient(x, lamp, 0, x, lamp, h * 0.6);
        glow.addColorStop(0, 'rgba(255, 236, 140, 0.95)');
        glow.addColorStop(1, 'rgba(255, 236, 140, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(x, lamp, h * 0.6, 0, TAU); ctx.fill();
        const body = function () { ctx.beginPath(); ctx.moveTo(x - wb, y); ctx.lineTo(x - wt, top); ctx.lineTo(x + wt, top); ctx.lineTo(x + wb, y); ctx.closePath(); };
        ctx.save();
        body();
        ctx.fillStyle = '#f7f3ea';
        ctx.fill();
        ctx.clip();
        ctx.fillStyle = '#d64b3c';
        ctx.fillRect(x - wb, y - h * 0.33, wb * 2, h * 0.33);
        ctx.fillRect(x - wb, top, wb * 2, h * 0.33);
        ctx.restore();
        ctx.strokeStyle = '#3a2a1a';
        ctx.lineWidth = Math.max(1, r * 0.028);
        body();
        ctx.stroke();
        ctx.fillStyle = '#fff6b0';
        ctx.beginPath(); ctx.rect(x - wt, top - h * 0.23, wt * 2, h * 0.21); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#d64b3c';
        ctx.beginPath(); ctx.moveTo(x - wt * 1.4, top - h * 0.23); ctx.lineTo(x, top - h * 0.42); ctx.lineTo(x + wt * 1.4, top - h * 0.23); ctx.closePath(); ctx.fill(); ctx.stroke();
      });
      // 波
      ctx.strokeStyle = 'rgba(200, 228, 250, 0.45)';
      ctx.lineWidth = Math.max(1, r * 0.025);
      [[-0.4, 0.46], [0.42, 0.42], [0.36, 0.78], [-0.3, 0.84]].forEach(function (p) {
        ctx.beginPath(); ctx.moveTo((p[0] - 0.09) * r, p[1] * r); ctx.quadraticCurveTo(p[0] * r, (p[1] - 0.05) * r, (p[0] + 0.09) * r, p[1] * r); ctx.stroke();
      });
      // ランタンの船
      const s = 0.32 * r, y = 0.62 * r, lx = s * 0.3, ly = y - s * 0.62;
      const light = ctx.createRadialGradient(lx, ly, 0, lx, ly, s);
      light.addColorStop(0, 'rgba(255, 226, 120, 0.8)');
      light.addColorStop(1, 'rgba(255, 226, 120, 0)');
      ctx.fillStyle = light;
      ctx.beginPath(); ctx.arc(lx, ly, s, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a2a1a';
      ctx.lineWidth = Math.max(1, r * 0.03);
      ctx.beginPath(); ctx.moveTo(lx, y - s * 0.1); ctx.lineTo(lx, ly); ctx.stroke();
      ctx.fillStyle = '#b5773f';
      ctx.beginPath();
      ctx.moveTo(-s, y - s * 0.18); ctx.lineTo(s, y - s * 0.18);
      ctx.quadraticCurveTo(s * 0.75, y + s * 0.36, s * 0.45, y + s * 0.36); ctx.lineTo(-s * 0.5, y + s * 0.36);
      ctx.quadraticCurveTo(-s * 0.85, y + s * 0.3, -s, y - s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath(); ctx.rect(lx - s * 0.14, ly - s * 0.17, s * 0.28, s * 0.34); ctx.fill(); ctx.stroke();
    }

    // 鏡の洞窟: 平行な2枚の鏡と、三角にならぶ三つ子の竜（「合わせ鏡と 三つ子の竜」。静止画の2案から、作者が選んだ。2026-12-23）
    function drawMirrorCave(r) {
      const art = Euclid.railArt;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.1);
      g.addColorStop(0, '#3b7a94');
      g.addColorStop(1, '#122a44');
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, 2 * r, 2 * r);
      // つららと床
      [[-0.55, 0.3], [-0.25, 0.2], [0.12, 0.16], [0.42, 0.3], [0.66, 0.36]].forEach(function (q) {
        art.poly(ctx, [[(q[0] - 0.14) * r, -r], [(q[0] + 0.14) * r, -r], [q[0] * r, (q[1] - 0.78) * r]], '#1f4a63');
      });
      ctx.fillStyle = '#1b3f57';
      ctx.fillRect(-r, r * 0.7, 2 * r, r * 0.3);
      // 三角の上の角と、下の辺に、1枚ずつ
      const top = -0.24 * r, bottom = 0.4 * r, thick = 0.09 * r;
      [top - thick, bottom].forEach(function (y) {
        ctx.fillStyle = '#e8f8ff';
        ctx.strokeStyle = '#d9a93c';
        ctx.lineWidth = Math.max(1, r * 0.025);
        ctx.beginPath(); ctx.rect(-r, y, 2 * r, thick); ctx.fill(); ctx.stroke();
      });
      const kids = [{ x: -0.4 * r, y: bottom }, { x: 0.4 * r, y: bottom }, { x: 0, y: top }];
      ctx.beginPath();
      kids.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 226, 122, 0.2)';
      ctx.fill();
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = Math.max(1.5, r * 0.04);
      ctx.stroke();
      // 口の開きは、三角の角と同じ。竜の線の太さは大きい絵に合わせてあるので、大きくかいて縮める
      Euclid.railLevels.mouths(kids).forEach(function (m, i) {
        const big = 60, k = (0.23 * r) / big;
        ctx.save();
        ctx.translate(kids[i].x, kids[i].y);
        ctx.scale(k, k);
        art.dragon(ctx, { x: 0, y: 0 }, big, i, m, 0);
        ctx.restore();
      });
    }

    // 開いたとびらの中に見える、ボスの景色（半径 r の札の大きさで描き、呼ぶ側が門の形で切りぬく）
    function drawBossScene(key, r) {
      if (key === 'shoot') { drawNightLights(r); return; }
      if (key === 'rail') { drawMirrorCave(r); return; }
      const g = ctx.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, '#7fc8ef');
      g.addColorStop(0.55, '#d9f1fb');
      g.addColorStop(0.56, '#4fa9cf');
      g.addColorStop(1, '#3d8fbd');
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, 2 * r, 2 * r);
      if (key === 'pythagoras') {
        // 青とオレンジの布をぬい合わせた帆の船
        const s = r * 0.55;
        ctx.save();
        ctx.translate(0, r * 0.45);
        ctx.strokeStyle = '#7a4f2a';
        ctx.lineWidth = Math.max(1.5, s * 0.07);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 1.5); ctx.stroke();
        const side = s * 0.95, top = -s * 1.32;
        ctx.save();
        ctx.beginPath(); ctx.rect(-side / 2, top, side, side); ctx.clip();
        ctx.fillStyle = '#f3a04a';
        ctx.fillRect(-side / 2, top, side, side);
        ctx.fillStyle = '#5aa7e0';
        ctx.beginPath();
        ctx.moveTo(-side / 2, top); ctx.lineTo(side * 0.18, top); ctx.lineTo(-side * 0.06, top + side * 0.42); ctx.lineTo(-side / 2, top + side * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#fff3c4';
        ctx.lineWidth = Math.max(1, s * 0.04);
        ctx.strokeRect(-side / 2, top, side, side);
        ctx.strokeStyle = '#7a4f2a';
        ctx.lineWidth = Math.max(1.2, s * 0.05);
        ctx.beginPath(); ctx.moveTo(-side * 0.6, top); ctx.lineTo(side * 0.6, top); ctx.stroke();
        ctx.fillStyle = '#b5773f';
        ctx.strokeStyle = '#6e4423';
        ctx.lineWidth = Math.max(1, s * 0.04);
        ctx.beginPath();
        ctx.moveTo(-s * 0.85, -s * 0.12); ctx.lineTo(s * 0.85, -s * 0.12);
        ctx.quadraticCurveTo(s * 0.7, s * 0.2, s * 0.45, s * 0.2); ctx.lineTo(-s * 0.45, s * 0.2);
        ctx.quadraticCurveTo(-s * 0.7, s * 0.2, -s * 0.85, -s * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // とびらのくぼみの場所（r を1として）。閉じたとびらの上と、開いたあとのわくの上のふち
    function hollowPlaces(need) { return need === 3 ? [[0, -0.32], [-0.34, 0.22], [0.34, 0.22]] : [[-0.34, 0], [0.34, 0]]; }
    function rimPlaces(need, r) {
      const out = [];
      for (let i = 0; i < need; i++) { const a = Math.PI + (Math.PI * (i + 1)) / (need + 1); out.push([Math.cos(a) * r * 0.81, -r * 0.08 + Math.sin(a) * r * 0.81]); }
      return out;
    }

    // とびら1まいの形（k: −1 左、1 右）。swing: 0 閉じている 〜 1 開ききる（外がわへ約125度）。
    // 道を作り、とびらの上の点を開いた場所へ移す関数を返す
    function leafPath(r, k, swing) {
      const xh = k * r * 0.7, yc = -r * 0.08, ph = (swing * 125 * Math.PI) / 180, cs = Math.cos(ph), sn = Math.sin(ph);
      const move = function (p) { const t = Math.abs(p[0] - xh) / (r * 0.7); return [xh + (p[0] - xh) * cs, p[1] + (p[1] - r * 0.45) * 0.1 * sn * t]; };
      const pts = [[xh, r * 0.98], [xh, yc]];
      for (let i = 0; i <= 16; i++) { const a = (k < 0 ? Math.PI : TAU) + (k < 0 ? 1 : -1) * (Math.PI / 2) * (i / 16); pts.push([Math.cos(a) * r * 0.7, yc + Math.sin(a) * r * 0.7]); }
      pts.push([0, r * 0.98]);
      ctx.beginPath();
      pts.forEach(function (p, i) { const q = move(p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      ctx.closePath();
      return move;
    }

    // 開いたとびら（s のまんなかが原点）。t: 開きはじめてからの秒（Infinity なら開いたあと）。題名の札の出具合（0〜1）を返す
    function drawOpenDoor(s, t) {
      const r = s.r, d = data.door(s.key, cleared);
      const places = hollowPlaces(d.need), rim = rimPlaces(d.need, r);
      const sw = easeInOut((t - SWING[0]) / (SWING[1] - SWING[0]));
      const fade = clamp01((t - SWING[0]) / 0.6); // 上のふちの玉が出て、とびらの玉が消える
      ctx.fillStyle = 'rgba(60, 40, 10, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.95, r * 0.8, r * 0.2, 0, 0, TAU);
      ctx.fill();
      // 石のわく
      ctx.fillStyle = '#8d8577';
      ctx.strokeStyle = '#564e42';
      ctx.lineWidth = Math.max(2, r * 0.06);
      arch(r * 0.92, -r, r * 0.98);
      ctx.fill();
      ctx.stroke();
      // 中の景色と、開くときにあふれる光
      ctx.save();
      arch(r * 0.7, -r * 0.78, r * 0.98);
      ctx.clip();
      drawBossScene(s.key, r);
      if (t < Infinity) {
        const glow = Math.sin(Math.PI * clamp01((t - SWING[0]) / (SWING[1] - SWING[0] + 0.5)));
        ctx.fillStyle = 'rgba(255, 244, 190, ' + (0.85 * glow).toFixed(3) + ')';
        ctx.fillRect(-r, -r, 2 * r, 2 * r);
      }
      ctx.restore();
      ctx.strokeStyle = '#564e42';
      ctx.lineWidth = Math.max(1.5, r * 0.045);
      arch(r * 0.7, -r * 0.78, r * 0.98);
      ctx.stroke();
      // わくの上のふちの玉
      if (fade > 0) {
        ctx.save();
        ctx.globalAlpha = fade;
        rim.forEach(function (q) { drawHollow(q[0], q[1], r * 0.13, true); });
        ctx.restore();
      }
      // とびら2まい（開いたあとは、わくの外がわに見える）
      [-1, 1].forEach(function (k) {
        const move = leafPath(r, k, sw);
        ctx.fillStyle = sw > 0.72 ? '#a39883' : '#b9ae9b';
        ctx.strokeStyle = '#564e42';
        ctx.lineWidth = Math.max(1.5, r * 0.045);
        ctx.fill();
        ctx.stroke();
        if (fade >= 1 || sw > 0.6) return;
        // とびらの上の玉は、開きながら消えていく（まんなかの玉は、とびらの合わせ目にあるので、開きはじめに消す）
        places.forEach(function (p) {
          if (p[0] === 0 || (p[0] < 0 ? -1 : 1) !== k) return;
          const q = move([p[0] * r, p[1] * r]);
          ctx.save();
          ctx.globalAlpha = 1 - fade;
          drawHollow(q[0], q[1], r * 0.15, true);
          ctx.restore();
        });
      });
      places.forEach(function (p) {
        if (p[0] !== 0 || sw > 0) return;
        ctx.save();
        ctx.globalAlpha = 1 - fade;
        drawHollow(0, p[1] * r, r * 0.15, true);
        ctx.restore();
      });
      return t >= LABEL ? clamp01((t - LABEL) / 0.4) : 0;
    }

    // ボスの、閉じた石のとびら（s のまんなかが原点）
    function drawDoor(s) {
      const r = s.r;
      const d = data.door(s.key, cleared);
      ctx.fillStyle = 'rgba(60, 40, 10, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.95, r * 0.8, r * 0.2, 0, 0, TAU);
      ctx.fill();
      // 石のわく
      ctx.fillStyle = '#8d8577';
      ctx.strokeStyle = '#564e42';
      ctx.lineWidth = Math.max(2, r * 0.06);
      arch(r * 0.92, -r, r * 0.98);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(60, 52, 42, 0.5)';
      ctx.lineWidth = Math.max(1, r * 0.03);
      ctx.beginPath();
      for (let i = 1; i < 7; i++) {
        const a = Math.PI + (i * Math.PI) / 7;
        ctx.moveTo(Math.cos(a) * r * 0.7, -r * 0.08 + Math.sin(a) * r * 0.7);
        ctx.lineTo(Math.cos(a) * r * 0.92, -r * 0.08 + Math.sin(a) * r * 0.92);
      }
      [0.2, 0.55].forEach(function (y) {
        [-1, 1].forEach(function (k) {
          ctx.moveTo(k * r * 0.7, y * r);
          ctx.lineTo(k * r * 0.92, y * r);
        });
      });
      ctx.stroke();
      // とびら2まい
      ctx.fillStyle = '#b9ae9b';
      ctx.strokeStyle = '#564e42';
      ctx.lineWidth = Math.max(1.5, r * 0.045);
      arch(r * 0.7, -r * 0.78, r * 0.98);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78);
      ctx.lineTo(0, r * 0.98);
      ctx.stroke();
      hollowPlaces(d.need).forEach(function (p, i) { drawHollow(p[0] * r, p[1] * r, r * 0.15, i < d.lit); });
    }

    function drawSpot(s) {
      ctx.save();
      ctx.translate(s.x, s.y);
      if (s.boss && data.open(s.key, cleared)) {
        // 開いたとびら。開く動きを見せるときは、全部光った閉じたとびらを少し見せてから開く
        if (state.startAt < 0) state.startAt = now;
        const t = opening.indexOf(s.key) >= 0 ? now - state.startAt - CLOSED : Infinity;
        if (t < 0) {
          drawDoor(s);
          ctx.restore();
          return;
        }
        if (t === Infinity && state.press === s.key) ctx.scale(0.95, 0.95);
        const lab = drawOpenDoor(s, t);
        if (flagUp(s.key)) drawFlag(s);
        ctx.restore();
        const b = data.label(lay, s);
        if (b && lab > 0) {
          const k = easeOutBack(lab);
          ctx.save();
          ctx.globalAlpha = Math.min(1, lab * 1.5);
          ctx.translate(b.cx, b.y);
          ctx.scale(k, k);
          ctx.translate(-b.cx, -b.y);
          drawLabel(b, s.title);
          ctx.restore();
        }
        return;
      }
      if (!s.built || s.boss) {
        // まだ開いていないボス。タップすると少しゆれる
        const w = state.wobble && state.wobble.key === s.key ? (now - state.wobble.at) / 0.5 : 1;
        if (w < 1) ctx.rotate(Math.sin(w * Math.PI * 4) * 0.18 * (1 - w));
        drawDoor(s);
        ctx.restore();
        return;
      }
      const pressed = state.press === s.key;
      const k = (pressed ? 0.93 : 1) * (1 + 0.035 * Math.sin(now * 3 + s.index * 1.3 + s.x * 0.01));
      ctx.scale(k, k);
      // 影
      ctx.fillStyle = 'rgba(60, 40, 10, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, s.r * 0.95, s.r * 0.8, s.r * 0.2, 0, 0, TAU);
      ctx.fill();
      // 札（木のわくに、厚みを付ける）
      art.disc(ctx, 0, s.r * 0.09, s.r * 1.03, '#7d4c22');
      art.disc(ctx, 0, 0, s.r * 1.03, art.lin(ctx, 0, -s.r, 0, s.r, pressed ? ['#ffe08a', '#ffb703'] : ['#e9b873', '#b07a3e']));
      art.disc(ctx, 0, 0, s.r * 0.9, art.lin(ctx, 0, -s.r, 0, s.r, ['#fffdf2', '#fbeabf']));
      ctx.strokeStyle = 'rgba(110, 65, 20, 0.35)';
      ctx.lineWidth = Math.max(1, s.r * 0.03);
      ctx.beginPath();
      ctx.arc(0, 0, s.r * 0.9, 0, TAU);
      ctx.stroke();
      drawIcon(s.key, s.r);
      if (flagUp(s.key)) drawFlag(s);
      ctx.restore();
      // 題名
      const b = data.label(lay, s);
      if (b) drawLabel(b, s.title);
    }

    // ---- エンディングの船 ----

    // 船の動きが始まってからの秒。もう来ているなら、ずっと先の時刻にする
    function shipTime() { return options.ship === 'coming' ? (state.shipAt < 0 ? 0 : now - state.shipAt) : Infinity; }

    // はたが立っているか。船がこれから来るときは、さいごに攻略したゲームのはたを、少し待ってから立てる
    function flagUp(key) {
      if (cleared.indexOf(key) < 0) return false;
      return options.ship !== 'coming' || key !== cleared[cleared.length - 1] || shipTime() >= COMING.FLAG;
    }

    function flagCenter(key) {
      const s = lay.spots.find(function (q) { return q.key === key; });
      const f = data.flagBox(lay, s, perfect.indexOf(key) >= 0);
      return { x: f.x + f.w / 2, y: f.y + f.h / 2, r: s.r };
    }

    function drawComing(t) {
      const art = Euclid.endingArt;
      const q = (t - COMING.FLAG) / 0.7;
      if (q >= 0 && q < 1) { // さいごのはたが立つ
        const f = flagCenter(cleared[cleared.length - 1]);
        art.glow(ctx, f.x, f.y, f.r * 1.6, '255,250,210', 1 - q);
        ctx.strokeStyle = 'rgba(255, 201, 40, ' + (1 - q) + ')';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU, r0 = f.r * (0.5 + q * 0.9), r1 = r0 + f.r * 0.35 * (1 - q);
          ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0); ctx.lineTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); ctx.stroke();
        }
      }
      lay.spots.forEach(function (s, i) { // はたが順に光る。そのあとも、うすく光っている
        const d = t - COMING.SWEEP - i * COMING.STEP;
        if (d < 0) return;
        const f = flagCenter(s.key), hit = clamp01(1 - d / 0.6);
        art.glow(ctx, f.x, f.y, f.r * (0.75 + 0.75 * hit), '255,240,140', 0.5 + 0.45 * hit);
      });
    }

    function drawShip() {
      if (!options.ship) return;
      if (state.shipAt < 0) state.shipAt = now;
      const t = shipTime(), art = Euclid.endingArt, b = data.ship(view.w, view.h), home = options.ship === 'home';
      if (options.ship === 'coming') drawComing(t);
      if (t < COMING.SAIL) return;
      const k = 1 - Math.pow(1 - clamp01((t - COMING.SAIL) / (COMING.ARRIVE - COMING.SAIL)), 3);
      if (!home && t >= COMING.ARRIVE) art.glow(ctx, b.x, b.y - b.s * 0.8, b.s * (1.75 + 0.2 * Math.sin(now * 4)), '255,246,190', 0.8);
      const gold = home && Euclid.endingData.golden(perfect); // 11本とも特別なはたなら、金の船
      const sh = {
        gold: gold ? 1 : 0,
        x: -b.s * 1.6 + (b.x + b.s * 1.6) * k, y: b.y + Math.sin(now * 1.8) * b.s * 0.03, s: b.s * (state.press === SHIP ? 0.94 : 1),
        tilt: Math.sin(now * 1.4) * 0.025, time: now, hoist: home ? 1 : 0, flag: home ? function () { return 1; } : null, star: function (i) { return perfect.indexOf(Euclid.endingData.KEYS[i]) >= 0; }, wave: !home,
      };
      art.ship(ctx, sh);
      if (gold) Euclid.endingGold.glitter(ctx, sh, now, 1);
    }

    // 作品名
    function drawHeader() {
      const t = landData.workSign(lay, view.w);
      const chars = Euclid.workNameChars.map(function (c) { return [c[0], '']; }); // ここでは、ふりがなを出さない
      art.titleRows(ctx, [chars], t.F, t.PITCH, { text: Euclid.workName })[0].forEach(function (c) {
        ctx.save();
        ctx.translate(t.x + c.x, t.y);
        art.letter(ctx, c.ch, c.F);
        ctx.restore();
      });
    }

    // 船のほかの、地図の絵
    function drawMap() {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      art.stamp(ctx, base, 0, 0, view.dpr);
      land.surf(ctx, lay, view.w, view.h, now);
      land.shade(ctx, view.w, view.h, now);
      lay.islands.forEach(drawName);
      lay.spots.forEach(drawSpot);
      drawHeader();
    }

    function draw() {
      drawMap();
      drawShip();
    }

    // いまの地図の絵の写し（船はのぞく）。エンディングが、船の下に敷く
    function still() {
      drawMap();
      const c = document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      c.getContext('2d').drawImage(canvas, 0, 0);
      return c;
    }

    function frame(ts) {
      now = ts / 1000;
      draw();
      rafId = root.requestAnimationFrame(frame);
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
      still: still,
      // 動作確認用の窓。遊びのロジックからは使わない
      debug: {
        state: state,
        view: view,
        layout: function () { return lay; },
        cleared: cleared, perfect: perfect,
        opening: opening,
        ship: options.ship || null,
        goldShip: options.ship === 'home' && Euclid.endingData.golden(perfect),
        onShip: onShip,
      },
    };
  }

  Euclid.games = Euclid.games || {};
  Euclid.games.islandMap = { create: create };
})(typeof self !== 'undefined' ? self : this);
