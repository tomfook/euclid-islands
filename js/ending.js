// エンディング「はたの船出」。11本を全部攻略すると地図に来る船をタップすると、始まる。
// 場面: lift（はたの光が船に集まり、地図が港に変わる）→ port（つなを引いて帆を上げる）→ shore（3つの島の友だちが見送る）
//       → night（灯台のあいだで、はた1本につき1発の花火）→ dawn（夜明け。ボタンで地図へ戻る）
//
// 決まり:
//   - 子どもがしないと進まないのは、帆を上げることだけ。問題は出さない（2026-12-15、作者の判断）
//   - 見送り・花火・夜明けでは、さわった所が返事をする（ending-tap.js）。さわらなくても、同じように見られる。港では、つなを引くことに集中させるので、返事をしない
//   - 字は、さいごの「また あそぼう」だけ（金の船出では「ありがとう」）
//   - 絵の決まり（引いた長さ＝帆の上がる長さ、遠いほど小さい、など）は ending-data.js の冒頭
//   - 帆のもようは「大きな帆」の答えなので、全部攻略するまで、船は地図に出さない（main.js）
//   - 音は ending-sound.js（楽譜は ending-score.js）。みんなのはねる動きと花火は、曲の拍に合わせる（ending-data.js の BEAT）
//   - 空・海・島の景色は ending-scene.js（描きためた絵を写す）。船・石像・灯台は ending-art.js
//   - 飾り（紙ふぶき・風船・イルカ・火の粉）は ending-fx.js。石像の顔と、「ちず」・音のボタンにかからないようにする
//   - 11本とも特別なはたなら、金の船出になる（ending-data.js の golden。飾りは ending-gold.js）。はたの星がそろった瞬間に、船が金に変わる。
//     帆のもようは金にしない。花火は11発のまま。長さも曲も、ふつうのときと同じ
//   - 画面が遅い端末では、絵を2段まで軽くする（light）
//   - 途中で「ちず」ボタンを押せば、いつでもやめられる
//
// 地図への切りかえは、タイトル画面と同じ: さいごのボタンで onArrive（main.js が、下に地図を作る）、消えきると onGone。
// ?game=ending で直接開いたときは、港から始まり、さいごのボタンで港へ戻る（動作確認用）。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const data = Euclid.endingData;
  const art = Euclid.endingArt;
  const fx = Euclid.endingFx;
  const pics = Euclid.scenery;
  const land = Euclid.endingScene;
  const touch = Euclid.endingTap;
  const shine = Euclid.endingGold;

  const TAU = Math.PI * 2;
  const LIFT = data.LIFT, PORT = data.PORT, FIRE = data.FIRE, DAWN = data.DAWN, SHIP = data.SHIP;
  const clamp01 = data.clamp01, smooth = data.smooth, mix = data.mix, glow = art.glow;

  // 花火の色
  const RGB = {
    treasure: '255,196,40', pizza: '255,84,72', triangle: '56,186,255', laser: '255,92,206', water: '158,112,255', shadow: '255,136,40',
    tile: '112,232,70', fold: '255,64,112', shoot: '255,206,60', rail: '50,232,130', pythagoras: '60,164,255',
  };
  // 夜の海の小船（画面のはば・高さの割合と、色）
  const BOATS = [[0.13, 0.84, '#ff9ac1'], [0.24, 0.93, '#6fd3ff'], [0.8, 0.82, '#9be36b'], [0.89, 0.92, '#ffd84a'], [0.7, 0.95, '#ffa24d']];
  // ボスの花火の、火の粉の色（ふたつの灯台・三つ子の竜・組んだ帆）
  const BOSS_COLS = { shoot: ['255,206,60', '255,92,60', '255,244,200'], rail: ['60,232,140', '255,160,50', '160,130,255'], pythagoras: ['70,170,255', '255,150,50', '255,244,200'] };
  const SCENES = ['port', 'shore', 'night']; // options.face の 1〜3

  function easeOutBack(t) { return t <= 0 ? 0 : Euclid.games.treasureMap.art.easeOutBack(Math.min(1, t)); }
  function seeded(s) { return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

  // options: perfect: 特別なはたの立ったゲームの列、still: 船をのぞいた地図の絵（canvas。あれば lift から始まる）、again: 前に見た（地図の船が、もう帆を張っている）、
  //   face: 1 港・2 見送り・3 花火から始める、onSeen: 夜明けまで見たとき、onArrive・onGone: 地図への切りかえ、sound: 音（endingSound.create の返り値。無ければ、だまって進む）
  function create(canvas, options) {
    options = options || {};
    const out = canvas.getContext('2d');
    const sheet = document.createElement('canvas'); // 場面を重ねるときの、下書きの紙
    const sheetCtx = sheet.getContext('2d');
    const view = { w: 1, h: 1, dpr: 1 };
    // rope: 帆とつな（ending-data.js の pullTo）。grab: つなをつかんだ指。upAt: 帆が上がりきった時刻。goneAt: さいごのボタンを押した時刻
    const perfect = options.perfect || [];
    const gold = data.golden(perfect); // 金の船出か（11本とも特別なはたのとき）
    const sound = options.sound || { tick: function () {}, cue: function () {}, stop: function () {} }; // 音（ending-sound.js）。無くても動く
    const state = { scene: null, at: 0, prev: null, rope: { hoist: 0, pull: 0 }, grab: null, touchedAt: 0, upAt: null, jolts: [], pressed: false, goneAt: null, gone: false };
    const sky = document.createElement('canvas'); // 花火だけを描く紙（海にも映す）
    const skyCtx = sky.getContext('2d');
    let skyDpr = 1, slow = 0, light = 0; // light: 遅いタブレットで、絵を軽くする段（0〜2）
    let place = null; // 描きためた景色（画面の大きさごと。ending-scene.js の open）
    let busy = false, readied = 0; // busy: このコマで、先の景色を描きためた（遅い端末かどうかの数えに入れない）、readied: その時刻
    let ctx = out;
    let now = 0; // この画面が動いていた秒（画面がかくれているあいだは進まない）
    let step = 0;
    let lastTs = null;
    let activePointer = null;
    let rafId = 0;
    const tap = touch.create(function (list) { sound.cue('tap', list); }, null, gold); // さわった所の返事
    let spots = []; // いまの画面で、さわれる役の場所（描いた所をそのまま使う。手前ほど うしろに入る）
    const fingers = new Map(); // 見送り・花火・夜明けでさわっている指ごとの、さいごに返事をした所 { x, y, key }

    function layout() {
      const rect = canvas.getBoundingClientRect();
      view.w = Math.max(1, rect.width);
      view.h = Math.max(1, rect.height);
      view.dpr = Math.min(light > 1 ? 1 : 2, root.devicePixelRatio || 1); // 光の絵が重いので、2倍までにする
      skyDpr = Math.min(view.dpr, light ? 1 : 1.25); // 花火はぼんやり光るので、あらい紙でも見分けがつかない
      if (!place || place.key !== [view.w, view.h, view.dpr].join()) {
        if (place) place.close();
        place = land.open(view.w, view.h, view.dpr);
      }
      sky.width = Math.round(view.w * skyDpr);
      sky.height = Math.round(view.h * 0.62 * skyDpr); // 水平線（0.6）の少し下まで
      [canvas, sheet].forEach(function (c) {
        c.width = Math.round(view.w * view.dpr);
        c.height = Math.round(view.h * view.dpr);
      });
      dropPrev();
    }

    function dropPrev() { if (state.prev) Euclid.scenery.free(state.prev.img); state.prev = null; }
    function dropStill() { Euclid.scenery.free(options.still); options.still = null; }

    function since() { return now - state.at; }

    // fade: 前の場面を、うすく残しながら変わる
    function go(scene, fade) {
      dropPrev();
      if (fade) state.prev = { at: now, img: copy() };
      state.scene = scene;
      state.at = now;
      state.pressed = false;
      tap.reset();
      if (scene === 'port') { state.rope = { hoist: 0, pull: 0 }; state.grab = null; state.upAt = null; state.touchedAt = now; state.jolts = []; }
      // もう使わない絵は、場面が変わるたびに捨てる（いっぺんに持ちつづけると、メモリが重い）
      if (scene !== 'lift') dropStill();
      if (scene === 'shore') place.drop(['portBack', 'portFront']);
      if (scene === 'night') place.drop(['shore', 'shoreLate']);
      if (scene === 'dawn') place.drop(['night', 'nightLand']);
      if (scene === 'dawn' && options.onSeen) options.onSeen();
    }

    function copy() {
      const c = document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      c.getContext('2d').drawImage(canvas, 0, 0);
      return c;
    }

    // ---- 描く道具 ----

    function at(x, y, f) { ctx.save(); ctx.translate(x, y); f(); ctx.restore(); }

    // 描きためた景色。b があれば、a から b へ、k だけ変わる
    function backdrop(a, b, k) {
      if (!b || k < 1) place.stamp(ctx, a);
      if (!b || k <= 0) return;
      ctx.save(); ctx.globalAlpha = k; place.stamp(ctx, b); ctx.restore();
    }

    // f を下書きの紙に描き、a のうすさで重ねる
    function layer(a, f) {
      if (a <= 0) return;
      if (a >= 1) { f(); return; }
      sheetCtx.setTransform(1, 0, 0, 1, 0, 0);
      sheetCtx.clearRect(0, 0, sheet.width, sheet.height);
      sheetCtx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx = sheetCtx;
      f();
      ctx = out;
      paste(sheet, a);
    }

    function paste(img, a) {
      out.save();
      out.setTransform(1, 0, 0, 1, 0, 0);
      out.globalAlpha = a;
      out.drawImage(img, 0, 0, canvas.width, canvas.height);
      out.restore();
    }

    function bob(s) { return Math.sin(now * 1.8) * s * 0.03; }
    function rock() { return Math.sin(now * 1.4) * 0.025; }

    // p: { x, y, s }、o: ending-art.js の ship に渡す、ほかの値
    function drawShip(p, o) {
      const b = Object.assign({ x: p.x, y: p.y + bob(p.s), s: p.s, hoist: 1, flag: function () { return 1; }, star: function (i) { return perfect.indexOf(data.KEYS[i]) >= 0; }, tilt: rock(), time: now, gold: gold ? 1 : 0 }, o);
      art.ship(ctx, b);
      if (b.gold > 0) shine.glitter(ctx, b, now, b.gold);
      return b;
    }

    // さわれる役。x, y: まんなか、rx, ry: 半分のはばと高さ（小さすぎる役は、指に合わせて広げる）
    function spot(kind, i, x, y, rx, ry, more) { spots.push(Object.assign({ kind: kind, i: i, x: x, y: y, rx: Math.max(rx, 20), ry: Math.max(ry, 20) }, more)); }

    // ---- はたの光が船に集まる ----

    function drawLift() {
      const t = since(), w = view.w, h = view.h;
      const arrive = function (i) { return LIFT.FIRST + i * LIFT.STEP + LIFT.FLY; };
      paste(options.still, 1);
      layer(smooth((t - 0.9) / 1.1), function () { paintPort(); });
      const old = options.again ? 1 - smooth(t / 0.5) : 0; // 前に張った帆と、はたは、いちどしまう
      const turn = arrive(data.KEYS.length - 1) - 0.15; // 金になりはじめる時刻（11この星の光が、そろったとき）
      const lp = data.liftShip(w, h, t);
      if (gold) shine.fountain(ctx, lp.x, lp.y - lp.s * 0.9, t - turn - 0.2, lp.s * 2.3, light ? 14 : 24, 9, 1.8); // 船のうしろ（はたと子どもの顔を、かくさない）
      const b = drawShip(lp, {
        gold: gold ? Math.max(old, smooth((t - turn) / 0.75)) : 0,
        hoist: old,
        flag: function (i) { return Math.max(old, easeOutBack((t - arrive(i)) / 0.35)); },
        hot: function (i) { return t < arrive(i) ? 0 : clamp01(1 - (t - arrive(i)) / 0.5); },
      });
      const M = Euclid.islandMapData, map = M.layout(w, h);
      data.KEYS.forEach(function (key, i) {
        const k = (t - LIFT.FIRST - i * LIFT.STEP) / LIFT.FLY;
        if (k < 0 || k >= 1) return;
        const f = M.flagBox(map, map.spots.find(function (s) { return s.key === key; }), perfect.indexOf(key) >= 0), to = data.flagAt(b, i);
        for (let j = 9; j >= 0; j--) { // 光の尾
          const e = smooth(k - j * 0.03), x = mix(f.x + f.w / 2, to.x, e), y = mix(f.y + f.h / 2, to.y, e) - Math.sin(Math.PI * e) * h * 0.16;
          fx.light(ctx, x, y, 40 - j * 3, '255,226,110', 1 - j * 0.09);
          if (gold && !j) shine.star(ctx, x, y, 17, t * 5, 1); // 特別なはたの、金の星
          if (j % 3 === 1) fx.twinkle(ctx, x + Math.sin(j * 5 + i) * 12, y + Math.cos(j * 3 + i) * 12, 9 - j * 0.6, '255,255,235', 0.9 - j * 0.08);
        }
      });
      data.KEYS.forEach(function (key, i) { // はたになった瞬間に、はじける
        const to = data.flagAt(b, i);
        fx.burst(ctx, to.x, to.y, t - arrive(i), b.s * 0.42, 16, i + 3, ['255,222,90', '255,255,255'], 0.5);
      });
      if (t >= LIFT.END) go('port'); // 港の始まりと同じ絵で終わる
    }

    // ---- 港 ----

    // behind: 空と海の上、浜の下に描くもの
    function paintPort(behind) {
      const w = view.w, h = view.h, hz = h * 0.56;
      backdrop('portBack');
      [[0.36, 0.13, 0.9], [0.8, 0.14, 1.15], [0.62, 0.32, 0.6]].forEach(function (c, i) {
        at(c[0] * w + Math.sin(now * 0.1) * 10, Math.max(c[1] * h, 60), function () { art.put(ctx, 'fair' + i, Math.min(w, h) * 0.036 * c[2], [-3, -2.6, 6, 2.7], function (g, k) { pics.cloud(g, 0, 0, k); }); });
      });
      land.waves(ctx, w, hz, h, now, 22, 5, '255, 255, 255', 0.5);
      pics.glints(ctx, [w * 0.2, hz + 6, w, h], 20, now, 12, 8);
      if (behind) behind();
      place.stamp(ctx, 'portFront');
    }

    // つなを持つ所
    function grip() {
      const p = data.portShip(view.w, view.h);
      return { x: p.x + p.s * SHIP.ROPE_X, y: p.y + p.s * (SHIP.GRIP + state.rope.pull), s: p.s };
    }

    function drawPort() {
      const w = view.w, h = view.h, p = data.portShip(w, h), s = p.s, up = state.upAt === null ? -1 : now - state.upAt;
      const run = Math.max(0, up - PORT.GO), x = p.x + run * run * view.w * 0.17;
      paintPort(function () {
        if (up < 0) return;
        const a = Math.min(1, up / 0.2) * clamp01((PORT.END + 0.6 - up) / 1.6), cy = p.y - s * 1.05; // 帆が上がりきった。うしろから光がさす
        [[0, h * 0.56, 0.72], [h * 0.56, h * 0.44, 0.34]].forEach(function (q) { // 海の上では、うすくする
          ctx.save(); ctx.beginPath(); ctx.rect(0, q[0], w, q[1]); ctx.clip();
          fx.rays(ctx, x, cy, Math.max(w, h) * 0.75 * smooth(up / 0.35), 16, up * 0.35, gold ? '255,222,110' : '255,250,205', q[2] * a * (gold ? 1.25 : 1));
          ctx.restore();
        });
        glow(ctx, x, cy, s * 2.5 * (1 + 0.25 * Math.max(0, 1 - up / 0.5)), '255,246,180', 0.75 * a);
      });
      if (state.grab === null) state.rope.pull = Math.max(0, state.rope.pull - step * 1.6); // はなすと、手だけが上へもどる
      state.jolts = state.jolts.filter(function (q) { return now - q < 0.5; });
      const jolt = state.jolts.reduce(function (sum, q) { return sum + Math.sin((now - q) * 20) * 0.012 * (1 - (now - q) / 0.5); }, 0);
      const o = { hoist: state.rope.hoist, wave: true, tilt: rock() * (up < 0 ? 0.4 : 1) + jolt - 0.03 * smooth(up) };
      if (up < 0.35) o.pull = state.rope.pull;
      if (up >= 0 && gold) [0, PORT.GO].forEach(function (q, i) { shine.fountain(ctx, x, p.y - s * 1.2, up - q, s * 2.7, light ? 14 : 24, 40 + i, 2.2); }); // 船のうしろ
      if (up >= 0) drawFlock(up, p, s);
      drawShip({ x: x, y: p.y, s: s }, o);
      if (state.rope.hoist > 0 && up < 0) { // 上がっていく帆の、上のふちがきらめく
        const yard = p.y + s * mix(SHIP.YARD_DOWN, SHIP.YARD_UP, state.rope.hoist);
        for (let i = 0; i < 7; i++) fx.twinkle(ctx, p.x + (i / 6 - 0.5) * s * 1.4, yard + Math.sin(now * 5 + i * 2) * s * 0.06, s * 0.1 * Math.abs(Math.sin(now * 4 + i * 1.7)), '255,255,235', 0.95 * clamp01(1.4 - (now - state.touchedAt)));
      }
      if (up >= 0) { // 紙ふぶき。上がりきったときと、船が動きだすときの2回
        const z = s * 0.115;
        [[0, 0.02, 0.84, -1.05], [0, 0.98, 0.84, -2.1], [PORT.GO, 0.02, 0.9, -1.2], [PORT.GO, 0.98, 0.9, -1.95]].forEach(function (q, i) {
          fx.confetti(ctx, w * q[1], h * q[2], up - q[0], { n: 100, seed: 21 + i * 13, ang: q[3], spread: 0.9, power: h * 1.05, size: z, life: 3.6, gold: gold });
        });
        for (let i = 0; i < 3; i++) if (run > 0) fx.splash(ctx, x + s * 1.1, p.y + s * 0.3, s * 0.55, ((run * 1.4 + i / 3) % 1) * 0.5); // へさきの しぶき
      }
      if (up < 0) drawPullHint(p);
      else for (let i = 0; i < 4; i++) { // 風
        const ph = (now * 0.8 + i / 4) % 1, wx = x - s * 2.3 + ph * s * 1.5, wy = p.y - s * (0.5 + i * 0.4);
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + 0.9 * Math.sin(Math.PI * ph) + ')';
        ctx.lineWidth = Math.max(2, s * 0.02);
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + s * 0.3, wy - s * 0.1, wx + s * 0.6, wy); ctx.stroke();
      }
      if (up >= PORT.END) go('shore', true);
    }

    // 帆が上がると、カモメがいっせいに飛び立つ
    function drawFlock(up, p, s) {
      for (let i = 0; i < 9; i++) {
        const u = (up - 0.1 - (i % 4) * 0.1) / 2.7, r = s * (0.2 + 0.05 * (i % 3));
        if (u <= 0 || u >= 1) continue;
        const x = mix(-r * 2, view.w * (0.75 + 0.06 * i), u), y = mix(view.h * (0.5 + 0.02 * (i % 3)), view.h * (0.02 + 0.05 * ((i * 5) % 7)), 1 - Math.pow(1 - u, 1.7)) + Math.sin(now * 3 + i) * 5;
        at(x, y, function () { ctx.rotate(-0.25 * (1 - u)); Euclid.games.water.drawGull(ctx, r, Math.sin(now * 13 + i * 2), i % 4 === 3); });
      }
    }

    // つかむ所の光る輪と、1回で引ける長さの矢印
    function drawPullHint(p) {
      if (state.grab !== null) return;
      const g = grip(), y = g.y + bob(p.s), s = p.s;
      glow(ctx, g.x, y, s * (0.3 + 0.05 * Math.sin(now * 5)), '255,240,150', 0.95);
      ctx.beginPath(); ctx.arc(g.x, y, s * 0.15, 0, TAU);
      ctx.strokeStyle = 'rgba(150, 90, 10, 0.5)'; ctx.lineWidth = Math.max(5, s * 0.044); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(3, s * 0.026); ctx.stroke();
      if (now - state.touchedAt < (state.rope.hoist === 0 ? 0.3 : 1.6)) return;
      const k = (now * 0.75) % 1, x = p.x + s * 1.32, y0 = p.y + s * SHIP.GRIP, y1 = y0 + SHIP.STROKE * s * smooth(k * 1.4), a = s * 0.11;
      ctx.save();
      ctx.globalAlpha = clamp01((1 - k) * 4);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.moveTo(x - a, y1 - a); ctx.lineTo(x, y1); ctx.lineTo(x + a, y1 - a);
      [['#b35f00', 0.115, 11], ['#ffffff', 0.092, 9], ['#ffb703', 0.058, 5.5]].forEach(function (q) { ctx.strokeStyle = q[0]; ctx.lineWidth = Math.max(q[2], s * q[1]); ctx.stroke(); });
      ctx.restore();
    }

    function pullRope(y) {
      const before = state.rope.pull, r = data.pullTo(state.rope, state.grab, y, data.portShip(view.w, view.h).s);
      state.rope = { hoist: r.hoist, pull: r.pull };
      state.grab = r.grab;
      state.touchedAt = now;
      if (r.pull === SHIP.STROKE && before < r.pull) state.jolts.push(now);
      sound.cue('hoist', r.hoist); // 帆の高さが、そのまま音の高さになる
      if (r.hoist === 1) { state.upAt = now; state.grab = null; }
    }

    // ---- 見送り ----

    // 島。円の島には、石像が立つ。水に映る島は、同じ大きさで上下に返す。light: 'dusk' 夕方 / 'dawn' 朝
    // pose: さわられた石像の { face: 顔, y: はねた高さ, q: つぶれ }（省ける）
    // shiny: 石像の、金になった こさ（0〜1）
    function drawIsland(i, s, look, shut, light, pose, shiny) {
      pose = pose || { face: 0, y: 0, q: 0 };
      const one = function () {
        if (i === 0) at(s * data.STATUE.x, s * (data.STATUE.feet - pose.y), function () { ctx.scale(1 + pose.q, 1 - pose.q); art.statue(ctx, s * data.STATUE.tall, look, pose.face ? [false, false] : shut, light === 'dusk' ? land.DUSK_LIGHT : land.DAWN_LIGHT, pose.face, shiny || 0); });
        land.island(ctx, i, s, light);
      };
      ctx.save();
      ctx.scale(1, -1);
      ctx.globalAlpha = 0.3;
      one();
      ctx.restore();
      one();
      land.islandFoam(ctx, 0, 0, s, i, now);
    }

    function drawShore() {
      const t = since(), S = data.shore(view.w, view.h, t), s = S.s, y = S.y, sx = S.ship.x, X = S.islands;
      const dusk = smooth((t - data.SHORE + 3.5) / 3.5);
      backdrop('shore', 'shoreLate', dusk);
      const near = function (x) { return 0.12 + 0.88 * smooth(1.5 - Math.abs(sx - x) / (S.world * 0.17)); }; // 船が近いほど、よくはねる
      const beat = t / data.BEAT.SHORE; // 音楽の拍。みんな、拍に合わせてはねる
      const hop = function (x, i) { return -Math.abs(Math.sin(Math.PI * (beat + (i % 2) * 0.5))) * s * 0.24 * near(x); };
      land.clouds(ctx, view.w, view.h, S.horizon, now, dusk);
      land.waves(ctx, view.w, S.horizon + view.h * 0.08, view.h, now, 22, 9, '255, 240, 222', 0.42);
      pics.glints(ctx, [0, S.horizon + view.h * 0.1, view.w, view.h], 18, now, 13, 7);
      ctx.save();
      ctx.translate(-S.cam, 0);
      // 石像は、目で船を追い、船が通りすぎると片目をつぶる
      const eye = Math.atan2(S.ship.y - (y - s * 1.1), sx - X[0]), blink = t % 3.7 < 0.13, w0 = data.winkAt(view.w, view.h), wink = t > w0 && t < w0 + data.WINK;
      const gilt = data.passAt(view.w, view.h, 0) - 0.1; // 金の船が前を通ると、石像も金になる（ending-score.js の gild と同じ時刻）
      const old = tap.act('statue', 0, now), wobble = old.t < 0.6 ? 0.1 * Math.sin(old.t * 21) * (1 - old.t / 0.6) : 0;
      tap.drawSky(ctx, view.w, view.h, now, light); // 島のうしろ
      tap.drawSea(ctx, 0, y, now);
      X.forEach(function (x, i) {
        at(x, y, function () { drawIsland(i, s, { x: Math.cos(eye), y: Math.sin(eye) }, [blink, blink || wink], 'dusk', { face: old.face, y: old.y, q: wobble }, gold ? smooth((t - gilt) / 0.7) : 0); });
        spot('isle', i, x - s * 0.03, y - s * 0.28, s * 0.92, s * 0.48, { s: s, top: i ? -view.h : y - s * 0.85 }); // top: とばす葉の上のはし（円の島では、石像のひげの下）
      });
      spot('statue', 0, X[0] + s * data.STATUE.x, y + s * (data.STATUE.feet - data.STATUE.tall * 0.5), s * 0.28, s * 0.38);
      // 円の島: カニ3びき
      [0, 1, 2].forEach(function (k) {
        const x = X[0] + (k - 1) * s * 0.55, A = tap.act('crab', k, now), turn = smooth(A.t / 0.5) * TAU * (k === 1 ? -1 : 1);
        at(x, y - s * (0.02 + A.y), function () { if (A.t < 0.5) ctx.rotate(turn); Euclid.games.pizza.drawCrab(ctx, s * 0.21, k, { cheer: A.t < 0.9 || near(x) > 0.35 ? (beat + (k % 2) * 0.5) / 3 + 0.01 : 0, t: now }); });
        spot('crab', k, x, y - s * (0.08 + A.y), s * 0.24, s * 0.27);
      });
      // 鏡の島: 三つ子の竜と、カモメの親子
      [0, 1, 2].forEach(function (k) {
        const x = X[1] + (k - 1) * s * 0.62, A = tap.act('dragon', k, now), y0 = y - s * ((k === 1 ? 0.24 : 0.12) + A.y) + hop(x, k), m = k === 2 ? -1 : 1;
        if (A.t < 1) for (let j = 0; j < 22; j++) { // 口から火
          const u = (A.t - (j % 8) * 0.03) / 0.55, a = (((j * 7) % 11) / 10 - 0.5) * 0.6;
          if (u > 0 && u < 1) fx.light(ctx, x + m * s * (0.14 + 0.62 * u) * Math.cos(a), y0 + s * (0.14 + 0.62 * u) * Math.sin(a) - s * 0.16 * u * u, s * (0.09 + 0.12 * u), ['255,226,120', '255,150,50', '255,90,40'][j % 3], 1.1 * (1 - u));
        }
        spot('dragon', k, x, y0, s * 0.27, s * 0.26);
        at(x, y0, function () {
          ctx.scale(0.55, 0.55); // 竜の線の太さは、大きい絵に合わせてある
          Euclid.railArt.dragon(ctx, { x: 0, y: 0 }, s * 0.36, k, { ang: A.t < 0.5 ? 74 : 26 + 22 * Math.sin(Math.PI * 2 * beat + k), dir: k === 2 ? Math.PI : 0 }, now, { happy: true });
        });
      });
      [[0.75, 1.5, 0.5, 0.35, 4, 0.9], [0.12, 1.25, 0.33, 0.33, 5, 1.1]].forEach(function (q, i) {
        const A = tap.act('gull', i, now), u = smooth(A.t / 0.8) * TAU, R = A.t < 0.8 ? s * 0.26 : 0; // さわると、宙返り
        const gx = X[1] + s * q[0] + (sx - X[1]) * q[3] + R * Math.sin(u), gy = y - s * q[1] + Math.sin(now * q[5] + i) * s * 0.08 - R * (1 - Math.cos(u));
        spot('gull', i, gx, gy, s * q[2] * 0.55, s * q[2] * 0.4);
        at(gx, gy, function () { if (R) ctx.rotate(-u); Euclid.games.water.drawGull(ctx, s * q[2], 0.35 + 0.6 * Math.sin(now * q[4] + i), i === 1); });
      });
      // 形の島: トーテムの火と、まつりの友だち（たいこは、はねない）
      const fire = X[2] - s * 0.58;
      const F = tap.act('totem', 0, now), flare = F.t < 0.7 ? Math.sin(Math.PI * Math.sqrt(F.t / 0.7)) : 0; // さわると、火が大きくなる
      spot('totem', 0, fire, y - s * 0.62, s * 0.2, s * 0.62);
      const blaze = near(X[2]) * 0.5 + 0.9 + flare * 0.8; // 船が近づくと、火が大きくなる
      glow(ctx, fire, y - s * 1.1, s * 0.75 * blaze, '255,190,90', 0.5 + 0.3 * dusk);
      at(fire, y - s * 0.92, function () { Euclid.games.shadow.drawFlame(ctx, s * 0.3 * blaze, now); });
      for (let i = 0; i < 12; i++) { const u = (now * 0.6 + i * 0.37) % 1; fx.light(ctx, fire + Math.sin(i * 4 + now * 2) * s * 0.18 * (0.4 + u), y - s * (1.1 + u * 0.95), s * 0.05 * (1.2 - u), '255,190,90', 1 - u); }
      [0, 2, 4].forEach(function (f, i) {
        const x = X[2] + (i * 0.5 - 0.1) * s, A = tap.act('friend', i, now), y0 = y + s * 0.03 + (f ? hop(x, i) - s * A.y : 0), q = A.t < 0.35 ? 0.16 * Math.sin((A.t / 0.35) * Math.PI) : 0;
        spot('friend', i, x, y0 - s * 0.26, s * 0.23, s * 0.32, { s: s });
        at(x, y0, function () { ctx.scale(1 + q, 1 - q); Euclid.games.shadow.drawFriend(ctx, s * 0.52, f, Math.PI * beat + i); });
      });
      // 船が前を通ると、島から紙ふぶきと風船が上がる
      X.forEach(function (x, i) {
        const a = t - data.passAt(view.w, view.h, i) + 0.6, r = s * 0.105;
        [-0.75, 0.75].forEach(function (m, j) { fx.confetti(ctx, x + s * m, y, a, { n: 34, seed: 5 + i * 7 + j, ang: -Math.PI / 2 + m * (i ? -0.35 : 0.75), spread: i ? 0.7 : 0.5, /* 円の島では外へ開いて、石像の顔をかくさない */ power: s * 2.1, size: s * 0.085, life: 3, gold: gold }); });
        for (let j = 0; j < 9; j++) {
          const u = a - 0.1 - j * 0.13;
          if (u < 0) continue;
          let bx = (((j * 5) % 9) / 9 - 0.44) * 1.7;
          if (i === 0) bx = bx < 0 ? -0.42 + bx * 0.7 : 0.38 + bx * 0.7;
          if (tap.act('balloon', i * 9 + j, now).on) continue; // さわると、われる
          const px = x + s * bx + Math.sin(u * 1.6 + j) * s * 0.07, py = y - s * 0.1 - u * s * (0.5 + 0.045 * ((j * 4) % 7)) - u * u * s * 0.05;
          fx.balloon(ctx, px, py, r * easeOutBack(u / 0.35), gold && j % 2 === 0 ? '#ffcb2e' : fx.COLORS[(j + i * 2) % 6], now + j);
          if (gold && j % 2 === 0) shine.star(ctx, px, py, r * 0.42 * easeOutBack(u / 0.35), 0, 1);
          if (u > 0.2) spot('balloon', i * 9 + j, px, py, r * 1.15, r * 1.35, { s: i ? s * 0.42 : touch.scraps(Math.abs(px - x - s * data.STATUE.x), s) });
        }
      });
      // イルカが、船といっしょにとぶ（2拍で1回）
      const ds = S.ship.s * 0.52;
      [[1.75, 0, 0.79], [2.75, 1, 0.83], [-1.9, 0.5, 0.8]].forEach(function (q) {
        const n = beat / 3 + q[1] / 3, u = ((n % 1) * 3) / 2.1; // 3拍のうち2拍と少し、水の上
        const jump = (Math.floor(n) * 3 - q[1]) * data.BEAT.SHORE, mid = data.shore(view.w, view.h, jump + data.BEAT.SHORE).ship.x;
        fx.leap(ctx, mid + q[0] * S.ship.s, view.h * q[2], ds, ds * 3, ds * 1.5, u, gold);
      });
      if (gold) shine.sea(ctx, S.world, S.horizon + view.h * 0.1, view.h, now, 34, 0.8);
      const kid = tap.ship(now), line = S.ship.y + S.ship.s * 0.33;
      tap.drawSea(ctx, y, line, now);
      drawWake(S.ship);
      if (gold) shine.trail(ctx, S.ship, now, light ? 22 : 44);
      drawShip({ x: S.ship.x, y: S.ship.y + S.ship.s * kid.dip, s: S.ship.s }, { wave: true, tilt: rock() + Math.sin(Math.PI * beat) * 0.02, cheer: kid.cheer, jump: kid.jump });
      tap.drawSea(ctx, line, view.h * 2, now);
      tap.drawFront(ctx, view.w, view.h, now);
      ctx.restore();
      if (t >= data.SHORE) go('night', true);
    }

    // 船のうしろの あわ
    function drawWake(b) {
      for (let i = 0; i < 16; i++) {
        const u = (now * 0.55 + i / 16) % 1;
        ctx.fillStyle = 'rgba(255,255,255,' + 0.55 * (1 - u) + ')';
        ctx.beginPath(); ctx.ellipse(b.x - b.s * (0.9 + u * 2.3), b.y + b.s * (0.36 + 0.09 * Math.sin(i * 2.4)), b.s * (0.05 + 0.1 * u), b.s * 0.03, 0, 0, TAU); ctx.fill();
      }
    }

    // ---- 花火 ----

    // 花火が海に映る。空の絵を、水平線で上下に返す（大きさは同じ。波で、少しゆれる）
    function reflect(hz) {
      if (light > 1) return;
      const W = view.w, tall = light ? 8 : 4;
      out.save();
      out.globalCompositeOperation = 'lighter';
      for (let y = 0; hz + y < view.h && y + tall < hz; y += tall) {
        const k = y / (view.h - hz);
        out.globalAlpha = 0.5 * (1 - 0.55 * k);
        out.drawImage(sky, 0, (hz - y - tall) * skyDpr, W * skyDpr, tall * skyDpr, Math.sin(now * 2.4 + y * 0.075) * (1 + 5 * k), hz + y, W, tall);
      }
      out.restore();
    }

    // 灯台の光。はじめは空をゆっくり照らし、船が出ていくときは、2つとも船へ向く
    function drawBeams(N, ship, t) {
      const aim = smooth((t - FIRE.LEAVE) / 1.6), L = Math.max(view.w, view.h) * 0.8;
      N.lights.forEach(function (x, i) {
        const A = tap.act('light', i, now), more = A.t < 0.7 ? Math.sin(Math.PI * Math.sqrt(A.t / 0.7)) : 0; // さわると、光が太くなる
        const y = N.base - N.tall * art.LAMP, m = i ? -1 : 1;
        const free = -0.5 + 0.28 * Math.sin(t * 0.7 + i * 0.8), to = Math.atan2(ship.y - ship.s - y, (ship.x - x) * m);
        const a = mix(free, to, aim), wide = mix(0.045, 0.075, aim) * (1 + 0.9 * more);
        const g = ctx.createRadialGradient(x, y, 0, x, y, L);
        g.addColorStop(0, 'rgba(255,240,170,' + Math.min(0.8, mix(0.4, 0.62, aim) + 0.2 * more) + ')');
        if (more) glow(ctx, x, y, N.tall * (0.4 + 0.35 * more), '255,250,210', 0.8 * more);
        g.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a - wide) * L * m, y + Math.sin(a - wide) * L);
        ctx.lineTo(x + Math.cos(a + wide) * L * m, y + Math.sin(a + wide) * L);
        ctx.closePath(); ctx.fill();
      });
    }

    // 夜の海の、光るつぶ（夜光虫）。船のあとと、小船のまわり
    function drawSea(hz, ship) {
      const rnd = fx.seeded(8);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 46; i++) {
        const d = rnd(), x = rnd() * view.w, y = hz + (view.h - hz) * (0.12 + 0.86 * d), a = Math.sin(now * (1 + rnd()) + i * 2.1);
        fx.light(ctx, x, y, 3 + d * 6, '90,220,255', 0.55 * a);
      }
      for (let i = 0; i < 26; i++) {
        const u = (now * 0.5 + i / 26) % 1;
        fx.light(ctx, ship.x - ship.s * (0.7 + u * 2.1), ship.y + ship.s * (0.36 + 0.13 * Math.sin(i * 2.4)), ship.s * 0.09, '110,235,255', 0.9 * (1 - u));
      }
      ctx.restore();
    }

    function drawNight() {
      const t = since(), w = view.w, h = view.h, N = data.night(w, h), hz = N.horizon, ship = data.nightShip(w, h, t);
      backdrop('night');
      const rnd = seeded(11);
      for (let i = 0; i < 16; i++) fx.twinkle(ctx, rnd() * w, rnd() * hz * 0.85, (2 + rnd() * 5) * Math.abs(Math.sin(now * 0.9 + i * 2)), '255,250,225', 0.85);
      // 花火は、別の紙に描いて、空と海に重ねる
      skyCtx.setTransform(1, 0, 0, 1, 0, 0);
      skyCtx.clearRect(0, 0, sky.width, sky.height);
      skyCtx.setTransform(skyDpr, 0, 0, skyDpr, 0, 0);
      skyCtx.globalCompositeOperation = 'lighter';
      ctx = skyCtx;
      data.ORDER.forEach(function (key, i) { drawFire(key, i, t); });
      if (gold) shine.rain(ctx, w, hz, t - FIRE.ALL - 0.35, light ? 60 : 130, FIRE.END + data.FADE - FIRE.ALL - 0.35);
      tap.drawSparks(ctx, w, h, now, light);
      ctx = out;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, hz); ctx.clip(); // 花火は遠くの空なので、海の手前には出ない
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(sky, 0, 0, sky.width / skyDpr, sky.height / skyDpr); ctx.restore();
      // 左右の岬と灯台
      place.stamp(ctx, 'nightLand', 0, hz - h * land.LAND_TOP);
      drawBeams(N, ship, t);
      N.lights.forEach(function (x, i) {
        land.lampPath(ctx, x, hz + h * 0.06, h, N.tall, i, now);
        art.lighthouse(ctx, x, N.base, N.tall, now + i);
        spot('light', i, x, N.base - N.tall * 0.62, N.tall * 0.22, N.tall * 0.68);
      });
      reflect(hz);
      land.waves(ctx, w, hz + h * 0.05, h, now, 26, 5, '170, 208, 250', 0.26);
      drawSea(hz, ship);
      if (gold) { shine.sea(ctx, w, hz + h * 0.05, h, now, 60, smooth((t - FIRE.ALL) / 1.5)); if (t < FIRE.GONE) shine.trail(ctx, ship, now, light ? 20 : 40); }
      const beat = (t - data.BEAT.FIRST_OPEN) / data.BEAT.NIGHT, joy = t > FIRE.ALL ? 0.022 : 0.01; // 小船も、拍に合わせてはねる
      BOATS.forEach(function (q, i) {
        const r = Math.min(h * 0.032, w * 0.045), x = q[0] * w, y = q[1] * h, A = tap.act('boat', i, now);
        glow(ctx, x, y, r * 2.6, '255,226,150', 0.2);
        spot('boat', i, x, y - r * (0.2 + A.y * 2), r * 1.25, r * 1.35, { s: r });
        Euclid.shootArt.ripple(ctx, x, y, r);
        Euclid.shootArt.kid(ctx, x, y - Math.abs(Math.sin(Math.PI * (beat + (i % 2) * 0.5))) * h * joy - A.y * r * 2, r, q[2], 'happy', 1, view.dpr);
      });
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      data.ORDER.forEach(function (key, i) { drawRise(key, i, t, ship); });
      ctx.restore();
      const kid = tap.ship(now), line = ship.y + ship.s * 0.33;
      tap.drawSea(ctx, 0, line, now, true);
      if (t < FIRE.GONE) drawShip({ x: ship.x, y: ship.y + ship.s * kid.dip, s: ship.s }, {
        lantern: true, wave: true, cheer: kid.cheer, jump: kid.jump,
        hot: function (i) { const a = t - data.fireAt(data.ORDER.indexOf(data.KEYS[i])); return a < 0 ? clamp01(1 + a / 0.35) : clamp01(1 - a / 0.7); }, // 花火になる前に、はたが光る
      });
      tap.drawSea(ctx, line, h * 2, now, true);
      tap.drawFront(ctx, w, h, now);
      if (t >= FIRE.END) go('dawn', true);
    }

    // 1発の花火。船のはたから上がる → 大きく開く（火の粉がとびちる） → しるしが小さくなって、空にならぶ → さいごに、いっせいに光って、金の尾を引いてたれる
    function thin(n) { return light ? Math.round(n * 0.55) : n; }

    function drawRise(key, i, t, ship) {
      const up = t - data.fireAt(i);
      if (up < 0 || up >= FIRE.RISE) return;
      const p = data.fireSpot(view.w, view.h, i), B = data.fireBloom(view.w, view.h, i), boss = i >= data.SMALL, col = RGB[key];
      const from = data.flagAt(ship, data.KEYS.indexOf(key)), big = boss ? 1.6 : 1;
      for (let j = 13; j >= 0; j--) {
        const q = up / FIRE.RISE - j * 0.03;
        if (q < 0) continue;
        const e = 1 - Math.pow(1 - q, 2), x = mix(from.x, B.x, e) + Math.sin(e * 9 + i) * 4, y = mix(from.y, B.y, e);
        fx.light(ctx, x, y, p.r * big * (0.3 - j * 0.015), j ? '255,214,130' : col, 1 - j * 0.065);
        if (j > 2) fx.light(ctx, x + Math.sin(j * 7 + i) * j * 0.9, y + j * j * 0.22, 3.5, '255,200,110', 0.8 * Math.abs(Math.sin(now * 20 + j * 3)));
      }
    }

    function drawFire(key, i, t) {
      const a = t - data.fireAt(i) - FIRE.RISE;
      if (a < 0) return;
      const w = view.w, h = view.h, p = data.fireSpot(w, h, i), B = data.fireBloom(w, h, i), boss = i >= data.SMALL, col = RGB[key], hold = boss ? 0.85 : 0.5, move = smooth((a - hold) / 0.6);
      const grow = 1 - Math.pow(1 - clamp01(a / 0.38), 3), flash = clamp01(1 - a / 0.3);
      const cx = mix(B.x, p.x, move), cy = mix(B.y, p.y, move), r = mix(B.r, p.r, move);
      // ならんだあとは、うすく残る。ALL で11発がいっせいに光り、落ちながら消える
      const fall = clamp01((t - FIRE.ALL_END) / 1.2), all = clamp01((t - FIRE.ALL) / 0.12), rest = mix(1, 0.42, smooth((a - hold - 0.5) / 0.6));
      const A = tap.act('mark', i, now), again = A.t < 0.45 ? Math.sin(Math.PI * Math.sqrt(A.t / 0.45)) : 0; // さわると、もう一度光る
      const lit = Math.max(rest, all, 0.42 + 0.58 * again) * (1 - fall);
      if (a > hold + 0.5 && fall < 0.5) spot('mark', i, p.x, p.y, p.r * 1.05, p.r * 1.05);
      if (lit <= 0) return;
      const cols = BOSS_COLS[key] || [col, '255,250,225'];
      if (flash > 0) glow(ctx, B.x, B.y, B.r * 2.6, col, 0.34 * flash); // 空が、花火の色にそまる
      glow(ctx, cx, cy, r * 1.45, col, 0.24 * lit);
      fx.burst(ctx, B.x, B.y, a, B.r * (boss ? 1.75 : 1.7), thin(boss ? 130 : 70), i + 1, cols, boss ? 1.8 : 1.25);
      if (boss) fx.burst(ctx, B.x, B.y, a - 0.16, B.r * 0.9, thin(50), i + 30, [cols[1]], 1.2); // ボスは二重
      if (gold) { // 1発ずつに、金の輪と、金のしだれ柳がつく
        fx.burst(ctx, B.x, B.y, a - 0.1, B.r * (boss ? 2.3 : 2.1), thin(boss ? 60 : 36), i + 140, ['255,206,84', '255,244,190'], boss ? 1.7 : 1.35);
        fx.willow(ctx, B.x, B.y, a - 0.12, B.r * (boss ? 1.6 : 1.45), thin(boss ? 34 : 20), i + 170, boss ? 2.2 : 1.7, true);
      }
      const fin = t - FIRE.ALL;
      if (fin >= 0) {
        fx.burst(ctx, p.x, p.y, fin, p.r * (boss ? 3 : 2.6), thin(boss ? 56 : 34), i + 90, [col], 1.3);
        fx.willow(ctx, p.x, p.y, fin, p.r * (boss ? 3.2 : 2.9) * (gold ? 1.35 : 1), thin(boss ? 44 : 26) * (gold ? 1.5 : 1) | 0, i + 60, gold ? 4 : 3, gold);
        if (fin < 0.5) glow(ctx, p.x, p.y, p.r * 3.2, col, 0.4 * (1 - fin / 0.5));
      }
      const pop = fin > 0 && fin < 0.6 ? 0.12 * Math.sin((fin / 0.6) * Math.PI) : 0.16 * again, R = r * grow * (1 + pop), dot = r * 0.085 + 1.4;
      data.MARKS[key].forEach(function (q, j) {
        const x = cx + q[0] * R, y = cy + q[1] * R + fall * fall * p.r * (0.5 + (j % 5) * 0.12);
        fx.light(ctx, x, y, dot * (1.5 + 0.35 * Math.sin(now * 9 + j * 1.7)), col, lit);
      });
      ctx.fillStyle = 'rgba(255,255,255,' + 0.6 * lit + ')';
      ctx.beginPath();
      data.MARKS[key].forEach(function (q, j) {
        const x = cx + q[0] * R, y = cy + q[1] * R + fall * fall * p.r * (0.5 + (j % 5) * 0.12);
        ctx.moveTo(x, y); ctx.arc(x, y, dot * 0.3, 0, TAU);
      });
      ctx.fill();
    }

    // ---- 夜明け ----

    function buttonShown() { return state.scene === 'dawn' && state.goneAt === null && since() >= DAWN.BUTTON; }

    function drawDawn() {
      const t = since(), w = view.w, h = view.h, I = data.dawnIslands(w, h, t), hz = I.y;
      backdrop('dawnEarly', gold ? 'dawnGold' : 'dawn', smooth(t / 3));
      // のぼる日
      const sun = Math.min(h * 0.085, w * 0.13), rise = smooth(t / 4);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, hz + 1); ctx.clip();
      fx.rays(ctx, w * 0.5, hz + sun * (1 - rise), Math.max(w, h) * 0.95, 18, now * 0.05, '255,250,205', 0.55 * smooth((t - 0.8) / 2.2));
      ctx.restore();
      glow(ctx, w * 0.5, hz, Math.min(h * 0.42, w * 0.6) * (0.6 + 0.4 * rise), '255,244,190', 0.9);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, hz + 1); ctx.clip();
      pics.disc(ctx, w * 0.5, hz + sun * (1 - rise), sun * 1.5, pics.rad(ctx, w * 0.5, hz + sun * (1 - rise), sun * 0.8, sun * 1.5, ['rgba(255,250,214,0.8)', 'rgba(255,244,190,0)']));
      pics.disc(ctx, w * 0.5, hz + sun * (1 - rise), sun, pics.rad(ctx, w * 0.5, hz + sun * (1 - rise), 0, sun, ['#fffff4', '#fffbe0', '#fff1b4']));
      ctx.restore();
      tap.drawSky(ctx, w, h, now, light); // 島・字・船のうしろ
      I.xs.forEach(function (x, i) { at(x, hz + 2, function () { drawIsland(i, I.s, { x: -0.7, y: 0.6 }, [false, false], 'dawn', null, gold ? 1 : 0); }); });
      land.waves(ctx, w, hz + 14, h, now, 24, 3, '255, 255, 255', 0.5);
      const rnd = fx.seeded(19);
      for (let i = 0; i < 60; i++) { // 海にのびる、光の道
        const d = rnd(), x = w * 0.5 + (rnd() - 0.5) * w * (0.08 + d * 0.5), y = hz + 8 + (h - hz) * d * 0.95;
        fx.twinkle(ctx, x, y, (3 + d * 9) * Math.abs(Math.sin(now * (1.2 + rnd() * 1.6) + i)), '255,252,220', 0.9 * rise);
      }
      [[0.78, 0.3, 0.075, 4], [0.86, 0.37, 0.05, 5]].forEach(function (q, i) {
        at(q[0] * w + Math.sin(now * 0.4 + i) * 12, q[1] * h + Math.sin(now * 0.9 + i) * 6, function () {
          ctx.scale(-1, 1);
          Euclid.games.water.drawGull(ctx, Math.min(w, h) * q[2], 0.35 + 0.6 * Math.sin(now * q[3]), i === 1);
        });
      });
      for (let i = 0; i < 7; i++) { // カモメのむれ
        const u = ((now - state.at) * 0.045 + 0.1) % 1.3, k = i - 3;
        at(w * (u - 0.1) - Math.abs(k) * w * 0.032, h * 0.36 + k * h * 0.022 + Math.sin(now * 1.3 + i) * 4, function () { Euclid.games.water.drawGull(ctx, Math.min(w, h) * 0.036, Math.sin(now * 8 + i), false); });
      }
      if (gold) shine.sea(ctx, w, hz + 10, h, now, 60, rise);
      const D = data.dawnShip(w, h, t), beat = (t - DAWN.TEXT) / data.BEAT.NIGHT;
      [[2.3, 0, 0.79], [4.3, 2.2, 0.86]].forEach(function (q) { // イルカ（4拍に1回）
        if (t > 0.6 && D.x + D.s * q[0] < w * 0.8) fx.leap(ctx, D.x + D.s * q[0], h * q[2], D.s * 0.5, D.s * 1.4, D.s * 0.75, ((((beat - q[1]) % 4) + 4) % 4) / 1.7, gold);
      });
      const kid = tap.ship(now), line = D.y + D.s * 0.33;
      tap.drawSea(ctx, 0, line, now);
      drawWake(D);
      if (gold) shine.trail(ctx, D, now, light ? 20 : 40);
      drawShip({ x: D.x, y: D.y + D.s * kid.dip, s: D.s }, { wave: true, cheer: kid.cheer, jump: kid.jump });
      tap.drawSea(ctx, line, h * 2, now);
      fx.drift(ctx, w, h, now, gold ? 64 : 46, Math.min(w, h) * (gold ? 0.017 : 0.014), smooth((t - 1.2) / 1.5), gold);
      drawLetters(t);
      if (t < DAWN.BUTTON) return;
      const b = data.button(w, h), z = easeOutBack((t - DAWN.BUTTON) / 0.4) * (state.pressed ? 0.92 : 1 + 0.04 * Math.sin(now * 4));
      at(b.x, b.y, function () {
        ctx.scale(z, z);
        pics.playButton(ctx, b.r, state.pressed);
      });
    }

    // さいごの字。1文字ずつ、はずんで出る
    function drawLetters(t) {
      data.letters(view.w, view.h, gold).forEach(function (L, i) {
        const c = L.c, F = L.F, a = t - DAWN.TEXT - i * DAWN.LETTER, k = easeOutBack(a / 0.4), hop = tap.letter(i, now);
        if (a <= 0) return;
        ctx.save();
        ctx.translate(L.x, L.y + (Math.sin(now * 2.2 + i * 0.7) * 0.045 + hop.y) * F);
        ctx.rotate(hop.y * (i % 2 ? 0.45 : -0.45));
        ctx.scale(k * (1 + hop.v * 0.018), k * (1 - hop.v * 0.018)); // さわられて上がるときは細長く、下りるときは平たく
        art.put(ctx, (gold ? 'gold' : 'letter') + c, F, [-0.75, -0.75, 1.5, 1.55], function (g, z) { pics.letter(g, c, z, gold ? { dark: '#7a1f12', mid: '#d3261f', face: [[0, '#fffbe0'], [0.42, '#ffe36a'], [0.5, '#f4ae14'], [0.6, '#ffd23f'], [1, '#fff3a6']] } : { dark: '#9a3a10', mid: '#ee7a2a' }); }, F * view.dpr);
        ctx.restore();
        [a, hop.lit].forEach(function (s) { fx.burst(ctx, L.x, L.y, s, F * 0.95, 18, i + 80, ['255,225,110', '255,255,255'], 0.6); });
      });
    }

    // ---- 毎コマ ----

    const DRAW = { lift: drawLift, port: drawPort, shore: drawShore, night: drawNight, dawn: drawDawn };

    function draw() {
      out.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx = out;
      spots = [];
      DRAW[state.scene]();
      sound.tick(state.scene === 'port' && state.upAt !== null ? 'up' : state.scene, state.scene === 'port' && state.upAt !== null ? now - state.upAt : since());
      if (!state.prev) return;
      const a = 1 - (now - state.prev.at) / data.FADE;
      if (a <= 0) dropPrev();
      else paste(state.prev.img, smooth(a));
    }

    // 先の場面の景色を、動きの少ないあいだに1つずつ描きためておく（場面の始まりで止まらないように）
    function ready() {
      if (now - readied < 0.2) return false;
      const when = state.scene === 'port' && state.upAt === null && state.grab === null ? 'port' : state.scene === 'night' && since() > FIRE.GONE ? (gold ? 'dawnGold' : 'dawn') : null;
      if (!when || !place.prepare(when)) return false;
      readied = now;
      return true;
    }

    function frame(ts) {
      // 遅いコマが続いたら、絵を1段軽くする（画面の大きさが変わる段では、作り直す）
      const gap = lastTs === null ? 0 : ts - lastTs;
      if (gap > 0 && gap < 400 && !busy) slow = Math.max(0, slow + (gap > 34 ? 1 : -0.6));
      if (slow > 18 && light < 2) { light++; slow = 0; layout(); }
      step = lastTs === null ? 0 : Math.max(0, Math.min(0.1, (ts - lastTs) / 1000));
      lastTs = ts;
      now += step;
      tap.update(now, step);
      draw();
      busy = ready();
      rafId = root.requestAnimationFrame(frame);
      if (state.goneAt === null) return;
      const gone = now - state.goneAt;
      canvas.style.opacity = String(1 - smooth(gone / data.FADE));
      if (!state.gone && gone >= data.FADE) {
        state.gone = true;
        if (options.onGone) options.onGone(); // この中で destroy が呼ばれる
      }
    }

    // さいごのボタン。地図へ戻る
    function finish() {
      sound.cue('button');
      if (!options.onArrive) { go('port', true); return; }
      state.goneAt = now;
      options.onArrive();
    }

    // ---- 入力（Pointer Events だけ） ----

    function eventPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function onButton(p) {
      const b = data.button(view.w, view.h);
      return buttonShown() && since() >= DAWN.BUTTON + DAWN.GUARD && Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 12;
    }

    const TOUCH = { shore: 1, night: 1, dawn: 1 }; // さわると返事をする場面
    function look() { // いまの場面の、船・水平線・ずれ（cam: 見送りの場面の、画面の左はし）
      const w = view.w, h = view.h, t = since();
      if (state.scene === 'dawn') return { w: w, h: h, t: t, ship: data.dawnShip(w, h, t), hz: data.dawnIslands(w, h, t).y, gold: gold };
      if (state.scene === 'night') return { w: w, h: h, t: t, ship: data.nightShip(w, h, t), hz: h * 0.6, front: true, night: true };
      const S = data.shore(w, h, t);
      return { w: w, h: h, t: t, ship: S.ship, hz: S.horizon, cam: S.cam, front: true };
    }
    // さわった所に何があるか。p: その場面の座標（見送りでは、cam のぶんずれる）
    function find(p, v) {
      if (state.scene === 'dawn') return touch.dawnHit(p, v);
      if (!(v.night && v.t > FIRE.GONE) && touch.onShip(p, v.ship)) return { kind: 'ship' };
      for (let i = spots.length - 1; i >= 0; i--) {
        const q = spots[i];
        if (Math.pow((p.x - q.x) / q.rx, 2) + Math.pow((p.y - q.y) / q.ry, 2) <= 1) return q;
      }
      return { kind: p.y < v.hz ? 'sky' : 'sea' };
    }
    // さわった所が返事をする。何本の指でもよい。なぞったときは、つぎの字・役・船に入るか、少し動くたびに返す
    function touchScene(id, point, moved) {
      const v = look(), w = v.w, h = v.h, p = { x: point.x + (v.cam || 0), y: point.y };
      const hit = find(p, v), key = hit.kind + (hit.i === undefined ? '' : hit.i), f = fingers.get(id);
      const plain = hit.kind === 'sky' || hit.kind === 'sea' || hit.kind === 'isle', same = !plain ? moved && f.key === key : moved && Math.hypot(p.x - f.x, p.y - f.y) < Math.min(w, h) * 0.11;
      if (same) { f.key = key; return; }
      fingers.set(id, { x: p.x, y: p.y, key: key });
      tap.answer(hit, p, v, now);
    }
    function hold(e) { if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* つかめなくても遊べる */ } } }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const p = eventPoint(e);
      if (TOUCH[state.scene] && state.goneAt === null && !onButton(p)) {
        e.preventDefault();
        hold(e);
        touchScene(e.pointerId, p, false);
        return;
      }
      if (activePointer !== null) return;
      e.preventDefault();
      activePointer = e.pointerId;
      hold(e);
      if (state.scene === 'port' && state.upAt === null) {
        const g = grip();
        if (Math.hypot(p.x - g.x, p.y - g.y) > Math.max(60, g.s * 1.4)) return; // 矢印（drawPullHint）をなぞっても引けるように、矢印の下のはしまで入れる
        state.grab = { y: p.y, pull: state.rope.pull };
        state.touchedAt = now;
      } else state.pressed = onButton(p);
    }

    function onMove(e) {
      if (fingers.has(e.pointerId)) {
        e.preventDefault();
        if (TOUCH[state.scene] && state.goneAt === null) touchScene(e.pointerId, eventPoint(e), true);
        return;
      }
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      if (state.grab) pullRope(eventPoint(e).y);
    }

    function letGo() { activePointer = null; state.grab = null; state.pressed = false; }

    function onUp(e) {
      fingers.delete(e.pointerId);
      if (e.pointerId !== activePointer) return;
      e.preventDefault();
      const ok = state.pressed && onButton(eventPoint(e));
      letGo();
      if (ok) finish();
    }

    function onCancel(e) { fingers.delete(e.pointerId); if (e.pointerId === activePointer) letGo(); }
    function onHidden() { fingers.clear(); if (activePointer !== null) letGo(); }
    function prevent(e) { e.preventDefault(); }

    const LISTEN = [
      [canvas, 'pointerdown', onDown], [canvas, 'pointermove', onMove], [canvas, 'pointerup', onUp],
      [canvas, 'pointercancel', onCancel], [canvas, 'lostpointercapture', onCancel],
      [canvas, 'contextmenu', prevent], [canvas, 'selectstart', prevent],
      [root, 'blur', onHidden], [root, 'resize', layout],
    ];
    LISTEN.forEach(function (l) { l[0].addEventListener(l[1], l[2]); });

    layout();
    go(options.still ? 'lift' : SCENES[(options.face || 1) - 1] || 'port');
    rafId = root.requestAnimationFrame(frame);

    return {
      destroy: function () {
        root.cancelAnimationFrame(rafId);
        sound.stop();
        LISTEN.forEach(function (l) { l[0].removeEventListener(l[1], l[2]); });
        dropPrev();
        dropStill();
        place.close();
        [sheet, sky].forEach(Euclid.scenery.free);
      },
      // 動作確認用の窓。遊びのロジックからは使わない
      debug: {
        gold: gold, state: state, view: view, light: function () { return light; }, since: since, grip: grip, buttonShown: buttonShown,
        button: function () { return data.button(view.w, view.h); },
        go: go, tap: tap, look: look, spots: function () { return spots; },
      },
    };
  }

  Euclid.games = Euclid.games || {};
  Euclid.games.ending = { create: create };
})(typeof self !== 'undefined' ? self : this);
