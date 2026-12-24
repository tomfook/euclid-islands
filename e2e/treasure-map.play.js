// 「宝の地図」の通しプレイ（ヘッドレス Chrome で、index.html?game=treasure を file:// のまま開いて遊ぶ）。
//
// 使い方:
//   node e2e/treasure-map.play.js <mouse|touch> [seed] [face]
//   npm run test:e2e            （マウスとタッチで、面1から面3まで通し、題名に戻ってから、面1をもう1回）
//   3つめの引数に 2 か 3 を付けると、?face= でその面から始める（3 は、面3だけを遊んで終わる）
//
// 環境変数:
//   CHROME_PATH  Chrome の実行ファイル（既定: /usr/bin/google-chrome）
//   E2E_SHOTS    スクリーンショットを保存するディレクトリ（指定したときだけ撮る。撮ったら開いて見ること）
//
// 1回の実行に数分かかる（足あとの演出を待つため）。
// ゲームの状態は、ゲームが出している動作確認用の窓（Euclid.current.debug）から読む。
'use strict';
const path = require('path');
const fs = require('fs');
const run = require('./run.js');

const mode = process.argv[2];
if (mode !== 'mouse' && mode !== 'touch') {
  console.error('usage: node e2e/treasure-map.play.js <mouse|touch> [seed]');
  process.exit(2);
}
const seed = process.argv[3] || (mode === 'mouse' ? 7 : 11);
const from = Number(process.argv[4] || 1);
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?game=treasure&seed=' + seed + (from > 1 ? '&face=' + from : '');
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
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `${mode}-${name}.png`) }); };

  const snap = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state;
    const P = (p) => d.toScreen(p);
    const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const placed = s.landmarks;
    return {
      face: s.face, kind: s.kind, found: s.found.map((f) => P(f.pos)), foundErr: s.found.map((f) => s.landmarks.map((m) => Math.abs(D(m.pos, f.pos) - m.steps))), goals: s.goals.map(P), goalsLand: s.goals.every(d.onLand),
      star: d.starNow(), task: Euclid.treasureLevels.taskText(s.kind, s.landmarks, s.found.length).join(' '), again: !!s.foundWiggle,
      level: s.levelIndex, title: s.title, titleButton: d.titleButton(), scale: d.view.scale, w: d.view.w, h: d.view.h, bar: d.view.bar, icon: d.view.icon, cx: d.view.cx, cy: d.view.cy,
      marks: s.landmarks.map((m) => ({
        id: m.id, at: m.pos ? P(m.pos) : null, steps: m.steps, radius: m.radius, done: d.isDone(m), land: m.pos ? d.onLand(m.pos) : null,
      })),
      treasure: s.treasure ? P(s.treasure) : null, decoys: s.decoys.map((dc) => ({ pair: dc.pair, other: dc.other, at: P(dc.pos), land: d.onLand(dc.pos) })), land: s.treasure ? d.onLand(s.treasure) : null,
      cands: d.candidates().map((c) => {
        const gaps = placed.map((m) => Math.abs(D(m.pos, c.pos) - m.steps));
        return { at: P(c.pos), glow: c.glow, treasure: s.goals.some((g) => D(c.pos, g) < 1e-6), fits: gaps.filter((g) => g < 0.02).length, minMiss: Math.min.apply(null, gaps.filter((g) => g >= 0.02).concat([99])) };
      }),
      spots: s.spots.map((sp) => ({ crab: sp.crab, ringErr: s.landmarks.map((m) => Math.abs(D(m.pos, sp.pos) - m.steps)) })),
      dots: s.dots.map((dt) => ({ id: dt.mark.id, err: Math.abs(D(dt.mark.pos, dt.pos) - dt.mark.steps) })),
      guesses: s.guesses, unlocks: s.unlocks, tokens: s.tokens, ringCount: d.ringCount(), can: s.landmarks.map((m) => d.canDraw(m)), stars: d.run.faces(), got: [0, 1, 2].map((i) => d.run.got(1, i)), won: s.wonAt >= 0, allDone: s.landmarks.every(d.isDone), next: d.nextButton(),
      drag: s.drag ? (s.drag.active ? 'active' : 'pressed') : null, demo: s.demo ? s.demo.kind + (s.demo.mark ? ':' + s.demo.mark.id : '') : null,
      wiggle: s.wiggle ? s.wiggle.mark.id : null, focus: d.focusMark() ? d.focusMark().id : null,
      check: s.check ? { win: s.check.win, hit: s.check.hit, slow: s.check.slow, ok: s.check.results.map((r) => r.ok) } : null,
      cancels: window.__cancels,
    };
  });
  // 島の上の、どの手がかりにも合わない場所（予想に使う）
  const guessPoints = (n) => page.evaluate((n) => {
    const d = Euclid.current.debug, s = d.state, out = [];
    const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    for (let k = 0; k < 600 && out.length < n; k++) {
      const a = k * 2.399963, r = (0.2 + 0.65 * ((k * 0.618) % 1)) * s.islandRadius;
      const p = { x: s.center.x + Math.cos(a) * r, y: s.center.y + Math.sin(a) * r };
      if (!d.onLand(p)) continue;
      if (s.landmarks.some((m) => D(m.pos, p) < 1.2 || Math.abs(D(m.pos, p) - m.steps) < 0.3)) continue;
      if (out.some((q) => D(q, p) < 1)) continue;
      out.push(p);
    }
    return out.map((p) => d.toScreen(p));
  }, n);
  // 1つ目の目印の輪から0.1歩だけ外れた場所（その輪にだけ寄せられるはず）
  const nearRingPoint = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state, m = s.landmarks[0];
    const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    for (let k = 0; k < 360; k++) {
      const a = k * Math.PI / 180, r = m.steps + 0.1;
      const p = { x: m.pos.x + Math.cos(a) * r, y: m.pos.y + Math.sin(a) * r };
      if (!d.onLand(p)) continue;
      if (s.landmarks.some((o) => D(o.pos, p) < 1.2 || (o !== m && Math.abs(D(o.pos, p) - o.steps) < 0.4))) continue;
      return d.toScreen(p);
    }
    return null;
  });
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  let finger = null;
  const down = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(x, y); await page.mouse.down(); } };
  const move = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(x, y); };
  const up = async () => { if (mode === 'touch') { await T('touchEnd', [finger]); finger = null; } else await page.mouse.up(); };
  const tap = async (p) => { await down(p.x, p.y); await sleep(40); await up(); await sleep(60); };
  const toward = (from, st, len) => {
    let dx = st.cx - from.x, dy = st.cy - from.y; let l = Math.hypot(dx, dy);
    if (l < 20) { dx = 1; dy = 0; l = 1; }
    return { x: from.x + dx / l * len, y: from.y + dy / l * len };
  };
  const pull = async (from, steps, st, hold) => {
    const L = (steps + 0.12) * st.scale;
    await down(from.x + 3, from.y - 4);
    for (let i = 1; i <= 12; i++) { const p = toward(from, st, L * i / 12); await move(p.x, p.y); await sleep(12); }
    if (hold) await hold();
    await up(); await sleep(80);
  };
  const mark = (st, id) => st.marks.find((m) => m.id === id);
  const ORDER = [[0, 1, 2], [0, 2, 1], [1, 2, 0]]; // 面ごとに、輪を引く順を変える

  // ===== 面1（貝がらの地図と、宝が2つの地図） =====
  const until = async (pred, what, ms = 9000) => {
    const end = Date.now() + ms;
    let st = await snap();
    while (!pred(st) && Date.now() < end) { await sleep(40); st = await snap(); }
    assert(pred(st), what);
    return st;
  };
  // 1つめの目印から、向き a（島のまんなかの向きから数える）へ steps 歩の場所
  const spot = (a, steps) => page.evaluate((a, steps) => {
    const d = Euclid.current.debug, s = d.state, m = s.landmarks[0].pos;
    const a0 = Math.atan2(s.center.y - m.y, s.center.x - m.x) + a;
    return d.toScreen({ x: m.x + Math.cos(a0) * steps, y: m.y + Math.sin(a0) * steps });
  }, a, steps);
  const idle = () => until((s) => !s.check, '確かめが終わる');

  // misses: はずれの回数、star: 星がもらえるはずか
  const shellMap = async (misses, star) => {
    console.log(`[${mode}] face 1, map 1 (shell)`);
    let st = await snap();
    assert(!st.title && st.face === 1 && st.kind === 'shell' && st.marks.length === 1 && st.marks[0].steps === 3, '面1の地図1は、目印がヤシの木だけ。3歩');
    await pull(st.marks[0].at, 3, st);
    st = await snap();
    assert(st.marks[0].radius === 0 && !st.check, 'この地図では、輪は引けない');
    await until((s) => s.demo === 'tap', '何もしないと「島をタップ」のおてほんが出る');
    await sleep(900); await shot('a1-shell-demo');
    for (let i = 0; i < misses; i++) {
      await tap(await spot(0.3 + i * 1.1, i % 2 ? 1.7 : 2.2));
      if (i === 0) { await sleep(1300); await shot('a2-shell-miss'); }
      st = await idle();
      assert(st.guesses === i + 1 && st.found.length === 0 && st.dots.every((d) => d.err < 1e-9), '3歩でない所には無い。足あとの終わりは、ちょうど3歩');
    }
    for (let i = 0; i < 5; i++) {
      // 0.35歩までのずれは、ちょうど3歩の所に寄せる
      await tap(await spot(0.3 + i * 1.2, 3 + [0, 0.35, -0.35, 0.2, -0.2][i]));
      st = await until((s) => s.found.length === i + 1, `貝がら ${i + 1} こめ`);
      assert(st.foundErr.every((e) => e[0] < 1e-9), '貝がらは、木からちょうど3歩');
      if (i === 1) {
        await sleep(300);
        await tap(st.found[0]);
        st = await snap();
        assert(st.again && !st.check && st.guesses === misses && st.found.length === 2, '見つけた貝がらをタップすると、ゆれるだけ（はずれに数えない）');
      }
    }
    assert(st.won && st.stars[0] === (star ? 1 : 0) && st.guesses === misses, `はずれ ${misses} 回の星`);
    await sleep(1200); await shot('a3-shell-sweep');
    await tap(st.next);
    assert((await snap()).kind === 'shell', '輪が出終わるまでは、つぎへ進まない');
    await sleep(2700); await shot('a4-shell-end');
    await tap(st.next); await sleep(200);
  };

  // rings: 輪を2本とも引いてからさがすか
  const pairMap = async (rings) => {
    console.log(`[${mode}] face 1, map 2 (pair)${rings ? ' 輪あり' : ''}`);
    let st = await snap();
    assert(st.face === 1 && st.kind === 'pair' && st.marks.length === 2 && st.goals.length === 2 && st.goalsLand, '面1の地図2は、目印2つ。宝は2つとも陸の上');
    assert(st.marks.map((m) => m.steps).sort().join() === '2,3' && st.tokens === 0, '2歩と3歩。輪の道具は、まだ無い');
    await sleep(1600); await shot(`b1-pair-start${rings ? '-rings' : ''}`);
    if (rings) {
      await guessTimesPair(5);
      st = await snap();
      assert(st.tokens === 2 && st.can.every(Boolean), 'はずれ3回と5回で、輪の道具が2つ');
      for (const m of st.marks) await pull(m.at, m.steps, st);
      st = await snap();
      assert(st.ringCount === 2 && st.cands.length === 2 && st.cands.every((c) => c.treasure), '輪を2本引くと×が2つ。どちらも宝');
      await shot('b2-pair-two-rings');
    }
    await tap(rings ? st.goals[0] : { x: st.goals[0].x + st.scale * 0.35, y: st.goals[0].y });
    st = await snap();
    assert(st.check && st.check.hit && !st.check.win && st.check.ok.join() === 'true,true', '1つめの宝は、両方の手がかりに合う（0.35歩のずれは寄せる）');
    st = await until((s) => s.found.length === 1, '1つめの宝');
    assert(!st.won && /もう 1つ/.test(st.task), '問題文が「もう 1つ あるよ」に変わる。まだ終わらない');
    assert(st.cands.length === (rings ? 1 : 0), '見つけた宝の×は消える');
    await sleep(900); await shot(`b3-pair-first${rings ? '-rings' : ''}`);
    await tap(st.goals[0]); await sleep(100);
    st = await snap();
    assert(st.again && !st.check && st.found.length === 1, '見つけた宝をもう一度タップしても、2つめには数えない');
    await tap(st.goals[1]);
    st = await until((s) => s.won, '2つめの宝で終わり');
    assert(st.star === !rings, '輪を引かずに見つけると、星');
    await sleep(2300); await shot(`b4-pair-end${rings ? '-rings' : ''}`);
    await tap(st.next); await sleep(200);
  };
  // 地図2で、どの手がかりにも合わない場所を n 回たしかめる（2つの目印を結ぶ線の外がわと、間）
  const guessTimesPair = async (n) => {
    const pts = await page.evaluate((n) => {
      const d = Euclid.current.debug, s = d.state, out = [];
      const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      for (let k = 0; k < 2000 && out.length < n; k++) {
        const a = k * 2.399963, r = ((k * 0.618) % 1) * s.islandRadius;
        const p = { x: s.center.x + Math.cos(a) * r, y: s.center.y + Math.sin(a) * r };
        if (!d.onLand(p) || s.goals.some((g) => D(g, p) < 0.9) || s.landmarks.some((m) => D(m.pos, p) < 1.1) || out.some((q) => D(q, p) < 0.6)) continue;
        out.push(p);
      }
      return out.map(d.toScreen);
    }, n);
    for (let i = 0; i < n; i++) {
      await tap(pts[i]);
      const st = await until((s) => !s.check && s.guesses === i + 1, `はずれ ${i + 1} 回`);
      assert(st.found.length === 0, '宝には当たらない');
    }
    await sleep(500);
  };

  const near = (a, b) => a && b && Math.hypot(a.x - b.x, a.y - b.y) < 3;

  // ===== 面3（海ぞくと きょうそう） =====
  const digSnap = () => page.evaluate(() => {
    const d = Euclid.current.debug.dig();
    if (!d) return null;
    const s = d.state, L = Euclid.treasureDigLevels;
    const on = (p) => { const q = d.toScreen(p); return q.x > 5 && q.x < d.view.w - 5 && q.y > 5 && q.y < d.view.h - 5; };
    return {
      trying: s.trying, refused: s.refusedAt !== null, holeRefused: s.holeRefusedAt !== null, spot: s.spot ? d.toScreen(s.spot) : null, holes: s.digs.map((g) => d.toScreen(g.p)), phase: s.phase, turn: s.turn, mine: d.myTurn(), score: s.score.slice(), winner: s.winner, words: d.words().join(' '),
      n: s.digs.length, ringErr: s.digs.map((g) => Math.abs(Math.hypot(g.p.x - s.treasure.x, g.p.y - s.treasure.y) - g.r)),
      full: s.digs.every((g) => d.ringRadius(g) === g.r), demo: !!s.demo, aim: !!s.aim,
      again: d.again(), cleared: d.cleared(), ready: d.buttonReady(), next: d.nextButton(), treasureOn: on(s.treasure), treasure: d.toScreen(s.treasure),
      left: L.spotsLeft(s.digs, s.land).map(d.toScreen), seats: [0, 1].map((i) => d.seat(i)), center: { x: d.view.cx, y: d.view.cy }, scale: d.view.scale, w: d.view.w, h: d.view.h,
    };
  });
  const untilDig = async (pred, what, ms = 9000) => {
    const end = Date.now() + ms;
    let st = await digSnap();
    while (!(st && pred(st)) && Date.now() < end) { await sleep(40); st = await digSnap(); }
    assert(st && pred(st), what);
    return st;
  };
  // 子どもが次に掘る場所。kind: 'hit'（宝）/ 'miss'（宝から2歩以上はなれた、輪の上か陸）
  const digSpot = (kind) => page.evaluate((kind) => {
    const d = Euclid.current.debug.dig(), s = d.state, L = Euclid.treasureDigLevels;
    if (kind === 'hit') return d.toScreen(s.treasure);
    for (let k = 0; k < 4000; k++) {
      const p = (s.digs.length && k < 400 && L.onRing(s.digs[s.digs.length - 1], s.digs, s.land, Math.random)) || L.randomSpot(s.land, Math.random);
      if (s.trying && L.tryRefusal(s.digs, s.treasure, p)) continue;
      if (Math.hypot(p.x - s.treasure.x, p.y - s.treasure.y) > 2 && s.digs.every((g) => Math.hypot(p.x - g.p.x, p.y - g.p.y) > 1)) return d.toScreen(p);
    }
    return null;
  }, kind);
  const quiet = (st) => st.mine || st.phase === 'found';
  const digOnce = async (kind) => { await tap(await digSpot(kind)); };
  const pressNext = async () => { const st = await untilDig((s) => s.ready, 'つぎへのボタンが出る'); await tap(st.next); await sleep(120); };

  // 2本の指。list: [種類, 場所, 指の番号] の順に送る（本物の指1本の操作に、手のひらを足す確かめ）
  const fingers = async (list) => {
    for (const [type, p, id] of list) {
      await page.evaluate((type, p, id) => {
        const c = document.querySelector('canvas'), r = c.getBoundingClientRect();
        c.dispatchEvent(new PointerEvent(type, { pointerId: id, isPrimary: id === 71, pointerType: 'touch', clientX: p.x + r.left, clientY: p.y + r.top, bubbles: true, cancelable: true }));
      }, type, p, id);
      await sleep(60);
    }
  };

  // はじめの、宝が見える島（2回ためす）
  const tryIsland = async () => {
    let st = await digSnap();
    assert(st && st.trying && st.n === 0 && st.turn === 0 && st.treasureOn, '面3は、宝箱が見えている島から始まる');
    await sleep(700); await shot('c0-try-start');
    st = await untilDig((s) => s.demo, '何もしないと「島をたたく」おてほんが出る');
    await sleep(900); await shot('c0-try-demo');
    await tap(st.treasure);
    st = await digSnap();
    assert(st.mine && st.n === 0 && st.refused, '見えている宝箱をたたいても、掘らない（宝箱がゆれる）');
    // 海の上をタップしても、海の上ではなしても、掘らない
    const sea = { x: 12, y: st.h - 70 };
    await tap(sea);
    st = await digSnap();
    assert(st.mine && st.n === 0, '海をタップしても、掘らない');
    const aim = await digSpot('miss');
    await down(aim.x, aim.y); await sleep(60);
    assert((await digSnap()).aim, 'おさえているあいだ、ねらっている');
    await move(sea.x, sea.y); await sleep(60); await up(); await sleep(60);
    st = await digSnap();
    assert(st.mine && st.n === 0 && !st.aim, '海の上ではなすと、掘るのをやめられる');
    for (let n = 1; n <= 2; n++) {
      await untilDig((s) => s.mine, `ためし ${n}回めの番（海ぞくは掘らない）`);
      if (n === 1) {
        // 手のひらを先に置いていても、あとの指をはなした所を掘る
        const palm = await digSpot('miss');
        let spot = palm;
        while (Math.hypot(spot.x - palm.x, spot.y - palm.y) < 40) spot = await digSpot('miss');
        await fingers([['pointerdown', palm, 71], ['pointerdown', spot, 72], ['pointerup', spot, 72], ['pointerup', palm, 71]]);
        assert(near((await digSnap()).spot, spot), '手のひらを置いたままでも、指をはなした所を掘る');
      } else {
        await tap((await digSnap()).holes[0]);
        st = await digSnap();
        assert(st.mine && st.n === 1 && st.holeRefused, '前と同じ所は、掘らない（前の穴がゆれる）');
        await digOnce('miss');
      }
      st = await untilDig((s) => s.n === n && s.words.includes('とまった'), '輪が宝箱の所で止まる');
      assert(st.trying && st.ringErr.every((e) => e < 1e-9), '輪は、宝までの遠さちょうど');
      await sleep(500); await shot(`c0-try-ring${n}`);
    }
    const seen = st.treasure;
    await untilDig((s) => s.phase === 'hide', '2回ためすと、宝箱が砂にもぐる');
    await sleep(1200); await shot('c0-try-hide');
    st = await untilDig((s) => !s.trying, 'べつの島で、本番が始まる');
    assert(st.n === 0 && !near(st.treasure, seen), '宝は、見えていたのとはべつの場所');
  };

  // 海ぞくときょうそう。plan: 島ごとに 'win' / 'lose'
  const raceMatch = async (plan, name) => {
    let st = await digSnap();
    assert(st.score.join() === '0,0', '0対0から始まる');
    for (let i = 0; i < plan.length; i++) {
      let pirate = 0;
      for (;;) {
        st = await untilDig(quiet, '自分の番か、どちらかが見つけたところ', 15000);
        if (st.phase === 'found') break;
        const before = st.n;
        if (i % 2 === 0 && before === 0) assert(st.turn === 0, '1つめの島は、子どもが先に掘る');
        if (i === 1 && before === 1) pirate = 1;
        if (before >= 2) assert(st.ringErr.every((e) => e < 1e-9), '海ぞくの輪も、宝までの遠さちょうど');
        if (before === 2 && i === 0) await shot(`c1-race-two-rings-${name}`);
        await digOnce(plan[i] === 'win' ? 'hit' : 'miss');
        st = await untilDig((s) => s.phase === 'found' || s.n > before, '掘る');
        if (st.phase !== 'found') assert(!st.words.includes('とおさ'), 'ことばに、輪が止まるわけを書かない');
      }
      if (i === 1 && pirate) console.log('  ok 2つめの島は、海ぞくが先に掘った');
      await untilDig((s) => s.ready, 'ボタンが出る');
      st = await digSnap();
      console.log(`    島 ${i + 1}: ${st.winner === 0 ? '子ども' : '海ぞく'}（${st.score.join(' 対 ')}）`);
      await shot(`c2-race-${name}-${i + 1}`);
      if (Math.max(...st.score) >= 2) return st;
      await pressNext();
    }
    return digSnap();
  };
  const cleared = () => page.evaluate(() => Euclid.lastClear);
  const raceFace = async () => {
    console.log(`[${mode}] face 3 (race)`);
    await tryIsland();
    let st = await digSnap();
    assert(st.turn === 0, '本番は、子どもが先');
    await sleep(900); await shot('c0-race-start');
    // 動かしてねらっている間は、手のひらが触れてはなれても、掘らない
    await untilDig((s) => s.mine, '子どもの番');
    const a = await digSpot('miss'), b = await digSpot('miss'), sea = { x: 12, y: st.h - 70 };
    await fingers([['pointerdown', a, 71], ['pointermove', { x: a.x + 14, y: a.y }, 71], ['pointerdown', b, 72], ['pointerup', b, 72]]);
    st = await digSnap();
    assert(st.mine && st.aim && st.n === 0, 'ねらっている間に手のひらが触れても、掘らずに、ねらいつづける');
    await fingers([['pointermove', sea, 71], ['pointerup', sea, 71]]);
    st = await digSnap();
    assert(st.mine && !st.aim && st.n === 0, '海の上ではなすと、やめられる');
    st = await raceMatch(['lose', 'lose', 'lose'], 'lose');
    assert(st.score[1] === 2 && st.again && !st.cleared, '海ぞくが2つ取ると、負け。もう1回');
    await pressNext();
    st = await digSnap();
    assert(!st.trying, '負けてやり直すときは、宝が見える島は出ない');
    assert(await cleared() === null, '負けても、攻略にはならない');
    st = await raceMatch(['win', 'win', 'win'], 'win');
    assert(st.score[0] === 2 && st.cleared && !st.again, '子どもが2つ取ると、勝ち');
    assert(await cleared() === 'treasure', '勝った瞬間に、攻略になる');
    await pressNext();
    assert((await digSnap()) === null, '勝つと、面3が終わる');
  };

  // ここかな？を n 回たしかめる（どの手がかりにも合わない場所）
  const guessTimes = async (pts, n, shotName) => {
    for (let g = 0; g < n; g++) {
      await tap(pts[g]);
      let st = await snap();
      assert(st.check && !st.check.win && !st.check.slow && st.check.ok.length === 3 && st.check.ok.every((o) => !o), `予想: 3つの足あとが歩く（合わない場所）`);
      if (g === 0 && shotName) { await sleep(1500); await shot(shotName); }
      await sleep(3200);
      st = await snap();
      assert(!st.check, '確かめが終わる');
    }
  };
  const failUntil = async (target) => {
    let st = await snap();
    const pts = await guessPoints(target - st.guesses + st.spots.length + 2);
    // すでに確かめた場所は避ける（同じ場所は×の候補から外れるだけで、はずれには数える）
    await guessTimes(pts.slice(st.spots.length), target - st.guesses, null);
    st = await snap();
    assert(st.guesses === target, `はずれ ${target} 回`);
    await sleep(500);
    return snap();
  };

  let st = await snap();
  assert(st.title && st.stars.every((n) => n === null), 'はじめにタイトル画面が出る');
  await sleep(900); await shot('0-title');
  await tap(st.titleButton); await sleep(150);
  const finish = () => {
    console.log('console:', logs.length ? logs : 'clean');
    if (logs.some((l) => /error/i.test(l))) process.exitCode = 1;
  };
  if (from === 1) {
    await shellMap(1, true);
    await pairMap(false);
  }

  if (from === 3) {
    await raceFace();
    st = await snap();
    assert(st.title && st.stars.join() === ',,0', '面3のあとはタイトルへ戻る。1回負けたので、星はない');
    finish();
    return;
  }

  // ===== 面2: 地図の手がかりでさがす（3まい）。1まいめは、輪を3本とも使う（星なし） =====
  console.log(`[${mode}] face 2, map 1`);
  st = await snap();
  assert(!st.title, 'ボタンをタップすると始まる');
  assert(st.face === 2 && st.level === 0 && st.marks.length === 3, 'level 1');
  assert(st.marks.every((m) => m.land && m.at.x > 20 && m.at.x < st.w - 20 && m.at.y > st.bar + 20 && m.at.y < st.h - 20), '目印は3つとも最初から島にある');
  const sea = await page.evaluate(() => {
    const d = Euclid.current.debug, v = d.view, b = v.boat;
    if (!b) return { none: true, wide: v.bar === 0 };
    const top = b.y - b.u * 2, left = b.x - b.u * 1.8, right = b.x + b.u * 1.8;
    return { wide: v.bar === 0, land: [left, b.x, right].some((x) => [top, b.y].some((y) => d.onLand(d.toWorld({ x, y })))), hud: top < v.hud.y + v.hud.r, out: left < 0 || b.y + b.u > v.h - 32 };
  });
  assert(sea.wide ? !sea.none && !sea.land && !sea.hud && !sea.out : sea.none, '子どもの船は、横長の画面にだけ出て、島にも、星と輪の道具にもかからない');
  assert(st.land && st.decoys.every((d) => d.land), '宝と、2つの手がかりに合う場所3つは、すべて陸の上');
  assert(st.tokens === 0 && st.ringCount === 0 && !st.can.some(Boolean) && st.focus === null, 'はじめは輪の道具が1つもない');
  let [p, r, f] = st.marks;
  await sleep(1100); await shot('1-map-writing');
  await sleep(2300);
  st = await snap();
  assert(st.demo === 'tap', '地図を見せ終えると「島をタップ」のおてほんが出る（引くおてほんは出ない）');
  await shot('2-tap-demo');
  await pull(p.at, p.steps, st);
  st = await snap();
  assert(st.marks[0].radius === 0 && !st.drag && !st.check, '道具がないうちは、目印から引いても輪はできない');
  await tap(p.at);
  st = await snap();
  assert(st.wiggle === p.id && !st.check && st.guesses === 0, '目印をタップしても確かめにはならない（目印がゆれるだけ）');
  {
    const pts = await guessPoints(4);
    await guessTimes(pts, 1, '3-guess-walk');
    // 確かめの途中で次をタップすると、前のぶんはすぐ片づく
    await tap(pts[1]); await sleep(120);
    const before = (await snap()).guesses;
    await tap(pts[2]);
    st = await snap();
    assert(st.guesses === before + 1 && st.check, '確かめの途中で次をタップできる');
    await sleep(3200);
  }
  st = await snap();
  assert(st.guesses === 3 && st.dots.length >= 7 && st.dots.every((d) => d.err < 1e-9), `しるし ${st.dots.length} 個は、どれも目印からちょうど手がかりの歩数`);
  await sleep(500);
  st = await snap();
  assert(st.tokens === 1 && st.can.every(Boolean) && st.focus === p.id, 'はずれ3回で、輪の道具が1つ使えるようになる（どの目印に使ってもよい）');
  await shot('4-first-tool');
  await sleep(2600);
  st = await snap();
  assert(st.demo === 'pull:' + p.id, '輪の引き方を知らないうちは、すぐにおてほんが出る');
  await shot('5-pull-demo-through-dots');
  await tap(r.at);
  st = await snap();
  assert(st.demo === 'pull:' + r.id && st.marks[1].radius === 0, '目印をタップすると、そこから引き方のおてほんが始まる（輪は変わらない）');
  await pull(p.at, p.steps + 1, st);
  st = await snap();
  assert(st.marks[0].radius === p.steps + 1 && !st.marks[0].done && st.ringCount === 1, '歩数は整数にそろう（まちがい+1は手がかりに合わない）');
  assert(st.can.join() === 'true,false,false', '道具を使いきると、ほかの目印からは引けない（引いた目印は引き直せる）');
  await pull(p.at, p.steps - 1, st);
  st = await snap();
  assert(p.steps > 1 && st.marks[0].radius === p.steps - 1 && !st.marks[0].done && st.ringCount === 1, 'まちがい−1（手がかりより短い輪）も、手がかりに合わない');
  await pull(r.at, r.steps, st);
  st = await snap();
  assert(st.marks[1].radius === 0 && st.ringCount === 1, '道具がないと2本目は引けない');
  await pull(p.at, p.steps, st, async () => { if (mode === 'mouse') await shot('6-ring-on-dots'); });
  st = await snap();
  assert(st.marks[0].done && st.ringCount === 1 && st.cands.length === 0, '引き直しは道具を使わない。輪が1本のうちは×が出ない');
  await tap(p.at); await tap({ x: p.at.x, y: p.at.y - st.icon * 0.55 });
  st = await snap();
  assert(st.marks[0].radius === p.steps, 'そろった目印をタップしても輪が変わらない');

  if (mode === 'touch') {
    const along = (k) => toward(p.at, st, k);
    const c0 = st.cancels;
    await T('touchStart', [{ ...p.at, id: 1 }]);
    for (let i = 1; i <= 6; i++) { await T('touchMove', [{ ...along(i * 0.4 * st.scale), id: 1 }]); await sleep(12); }
    assert((await snap()).drag === 'active', 'ドラッグ中');
    await T('touchCancel', []);
    await sleep(80); st = await snap();
    assert(st.cancels > c0 && !st.drag && st.marks[0].radius === p.steps, 'pointercancel でドラッグが終わり、前の輪は残る');
    const rest = { x: 30, y: st.h - 120, id: 1 };
    await T('touchStart', [rest]); await sleep(30);
    await T('touchStart', [rest, { ...p.at, id: 2 }]);
    for (let i = 1; i <= 8; i++) { await T('touchMove', [rest, { ...along((p.steps + 2.1) * st.scale * i / 8), id: 2 }]); await sleep(12); }
    await T('touchEnd', [{ ...along((p.steps + 2.1) * st.scale), id: 2 }]);
    await sleep(60); st = await snap();
    assert(st.marks[0].radius === p.steps + 2, '置きっぱなしの指があっても、別の指で輪を引ける');
    await T('touchEnd', [rest]);
    await pull(p.at, p.steps, st);
    st = await snap();
    assert(st.marks[0].done && !st.drag, '元の歩数に戻せる');
  }

  st = await failUntil(5);
  assert(st.tokens === 2 && st.can.every(Boolean), 'はずれ5回で、輪の道具が2つめ');
  await sleep(1500);
  st = await snap();
  assert(st.demo === null, '輪の引き方をもう知っているので、おてほんで急かさない');
  await pull(r.at, r.steps, st);
  st = await snap();
  let dc = st.decoys.find((d) => d.other === f.id);
  assert(st.ringCount === 2 && st.cands.length === 2 && st.cands.some((c) => c.treasure), '木と岩の輪で×が2つ（片方が宝）');
  assert(st.cands.every((c) => c.at.x > 0 && c.at.x < st.w && c.at.y > st.bar && c.at.y < st.h), '×は2つとも画面の中');
  await shot('7-two-candidates');
  // 輪が2本でも、×をタップして確かめられる
  await tap(dc.at);
  st = await snap();
  assert(st.check && st.check.slow && !st.check.win && st.check.ok.join() === 'true,true,false', 'はずれの×は木と岩に合い、旗にだけ合わない');
  await tap(st.treasure);
  await sleep(2900);
  await shot('8-wrong-dig');
  st = await snap();
  assert(st.check && !st.won, 'じっくり確かめている最中は、ほかの×を掘れない');
  await sleep(2100);
  st = await snap();
  assert(!st.check && !st.won && st.guesses === 6 && st.spots[st.spots.length - 1].crab && st.cands.length === 1, 'はずれは穴が残り、×は1つになる');
  st = await failUntil(7);
  assert(st.tokens === 3 && st.can.every(Boolean), 'はずれ7回で、輪の道具が3つめ');
  for (const wrong of [f.steps - 1, f.steps + 1, f.steps + 2]) {
    await pull(f.at, wrong, st, async () => {
      const mid = await snap();
      assert(mid.drag === 'active' && mid.cands.every((c) => !c.glow), `3本目を ${wrong} 歩で引いても、×は通らない`);
    });
  }
  await pull(f.at, f.steps, st, async () => {
    const mid = await snap();
    const glowing = mid.cands.filter((c) => c.glow);
    assert(glowing.length === 1 && glowing[0].treasure, '手がかりどおりの歩数のときだけ、宝の×が光る');
  });
  st = await snap();
  assert(st.allDone && st.ringCount === 3 && st.cands.length === 3, '3本そろうと×は残り3つ。すべて陸の上');
  await shot('9-three-rings');
  await tap(st.treasure);
  st = await snap();
  assert(st.check && st.check.win && st.check.ok.every(Boolean), '宝の場所は3つの手がかりすべてに合う');
  await sleep(4600);
  st = await snap();
  assert(st.won && st.got[0] === false, '輪を使うと、星はない');
  await shot('10-win-bronze');
  await tap(st.next); await sleep(200);

  // ===== 2まいめ: 輪2本で×を確かめる（星なし） =====
  console.log(`[${mode}] face 2, map 2`);
  st = await snap();
  assert(st.level === 1 && st.tokens === 0 && st.ringCount === 0, 'level 2: 道具は0からやり直し');
  [p, r, f] = st.marks;
  {
    // 輪のすぐ近くをタップすると、ちょうどの場所に寄せられて、その手がかりにだけ「合う」
    const np = await nearRingPoint();
    assert(np !== null, '輪の近くの場所が取れた');
    await tap(np);
    st = await snap();
    assert(st.check && !st.check.slow && st.check.ok.join() === 'true,false,false', '輪から0.1歩の場所は、その手がかりにだけ合う');
    await sleep(3200);
    st = await snap();
    assert(st.spots[st.spots.length - 1].ringErr[0] < 1e-9 && st.guesses === 1, '寄せた先は、本当にその歩数ちょうどの場所（はずれに数える）');
  }
  st = await failUntil(5);
  assert(st.tokens === 2 && st.star, 'はずれ5回で道具2つ。星はまだ残っている');
  await pull(p.at, p.steps, st);
  await pull(f.at, f.steps, st);
  st = await snap();
  dc = st.decoys.find((d) => d.other === r.id);
  assert(st.ringCount === 2 && st.cands.length === 2 && st.cands.some((c) => !c.treasure && Math.hypot(c.at.x - dc.at.x, c.at.y - dc.at.y) < 1), '木と旗の輪で×が2つ');
  await tap(st.treasure);
  st = await snap();
  assert(st.check && st.check.win && st.check.slow, '輪2本のまま、宝の×を確かめる');
  await sleep(4600);
  st = await snap();
  assert(st.won && st.got[1] === false, '輪2本で見つけると、星はない');
  await shot('11-win-silver');
  await tap(st.next); await sleep(200);

  // ===== 3まいめ: 輪なしで見つける（星） =====
  console.log(`[${mode}] face 2, map 3`);
  st = await snap();
  assert(st.level === 2 && st.tokens === 0, 'level 3');
  await tap({ x: st.treasure.x + st.scale * 0.2, y: st.treasure.y });
  st = await snap();
  assert(st.check && st.check.win && st.check.slow, '予想が宝のすぐそばなら、3つとも合う');
  await sleep(4600);
  st = await snap();
  assert(st.won && st.ringCount === 0 && st.got[2] === true, '輪なしで見つけると、星');
  assert(await cleared() === null, '面2が終わっても、まだ攻略にならない');
  await shot('12-win-crown');
  await tap(st.next); await sleep(200);

  await raceFace();

  // ===== 面3のあとは、タイトルへもどる。面1からなら面1を（地図2は輪を引いて）、面2からなら輪1本で（星なし）、もう1回 =====
  st = await snap();
  assert(await page.evaluate(() => Euclid.lastPerfect) === false, '星を落としたので、完璧ではない');
  assert(st.title && st.stars.join() === (from > 1 ? ',1,0' : '2,1,0'), `面3のあとはタイトルへ戻り、星の合計が出る（${st.stars}）`);
  await sleep(900); await shot('13-title-with-stars');
  await tap({ x: 40, y: 40 }); await sleep(150);
  if (from === 1) {
    await shellMap(3, false);
    await pairMap(true);
    st = await snap();
    assert(st.face === 2 && st.level === 0, '面1のあとは、面2へ進む');
    finish();
    return;
  }
  st = await snap();
  assert(!st.title && st.level === 0 && !st.won && st.tokens === 0, 'どこをタップしても、はじめの面から始まる');
  [p, r, f] = st.marks;
  st = await failUntil(6);
  assert(st.ringCount === 0 && !st.star, 'はずれ6回で、輪なしでも星がなくなる');
  await pull(p.at, p.steps, st);
  st = await snap();
  assert(st.ringCount === 1 && !st.star, 'そのあと輪を1本引いても、星はないまま');
  await tap({ x: st.treasure.x, y: st.treasure.y + st.scale * 0.2 });
  st = await snap();
  assert(st.check && st.check.win, '輪1本と予想で宝に当たる');
  await sleep(4600);
  st = await snap();
  assert(st.won && st.got[0] === false, 'はずれ6回・輪1本で見つけると、星はない');
  finish();
});
