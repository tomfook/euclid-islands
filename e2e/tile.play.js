// 「宝石の神殿」の通しプレイ（ヘッドレス Chrome で、index.html?game=tile を file:// のまま開いて遊ぶ）。
//
// 使い方:
//   node e2e/tile.play.js <mouse|touch> [seed]
//
// 環境変数:
//   CHROME_PATH  Chrome の実行ファイル（既定: /usr/bin/google-chrome）
//   E2E_SIZE     画面の大きさ（例: 1440x700。既定は mouse が 1280x800、touch が 820x1180）
//   E2E_SHOTS    スクリーンショットを保存するディレクトリ（指定したときだけ撮る。撮ったら開いて見ること）
//
// ゲームの状態は、ゲームが出している動作確認用の窓（Euclid.current.debug）から読む。
'use strict';
const path = require('path');
const fs = require('fs');
const { say } = require('../js/lang.js'); // 英語で流すとき（english.js）は、画面の字も英語
const run = require('./run.js');

const mode = process.argv[2];
if (mode !== 'mouse' && mode !== 'touch') {
  console.error('usage: node e2e/tile.play.js <mouse|touch> [seed]');
  process.exit(2);
}
const seed = process.argv[3] || (mode === 'mouse' ? 5 : 9);
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?game=tile&seed=' + seed;
const size = (process.env.E2E_SIZE || (mode === 'touch' ? '820x1180' : '1280x800')).split('x').map(Number);
const shotsDir = process.env.E2E_SHOTS || '';
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok', m); };

run(async (browser) => {
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
  if (mode === 'touch') await page.setViewport({ width: size[0], height: size[1], deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  else await page.setViewport({ width: size[0], height: size[1], deviceScaleFactor: 1 });
  await page.goto(URL);
  await sleep(300);
  await page.evaluate(() => { window.__cancels = 0; document.getElementById('stage').addEventListener('pointercancel', () => window.__cancels++);
    // 画面に出ている文字を集める（1コマぶん）
    const P = CanvasRenderingContext2D.prototype, fill = P.fillText;
    let cur = [];
    P.fillText = function (t) { cur.push(t); return fill.apply(this, arguments); };
    const loop = () => { if (cur.length) { window.__texts = cur; cur = []; } requestAnimationFrame(loop); };
    requestAnimationFrame(loop); });
  const cdp = await page.createCDPSession();
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `tile-${mode}-${name}.png`) }); };

  const snap = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state, L = Euclid.tileLevels;
    if (s.title) return { title: true, titleButton: d.titleButton(), faceStars: d.run.faces(), cancels: window.__cancels };
    const r = s.round;
    // 置いた石どうしが重なっていないか・すきまがないか: となりの石の始まる向きの差が、その石の角と同じ
    const t = d.tiles();
    let fan = true;
    for (let i = 0; i + 1 < t.length; i++) fan = fan && Math.abs((d.startAngle(i + 1) - d.startAngle(i)) * 180 / Math.PI - L.angle(t[i])) < 1e-9;
    return {
      title: false, face: s.face, round: s.roundIndex, rounds: s.rounds.length,
      start: r.start.slice(), tray: r.tray.slice(), added: s.added.slice(), sum: d.sum(), fan: fan, turn: r.turn,
      solutions: r.solutions, slots: d.traySlots(), undo: d.undoButton(), judging: !!s.judging,
      found: d.foundCount(), total: d.ways.length, isNew: s.result ? !!s.result.isNew : null, all: s.result ? !!s.result.all : null, other: s.result ? !!s.result.other : null,
      texts: window.__texts ? window.__texts.slice() : [], gallery: d.gallery(), reveal: d.revealButton(), next: d.nextButton(),
      busy: d.busy(), canPlace: d.canPlace(), canUndo: d.canUndo(), canReveal: d.canReveal(), nextReady: d.nextReady(),
      anim: s.anim ? s.anim.type : null, mode: s.mode, demo: !!s.demo, trayTop: d.trayTop(), faces: L.DEFS.length, clean: !!s.clean,
      flYes: s.fl ? !!s.fl.yes : null, flKey: s.fl ? s.fl.key : null, shown: s.fl && s.fl.cells ? s.fl.cells.length : 0,
      drag: s.drag ? { moved: s.drag.moved, snapped: d.dragPose().snapped } : null,
      result: s.result ? { closed: s.result.closed, correct: s.result.correct } : null,
      stars: s.stars.slice(), center: { x: d.view.cx, y: d.view.cy }, scale: d.view.scale, boardR: d.view.boardR,
      side: d.sideways(), view: { left: d.view.left, right: d.view.right, w: d.view.w, h: d.view.h, top: d.view.top, band: d.view.band, trayH: d.view.trayH }, cancels: window.__cancels,
    };
  });
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  let finger = null;
  const down = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(x, y); await page.mouse.down(); } };
  const move = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(x, y); };
  const up = async () => { if (mode === 'touch') { await T('touchEnd', [finger]); finger = null; } else await page.mouse.up(); };
  const tap = async (p) => { await down(p.x, p.y); await sleep(40); await up(); await sleep(60); };
  const until = async (pred, ms = 2500) => {
    const end = Date.now() + ms;
    let st = await snap();
    while (!pred(st) && Date.now() < end) { await sleep(30); st = await snap(); }
    return st;
  };
  const slotOf = (st, n) => st.slots.find((s) => s.n === n);

  // 石を1まい置く: 盆から引っぱって、広場で放す。
  // how: 'slot'（次の場所まで運ぶ。既定）/ 'far'（広場の、次の場所から遠い所で放す。それでも次の場所におさまる）
  const add = async (n, how) => {
    let st = await until((s) => s.canPlace || s.result);
    const before = st;
    const s = slotOf(st, n);
    const slot = await page.evaluate((n) => Euclid.current.debug.nextSlot(n), n);
    const far = { x: slot.x < (st.view.left + st.view.w - st.view.right) / 2 ? st.view.w - st.view.right - 50 : st.view.left + 50, y: st.view.top + 30 };
    const to = how === 'far' ? far : slot;
    await down(s.x, s.y);
    for (let i = 1; i <= 6; i++) { await move(s.x + (to.x - s.x) * i / 6, s.y + (to.y - s.y) * i / 6); await sleep(14); }
    await up();
    st = await until((x) => x.anim !== null || x.added.length !== before.added.length || x.result, 800);
    return { before, kind: before.sum + { 3: 60, 4: 90, 6: 120, 8: 135, 12: 150 }[n] };
  };
  // 面2: 広がったもようが、床の四角のはしまで届いているか（はしの点が、どれかの石の中にある）。ない点の数を返す
  const bareEdge = () => page.evaluate(() => {
    const d = Euclid.current.debug, v = d.view, cells = d.state.fl.cells;
    const x0 = v.left, x1 = v.w - v.right, y0 = v.top, y1 = v.h - v.band - v.trayH, pts = [];
    for (let k = 0; k <= 60; k++) pts.push([x0, y0 + (y1 - y0) * k / 60], [x1, y0 + (y1 - y0) * k / 60], [x0 + (x1 - x0) * k / 60, y0], [x0 + (x1 - x0) * k / 60, y1]);
    const inside = (p, q) => {
      let s = 0;
      for (let i = 0; i < q.length; i++) {
        const a = q[i], b = q[(i + 1) % q.length], z = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
        if (Math.abs(z) < 1e-6) continue;
        if (s && Math.sign(z) !== s) return false;
        s = Math.sign(z);
      }
      return true;
    };
    return pts.filter(([x, y]) => {
      const p = { x: (x - v.cx) / v.scale, y: (y - v.cy) / v.scale };
      return !cells.some((c) => Math.hypot(c.c.x - p.x, c.c.y - p.y) < 2 && inside(p, c.pts));
    }).length;
  });
  const settle = () => until((s) => !s.anim, 4000);

  const addFit = async (n, name, how) => {
    const { before, kind } = await add(n, how);
    assert(kind <= 360, `${name}: ${n}角形は入るはず（和 ${kind}）`);
    const st = await settle();
    assert(st.added.length === before.added.length + 1 && st.sum === kind && st.fan, `${name}: ${n}角形を置くと、となりの石にぴったりくっつく（角の和 ${st.sum}）`);
    return st;
  };

  const addOver = async (n, name) => {
    const { before, kind } = await add(n);
    assert(kind > 360, `${name}: ${n}角形はかさなるはず（和 ${kind}）`);
    let st = await until((s) => s.anim === 'over', 800);
    assert(st.anim === 'over' && st.added.length === before.added.length && !st.result, `${name}: ${n}角形はかさなる（置かれない。和は ${st.sum} のまま）`);
    await sleep(700); await shot(`f${st.face}r${st.round}-over`);
    st = await settle();
    assert(st.added.length === before.added.length && st.sum === before.sum, `${name}: かさなった石は盆へ帰る`);
    return st;
  };

  const next = async () => {
    const st = await until((s) => s.nextReady, 4000);
    assert(st.nextReady, '結果のあと、次へのボタンが出る');
    await tap(st.next);
    await sleep(150);
  };

  const undoAll = async (name) => {
    let st = await settle();
    while (st.added.length) {
      const n = st.added.length;
      assert(st.canUndo, `${name}: もどせる`);
      await tap(st.undo);
      st = await until((s) => s.added.length === n - 1 && !s.anim);
      assert(st.added.length === n - 1, `${name}: 「もどす」で1まい外れる`);
    }
    return st;
  };

  // うまる組を手でうめる
  const fillByHand = async (name, sol, how) => {
    let st;
    for (const n of sol) st = await addFit(n, name, how);
    st = await until((s) => s.result);
    assert(st.result && st.result.closed && st.sum === 360 && st.fan, `${name}: 角の和がちょうど360で、ぴったりうまる`);
    return st;
  };

  const byReveal = async (name) => {
    let st = await until((s) => s.canReveal && !s.anim);
    await tap(st.reveal);
    st = await until((s) => s.result, 15000);
    assert(st.result && st.result.closed && st.sum === 360, `${name}: 「こたえ」で、うめ方を見せる`);
    return st;
  };

  // 10こめのあとの「クリア！」。つづきで遊ぶか、終わるかをえらべる
  const clearScreen = async (name) => {
    const st = await until((s) => s.nextReady && s.all, 9000);
    await tap(await page.evaluate(() => Euclid.current.debug.clearPlan().out));
    const early = await snap();
    assert(!early.title && early.all, '「クリア！」が出た直後は、まだ見えていない「おわる」を押しても、題名へもどらない');
    await sleep(1100);
    const texts = (await snap()).texts, p = await page.evaluate(() => Euclid.current.debug.clearPlan());
    assert(st.all && ['クリア！', 'ゆかで あそぶ', 'おわる'].every((t) => texts.includes(say(t))), '10こめのあと、「クリア！」と、「ゆかで あそぶ」「おわる」が出る');
    assert([p.play, p.out].every((b) => b.x - b.w / 2 >= 0 && b.x + b.w / 2 <= st.view.w && b.y - b.h / 2 >= 0 && b.y + b.h / 2 <= st.view.h && b.h >= 44) && p.play.x + p.play.w / 2 < p.out.x - p.out.w / 2 && p.h <= st.view.h - st.view.top - st.view.band - st.view.trayH, '2つのボタンは、画面の中で重ならない。帯は床の中におさまる');
    assert((await page.evaluate(() => Euclid.lastClear)) === 'tile', 'えらぶ前に、もう攻略になっている');
    await shot('clear' + name);
    await tap({ x: st.view.w / 2, y: st.view.top + 8 });
    assert((await snap()).all, 'ボタンのほかをさわっても、進まない');
    return p;
  };

  // ===== 面2のつづき: ゆかを つくろう =====
  const floorPlay = async () => {
    const F = require('../js/tile-floor-levels.js');
    const look = () => page.evaluate(() => {
      const d = Euclid.current.debug, b = d.build, S = b.state, v = d.view;
      return { title: d.state.title, mode: d.state.mode, tiles: S.tiles.map((t) => ({ s: t.s, v: t.v, d: t.d, c: t.c, r: t.r })), pegs: Object.keys(S.pegs).sort(), past: S.past.length, red: !!(S.fly && S.fly.red), fly: !!S.fly, demo: !!S.demo, to: S.drag && S.drag.to ? { over: S.drag.to.over } : null,
        slots: d.traySlots(), undo: d.undoButton(), out: b.outButton(), plate: b.hintBox(document.createElement('canvas').getContext('2d')), scale: v.scale, texts: window.__texts || [], view: { w: v.w, h: v.h, left: v.left, right: v.right, top: v.top, band: v.band, trayH: v.trayH } };
    });
    const wait = async (pred, ms = 3000) => { const end = Date.now() + ms; let x = await look(); while (!pred(x) && Date.now() < end) { await sleep(30); x = await look(); } return x; };
    const same = (x) => JSON.stringify(x.tiles.map((t) => t.v));
    // 置ける所（over も）。画面の中の場所つき
    const spots = (s) => page.evaluate((s) => { const b = Euclid.current.debug.build; return b.places(s).map((t) => ({ over: t.over, v: t.v, at: b.at(t.c), d: Math.hypot(t.c.x, t.c.y) })).sort((p, q) => p.d - q.d); }, s);
    const drag = async (a, b, mid) => { await down(a.x, a.y); for (let i = 1; i <= 6; i++) { await move(a.x + (b.x - a.x) * i / 6, a.y + (b.y - a.y) * i / 6); await sleep(14); } if (mid) await mid(); await up(); };
    const slot = (x, s) => x.slots.find((t) => t.n === s);

    let x = await wait((y) => y.mode === 'build' && y.scale > 1, 4000);
    assert(x.mode === 'build' && x.tiles.length >= 3 && x.pegs.join() === '0,0,0,0', `くいのまわりの宝石（${x.tiles.length}）だけが残って、「ゆかを つくろう」が始まる`);
    await sleep(900); // 近づく動きが終わるまで
    x = await look();
    assert(x.texts.includes(say('クリア！ すきなだけ あそんでね')), '「クリア！ すきなだけ あそんでね」');
    assert(x.slots.length === 6 && x.slots.every((s, i) => s.size >= 48 && s.x - s.size / 2 >= 0 && s.x + s.size / 2 <= x.view.w && s.y + s.size / 2 <= x.view.h && x.slots.every((t, j) => j <= i || Math.abs(s.x - t.x) >= s.size - 1e-6 || Math.abs(s.y - t.y) >= s.size - 1e-6)), `盆の6つの宝石は、画面の中で、重ならない（大きさ ${Math.round(x.slots[0].size)}）`);
    const layoutOk = (y) => {
      const u = y.undo, b = y.out, box = (q, w, h) => ({ l: q.x - w / 2, r: q.x + w / 2, t: q.y - h / 2, b: q.y + h / 2 });
      const list = [box(u, u.r * 2, u.r * 2), box(b, b.w, b.h), { l: y.plate.x - y.plate.w / 2, r: y.plate.x + y.plate.w / 2, t: 40, b: 74 }].concat(y.slots.map((q) => box(q, q.size, q.size)));
      return list.every((p, i) => p.l >= 0 && p.r <= y.view.w && p.t >= 0 && p.b <= y.view.h && list.every((q, j) => j <= i || p.r <= q.l + 1e-6 || q.r <= p.l + 1e-6 || p.b <= q.t + 1e-6 || q.b <= p.t + 1e-6)) && y.plate.fs >= 14;
    };
    assert(layoutOk(x) && x.texts.includes(say('おわる')), `「おわる」が、はじめから出ている。札・ボタン・宝石箱は、画面の中で重ならない（札の字 ${x.plate.fs.toFixed(1)}px）`);
    await shot('b-start');
    // せまいスマホの幅でも（宝石箱の1ますが小さくなるので、通しではなく、ここだけ幅を変えて見る）
    if (mode === 'touch') {
      const full = page.viewport();
      await page.setViewport({ ...full, width: 360, height: 640 });
      x = await wait((y) => y.view.w === 360);
      assert(x.view.w === 360 && layoutOk(x), '幅360でも、札・ボタン・宝石箱は重ならない');
      await page.setViewport(full);
      x = await wait((y) => y.view.w === size[0]);
      await sleep(300);
    }
    x = await wait((y) => y.demo, 8000);
    assert(x.demo, '触らないでいると、おてほんの手が出る');
    await sleep(1100); await shot('b-demo');

    // 運んでいる途中に、2本目の指（手のひら）が触れても、宝石は手から離れない
    if (mode === 'touch') {
      x = await look();
      const n = x.tiles.length, a = slot(x, 3), to = (await spots(3)).find((q) => !q.over).at;
      const at = (k) => ({ x: a.x + (to.x - a.x) * k, y: a.y + (to.y - a.y) * k, id: 1 }), palm = { x: x.view.w - 12, y: x.view.h - 12, id: 2 };
      await T('touchStart', [at(0)]);
      for (const k of [0.2, 0.4, 0.6]) { await T('touchMove', [at(k)]); await sleep(14); }
      await T('touchStart', [at(0.6), palm]);
      for (const k of [0.8, 1]) { await T('touchMove', [at(k), palm]); await sleep(14); }
      await T('touchEnd', []);
      x = await wait((y) => !y.fly && y.tiles.length === n + 1);
      assert(x.tiles.length === n + 1, '運んでいる途中に、2本目の指が触れても、宝石を置ける');
      await tap(x.undo);
      x = await look();
      assert(x.tiles.length === n && x.past === 0, '「もどす」で、置く前にもどる');
    }

    // うまりかけのかどを、ぴったりにする宝石を選んで置いていく
    const put = async (s, pick) => {
      x = await look();
      const t = (await spots(s)).filter((q) => !q.over).find(pick || (() => true));
      if (!t) return false;
      const n = x.tiles.length;
      await drag(slot(x, s), t.at);
      x = await wait((y) => !y.fly && y.tiles.length === n + 1);
      const id = (v) => v.map(F.key).sort().join(';');
      assert(x.tiles.length === n + 1 && x.tiles.some((q) => id(q.v) === id(t.v)), `${F.NAME[s]}を、ねらった辺にくっつけた`);
      assert(x.pegs.join() === F.full(x.tiles).map((o) => o.key).sort().join(), `金のくいは、ぐるりがうまったかどにだけ立つ（${x.pegs.length}）`);
      return true;
    };
    for (const s of F.TRAY) assert(await put(s), `${F.NAME[s]}を置ける`);
    for (let i = 0; i < 10; i++) {
      x = await look();
      const open = F.corners(x.tiles).filter((o) => o.sum < 360 && o.sum >= 180).sort((a, b) => b.sum - a.sum);
      let done = false;
      for (const o of open) {
        for (const s of F.TRAY) if (!done && F.SHAPES[s].includes(360 - o.sum)) done = await put(s, (t) => t.v.some((p, j) => F.key(p) === o.key && F.SHAPES[s][j] === 360 - o.sum));
        if (done) break;
      }
      if (!done) break;
    }
    assert(x.pegs.length >= 6, `考えて置くと、金のくいがふえる（${x.pegs.length}）`);
    await sleep(900); await shot('b-many');

    // 入らない所: かさなった所を見せて、盆へ帰る
    x = await look();
    const was = same(x), past = x.past;
    let bad = null, bs = null;
    for (const s of [6, 4, 'trap']) if (!bad) { bad = (await spots(s)).find((t) => t.over); bs = s; }
    await drag(slot(x, bs), bad.at);
    x = await wait((y) => y.red, 600);
    assert(x.red && same(x) === was, `入らない所で放すと、${F.NAME[bs]}は置かれず、かさなった所が出る`);
    await sleep(350);
    assert((await look()).texts.includes(say('かさなる')), '「かさなる」');
    await shot('b-over');
    x = await wait((y) => !y.fly);
    assert(same(x) === was && x.past === past, 'かさなった宝石は帰る。「もどす」の手にも数えない');

    // 置いた宝石を盆へ → 片づく → もどす
    const last = await page.evaluate(() => { const b = Euclid.current.debug.build, t = b.state.tiles, v = Euclid.current.debug.view; const u = t.filter((q) => { const p = b.at(q.c); return p.x > v.left + 40 && p.x < v.w - v.right - 40 && p.y > v.top + 20 && p.y < v.h - v.band - v.trayH - 20; }); return b.at(u[u.length - 1].c); });
    await drag(last, slot(x, 4));
    x = await wait((y) => y.tiles.length === JSON.parse(was).length - 1);
    assert(x.tiles.length === JSON.parse(was).length - 1 && x.pegs.join() === F.full(x.tiles).map((o) => o.key).sort().join(), '置いた宝石を盆へ運ぶと片づき、すきまのあいたかどの くいは消える');
    await tap(x.undo);
    x = await look();
    assert(same(x) === was, '「もどす」で、片づけた宝石がもどる');
    await tap(x.slots[0]);
    assert(same(await look()) === was, '盆をタップしただけでは、置かれない');

    await tap((await look()).out);
    x = await wait((y) => y.title);
    assert(x.title, '「おわる」で、題名へもどる');
  };

  try {
    let st = await snap();
    assert(st.title, 'タイトル画面から始まる');
    await shot('title');
    await sleep(500);
    await tap(st.titleButton);

    // ===== 面1: すきまにはまる石はどれ？ =====
    console.log(`[${mode}] 面1`);
    const ANG = { 3: 60, 4: 90, 6: 120, 8: 135, 12: 150 };
    // はまらない石。外れは2とおり: 'over'（かさなって置けない）と 'gap'（置けるが、すきまが残って、うまらない）。どちらがあるかは、問題による
    const bad = (x, side) => x.tray.filter((n) => !x.solutions.some((sol) => sol.includes(n)) && (!side || (x.sum + ANG[n] > 360 ? 'over' : 'gap') === side));
    // はまらない石 n を、すきまへ運ぶ。置けたら、もどす
    const miss = async (n, name) => {
      const x = await snap();
      if (x.sum + ANG[n] > 360) return addOver(n, name);
      const y = await addFit(n, name);
      assert(!y.result, `${name}: はまらない石を置いても、結果は出ない（もどしてやり直せる）`);
      return undoAll(name);
    };
    const questions = (x) => page.evaluate(() => Euclid.current.debug.state.rounds.map(Euclid.tileLevels.roundKey));
    st = await until((s) => !s.title && s.canPlace);
    assert(st.face === 0 && st.faces === 2 && st.rounds === 6 && st.mode === 'pick', '面1は「すきまにはまる石」で、6問。面は2つ');
    const firstSet = await questions();
    console.log('  問題:', firstSet.join('  '));
    let stars = 0;
    for (let i = 0; i < 6; i++) {
      st = await until((s) => s.face === 0 && s.round === i && s.canPlace);
      const name = `面1 ${i + 1}問め [${st.start}]+[${st.tray}]`;
      assert(st.added.length === 0 && st.clean && st.sum < 360, `${name}: すきまが1つあり、石を運べる`);
      // 置き場所どうしが重ならない（円として見る。盆の石は、箱の四角の半分の長さ）
      const spots = st.slots.map((s) => ({ x: s.x, y: s.y, r: s.size / 2 })).concat([st.undo, st.reveal]);
      assert(spots.every((a, k) => a.x - a.r >= 0 && a.x + a.r <= st.view.w && a.y + a.r <= st.view.h && spots.every((b, j) => j <= k || Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r)), `${name}: 盆の石とボタンは、画面の中で、重ならない`);
      assert(st.slots.every((s) => s.size >= 60), `${name}: 盆の石は指で押せる大きさ`);
      assert(st.scale * st.boardR * 2 <= Math.min(st.view.w - st.view.left - st.view.right, st.view.h - st.view.top - st.view.band - st.view.trayH) + 1e-6, `${name}: 石を置く場所は、画面の中におさまる`);
      if (i === 0) {
        // おてほんの手は、盆の石を順にかえる（特定の石を指さない）。行く先は、どの石でも同じ
        st = await until((s) => s.demo, 3000);
        assert(st.demo, '石の運び方を知らないうちは、盆から広場へ運ぶ手が出る');
        const tos = await page.evaluate((t) => t.map((n) => Euclid.current.debug.demoTarget(n)), st.tray);
        assert(tos.every((p) => Math.hypot(p.x - tos[0].x, p.y - tos[0].y) < 1e-6), 'おてほんの行く先は、どの石でもすきまのまんなか');
        await sleep(1900); await shot('f0r0-demo');
        // タップしただけでは置かれない
        await tap(st.slots[0]);
        await sleep(200);
        st = await snap();
        assert(st.added.length === 0 && !st.anim && st.demo, '盆をタップしただけでは、石は置かれない（運び方のおてほんが出る）');
        // 盆の上で放すと、置かれない
        const s0 = st.slots[0];
        await down(s0.x, s0.y); await move(...(st.side ? [s0.x - 10, s0.y + 40] : [s0.x + 40, s0.y - 10])); await sleep(20); await move(...(st.side ? [s0.x + 5, s0.y + 60] : [s0.x + 60, s0.y + 5])); await sleep(20); await up(); await sleep(200);
        st = await snap();
        assert(st.added.length === 0 && !st.anim, '引っぱっても、盆の上で放すと置かれない');
        // 石を持ち上げて、次の場所の上まで運んでも、吸いつかない（放す前に、はまるかどうかを見せない）。盆へもどせば、手に数えない
        for (const n of st.tray) {
          const sl = slotOf(st, n);
          const to = await page.evaluate((n) => Euclid.current.debug.nextSlot(n), n);
          await down(sl.x, sl.y);
          for (let k = 1; k <= 6; k++) { await move(sl.x + (to.x - sl.x) * k / 6, sl.y + (to.y - sl.y) * k / 6); await sleep(14); }
          const mid = await until((x) => x.drag && x.drag.moved, 600);
          assert(mid.drag && mid.drag.moved && !mid.drag.snapped && mid.added.length === 0, `${name}: ${n}角形を次の場所の上まで運んでも、吸いつかない（まだ置かれていない）`);
          if (n === st.tray[0]) await shot('f0r0-hold');
          await move(sl.x, sl.y + 4); await sleep(30); await up(); await sleep(120);
        }
        st = await snap();
        assert(st.added.length === 0 && st.clean && !st.anim, `${name}: 持ち上げて盆へもどしただけでは、手に数えない`);
      }
      await sleep(i ? 700 : 100);
      if (i >= 3) await shot(`f0r${i}-start`);
      // うめ方のうち、石のまい数がいちばん多いもの
      const sol = st.solutions.slice().sort((a, b) => b.length - a.length)[0];
      let want = false;
      if (i === 1) {
        // はまらない石を、どれも運ぶ → あとでうめても星はない
        for (const n of bad(st)) {
          st = await miss(n, name);
          assert(!st.clean, `${name}: かさなり・もどすがあると、星はつかなくなる`);
        }
        st = await fillByHand(name, sol, 'far');
      } else if (i === 3) {
        // 1まい置いてから「こたえ」。mouse は合っている石から続け、touch は はまらない石（すきまが残る石。この問題には、いつもある）を片づけてから始まる
        const n = mode === 'mouse' ? sol[0] : bad(st, 'gap')[0], fits = st.solutions.map((s) => s.slice().sort().join());
        st = await addFit(n, name);
        st = await byReveal(name);
        assert(fits.includes(st.added.slice().sort().join()), `${name}: 「こたえ」でならんだ石は、うめ方の1つ（${st.added}）`);
      } else if (i === 5) {
        // 2しゅるいの石を合わせる問題: 1まいめは合っているが、もどす → 星はない
        assert(new Set(sol).size === 2, `${name}: 2しゅるいの石を合わせないと、うまらない`);
        st = await addFit(sol[0], name);
        st = await undoAll(name);
        assert(!st.clean, `${name}: 合っている石でも、もどすと星はつかなくなる`);
        // 行きどまり: はまらない石を置いて（この問題には、すきまが残る石がいつもある）、置けるだけ置く。すきまは残るのに、どの石もかさなる
        for (let n = bad(st, 'gap')[0]; n; n = st.tray.find((k) => st.sum + ANG[k] < 360)) st = await addFit(n, name);
        assert(st.sum <= 330 && st.tray.every((n) => st.sum + ANG[n] > 360), `${name}: すきまが残り（和 ${st.sum}）、もう、どの石もはまらない`);
        await shot('f0r5-stuck');
        for (const n of st.tray) st = await addOver(n, name);
        assert(!st.result && st.canUndo && st.canReveal, `${name}: 行きどまりでも、終わりにならない（「もどす」と「こたえ」が使える）`);
        st = await undoAll(name);
        st = await fillByHand(name, sol);
      } else {
        // まちがえずにうめる → 星
        st = await fillByHand(name, sol, i === 2 ? 'far' : undefined);
        want = true;
      }
      assert(st.result.closed && st.result.correct === want && st.stars[i] === want, `${name}: うまる。星は${want ? 'つく' : 'つかない'}`);
      if (want) stars++;
      await sleep(500); if (i === 4) await shot(`f0r${i}-result`);
      await next();
    }

    // ===== 面2: もようさがし（好きに並べて、しきつめられるかを確かめる） =====
    console.log(`[${mode}] 面2`);
    const L = require('../js/tile-levels.js');
    st = await until((s) => !s.title && s.face === 1 && s.canPlace);
    assert(st.mode === 'free' && st.tray.join() === '3,4,6,12' && st.start.length === 0 && st.found === 0 && st.total === 10, '面2に進む。くいのまわりは空で、盆に 3・4・6・12 角形');
    assert(st.texts.includes(say('みつけた もよう  0 / 10')) && st.gallery.length === 10, 'ぜんぶで10あること、いま0こ見つけたことが、画面に出ている');
    assert(st.gallery.every((g) => g.x - g.size / 2 >= 0 && (st.side ? g.x + g.size / 2 <= st.view.left && g.y + g.size / 2 <= st.view.h : g.x + g.size / 2 <= st.view.w && g.y + g.size / 2 <= st.view.top) && g.y - g.size / 2 >= 76), `10の枠は、画面の中で、文と広場にかからない（大きさ ${Math.round(st.gallery[0].size)}）`);
    assert(!st.texts.includes('おわる') && st.texts.includes(say('もどす')), '「おわる」ボタンはない');
    // mouse は、しきつめられる10こ全部と、できない4こ、touch は一部（順番を変えた置き方・行きどまり・もう見つけた並べ方）
    const plan = mode === 'mouse'
      ? [[3, 3, 6, 6], [6, 3, 6, 3], [4, 4, 4, 4], [3, 3, 3, 3, 6], [4, 4, 6, 3], [12, 12, 3], [12, 6, 4], [4, 3, 4, 6], [3, 3, 4, 3, 4], [3, 3, 3, 4, 4], [3, 4, 3, 12], [12, 3, 3, 4], [3, 3, 3, 3, 3, 3], [6, 6, 6]]
      : [[6, 6, 3, 3], [3, 3, 6, 6], [12, 4, 6], [4, 3, 3, 4, 3], [4, 3, 4, 3, 3], [4, 4, 4, 4], [4, 4, 4, 4], [12, 3, 4, 3]];
    const seenKeys = new Set();
    const turns3 = new Set();
    for (let i = 0; i < plan.length; i++) {
      const seq = plan[i];
      const yes = L.canFloor(seq);
      const name = `面2 ${seq.join('・')}`;
      st = await until((s) => s.face === 1 && s.canPlace && s.added.length === 0 && !s.result, 4000);
      assert(st.canPlace && st.added.length === 0, `${name}: 空のくいから並べる`);
      turns3.add(st.turn);
      if (i === 0) {
        await sleep(1500); await shot('f1-start');
        // 前の「おわる」の場所をさわっても、何も起きない
        await tap(st.reveal);
        await sleep(150);
        st = await snap();
        assert(!st.title && st.face === 1 && st.canPlace, '右下をさわっても、タイトルへもどらない');
        // 行きどまり（四角2まいと十二角で 330度）: どれもかさなる。もどせば、やり直せる
        if (mode === 'touch') {
          st = await addFit(4, name); st = await addFit(4, name); st = await addFit(12, name);
          assert(st.sum === 330 && !st.result && !st.judging, `${name}: 330度まで置いても、まだ何も起きない`);
          st = await addOver(3, name);
          assert(!st.result && !st.judging, `${name}: 行きどまりでかさなっても、終わりにならない`);
          st = await undoAll(name);
        }
      }
      for (let k = 0; k < seq.length - 1; k++) st = await addFit(seq[k], name, k % 2 ? 'far' : undefined);
      assert(!st.judging && !st.result, `${name}: ぴったりうまるまでは、判定は始まらない`);
      await add(seq[seq.length - 1]);
      st = await until((s) => s.judging, 2500);
      assert(st.judging && !st.result && st.sum === 360 && st.fan && st.added.join() === seq.join() && !st.canPlace, `${name}: ぴったりうまると、判定が始まる（すぐには結果を出さない）`);
      assert(st.flYes === yes && (yes ? st.shown > 100 : st.shown === 0), `${name}: ${yes ? `石が広がる（${st.shown}）` : '石は広がらない'}`);
      const key = L.canon(seq);
      const wasNew = yes && !seenKeys.has(key);
      if (yes) seenKeys.add(key); // できない並べ方は、数に入らない
      if (i < 4) { await sleep(yes ? 1700 : 600); await shot(`f1r${i}-mid`); }
      st = await until((s) => s.result, 9000);
      if (yes) {
        const bare = await bareEdge();
        assert(bare === 0, `${name}: もようが、床のはしまで届いている（届いていない点 ${bare}）`);
      }
      const count = `みつけた もよう  ${seenKeys.size} / 10`;
      st = await until((s) => s.texts.includes(say(count)), 600);
      assert(st.result.closed === yes && (!yes || st.isNew === wasNew) && st.found === seenKeys.size && st.texts.includes(say(count)), `${name}: ${!yes ? 'できない並べ方は数に入らない' : wasNew ? '新しいもよう' : 'もう見つけたもよう'}。「${count}」`);
      if (!yes || (wasNew && seenKeys.size < 10)) {
        const want = yes ? 'しきつめられた！ どの かども おなじ ならべかた' : 'この ならべかたの ままでは しきつめられない';
        assert(st.texts.includes(say(want)), `${name}: 「${want}」`);
      }
      if (yes && !wasNew) {
        const bag = L.keyOf(seq);
        const more = L.freeWays([3, 4, 6, 12]).some((w) => w.floor && !seenKeys.has(w.key) && L.keyOf(w.seq) === bag);
        assert(st.other === more, `${name}: 同じ石で順番だけちがう並べ方が${more ? 'まだあるので、声をかける' : 'ないので、声をかけない'}`);
      }
      await sleep(450); if (i < 4 || i === plan.length - 1) await shot(`f1r${i}-result`);
      const clear = await page.evaluate(() => Euclid.lastClear);
      assert(clear === (seenKeys.size === 10 ? 'tile' : null), `${name}: ${seenKeys.size === 10 ? '10こ そろったので、攻略になる' : '10こ そろうまでは、攻略にならない'}`);
      if (i < plan.length - 1) await next();
    }
    assert(turns3.size >= 3, `面2: 石の向きは並べるたびにちがう（${[...turns3].join(',')}）`);
    if (mode === 'mouse') {
      assert(st.found === 10 && st.all && st.texts.includes(say('ぜんぶ みつけた！')), '10こ見つけると「ぜんぶ みつけた！」');
      await tap((await clearScreen('')).play);
      await sleep(650); await shot('b-melt');
      await floorPlay();
      assert((await page.evaluate(() => Euclid.lastClear)) === 'tile', '攻略は、10こめで決まったまま');
      st = await until((s) => s.title);
      assert(st.title && st.faceStars.join() === String(stars), `10こそろえて、床を作るとタイトルへ。面1の星 ${st.faceStars}`);
      await sleep(700); await shot('end');
      // もう一度遊ぶと、面1の問題が変わっている
      await tap(st.titleButton);
      st = await until((s) => !s.title && s.canPlace);
      const second = await questions();
      console.log('  問題:', second.join('  '));
      assert(second.every((k) => !firstSet.includes(k)), 'もう一度遊ぶと、面1の問題は6問ともちがう');
    } else {
      await next();
      st = await until((s) => s.canPlace && s.added.length === 0);
      assert(!st.title && st.found === seenKeys.size, 'ぜんぶ見つけるまで、続けて並べられる。見つけた数は残る');
      const open = async (face) => {
        await page.goto(URL + '&face=' + face);
        await sleep(700);
        await page.evaluate(() => { window.__cancels = 0; document.getElementById('stage').addEventListener('pointercancel', () => window.__cancels++);
        const P = CanvasRenderingContext2D.prototype, fill = P.fillText; let cur = [];
        P.fillText = function (t) { cur.push(t); return fill.apply(this, arguments); };
        const loop = () => { if (cur.length) { window.__texts = cur; cur = []; } requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
        await tap((await snap()).titleButton);
      };
      // 9こ見つけたところから、10こめを見つけて「おわる」（つづきを遊ばずに終われる）
      await open(2);
      await until((s) => s.canPlace);
      await page.evaluate(() => { const d = Euclid.current.debug; d.ways.forEach((w) => { if (w.key !== '6.6.6') d.state.found[w.key] = true; }); });
      for (const n of [6, 6, 6]) { await add(n); await settle(); }
      await tap((await clearScreen('')).out);
      st = await until((s) => s.title);
      assert(st.title, '「おわる」で、つづきを遊ばずに題名へもどる');
      // 「ゆかを つくろう」を、直接開いて遊ぶ
      await open(3);
      await floorPlay();
    }
    const cancels = (await snap()).cancels;
    assert(cancels === 0, `pointercancel は起きていない（${cancels}）`);
    const errs = logs.filter((l) => /^error|PAGEERROR/.test(l));
    assert(errs.length === 0, `コンソールにエラーなし${errs.length ? ': ' + errs.join(' / ') : ''}`);
    console.log(`[${mode}] done`);
  } catch (e) {
    console.error(e.message);
    console.error(logs.join('\n'));
    process.exitCode = 1;
    await shot('fail');
  }
});
