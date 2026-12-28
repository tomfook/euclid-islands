// 「大きな帆」の通しプレイ（ヘッドレス Chrome で、index.html?game=pythagoras を file:// のまま開いて遊ぶ）。
// 3面13問を、いくつかは外れ →「もどす」→ 正解、のこりは1回で正解して、題名の画面に戻るまで遊ぶ。外れは、どの面でも、小さすぎるほうと大きすぎるほうの両方を試す。
// 面3の傾いた問題では、外れに「ほばしらを画面のたてにした所」を選ぶ（たてにしても合わないことを確かめる）。
//
// 使い方:
//   node e2e/pythagoras.play.js <mouse|touch> [seed]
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

const mode = process.argv[2];
if (mode !== 'mouse' && mode !== 'touch') {
  console.error('usage: node e2e/pythagoras.play.js <mouse|touch> [seed]');
  process.exit(2);
}
const seed = process.argv[3] || (mode === 'mouse' ? 5 : 9);
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?game=pythagoras&seed=' + seed;
const shotsDir = process.env.E2E_SHOTS || '';
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok', m); };
const L = require('../js/pythagoras-levels.js');
const COUNTS = [4, 5, 4]; // 面ごとの問題の数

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
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `py-${mode}-${String(shotN++).padStart(2, '0')}-${name}.png`) }); };

  const snap = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state;
    if (s.title) return { title: true, titleButton: d.titleButton(), faceStars: d.run.faces(), cancels: window.__cancels, cleared: Euclid.lastClear };
    return {
      title: false, face: s.face, round: s.roundIndex, rounds: s.rounds.length, phase: s.phase, sel: s.sel, tries: s.tries,
      r: s.round, stars: s.stars.slice(), chosen: s.sel === null ? null : d.chosen(), fit: s.sel === null ? null : d.fit(),
      button: d.button(), resultButton: d.resultButton(), cleared: Euclid.lastClear, cancels: window.__cancels,
      snaps: s.snaps ? s.snaps.map((q) => q.c) : null,
    };
  });
  const until = async (pred, ms = 12000) => {
    const end = Date.now() + ms;
    let st = await snap();
    while (!pred(st) && Date.now() < end) { await sleep(40); st = await snap(); }
    return st;
  };

  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  let finger = null;
  const down = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(x, y); await page.mouse.down(); } };
  const move = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(x, y); };
  const up = async () => { if (mode === 'touch') { await T('touchEnd', [finger]); finger = null; } else await page.mouse.up(); };
  const tap = async (p) => { const x = p.x !== undefined ? p.x : p[0], y = p.y !== undefined ? p.y : p[1]; await down(x, y); await sleep(40); await up(); await sleep(80); };
  const drag = async (from, to) => {
    await down(from[0], from[1]); await sleep(40);
    for (let i = 1; i <= 8; i++) { await move(from[0] + (to[0] - from[0]) * i / 8, from[1] + (to[1] - from[1]) * i / 8); await sleep(25); }
    await up(); await sleep(80);
  };

  // 面ごとの選び方（v: 面1は点、面2は布の1辺、面3はロープの長さ）
  const choose = async (face, v) => {
    if (face === 0) await tap(await page.evaluate((p) => Euclid.current.debug.tickAt(p), v));
    else if (face === 1) {
      const t = await page.evaluate((n) => Euclid.current.debug.tray().find((q) => q.n === n), v);
      await tap([t.x + (t.n * t.s) / 2, t.y + (t.n * t.s) / 2]);
    } else {
      const from = await page.evaluate(() => Euclid.current.debug.knob());
      const to = await page.evaluate((c) => Euclid.current.debug.snapAt(c), v);
      await drag(from, to);
    }
  };
  const answer = (face, r) => (face === 0 ? r.b : face === 1 ? r.b : Math.round(Math.hypot(r.a, r.b)));
  // わざと選ぶ外れ（空なら、1回めで正解する）。外れる向きは2つある（小さすぎる・大きすぎる）ので、どの面でも両方を試す
  const wrongsOf = (face, r, round, rounds) => {
    if (face === 0) return round === 0 ? [r.a] : round === 1 ? [r.b - 1, r.b + 1] : []; // 1問めは、2まいの布の境め（いつも外れ）
    if (face === 1) {
      const big = (q) => q.options.find((n) => n > q.b); // 答えより大きい布は、無い問題もある（帆が5の問題には、かならずある）
      const out = round === 0 ? [r.c - r.a] : []; // 帆と布の1辺の差（いつも足りない）
      if (round === rounds.findIndex(big)) out.push(big(r));
      if (r.c === 13) out.push(r.b - 1, r.b + 1); // さいごの問題は、答えの両どなりの布がかならずある
      return out;
    }
    if (round === 0) return [answer(face, r) + 1, answer(face, r) - 1];
    return round === 1 ? [L.verticalSnap(r).c] : []; // 傾いた問題: ほばしらを画面のたてにした所
  };
  // 外れの向き（−1 小さすぎる、1 大きすぎる）。ゲームの判定を使わずに計算する
  const sideOf = (face, r, w) => (face === 0 ? Math.sign(w - r.b) : face === 1 ? Math.sign(r.a * r.a + w * w - r.c * r.c) : Math.sign(r.a * r.a + r.b * r.b - w * w));

  try {
    let st = await until((s) => s.title, 3000);
    assert(st.title, '題名の画面が出る');
    await sleep(600);
    await shot('title');
    await tap(st.titleButton);
    st = await until((s) => !s.title && s.phase === 'pick');
    assert(!st.title && st.face === 0 && st.round === 0, 'はじめるボタンで面1が始まる');

    const starsWanted = [];
    for (let face = 0; face < 3; face++) {
      st = await until((s) => !s.title && s.face === face && s.phase === 'pick');
      assert(st.face === face && st.rounds === COUNTS[face], `面${face + 1}: ${COUNTS[face]}問`);
      await sleep(1900); // 面のふだが消えるまで
      if (face === 0) {
        // 点を選ぶ前は、はさみを押しても切れない
        await tap(st.button);
        st = await snap();
        assert(st.phase === 'pick' && st.sel === null, '面1: 点を選ぶ前は、はさみを押しても切れない');
      }
      const allRounds = await page.evaluate(() => Euclid.current.debug.state.rounds);
      const sides = new Set();
      let starCount = 0;
      for (let round = 0; round < COUNTS[face]; round++) {
        st = await until((s) => s.face === face && s.round === round && s.phase === 'pick');
        const r = st.r;
        const wrongs = wrongsOf(face, r, round, allRounds);
        for (const w of wrongs) {
          const side = sideOf(face, r, w);
          const shotName = `f${face + 1}-wrong${side < 0 ? '-small' : '-big'}`;
          sides.add(side);
          await choose(face, w);
          st = await snap();
          assert(st.chosen === w && side !== 0 && (face === 0 ? st.fit !== 0 : st.fit === side), `面${face + 1}-${round + 1}: 外れ（${w}、${side < 0 ? '小さい' : '大きい'}ほう）を選んだ`);
          if (face === 2 && r.beta !== 0) assert(L.verticalSnap(r).c === w, `面3-${round + 1}: 甲板が傾いていて（${r.beta}度）、ほばしらを画面のたてにした所は外れ`);
          await shot(`${shotName}-pick`);
          await tap(st.button);
          st = await until((s) => s.phase === 'result');
          assert(st.phase === 'result' && st.stars[round] === null, `面${face + 1}-${round + 1}: 外れでも最後まで動かして、結果を見せる`);
          await sleep(500);
          if (face === 1) {
            // わくの下のはしの少し上（足りなければすきま、はみ出せば布）。帆柱をよける
            const c = await page.evaluate(() => {
              const d = Euclid.current.debug, g = d.geom(), k = d.view.dpr;
              const gap = Math.max(0, g.FS - Math.hypot(d.state.round.a, d.state.sel) * g.u);
              return Array.from(document.getElementById('stage').getContext('2d').getImageData(Math.round((g.fcx - g.FS * 0.3) * k), Math.round((g.fy + g.FS - (gap ? gap / 2 : 6)) * k), 1, 1).data);
            });
            const isRed = c[0] > 180 && c[1] < 125 && c[2] < 135;
            assert(isRed === (side < 0), `面2-${round + 1}: 足りないときだけ、帆のわくのすきまが赤い（${c.slice(0, 3)}）`);
          }
          await shot(shotName);
          st = await until((s) => s.resultButton === 'back');
          await tap(st.button);
          st = await until((s) => s.phase === 'pick');
          assert(st.phase === 'pick' && st.round === round, `面${face + 1}-${round + 1}:「もどす」で選び直せる`);
        }
        const a = answer(face, r);
        await choose(face, a);
        st = await snap();
        assert(st.chosen === a && st.fit === 0, `面${face + 1}-${round + 1}: 正解（${a}）を選んだ`);
        await tap(st.button);
        st = await until((s) => s.phase === 'result');
        const last = face === 2 && round === 3;
        if (last) assert(st.cleared === 'pythagoras', 'さいごの問題が解けた瞬間に、攻略の知らせが出る');
        else assert(st.cleared === null, `面${face + 1}-${round + 1}: まだ攻略ではない`);
        assert(st.stars[round] === (wrongs.length === 0), `面${face + 1}-${round + 1}: 星は1回めで当てたときだけ`);
        if (!wrongs.length) starCount++;
        await sleep(500);
        if (round === 0) await shot(`f${face + 1}-right`);
        if (face === 2) {
          st = await until((s) => s.phase === 'sailed', 6000);
          assert(st.phase === 'sailed', `面3-${round + 1}: ぴったりなら、帆が沖の船へ飛ぶ`);
          await sleep(600);
          if (round === 0) await shot('f3-sailed');
        }
        st = await until((s) => s.resultButton === 'next');
        await tap(st.button);
        await sleep(150);
      }
      assert(sides.has(-1) && sides.has(1), `面${face + 1}: 小さすぎる外れと、大きすぎる外れの、両方を試した`);
      starsWanted.push(starCount);
    }
    st = await until((s) => s.title, 4000);
    assert(st.title && st.faceStars.join() === starsWanted.join(), `3面を終えると題名の画面に戻り、面ごとの星が出る（${st.faceStars}）`);
    await sleep(500);
    await shot('end');
    assert(st.cancels === 0, `pointercancel は起きていない（${st.cancels}）`);

    // ?face=3 で、面3から始まる
    await page.goto(URL + '&face=3');
    st = await until((s) => s.title, 3000);
    await sleep(500);
    await tap(st.titleButton);
    st = await until((s) => !s.title);
    assert(st.face === 2, '?face=3 なら、面3から始まる');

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
