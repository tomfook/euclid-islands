// 「ふたつの灯台」の通しプレイ（ヘッドレス Chrome で、index.html?game=shoot を file:// のまま開いて遊ぶ）。
// れんしゅう: 輪の内がわで放しても置けない → 輪の近くで放すと、輪の上に寄って うきが置かれる →
// 1つめのすぐそばでは置けない（近すぎる うきと、置けない所が出る。はなれると消える） → 2つめ → 2つのうきのまんなかでは合わない → 3つめから5つめ → 「つぎへ」。
// 面1: 小船の横につける → 開きを合わせると灯台がともり、小船がついてくる → 近道をすると はぐれて、小船はもとの所へ → やり直して、ともしたまま3せきを連れて帰る。
// 面2: 開きのちがう2つの道の、5せき。ともしたまま、道ごとに連れて帰る。
// 面3（3問）: 灯台がともる前は出られない → 外れの道では岩に当たって、はじめのロープへもどる → 2問めは、1つめの列の答えでないすきまをぬけると、2つめの列で当たる → まっすぐ港へ向かうと、光が消えてロープへもどる → 答えの道で港に着く。
//   外れの道は、どの問題でも、答えの両側（沖の側と岸の側）でためす。
//   3問めは、なかつぎのロープで乗りかえずに進むと岩に当たり、はじめのロープからやり直す（小船も、もとの所へもどる）→ 乗りかえて港に着く。攻略になり、「つぎへ」で題名へ。
//
// 使い方:
//   node e2e/shoot.play.js <mouse|touch> [seed]
//
// 環境変数:
//   CHROME_PATH  Chrome の実行ファイル（既定: /usr/bin/google-chrome）
//   E2E_SHOTS    スクリーンショットを保存するディレクトリ（指定したときだけ撮る。撮ったら開いて見ること）
//
// ゲームの状態は、ゲームが出している動作確認用の窓（Euclid.current.debug）から読む。
'use strict';
const path = require('path');
const fs = require('fs');
const run = require('./run.js');
const L = require('../js/shoot-levels.js');
const V = require('../js/shoot-voyage-levels.js');

const mode = process.argv[2];
if (mode !== 'mouse' && mode !== 'touch') {
  console.error('usage: node e2e/shoot.play.js <mouse|touch> [seed]');
  process.exit(2);
}
const seed = process.argv[3] || (mode === 'mouse' ? 5 : 9);
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?game=shoot&seed=' + seed;
const shotsDir = process.env.E2E_SHOTS || '';
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok', m); };

run(async (browser) => {
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
  if (mode === 'touch') await page.setViewport({ width: 820, height: 1180, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  else await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.goto(URL);
  await sleep(300);
  await page.evaluate(() => { window.__cancels = 0; document.getElementById('stage').addEventListener('pointercancel', () => window.__cancels++); });
  const cdp = await page.createCDPSession();
  let shotN = 0;
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `sh-${mode}-${String(shotN++).padStart(2, '0')}-${name}.png`) }); };

  const snap = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state;
    if (s.title) return { title: true, stars: d.run.faces(), perfect: Euclid.lastPerfect, titleButton: d.titleButton(), cancels: window.__cancels, clear: Euclid.lastClear };
    if (s.face === 3) {
      const v = d.voyage.state;
      return {
        title: false, face: 3, q: v.q, mode: v.mode, leg: v.leg, s: v.s, lit: v.lit, fan: v.fan, seen: Euclid.shootLevels.seenAngle(v.cfg, d.voyage.pos()), cfg: v.cfg,
        ropes: v.ropes, answers: v.answers, outs: v.outs, note: v.note, trails: v.trails.map((t) => t.end), rocks: v.rocks, reached: v.trails.length ? v.trails[v.trails.length - 1].t1 : null, kids: v.kids.map((k) => ({ x: k.x, y: k.y, hx: k.hx, hy: k.hy, mode: k.mode })),
        ship: d.voyage.toScreen(d.voyage.pos()), knobs: d.voyage.knobs(), mid: d.voyage.midHeading(d.voyage.pos()), done: v.clearAt !== null, launches: v.launches,
        nextShown: d.nextShown(), button: d.button(), hint: d.hintLines(), cancels: window.__cancels, clear: Euclid.lastClear,
      };
    }
    if (s.face > 0) {
      const r = d.rescue.state;
      return {
        title: false, face: s.face, cfg: r.cfg, boat: r.boat, boatScreen: d.toScreen(r.boat), fan: r.fan, seen: Euclid.shootLevels.seenAngle(r.cfg, r.boat),
        lit: r.lit && { a: r.lit.a, c: r.lit.c, r: r.lit.r, t: r.lit.t }, roads: r.roads, train: r.train.length, done: r.clearAt !== null, lost: r.lostAt !== null,
        kids: r.kids.map((k) => ({ x: k.x, y: k.y, hx: k.hx, hy: k.hy, road: k.road, mode: k.mode })), knobs: d.rescue.knobs(), mid: d.rescue.midHeading(r.boat),
        nextShown: d.nextShown(), button: d.button(), hint: d.hintLines(), cancels: window.__cancels, clear: Euclid.lastClear,
      };
    }
    return {
      title: false, face: s.face, phase: s.phase, cfg: s.cfg, boat: s.boat, fit: s.fit, near: s.near && s.near.floats.map((f) => ({ x: f.x, y: f.y })),
      floats: s.floats.map((f) => ({ x: f.x, y: f.y })), box: d.geom().box, boatScreen: d.toScreen(s.boat),
      nextShown: d.nextShown(), button: d.button(), hint: d.hintLines(), cancels: window.__cancels,
    };
  });
  const until = async (pred, ms = 8000) => {
    const end = Date.now() + ms;
    let st = await snap();
    while (!pred(st) && Date.now() < end) { await sleep(40); st = await snap(); }
    return st;
  };
  const screenOf = (p) => page.evaluate((q) => Euclid.current.debug.toScreen(q), p);

  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  let finger = null;
  const down = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(x, y); await page.mouse.down(); } };
  const move = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(x, y); };
  const up = async () => { if (mode === 'touch') { await T('touchEnd', [finger]); finger = null; } else await page.mouse.up(); };
  const tap = async (p) => { await down(p.x, p.y); await sleep(40); await up(); await sleep(80); };
  // 船をつまんで、世界の場所 to まで運ぶ。release: 放すか
  const sail = async (to, release = true) => {
    const st = await snap();
    const from = st.boatScreen, dest = await screenOf(to);
    await down(from.x, from.y); await sleep(40);
    for (let i = 1; i <= 12; i++) { await move(from.x + (dest.x - from.x) * i / 12, from.y + (dest.y - from.y) * i / 12); await sleep(20); }
    await sleep(60);
    if (release) { await up(); await sleep(120); }
  };
  // 輪の上の点（中心から見た角 t。π/2 がいちばん沖）を、輪から d 歩ずらした所
  const ringPoint = (cfg, t, d = 0) => ({ x: (L.R + d) * Math.cos(t), y: cfg.c + (L.R + d) * Math.sin(t) });

  try {
    let st = await until((s) => s.title, 3000);
    assert(st.title, '題名の画面が出る');
    await sleep(800);
    await shot('title');
    await tap(st.titleButton);
    st = await until((s) => !s.title && s.phase === 'play');
    assert(!st.title && st.face === 0 && st.floats.length === 0, 'はじめるボタンでれんしゅうが始まる');
    const cfg = st.cfg;
    assert(cfg.c > 0 && cfg.h !== 5, `灯台の置き方は、れんしゅうの2つのどちらか（h=${cfg.h} c=${cfg.c}）`);
    assert(!st.fit && Math.abs(st.boat.x) >= 5.6 && L.offRing(cfg, st.boat) > 0.5, '船は輪の外の、ななめ横から始まる');
    await sleep(1900); // 面のふだが消えるまで
    await shot('practice-start');

    // 輪の内がわで放しても、うきは置けない
    await sail({ x: 0.5, y: Math.max(L.YMIN + 0.5, cfg.c - 1) });
    st = await snap();
    assert(!st.fit && st.floats.length === 0, '輪の内がわ（広く見える所）では、うきは置けない');
    await shot('practice-inside');

    // 岸ぞいの浅瀬へは入れない（白い波の線の手前で止まる）
    await sail({ x: 0.5, y: -1.5 });
    st = await snap();
    assert(Math.abs(st.boat.y - L.YMIN) < 1e-9 && !st.fit && st.floats.length === 0, '岸へ向かって動かしても、浅瀬の手前で止まる');

    // 輪の少し外で放すと、輪の上へ寄って、うきが置かれる
    const t1 = Math.PI / 2 + 0.9, t2 = Math.PI / 2 - 0.9, t3 = Math.PI / 2;
    await sail(ringPoint(cfg, t1, 0.12), false);
    st = await snap();
    assert(st.fit && Math.abs(L.offRing(cfg, st.boat)) < 1e-9, '輪の近くでは、輪の上へ寄って、ぴったりになる');
    await shot('practice-fit');
    await up(); await sleep(150);
    st = await snap();
    assert(st.floats.length === 1 && Math.abs(L.offRing(cfg, st.floats[0])) < 1e-9, '放すと、輪の上に うきが置かれる');
    await sleep(400);
    // 船の上に、うきの赤い所が見える（船の下にかくれると、木の色になる）
    const red = await page.evaluate(() => {
      const d = Euclid.current.debug, f = d.toScreen(d.state.floats[0]), r = 0.42 * d.geom().u, k = d.view.dpr;
      return Array.from(document.getElementById('stage').getContext('2d').getImageData(Math.round((f.x + r * 0.25) * k), Math.round((f.y - r * 0.65) * k), 1, 1).data);
    });
    assert(red[0] > 150 && red[1] < 120 && red[2] < 120, `置いたうきが、船にかくれずに見える（${red.slice(0, 3)}）`);
    await shot('practice-float1');

    // 1つめのすぐそばでは置けない
    await sail(ringPoint(cfg, t1 - 0.2));
    st = await snap();
    assert(st.fit && st.floats.length === 1 && st.near && st.near.length === 1, '1つめのすぐそばでは、ぴったりでも置けない');
    assert(st.near[0].x === st.floats[0].x && st.near[0].y === st.floats[0].y, '近すぎる うきとして、1つめが選ばれる');
    await sleep(500);
    await shot('practice-near');
    assert(/うきに ちかすぎる.*はなれた/.test(st.hint.join('')), `はなれた所をさがすよう出る（${st.hint.join(' ')}）`);

    // つかんで少し動かしても、近いあいだは出たまま。はなれると消える
    await sail(ringPoint(cfg, t1 - 0.3), false);
    st = await snap();
    assert(st.near && st.near.length === 1, 'まだ近いあいだは、つかんでいても、置けない所が出たまま');
    await up(); await sleep(120);
    await sail({ x: 0, y: L.YMIN + 0.5 }, false);
    st = await snap();
    assert(!st.near && !/ちかすぎる/.test(st.hint.join('')), 'うきからはなれると、置けない所と説明が消える');
    await up(); await sleep(120);

    // 2つめ
    await sail(ringPoint(cfg, t2, -0.1));
    st = await snap();
    assert(st.floats.length === 2 && st.near === null, '2つめの うきが置かれる');
    await sleep(400);
    await shot('practice-two');

    // 2つのうきのまんなかでは合わない
    const a = st.floats[0], b = st.floats[1];
    const midp = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    await sail(midp, false);
    st = await snap();
    assert(!st.fit && L.seenAngle(cfg, st.boat) > L.fanAngle(cfg), '2つのうきのあいだでは、広すぎて合わない');
    await shot('practice-between');
    await up(); await sleep(150);
    st = await snap();
    assert(st.floats.length === 2, 'そこで放しても、うきは置けない');

    // 3つめ・4つめ・5つめ
    await sail(ringPoint(cfg, t3, 0.15));
    st = await snap();
    assert(st.floats.length === 3 && st.phase === 'play', '3つめでは、まだ終わらない');
    assert(/ほかにも/.test(st.hint.join('')), `つづきをさがすよう出る（${st.hint.join(' ')}）`);
    await sail(ringPoint(cfg, t3 + 1.4));
    st = await snap();
    assert(st.floats.length === 4 && st.phase === 'play' && !st.nextShown, '4つめでも、まだ終わらない');
    await shot('practice-four');
    await sail(ringPoint(cfg, t3 - 1.4));
    st = await snap();
    assert(st.floats.length === 5 && st.phase === 'done', '5つめの うきで、れんしゅうが終わる');
    st = await until((s) => s.nextShown);
    assert(st.nextShown, '少したつと「つぎへ」が出る');
    await shot('practice-done');
    await tap(st.button);

    // ---- 面1・面2 ----
    // 小船 k の横へ行き、開きを合わせて灯台をともす
    const attach = async (k) => {
      await sail({ x: k.hx, y: k.hy }, false);
      await until((s) => Math.hypot(s.boat.x - k.hx, s.boat.y - k.hy) < 0.3, 4000); // 船は指よりおそい。画面のはしからはしまでは、1.5秒かかる
      await up(); await sleep(400);
      let q = await snap();
      assert(Math.hypot(q.boat.x - k.hx, q.boat.y - k.hy) < 0.7, '小船の横に、船がつく');
      if (!q.lit) {
        assert(Math.abs(q.fan - q.seen) > 0.03, '開きが合っていないので、灯台はともっていない');
        const o = q.boatScreen, n = q.knobs[1], R = Math.hypot(n.x - o.x, n.y - o.y), a = q.mid + q.seen / 2;
        const to = { x: o.x + Math.cos(a) * R, y: o.y + Math.sin(a) * R };
        await down(n.x, n.y); await sleep(40);
        for (let i = 1; i <= 12; i++) { await move(n.x + ((to.x - n.x) * i) / 12, n.y + ((to.y - n.y) * i) / 12); await sleep(20); }
        await up();
      }
      q = await until((s) => s.train > 0, 2000);
      assert(q.lit && q.train >= 1 && Math.abs(q.lit.a - q.roads[k.road].a) < 1e-9, '開きを合わせると、灯台がともって、小船がついてくる');
      return q;
    };
    // ともしたまま、道の右（0）か左（1）のはしまで進む
    const follow = async (end, name) => {
      const q = await snap(), e = L.roadRange(q.lit), n = 24;
      await down(q.boatScreen.x, q.boatScreen.y); await sleep(40);
      for (let i = 1; i <= n; i++) {
        const p = await screenOf(L.roadAt(q.lit, q.lit.t + ((e[end] - q.lit.t) * i) / n));
        await move(p.x, p.y); await sleep(90);
        if (i === 16) await shot(name);
      }
      const f = await until((s) => !s.lit || (Math.abs(s.lit.t - e[end]) < 0.01 && s.train === 0), 4000); // 小船を連れずに出ることもあるので、はしに着くまで待つ
      await up(); await sleep(100);
      assert(f.lit && Math.abs(f.fan - q.fan) < 1e-9 && f.train === 0, '灯台のふもとまで、開きを変えずに、ともしたまま進める');
      return snap();
    };
    for (const face of [1, 2]) {
      st = await until((s) => !s.title && s.face === face);
      assert(st.face === face && st.kids.length === (face === 1 ? 3 : 5) && st.roads.length === face, `「つぎへ」で面${face}（小船${st.kids.length}せき、道${st.roads.length}つ）`);
      await sleep(1900); // 面のふだが消えるまで
      await shot(`f${face}-start`);
      if (face === 1) {
        const k = st.kids[0];
        await attach(k);
        await shot('f1-lit');
        // 近道: 道を外れて、灯台のあいだのまん前へ
        await sail({ x: 0, y: 2.6 }, false); await sleep(150);
        st = await snap();
        assert(!st.lit && st.lost && st.train === 0, '道を外れると、灯台が消えて、小船がはぐれる');
        assert(/はぐれ/.test(st.hint.join('')), `はぐれたことが出る（${st.hint.join(' ')}）`);
        await shot('f1-lost');
        await up();
        st = await until((s) => s.kids.every((q) => q.mode === 'wait'), 4000);
        assert(st.kids.every((q) => Math.hypot(q.x - q.hx, q.y - q.hy) < 1e-6) && !st.done, 'はぐれた小船は、もとの所へもどる（負けにはならない）');
      }
      for (let r = 0; r < st.roads.length; r++) {
        await attach((await snap()).kids.find((k) => k.road === r && k.mode === 'wait'));
        st = await follow(1, `f${face}-road${r + 1}`);
        if (st.kids.some((k) => k.road === r && k.mode !== 'home')) st = await follow(0, `f${face}-road${r + 1}-back`);
        assert(st.kids.every((k) => (k.road === r ? k.mode === 'home' : true)), `${r + 1}つめの道の小船は、1つの開きのまま、みんな帰れる`);
        assert(st.kids.every((k) => k.road <= r || k.mode === 'wait'), 'ほかの道の小船は、この開きでは帰れない');
      }
      st = await until((s) => s.nextShown);
      assert(st.done && st.nextShown, `面${face}: みんな帰ると「つぎへ」が出る`);
      assert(st.clear === null, 'まだ攻略にはならない');
      await sleep(400);
      await shot(`f${face}-done`);
      await tap(st.button);
    }

    // ---- 面3 ----
    const scr3 = (p) => page.evaluate((q) => Euclid.current.debug.voyage.toScreen(q), p);
    // 指で from から points（画面の点）を順にたどる。放さない
    const trace = async (from, points, wait) => { await down(from.x, from.y); await sleep(30); for (const p of points) { await move(p.x, p.y); await sleep(wait); } };
    const between = (a, b, n) => Array.from({ length: n }, (_, i) => ({ x: a.x + ((b.x - a.x) * (i + 1)) / n, y: a.y + ((b.y - a.y) * (i + 1)) / n }));
    const goal = (q) => V.rayDistance(q.cfg, q.answers[q.leg], q.ropes[q.leg].deg);
    // ロープの上の s へ船をずらす
    const slide = async (s) => {
      const q = await snap();
      if (Math.abs(q.s - s) < 0.05) return;
      await trace(q.ship, between(q.ship, await scr3(V.onRay(s, q.ropes[q.leg].deg)), 10), 16);
      await until((z) => Math.abs(z.s - s) < 0.05, 3000);
      await up(); await sleep(60);
      assert(Math.abs((await snap()).s - s) < 0.08, 'ロープの上で、船をずらせる');
    };
    // 光のふちをつまんで、灯台に合わせる。exact: 行きすぎずに、ぴったりの所で止める
    const fit = async (exact) => {
      const q = await snap();
      if (q.lit) return;
      const o = q.ship, n = q.knobs[1], R = Math.hypot(n.x - o.x, n.y - o.y);
      await trace(n, Array.from({ length: 14 }, (_, i) => { const a = q.mid + (q.fan + ((q.seen - q.fan) * (exact ? 1 : 1.2) * (i + 1)) / 14) / 2; return { x: o.x + Math.cos(a) * R, y: o.y + Math.sin(a) * R }; }), 16);
      await up();
      const z = await until((s) => s.lit, 1500);
      assert(z.lit && Math.abs(z.fan - z.seen) < 1e-9, '光のふちを合わせると、灯台がともる');
    };
    // ともしたまま、道にそって進む。止まる（着く・当たる）まで。fast: 指を、船より先に、道のはしまで一気にすべらせる。flag: そのあと、旗を指す
    const voyage = async (name, fast, flag) => {
      const q = await snap(), p = V.onRay(q.s, q.ropes[q.leg].deg), road = V.roadThrough(q.cfg, p), t0 = L.roadParam(road, p), t1 = L.roadRange(road)[1];
      await down(q.ship.x, q.ship.y); await sleep(30);
      for (let i = 1; i <= 40; i++) {
        const z = await scr3(L.roadAt(road, t0 + ((t1 - t0) * i) / 40));
        await move(z.x, z.y); await sleep(fast ? 4 : 24);
        if (name && i === 24) await shot(name);
        if (!fast && i > 8 && i % 4 === 0 && (await snap()).mode !== 'sail') break;
      }
      if (flag) { const z = await scr3({ x: -q.cfg.h - 1.5, y: -0.85 }); await move(z.x, z.y); }
      const z = await until((s) => s.mode !== 'sail', 5000);
      await up();
      return z;
    };
    const backToRope = async (msg) => {
      const z = await until((s) => s.mode === 'rope', 6000);
      assert(z.mode === 'rope' && z.leg === 0 && z.lit && !z.done, msg);
      return z;
    };
    for (let q = 0; q < V.QUESTIONS; q++) {
      st = await until((s) => !s.title && s.face === 3 && s.q === q && !s.done);
      assert(st.face === 3 && st.q === q && st.mode === 'rope' && !st.lit, `面3の${q + 1}問めが始まる`);
      if (q === 0) await sleep(1900); // 面のふだが消えるまで
      await shot(`f3-q${q + 1}-start`);
      if (q === 0) {
        await trace(st.ship, between(st.ship, await scr3({ x: 0, y: 5 }), 8), 20); await sleep(150); await up();
        assert((await snap()).mode === 'rope', '灯台がともる前は、海へ出られない');
        // ロープの向きとちがう、真下へ引いても、ロープぞいについてくる
        await slide(st.ropes[0].s0 + 0.3);
        const v0 = await snap(), a = (v0.ropes[0].deg * Math.PI) / 180, top = await scr3({ x: 0, y: 0 }), low = await scr3({ x: 0, y: 2.5 });
        await trace(v0.ship, between(v0.ship, { x: v0.ship.x, y: v0.ship.y + low.y - top.y }, 12), 16); await sleep(500); await up();
        const moved = (await snap()).s - v0.s;
        assert(Math.abs(moved - 2.5 * Math.sin(a)) < 0.15, `ともる前に真下へ引いても、船がロープぞいについてくる（${moved.toFixed(2)}歩）`);
      }
      // 外れの道
      st = await snap();
      const right = goal(st), rope = st.ropes[0], inward = right > (rope.s0 + rope.s1) / 2 ? -1 : 1;
      // 答えの両側へずらす。先に、近いほうのロープのはしの側（余地は0.5歩ほどのこともある）、つぎに、まんなかの側
      const room = inward > 0 ? right - rope.s0 : rope.s1 - right;
      const wrong = [right - inward * Math.min(0.9, room), right + inward * 1.2];
      for (const [i, s] of wrong.entries()) {
        const side = s > right ? '沖' : '岸';
        await slide(s); await fit();
        st = await voyage();
        assert(st.note === 'hit' && !st.done, `答えより${side}の側の道では、岩に当たる（${(s - right).toFixed(1)}歩）`);
        st = await backToRope('岩に当たると、はじめのロープへもどる（灯台は、またともっている）');
        assert(st.trails.join() === Array(i + 1).fill('hit').join() && /のこってる/.test(st.hint.join('')), `通った道が残る（${st.trails.length}本。${st.hint.join(' ')}）`);
        await shot(`f3-q${q + 1}-hit${i + 1}`);
      }
      if (q === 0) {
        const dir = st.s > (st.ropes[0].s0 + st.ropes[0].s1) / 2 ? -1 : 1; // ロープのまんなかの側へずらす
        // 少しだけずらして、ぴったり合わせ直しても、ともる
        await slide(st.s + dir * 0.5); await fit(true);
        // ともった船を、指が港の側へ少しそれながらずらしても、もとの所から出てしまわない
        const v0 = await snap(), r = v0.ropes[0], a = (r.deg * Math.PI) / 180, o = V.onRay(v0.s + dir * 1.6, r.deg), want = Math.max(r.s0, Math.min(r.s1, v0.s + dir * 1.6));
        await trace(v0.ship, between(v0.ship, await scr3({ x: o.x - 0.45 * Math.sin(a), y: o.y + 0.45 * Math.cos(a) }), 16), 20); await sleep(300); await up();
        const v1 = await snap();
        assert(v1.mode === 'rope' && v1.launches === v0.launches && Math.abs(v1.s - want) < 0.15, 'ともった船をずらす途中で指が少しそれても、出発しないで、ずれた所にとどまる');
      }
      if (q === 1) {
        // 1つめの列の、もう1つのすきま: ぬけられるが、2つめの列で岩に当たる。そこを通る道を、ロープの上からさがす
        const roadFrom = (s) => V.roadThrough(st.cfg, V.onRay(s, rope.deg));
        const hitAt = (s) => { const road = roadFrom(s); for (let t = L.roadParam(road, V.onRay(s, rope.deg)); t <= L.roadRange(road)[1]; t += 0.01) if (V.touching(L.roadAt(road, t), st.rocks)) return t; return null; };
        const PAST = 105; // 1つめの列（86〜94度）と2つめの列（124〜132度）のあいだの向き
        const wide = Array.from({ length: 200 }, (_, i) => rope.s0 + ((rope.s1 - rope.s0) * (i + 0.5)) / 200).filter((s) => { const t = hitAt(s); return t !== null && t > V.crossing(st.cfg, roadFrom(s), PAST); });
        const mid = wide[Math.floor(wide.length / 2)];
        assert(wide.length > 0 && Math.abs(mid - right) > 0.8, '1つめの列には、答えでないほうの すきまも ある');
        await slide(right); await slide(mid); await fit(); // ともった船は、少しだけ（SLIDE より小さく）ずらしても動かないので、いちど大きくはなす
        st = await voyage();
        assert(st.note === 'hit' && !st.done, '答えでないほうの すきまを通ると、岩に当たる');
        st = await backToRope('はじめのロープへもどる');
        assert(st.reached > V.crossing(st.cfg, roadFrom(st.s), PAST), '当たったのは、1つめの列をぬけたあとの、2つめの列');
        await shot('f3-q2-other');
        // 港へまっすぐ
        await slide(right); await fit();
        st = await snap();
        await trace(st.ship, between(st.ship, await scr3({ x: -3, y: 1 }), 40), 20);
        st = await until((s) => s.note === 'lost', 1500); await up();
        assert(st.note === 'lost', '旗へまっすぐ向かうと、光が消える');
        await backToRope('光が消えると、ロープへもどる');
      }
      await slide(right); await fit();
      if (q === 0) {
        // 出たあと、自分で引き返してロープへもどると、つまんだまま、またロープの上をずらせる
        const v0 = await snap(), r = v0.ropes[0], road = V.roadThrough(v0.cfg, V.onRay(v0.s, r.deg)), t0 = L.roadParam(road, V.onRay(v0.s, r.deg)), dir = v0.s > (r.s0 + r.s1) / 2 ? -1 : 1;
        const out = [];
        for (let i = 1; i <= 16; i++) out.push(await scr3(L.roadAt(road, t0 + (i * 0.15) / road.r)));
        await trace(v0.ship, out, 24); await sleep(300);
        assert((await snap()).mode === 'sail', 'ロープから出て、道の途中にいる');
        for (const p of out.slice().reverse().concat([v0.ship])) { await move(p.x, p.y); await sleep(24); }
        const v1 = await until((s) => s.mode === 'rope', 2000);
        assert(v1.mode === 'rope' && v1.lit && v1.note === null && Math.abs(v1.s - v0.s) < 1e-9 && v1.trails[v1.trails.length - 1] === 'back', '自分でロープへもどると、灯台がともったまま、ロープの上にもどる');
        for (const p of between(v0.ship, await scr3(V.onRay(v0.s + dir * 1.2, r.deg)), 10)) { await move(p.x, p.y); await sleep(20); }
        await sleep(300); await up();
        const v2 = await snap();
        assert(v2.mode === 'rope' && Math.abs(v2.s - v0.s - dir * 1.2) < 0.1, '指を放さずに、続けてロープの上をずらせる');
        await shot('f3-q1-rejoin');
        await slide(right); await fit();
      }
      if (q === 2) {
        // 小船を拾ったあとに光が消えて、すぐに出直しても、小船を置いていかない
        const v0 = await snap(), road = V.roadThrough(v0.cfg, V.onRay(v0.s, v0.ropes[0].deg)), t0 = L.roadParam(road, V.onRay(v0.s, v0.ropes[0].deg)), t1 = L.roadRange(road)[1];
        await down(v0.ship.x, v0.ship.y);
        for (let i = 1; i <= 60 && (await snap()).kids[0].mode !== 'follow'; i++) { const z = await scr3(L.roadAt(road, t0 + ((t1 - t0) * i) / 60)); await move(z.x, z.y); await sleep(20); }
        assert((await snap()).kids[0].mode === 'follow', '小船の横を通ると、ついてくる');
        const off = await scr3({ x: 0, y: 0 });
        await move(off.x, off.y); await until((s) => s.note === 'lost', 1000); await up();
        st = await backToRope('小船を連れて道を外れると、光が消えてロープへもどる');
        assert(st.kids[0].mode === 'wait', '船が出られるようになったときには、小船も、もとの所にいる');
      }
      st = await voyage(null, q !== 1, q === 0); // 1問めは、指を先に旗まで動かしても、光が消えずに着く
      if (q === 2) {
        assert(st.mode === 'rope' && st.leg === 1 && st.lit && st.kids[0].mode === 'follow', '1つめのすきまをぬけて、小船を連れて、なかつぎのロープに着く');
        await sleep(250); await shot('f3-q3-moor');
        st = await voyage();
        assert(st.note === 'hit', '乗りかえずに同じ道を進むと、2つめの列の岩に当たる');
        st = await backToRope('なかつぎのロープまで来ていても、はじめのロープへもどる');
        assert(Math.abs(st.s - right) < 0.1, 'さいごに出た所へもどる');
        st = await until((s) => s.kids.every((k) => k.mode === 'wait'), 4000);
        assert(st.kids.every((k) => k.mode === 'wait' && Math.hypot(k.x - k.hx, k.y - k.hy) < 1e-6), '小船も、もとの所へもどる');
        await shot('f3-q3-again');
        st = await voyage(null, true);
        assert(st.leg === 1 && st.mode === 'rope', '指が船より先に、ロープの先まで行っても、外れずに、なかつぎのロープに着く');
        const before = st.fan;
        await slide(goal(st)); await fit();
        st = await snap();
        assert(Math.abs(st.fan - before) > 0.15, `光の開きを変えて、べつの道に乗りかえる（${Math.round(before * 57.3)}度 → ${Math.round(st.fan * 57.3)}度）`);
        await shot('f3-q3-switch');
        st = await voyage('f3-q3-sail');
      }
      assert(st.mode === 'home' && st.done && st.kids.every((k) => k.mode === 'home'), `${q + 1}問め: 答えの道で港に着く`);
      assert(st.clear === (q === V.QUESTIONS - 1 ? 'shoot' : null), q === V.QUESTIONS - 1 ? 'さいごの問題で、攻略になる' : 'まだ攻略にはならない');
      st = await until((s) => s.nextShown);
      assert(st.nextShown, '「つぎへ」が出る');
      await sleep(400);
      await shot(`f3-q${q + 1}-done`);
      await tap(st.button);
    }
    st = await until((s) => s.title);
    assert(st.title, '面3の「つぎへ」で、題名の画面に戻る');
    assert(st.stars.join() === '0,1,0' && st.perfect === false, `小船をはぐれさせた面1と、岩に当たった面3には、星がない（${st.stars}）`);
    await sleep(700); await shot('end');
    assert(st.cancels === 0, `pointercancel が起きない（${st.cancels}）`);
    const errors = logs.filter((l) => /PAGEERROR|error/i.test(l));
    assert(errors.length === 0, 'ページのエラーが無い' + (errors.length ? ': ' + errors.join(' / ') : ''));
    console.log('PASS shoot ' + mode);
  } catch (e) {
    console.log(logs.join('\n'));
    throw e;
  }
});
