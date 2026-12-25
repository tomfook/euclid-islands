// 「流木の三角」の通しプレイ（ヘッドレス Chrome で、index.html?game=triangle を file:// のまま開いて遊ぶ）。
//
// 使い方:
//   node e2e/triangle.play.js <mouse|touch> [seed]
//
// 環境変数:
//   CHROME_PATH  Chrome の実行ファイル（既定: /usr/bin/google-chrome）
//   E2E_SIZE     画面の大きさ（例: 844x390。既定は mouse が 1280x800、touch が 820x1180）
//   E2E_SHOTS    スクリーンショットを保存するディレクトリ（指定したときだけ撮る。撮ったら開いて見ること）
//
// ゲームの状態は、ゲームが出している動作確認用の窓（Euclid.current.debug）から読む。
'use strict';
const path = require('path');
const fs = require('fs');
const run = require('./run.js');

const mode = process.argv[2];
if (mode !== 'mouse' && mode !== 'touch') {
  console.error('usage: node e2e/triangle.play.js <mouse|touch> [seed]');
  process.exit(2);
}
const seed = process.argv[3] || (mode === 'mouse' ? 5 : 9);
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?game=triangle&seed=' + seed;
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
  await page.evaluate(() => { window.__cancels = 0; document.getElementById('stage').addEventListener('pointercancel', () => window.__cancels++); });
  const cdp = await page.createCDPSession();
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `tri-${mode}-${name}.png`) }); };

  const snap = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state;
    const P = (p) => d.toScreen(p);
    const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    if (s.title) return { title: true, titleButton: d.titleButton(), faceStars: d.run.faces(), cancels: window.__cancels };
    const r = s.round;
    return {
      title: false, face: s.face, round: s.roundIndex, rounds: s.rounds.length, phase: s.phase, predict: s.predict,
      base: r.base, arms: r.arms, kind: r.kind, gap: r.gap, triangle: r.triangle,
      A: P(r.A), B: P(r.B), end: P(s.pose.end), elbow: P(s.pose.elbow), endW: { x: s.pose.end.x, y: s.pose.end.y },
      best: P(Euclid.triangleLevels.bestTry(r.A, r.B, r.arms[0], r.arms[1], null).end),
      endToB: D(s.pose.end, r.B), elbowY: s.pose.elbow.y, endX: s.pose.end.x, Bx: r.B.x,
      armOk: Math.abs(D(r.A, s.pose.elbow) - r.arms[0]) < 1e-9 && Math.abs(D(s.pose.elbow, s.pose.end) - r.arms[1]) < 1e-9,
      snapped: s.snapped, canBuild: d.canBuild(), taut: s.pose.taut || null, settling: !!s.settle,
      away: P(s.round.kind === 'long'
        ? { x: r.A.x + 0.5 * Math.cos(-1.05), y: r.A.y + 0.5 * Math.sin(-1.05) }
        : { x: r.A.x + (r.arms[0] + r.arms[1] + 0.8) * Math.cos(-0.52), y: r.A.y + (r.arms[0] + r.arms[1] + 0.8) * Math.sin(-0.52) }), drag: s.drag ? (s.drag.active ? 'active' : 'pressed') : null,
      result: s.result ? { kind: s.result.kind, gap: s.result.gap, correct: s.result.correct } : null,
      nextReady: !!d.nextReady(), next: d.nextButton(), buttons: d.predictButtons(), stars: s.stars.slice(),
      ids: s.ids.slice(), lens: s.stickLens.slice(), tries: s.tries.map((t) => ({ base: t.base, kind: t.kind, gap: t.gap })),
      compareReady: d.compareReady(), compareButton: d.compareButton(), comparing: s.compareAt >= 0,
      numbers: !!s.showNumbers, canRearrange: d.canRearrange(), rearrangeButton: d.rearrangeButton(), rearrangeVisible: d.rearrangeVisible(), tryBoxes: d.triesVisible() ? s.tries.map((t, i) => d.tryBox(i)) : [], thick: d.thick(),
      scale: d.view.scale, knobR: d.knobR(), demo: !!s.demo, cancels: window.__cancels,
    };
  });
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  let finger = null;
  const down = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(x, y); await page.mouse.down(); } };
  const move = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(x, y); };
  const up = async () => { if (mode === 'touch') { await T('touchEnd', [finger]); finger = null; } else await page.mouse.up(); };
  const tap = async (p) => { await down(p.x, p.y); await sleep(40); await up(); await sleep(60); };
  // 条件が満たされるまで状態を読み直す。touchMove を送った直後に読むと、1つ前の指の場所のことがある
  // （knowledge/debugging/HEADLESS_BROWSER_VERIFICATION.md § タッチ操作（Pointer Events）を送る）。時間切れなら最後の状態を返す
  const until = async (pred, ms = 1500) => {
    const end = Date.now() + ms;
    let st = await snap();
    while (!pred(st) && Date.now() < end) { await sleep(30); st = await snap(); }
    return st;
  };
  // 鎖の先をつかんで、点の列をたどる。each は各点で止まっているあいだに呼ぶ
  const dragPath = async (pts, each) => {
    let st = await snap();
    await down(st.end.x, st.end.y);
    for (let i = 0; i < pts.length; i++) {
      await move(pts[i].x, pts[i].y);
      await sleep(14);
      if (each) await each(pts[i], i);
    }
    await up();
    await sleep(80);
  };
  // 指を画面の点 p に置いたとき、鎖の先が来るはずの場所（目もりの座標）。先の場所は関節の向きによらず指の場所だけで決まる。
  // つかむのは取っ手のまんなかなので、つかんだときのずれは 0 とする
  const endFor = (p) => page.evaluate((p) => {
    const d = Euclid.current.debug, r = d.state.round;
    return Euclid.triangleLevels.reach(r.A, r.arms[0], r.arms[1], d.toWorld(p), null).end;
  }, p);
  const line = (a, b, n) => Array.from({ length: n }, (_, i) => ({ x: a.x + (b.x - a.x) * (i + 1) / n, y: a.y + (b.y - a.y) * (i + 1) / n }));

  // 上の説明が、いまの場面のものになっていて、棒と重ならない
  const checkHint = async (name, word) => {
    const h = await page.evaluate(() => {
      const d = Euclid.current.debug;
      return { text: d.hintLines().join(''), bottom: Euclid.hintPlate.bottom(d.view.w, d.view.h), top: d.toScreen({ x: 0, y: d.state.bounds.y0 }).y };
    });
    assert(h.text.includes(word) && h.top >= h.bottom - 1e-6, `${name}: 上の説明が、いまの場面の文（${word}）で、棒の動く場所と重ならない`);
  };

  // ボタンと、ためした結果の札が、組んだ形の棒からはなれている。far: はなす きょり（目もり）
  const checkClear = (st, name, far) => {
    const on = [];
    [[st.A, st.B], [st.A, st.elbow], [st.elbow, st.end]].forEach(([p, q]) => { for (let k = 0; k <= 60; k++) on.push({ x: p.x + (q.x - p.x) * k / 60, y: p.y + (q.y - p.y) * k / 60 }); });
    const near = (f) => Math.min(...on.map(f)) - st.thick / 2;
    const buttons = st.buttons.concat(st.rearrangeVisible ? st.rearrangeButton : [], st.result ? st.compareButton : []);
    const gap = Math.min(...buttons.map((b) => near((p) => Math.hypot(p.x - b.x, p.y - b.y) - b.r)));
    const box = st.tryBoxes.length ? Math.min(...st.tryBoxes.map((b) => near((p) => Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.w), Math.max(b.y - p.y, 0, p.y - b.y - b.h))))) : Infinity;
    assert(gap > st.scale * far && box > 0, `${name}: ボタンと結果の札は、棒に重ならない（ボタンまで ${gap.toFixed(0)}px、札まで ${box.toFixed(0)}px）`);
  };

  // 結果の札は、つなぎかえた結果を見くらべる面1だけに出る（面3は、数字を出さない面）
  const checkTag = (st, name) => assert(st.face === 0 ? st.tryBoxes.length === st.tries.length && st.tries.length > 0 : st.tryBoxes.length === 0, `${name}: 結果の札は、面1だけに出る（面${st.face + 1}で ${st.tryBoxes.length}まい）`);

  const predictAndWait = async (value, name) => {
    let st = await until((s) => !s.title && s.phase === 'predict');
    if (st.face === 0) {
      assert(st.rearrangeVisible && st.numbers, `${name}: 面1では、つなぎかえのボタンが組の始めから出ている。数字も出る`);
    } else {
      assert(!st.rearrangeVisible && !st.canRearrange, `${name}: 面${st.face + 1}では、つなぎかえのボタンが出ない`);
      assert(st.numbers === (st.face === 1), `${name}: 数字は面2では出て、面3では出ない`);
    }
    checkClear(st, name, 1);
    await sleep(600);
    // 予想するまでは、鎖をつかめない
    await down(st.end.x, st.end.y); await move(st.end.x + 40, st.end.y + 30); await up(); await sleep(60);
    st = await snap();
    assert(st.phase === 'predict' && !st.canBuild && st.drag === null, `${name}: 予想するまで組めない`);
    await checkHint(name, 'えらぼう');
    await shot(`r${st.face}${st.round}-predict`);
    const b = st.buttons.find((x) => x.value === value);
    await tap(b);
    st = await until((s) => s.canBuild, 2500);
    await checkHint(name, 'ひっぱって');
    assert(st.phase === 'build' && st.predict === value && st.canBuild && st.armOk, `${name}: 「${value ? 'できる' : 'できない'}」を選ぶと、鎖をつないだ形で組めるようになる`);
    return st;
  };

  const waitNext = async () => {
    let st = await until((s) => s.compareReady, 3000);
    assert(st.compareReady && !st.comparing, '結果のあと、「くらべる」は自分で始める（それまでは、つなぎかえて試せる）');
    await tap(st.compareButton);
    st = await until((s) => s.nextReady, 5000);
    assert(st.nextReady, 'くらべたあと、次へのボタンが出る');
    await checkHint('くらべる', 'くらべて みよう');
    await shot(`r${st.face}${st.round}-compare`);
    await tap(st.next);
    await sleep(150);
  };

  // つなぎかえ: 右上のボタンで、次の棒を土台にする。棒は長さを変えずに飛び、鎖は組む前の形にもどる
  const rearrangeNow = async (name) => {
    let st = await until((s) => s.canRearrange, 3000);
    assert(st.canRearrange, `${name}: つなぎかえられる`);
    const before = st;
    await tap(st.rearrangeButton);
    const inPredict = before.phase === 'predict';
    st = await until((s) => s.ids[0] !== before.ids[0] && (inPredict ? s.canRearrange : s.canBuild), 3000);
    const cat = (k) => (k === 'short' || k === 'long' ? 'no' : k);
    assert(!st.result && st.armOk && st.ids[0] === (before.ids[0] + 1) % 3 && (inPredict ? st.phase === 'predict' : st.canBuild),
      `${name}: つなぎかえると、次の棒（${st.base}）が土台に${inPredict ? 'なる（予想の前: ならびの下の段）' : 'なり、また組める'}`);
    assert(cat(st.kind) === cat(before.kind) && st.gap === before.gap, `${name}: 土台を ${st.base} にしても、結果の種類（${st.kind}）とすきま（${st.gap}）は同じ`);
    return st;
  };

  // 組める組: 右はしの近く（tryRadius の内がわ）へ運ぶと、先がちょうど右はしにつながる。
  // past を渡すと、指を右はしより先（土台の線の少し上）まで引く。ぺちゃんこの組では鎖がまっすぐ伸びきり、先が右はしに来てつながる
  const buildReach = async (name, past) => {
    let st = await snap();
    const target = past
      ? { x: st.B.x + st.scale * 1.8, y: st.B.y - st.scale * 0.3 }
      : { x: st.B.x - st.scale * 0.45, y: st.B.y - st.scale * 0.3 };
    let checked = false;
    await dragPath(line(st.end, target, 16), async (p, i) => {
      if (i !== 15) return;
      const mid = await until((s) => s.snapped);
      assert(mid.snapped && mid.endToB < 1e-9 && mid.armOk, past
        ? `${name}: 指を右はしより先（1目もり以上はなれた所）まで引いても、伸びきった鎖の先が右はしにつながる`
        : `${name}: 右はしの近くまで運ぶと、先はちょうど右はしにつながる`);
      if (mid.kind === 'flat') assert(Math.abs(mid.elbowY) < 1e-12, `${name}: ぺちゃんこ: 関節も土台の線の上`);
      else assert(mid.elbowY < -1.4, `${name}: 三角形: 関節は土台の上がわで、高さがある（${(-mid.elbowY).toFixed(2)}）`);
      checked = true;
      await shot(`r${mid.face}${mid.round}-snapped`);
    });
    assert(checked, `${name}: 運ぶ途中を確かめた`);
    st = await until((s) => s.result);
    assert(st.result && st.result.kind === st.kind, `${name}: 放すと結果（${st.kind}）`);
    checkClear(st, `${name}（結果）`, 1);
    checkTag(st, name);
    await sleep(500); await shot(`r${st.face}${st.round}-result`);
    return st;
  };

  // 届かない組: あちこち動かしても、先は右はしに gap 目もりより近づかない。放すと、すきまのまま止まる。
  // releaseAt: 'B'（指を右はしまで運んで放す）/ 'knob'（伸びきった・折り返しきった取っ手の上で放す）/
  //   'away'（右はしとはちがう向きで、鎖を限界まで伸ばす・折り返して放す。鎖が右はしのほうへ回ってから止まる）
  const buildNoReach = async (name, releaseAt) => {
    let st = await snap();
    const s = st.scale;
    const last = releaseAt === 'knob' ? st.best : releaseAt === 'away' ? st.away : { x: st.B.x + 3, y: st.B.y - 2 };
    const pts = line(st.end, { x: st.B.x, y: st.B.y - s * 2 }, 10)
      .concat(line({ x: st.B.x, y: st.B.y - s * 2 }, { x: st.B.x + s * 2, y: st.B.y + s * 0.5 }, 8))
      .concat(line({ x: st.B.x + s * 2, y: st.B.y + s * 0.5 }, { x: (st.A.x + st.B.x) / 2, y: st.B.y + s * 1.5 }, 8))
      .concat(line({ x: (st.A.x + st.B.x) / 2, y: st.B.y + s * 1.5 }, last, 10));
    if (releaseAt === 'knob') assert(Math.hypot(last.x - st.B.x, last.y - st.B.y) > s * 0.99, `${name}: 放す場所（取っ手の上）は、右はしから1目もり以上はなれている`);
    let closest = Infinity;
    let sawShot = false;
    await dragPath(pts, async (p, i) => {
      // 最後の点では、鎖の先が「その点に指を置いたときの先の場所」そのものに来るまで待つ。
      // 「限界になった」のような条件は1つ前の点でも真になりうる（そのときは古い状態を確かめてしまう）
      let cur;
      if (i === pts.length - 1) {
        // 許容 0.01 目もり: ブラウザに届く指の座標は少し丸められる（1e-6 目もりほどずれた）。点どうしは 0.1 目もり以上はなれている
        const want = await endFor(p);
        const off = (x) => Math.hypot(x.endW.x - want.x, x.endW.y - want.y);
        cur = await until((x) => off(x) < 0.01, 3000);
        assert(off(cur) < 0.01, `${name}: 最後の点で、鎖の先はその点に対応する場所に来ている（ずれ ${off(cur).toExponential(1)} 目もり）`);
      } else cur = await snap();
      closest = Math.min(closest, cur.endToB);
      if (!cur.armOk) throw new Error('棒の長さが変わった');
      if (i === pts.length - 1) {
        if (releaseAt === 'away') assert(cur.taut && cur.endToB > st.gap + 1, `${name}: 右はしとはちがう向きで、鎖が限界（${cur.taut}）まで来ている`);
        if (!sawShot) { await shot(`r${cur.face}${cur.round}-pulling`); sawShot = true; }
      }
    });
    if (releaseAt === 'away') {
      const mid = await until((x) => x.settling, 800);
      assert(mid.settling && !mid.result && mid.armOk, `${name}: 放すと、鎖が長さを変えずに右はしのほうへ回る`);
      // 回っているあいだも、先はすきまより近づかない
      const end = Date.now() + 2000;
      let cur = mid;
      while (cur.settling && Date.now() < end) { closest = Math.min(closest, cur.endToB); if (!cur.armOk) throw new Error('棒の長さが変わった'); await sleep(30); cur = await snap(); }
    }
    assert(closest >= st.gap - 1e-9, `${name}: どこへ動かしても、先は右はしに ${st.gap} 目もりより近づかない（いちばん近くて ${closest.toFixed(3)}）`);
    st = await until((x) => x.result);
    const where = { knob: '伸びきった取っ手の上', away: 'ちがう向きの限界', B: '右はし' }[releaseAt];
    st = await until((x) => x.result, 2500);
    assert(st.result && st.result.kind === st.kind && Math.abs(st.endToB - st.gap) < 1e-9, `${name}: ${where}で放すと、すきま（はみだし）がちょうど ${st.gap} 目もりの形で止まる`);
    if (st.kind === 'long') assert(st.endX > st.Bx, `${name}: はみだす: 先は右はしを通りすぎている`);
    else assert(st.endX < st.Bx, `${name}: 届かない: 先は右はしの手前`);
    assert(st.knobR + st.scale * 0.36 < st.scale * st.gap, `${name}: 取っ手と右はしのしるしは、すきまの中で重ならない大きさ`);
    checkClear(st, `${name}（結果）`, 1);
    checkTag(st, name);
    await sleep(500); await shot(`r${st.face}${st.round}-result`);
    return st;
  };

  try {
    let st = await snap();
    assert(st.title, 'タイトル画面から始まる');
    await shot('title');
    await sleep(500);
    await tap({ x: st.titleButton.x, y: st.titleButton.y });

    // ===== 面1: 腕は3と4のまま、土台が 5 → 9 → 8 → 7 → 6 =====
    console.log(`[${mode}] 面1`);
    st = await snap();
    assert(st.face === 0 && st.rounds === 5 && st.base === 5, '面1の最初は 3・4・5');
    // 1組め: 三角形。予想は「できる」（合う）。はじめは、おてほんが出る
    st = await predictAndWait(true, '3・4・5');
    st = await until((s) => s.demo, 3000);
    assert(st.demo, '鎖の引き方を知らないうちは、おてほんが出る');
    await shot('demo');
    // 右はしをねらわずに放すと、何も起きない（鎖はそのまま）
    await dragPath(line(st.end, { x: st.A.x, y: st.A.y - st.scale * 3 }, 6));
    st = await snap();
    assert(!st.result && st.canBuild && st.endToB > 1, '右はしから遠い場所で放しても、結果は出ない');
    // 組む前から、つなぎかえられる
    st = await rearrangeNow('3・4・5');
    await shot('rearranged');
    st = await buildReach('3・4・5（土台' + st.base + '）');
    assert(st.result.correct && st.stars[0] === true && st.tries.length === 1, '予想が合うと星');
    await waitNext();

    // 2組め: 3・4・9。予想は「できる」（外れる）
    st = await predictAndWait(true, '3・4・9');
    assert(st.base === 9 && st.kind === 'short' && st.gap === 2, '2組めは 3・4・9（すきま2）');
    st = await buildNoReach('3・4・9', 'knob');
    assert(!st.result.correct && st.stars[1] === false, '予想が外れると星はない');
    // 結果のあとも、つなぎかえて試せる。どの棒を土台にしても、2 たりない（はみだす）
    st = await rearrangeNow('3・4・9');
    st = await buildNoReach('3・4・9（土台' + st.base + '）', 'away');
    st = await rearrangeNow('3・4・9');
    st = await buildNoReach('3・4・9（土台' + st.base + '）', 'B');
    assert(st.tries.length === 3 && new Set(st.tries.map((t) => t.base)).size === 3 && st.tries.every((t) => t.gap === 2), `3本とも土台にして、どれも 2（${st.tries.map((t) => st.lens[t.base] + ':' + t.kind + t.gap).join(' ')}）`);
    assert(st.stars[1] === false, '星は最初の結果で決まり、つなぎかえても変わらない');
    await shot('tries');
    await waitNext();

    // 3組め: 3・4・8。予想は「できない」（合う）
    st = await predictAndWait(false, '3・4・8');
    assert(st.base === 8 && st.kind === 'short' && st.gap === 1, '3組めは 3・4・8（すきま1）');
    st = await buildNoReach('3・4・8', 'away');
    assert(st.result.correct, '「できない」が合う');
    await waitNext();

    // 4組め: 3・4・7（山場）。予想は「できる」: 先はつながるが、ぺちゃんこで三角形ではない
    st = await predictAndWait(true, '3・4・7');
    assert(st.base === 7 && st.kind === 'flat', '4組めは 3・4・7（ぺちゃんこ）');
    st = await buildReach('3・4・7', true);
    assert(!st.result.correct, 'ぺちゃんこは三角形ではない（「できる」は外れ）');
    st = await rearrangeNow('3・4・7');
    st = await buildReach('3・4・7（土台' + st.base + '）');
    assert(st.result.kind === 'flat', '土台を替えても、ぺちゃんこ（折り返して一直線）');
    await waitNext();

    // 5組め: 3・4・6。細いが、高さのある三角形。予想の前につなぎかえる
    st = await until((s) => !s.title && s.phase === 'predict' && s.round === 4);
    assert(st.base === 6 && st.kind === 'tri', '5組めは 3・4・6');
    await sleep(700);
    st = await rearrangeNow('3・4・6');
    await shot('rearranged-predict');
    // 予想は「できない」（外れる）。できるのに「できない」と予想する外れは、ここだけで試す
    st = await predictAndWait(false, '3・4・6（土台' + st.base + '）');
    assert(st.kind === 'tri' && st.base !== 6, '予想の前に替えた土台で組む');
    st = await buildReach('3・4・6（土台' + st.base + '）');
    assert(st.result.kind === 'tri' && !st.result.correct && st.stars[4] === false, '3・4・6 は三角形（「できない」は外れ。星はない）');
    await waitNext();

    // ===== 面2: いろいろ（予想はすべて正しく） =====
    console.log(`[${mode}] 面2`);
    st = await until((s) => !s.title && s.face === 1);
    assert(st.face === 1 && st.round === 0 && st.rounds === 6, '面2に進む');
    const seen = new Set();
    for (let i = 0; i < 6; i++) {
      st = await until((s) => s.round === i && s.phase === 'predict');
      const name = `${st.base}（${st.arms.join('・')}）`;
      seen.add(st.kind);
      st = await predictAndWait(st.triangle, name);
      if (st.kind === 'tri' || st.kind === 'flat') st = await buildReach(name);
      else st = await buildNoReach(name, st.kind === 'long' ? 'away' : 'B');
      assert(st.result.correct, `${name}: 予想が合う`);
      // つなぎかえのボタンがあった場所をタップしても、何も起きない
      const baseBefore = st.base;
      await tap(st.rearrangeButton);
      st = await snap();
      assert(st.base === baseBefore && st.tries.length <= 1, `${name}: 面2では、つなぎかえられない`);
      await waitNext();
    }
    assert(['tri', 'flat', 'short', 'long'].every((k) => seen.has(k)), '面2で、三角形・ぺちゃんこ・届かない・はみだすが、すべて起きた');

    // ===== 面3: 数字なし（予想はすべて正しく） =====
    console.log(`[${mode}] 面3`);
    st = await until((s) => !s.title && s.face === 2);
    assert(st.face === 2 && st.round === 0 && st.rounds === 6, '面3に進む');
    const seen3 = new Set();
    for (let i = 0; i < 6; i++) {
      st = await until((s) => s.face === 2 && s.round === i && s.phase === 'predict');
      const name = `面3 ${st.base}（${st.arms.join('・')}）`;
      seen3.add(st.kind);
      if (i === 0) { await sleep(700); await shot('f3-predict'); }
      if (i === 5) assert(await page.evaluate(() => Euclid.lastClear) === null, 'さいごの問題が解けるまでは、攻略にならない');
      st = await predictAndWait(st.triangle, name);
      if (st.kind === 'tri' || st.kind === 'flat') st = await buildReach(name);
      else st = await buildNoReach(name, st.kind === 'long' ? 'away' : 'B');
      assert(st.result.correct, `${name}: 予想が合う`);
      if (i === 5) assert(await page.evaluate(() => Euclid.lastClear) === 'triangle', 'さいごの問題が解けた瞬間に、攻略になる');
      if (i === 0) { await sleep(900); await shot('f3-result'); }
      await waitNext();
      if (i === 0) await shot('f3-compare');
    }
    assert(['tri', 'flat', 'short', 'long'].every((k) => seen3.has(k)), '面3で、三角形・ぺちゃんこ・届かない・はみだすが、すべて起きた');

    st = await until((s) => s.title);
    assert(st.title && st.faceStars[0] === 2 && st.faceStars[1] === 6 && st.faceStars[2] === 6, `3つの面のあとはタイトルへ。星は面1が2つ、面2と面3が6つずつ（${st.faceStars}）`);
    await shot('end');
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
