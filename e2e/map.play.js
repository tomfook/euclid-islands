// 「島の地図」の通しプレイ（ヘッドレス Chrome で、index.html を file:// のまま開く）。
// タイトル画面から地図へ移り、地図からゲームに入る・「ちず」ボタンで戻る・入り直す、を遊べるゲームの全部で確かめる。
// そのあと、攻略の記録（はたと、とびらの光）が残ること・消せること、島のほかのゲームを全部攻略するとボスのとびらが開くこと
// （開く動きは1回だけ）を確かめる。攻略の知らせは、ゲームに渡された onClear を直接呼んで起こす（解けた瞬間に呼ぶことは、各ゲームの通しで確かめている）。
//
// 使い方:
//   node e2e/map.play.js <mouse|touch> [places|record]
//   places: 場所の出入りだけ、record: 攻略の記録だけ（並行に流すとき用。付けなければ両方）
//
// 環境変数:
//   CHROME_PATH  Chrome の実行ファイル（既定: /usr/bin/google-chrome）
//   E2E_SHOTS    スクリーンショットを保存するディレクトリ（指定したときだけ撮る。撮ったら開いて見ること）
'use strict';
const path = require('path');
const fs = require('fs');
const run = require('./run.js');

const mode = process.argv[2];
const part = process.argv[3] || '';
if ((mode !== 'mouse' && mode !== 'touch') || !['', 'places', 'record'].includes(part)) {
  console.error('usage: node e2e/map.play.js <mouse|touch> [places|record]');
  process.exit(2);
}
const URL = 'file://' + path.resolve(__dirname, '../index.html');
const shotsDir = process.env.E2E_SHOTS || '';
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok', m); };

run(async (browser) => {
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
  // 描き直し（requestAnimationFrame）の予約のうち、まだ動いても取り消されてもいないもの。
  // 動いている画面は、いつも1つだけ予約を持つ。前の画面が止まっていなければ2つ以上になる（1秒あたりの回数とちがい、負荷で変わらない）
  await page.evaluateOnNewDocument(() => {
    const waiting = window.__waiting = new Set();
    const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => { const id = raf((t) => { waiting.delete(id); f(t); }); waiting.add(id); return id; };
    window.cancelAnimationFrame = (id) => { waiting.delete(id); caf(id); };
    window.__cancels = 0;
    window.addEventListener('pointercancel', () => window.__cancels++, true);
  });
  if (mode === 'touch') await page.setViewport({ width: 820, height: 1180, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  else await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await page.goto(URL);
  await sleep(300);
  const cdp = await page.createCDPSession();
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `map-${mode}-${name}.png`) }); };

  const snap = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state;
    const b = document.getElementById('toMap');
    const r = b.getBoundingClientRect();
    const mid = (id) => { const e = document.getElementById(id), q = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, shown: q.width > 0 }; };
    const out = {
      wipe: mid('wipe'), lang: mid('lang'), parents: mid('toParents'), about: mid('parents').shown, close: mid('parentsClose'), words: Euclid.lang.now(), htmlLang: document.documentElement.lang, backText: b.textContent, ask: mid('ask').shown, no: mid('askNo'), yes: mid('askYes'),
      screen: Euclid.screen, backHidden: b.hidden, back: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
      canvases: document.querySelectorAll('canvas').length, title: document.title, cancels: window.__cancels, running: window.__waiting.size,
    };
    if (Euclid.screen === 'title') {
      out.button = { ...d.layout().button, shown: d.buttonShown() };
      out.horizon = d.layout().horizon;
      out.ripples = s.ripples.length;
      out.going = s.goAt !== null;
    } else if (Euclid.screen === 'map') {
      out.spots = d.layout().spots.map((p) => ({ key: p.key, built: p.built, boss: p.boss, x: p.x, y: p.y, r: p.r }));
      out.wobble = s.wobble ? s.wobble.key : null;
      out.cleared = d.cleared.slice().sort();
      out.perfect = d.perfect.slice().sort();
      out.opening = d.opening.slice();
      out.ship = d.ship;
    } else {
      out.atTitle = !!s.title;
      out.titleButton = d.titleButton();
    }
    return out;
  });
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  let finger = null;
  const down = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(x, y); await page.mouse.down(); } };
  const move = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(x, y); };
  const up = async () => { if (mode === 'touch') { await T('touchEnd', [finger]); finger = null; } else await page.mouse.up(); };
  const tap = async (p) => { await down(p.x, p.y); await sleep(40); await up(); await sleep(60); };
  const until = async (pred, ms = 2000) => {
    const end = Date.now() + ms;
    let st = await snap();
    while (!pred(st) && Date.now() < end) { await sleep(30); st = await snap(); }
    return st;
  };

  try {
    let st = await until((s) => s.screen === 'title' && s.button.shown, 4000);
    assert(st.screen === 'title' && st.button.shown && st.backHidden && st.canvases === 1, '何も付けずに開くと、タイトル画面が出る（「ちず」ボタンは出ない）');
    await sleep(500);
    await shot('title');
    // ことばのボタン: 押すと、タイトル画面のまま、ことばだけが変わる。開き直しても残る
    const [was, other] = st.words === 'ja' ? ['ja', 'en'] : ['en', 'ja'];
    const TITLES = { ja: 'ユークリー島', en: 'Euclid Islands' }, BACK = { ja: '◀ ちず', en: '◀ Map' };
    const said = (s, l) => s.words === l && s.htmlLang === l && s.title === TITLES[l] && s.backText === BACK[l];
    assert(st.lang.shown && said(st, was), 'タイトル画面に、ことばのボタンが出る');
    await tap(st.lang);
    st = await until((s) => s.button.shown, 4000);
    assert(said(st, other) && st.screen === 'title' && !st.going && st.canvases === 1 && st.running === 1, `ボタンで、ことばが変わる（${was} → ${other}）`);
    await shot('title-' + other);
    if (was === 'ja') {
      await page.reload();
      await sleep(300);
      st = await until((s) => s.screen === 'title' && s.button.shown, 4000);
      assert(said(st, other), '開き直しても、選んだことばのまま');
    }
    await tap(st.lang);
    st = await until((s) => s.button.shown, 4000);
    assert(said(st, was), 'もう一度押すと、元のことばにもどる');
    await sleep(500);
    // 保護者向けの説明: 開いているあいだは、裏のはじめるボタンに指が届かない
    await tap(st.parents);
    st = await snap();
    assert(st.about, '「おうちの方へ」で、説明が開く');
    await shot('title-parents');
    const over = await page.evaluate((x, y) => !!document.elementFromPoint(x, y).closest('#parents'), st.button.x, st.button.y);
    assert(over, '説明が開いているあいだは、はじめるボタンに指が届かない');
    await tap(st.close);
    st = await snap();
    assert(!st.about && st.parents.shown && st.screen === 'title' && !st.going, '「とじる」で、タイトル画面にもどる');
    // ボタンの外: 海なら波紋が出るだけ。ボタンを押して、外で離しても始まらない
    const go = st.button;
    await tap({ x: go.x + go.r * 2.5, y: go.y });
    st = await snap();
    assert(st.screen === 'title' && !st.going && st.ripples === 1, '海をさわると波紋が出る（始まらない）');
    await down(go.x, go.y); await sleep(30); await move(go.x, go.y - go.r * 3); await sleep(30); await up(); await sleep(60);
    st = await snap();
    assert(st.screen === 'title' && !st.going, 'ボタンを押してから外で離すと、始まらない');
    // はじめる。地図へ移りきる前に、地図の場所の上をさわる: ゲームは始まらない
    await tap(go);
    st = await snap();
    assert(st.going && !st.lang.shown && !st.parents.shown, 'はじめるボタンで、船が進む（ことばと「おうちの方へ」のボタンは消える）');
    await sleep(500);
    await shot('title-sail');
    let overlap = 0;
    const spot = await page.evaluate(() => Euclid.islandMapData.layout(innerWidth, innerHeight).spots.find((s) => s.built));
    const end = Date.now() + 6000;
    while (Date.now() < end) {
      const c = await page.evaluate((x, y) => ({ n: document.querySelectorAll('canvas').length, screen: Euclid.screen, top: document.elementFromPoint(x, y).id }), spot.x, spot.y);
      if (c.screen === 'map' && c.n === 1) break;
      if (c.n === 2) { overlap++; if (c.top !== 'leaving') throw new Error('ASSERT: 消えるあいだ、タイトル画面が指を受け止める（' + c.top + '）'); }
      if (c.n === 2 && overlap === 1) await tap(spot);
    }
    st = await snap();
    assert(overlap > 0 && st.screen === 'map' && st.backHidden && st.canvases === 1, '地図に変わる。消えていくタイトル画面をさわっても、ゲームは始まらない');
    assert(st.spots.length === 11 && st.spots.filter((s) => s.built).length === 11, '場所は11。全部作ってある（ボス3つをふくむ）');
    await shot('map');
    assert(st.running === 1, `動いている画面は、地図の1つだけ（${st.running}）`);

    // ボスは、とびらが開くまではゆれるだけ
    for (const shut of st.spots.filter((s) => s.boss)) {
      await tap(shut);
      st = await snap();
      assert(st.screen === 'map' && st.wobble === shut.key && st.opening.length === 0, `${shut.key}: 攻略がたりないあいだは、とびらは閉じたまま（ゆれるだけ）`);
    }

    // 遊べる場所を押して、外で離す: 始まらない
    const first = st.spots.find((s) => s.built);
    await down(first.x, first.y); await sleep(30); await move(first.x, first.y + first.r * 3); await sleep(30); await up(); await sleep(80);
    st = await snap();
    assert(st.screen === 'map', '場所を押してから外で離すと、始まらない');

    const built = part === 'record' ? [] : st.spots.filter((s) => s.built && !s.boss);
    for (const sp of built) {
      console.log(`[${mode}] ${sp.key}`);
      await tap(sp);
      st = await until((s) => s.screen === sp.key);
      assert(st.screen === sp.key && st.atTitle && !st.backHidden && st.canvases === 1, `${sp.key}: 場所をタップすると、そのゲームのタイトルが出る（「ちず」ボタンが出る）`);
      await sleep(600);
      await shot(`${sp.key}-title`);
      // タイトルから始めて、遊びの画面にする
      await tap(st.titleButton);
      st = await until((s) => s.screen === sp.key && !s.atTitle, 3000);
      assert(!st.atTitle, `${sp.key}: はじめるボタンで遊びが始まる`);
      await sleep(700);
      await shot(`${sp.key}-play`);
      // 画面のまんなかを押したまま（ドラッグの途中で）、「ちず」ボタンが押されたことにする
      const vp = page.viewport();
      await down(vp.width / 2, vp.height / 2); await sleep(30); await move(vp.width / 2 + 30, vp.height / 2 + 20); await sleep(30);
      await page.evaluate(() => document.getElementById('toMap').click());
      await sleep(60);
      await up();
      st = await until((s) => s.screen === 'map');
      assert(st.screen === 'map' && st.backHidden && st.canvases === 1, `${sp.key}: 指を置いたまま地図へ戻っても、地図が出る`);
      await sleep(150);
      st = await snap();
      assert(st.screen === 'map', `${sp.key}: 戻ったあと、離した指で別の場所が始まらない`);
      // 入り直して、「ちず」ボタンを指（マウス）で押して戻る
      const again = st.spots.find((s) => s.key === sp.key);
      await tap(again);
      st = await until((s) => s.screen === sp.key);
      assert(st.screen === sp.key && st.atTitle, `${sp.key}: 同じゲームに入り直せる（タイトルから）`);
      await tap(st.back);
      st = await until((s) => s.screen === 'map');
      assert(st.screen === 'map' && st.backHidden, `${sp.key}:「ちず」ボタンを押すと、地図へ戻る`);
      assert(st.running === 1, `${sp.key}: 戻ったあと、動いている画面は地図の1つだけ（${st.running}）`);
    }

    await shot('map-end');

    // ===== 攻略の記録 =====
    if (part !== 'places') {
      st = await snap();
      assert(st.cleared.length === 0 && !st.wipe.shown, '攻略が無いあいだは、「きろくを けす」ボタンは出ない');
      // ゲームに渡された onClear を控えておく
      const hook = () => page.evaluate(() => {
        Object.values(Euclid.games).forEach((g) => { const make = g.create; g.create = (c, o) => { window.__onClear = o.onClear; return make(c, o); }; });
      });
      await hook();
      const clearGame = async (key, perfect) => {
        await tap((await snap()).spots.find((s) => s.key === key));
        let v = await until((s) => s.screen === key);
        assert(!v.wipe.shown, `${key}: ゲームの中では、「きろくを けす」ボタンは出ない`);
        await page.evaluate((p) => window.__onClear(p), !!perfect);
        await tap(v.back);
        return until((s) => s.screen === 'map');
      };
      st = await clearGame('treasure');
      assert(st.cleared.join() === 'treasure' && st.wipe.shown, '攻略して地図へ戻ると、はたが立ち、「きろくを けす」ボタンが出る');
      assert(st.perfect.length === 0, '星を落とした攻略では、ふつうのはた');
      st = await clearGame('laser', true);
      assert(st.perfect.join() === 'laser', '完璧に攻略すると、そのゲームだけ特別なはた');
      st = await clearGame('laser');
      assert(st.perfect.join() === 'laser', 'あとで星を落として攻略しても、特別なはたのまま');
      st = await clearGame('fold');
      assert(st.cleared.join() === 'fold,laser,treasure', '攻略が3つになる');
      await sleep(100); await shot('cleared-some');
      // 開き直す: 記録が残っている。ボタンは、タイトル画面が消えてから出る
      const reopen = async () => {
        await page.goto(URL);
        let v = await until((s) => s.screen === 'title' && s.button.shown, 4000);
        assert(!v.wipe.shown, 'タイトル画面では、「きろくを けす」ボタンは出ない');
        await sleep(500);
        await tap(v.button);
        v = await until((s) => s.canvases === 2, 8000);
        assert(v.canvases === 2 && !v.wipe.shown, 'タイトル画面が消えるあいだも、ボタンは出ない');
        return until((s) => s.screen === 'map' && s.canvases === 1, 8000);
      };
      st = await reopen();
      assert(st.cleared.join() === 'fold,laser,treasure' && st.perfect.join() === 'laser' && st.wipe.shown, '開き直しても、攻略と完璧の記録が残っている');
      // やめる: 消えない。確かめる画面の下の地図は、さわれない
      await tap(st.wipe);
      st = await until((s) => s.ask);
      assert(st.ask && st.cleared.length === 3, 'ボタンを押すと、確かめる画面が出る（まだ消えない）');
      await shot('wipe-ask');
      await tap(st.spots[0]);
      st = await snap();
      assert(st.screen === 'map' && st.ask, '確かめる画面が出ているあいだは、地図の場所をさわっても始まらない');
      await tap(st.no);
      st = await until((s) => !s.ask);
      assert(!st.ask && st.cleared.length === 3 && st.wipe.shown, '「やめる」なら、記録は残る');
      // 直接開いたゲームの攻略は、残さない
      // （main.js が create を呼ぶ前に、onClear を控えるしかけを入れる）
      await page.evaluateOnNewDocument(() => {
        if (!location.search.includes('game=')) return;
        let games;
        const euclid = window.Euclid = {};
        Object.defineProperty(euclid, 'games', { get: () => games, set: (v) => { if (games) return; games = v; let tile; Object.defineProperty(games, 'tile', { enumerable: true, get: () => tile, set: (t) => { const make = t.create; t.create = (c, o) => { window.__onClear = o.onClear; return make(c, o); }; tile = t; } }); } });
      });
      await page.goto(URL + '?game=tile');
      await until((s) => s.screen === 'tile');
      assert((await page.evaluate(() => { window.__onClear(true); return Euclid.lastClear; })) === 'tile', '?game= で開いたゲームも、攻略の知らせは出る');
      assert((await page.evaluate(() => Euclid.progress.list().length * 10 + Euclid.progress.perfects().length)) === 31, '?game= で開いたゲームの攻略は、記録に残さない');
      // 全部攻略: くぼみは全部光るが、ボスはまだ始まらない
      st = await reopen();
      await hook();
      assert(st.opening.length === 0, '島のゲームがそろうまで、とびらは開かない');
      const others = st.spots.filter((s) => s.built && !s.boss && !st.cleared.includes(s.key)).map((s) => s.key);
      // ボスと、その島のほかのゲーム
      const waiting = { shoot: ['treasure', 'pizza', 'triangle'], rail: ['laser', 'water'], pythagoras: ['shadow', 'tile', 'fold'] };
      for (const key of others) {
        st = await clearGame(key);
        const boss = Object.keys(waiting).find((b) => waiting[b].every((k) => st.cleared.includes(k)));
        if (boss) {
          assert(st.opening.join() === boss, `${key} で島のゲームがそろうと、地図へ戻ったときに、${boss} のとびらが開く動きを見せる`);
          await sleep(500); await shot(`door-opening-${boss}`);
          await sleep(2000); await shot(`door-open-${boss}`);
          delete waiting[boss];
        } else assert(st.opening.length === 0, `${key}: まだそろっていない島と、もう見せたとびらは、動かない`);
      }
      assert(Object.keys(waiting).length === 0, '3つの島の、ボスのほかのゲームを全部攻略した');
      assert(st.cleared.length === 8 && st.ship === null, 'ボスのほかの8つを攻略した（エンディングの船は、まだ来ない）');
      await sleep(100); await shot('cleared-all');
      // 開いたとびらからボスに入り、攻略すると、とびらにもはたが立つ
      for (const boss of ['shoot', 'rail', 'pythagoras']) {
        st = await clearGame(boss, boss === 'pythagoras'); // さいごのボスは、完璧に
        assert(st.cleared.includes(boss) && st.opening.length === 0, `${boss}: 開いたとびらからボスに入れて、攻略が記録に残る`);
      }
      assert(st.cleared.length === 11 && st.ship === 'coming', '11本を全部攻略すると、エンディングの船が来る（つづきは ending.play.js）');
      await sleep(100); await shot('cleared-boss');
      // 消す
      await tap(st.wipe);
      st = await until((s) => s.ask);
      await tap(st.yes);
      st = await until((s) => !s.ask && s.cleared && s.cleared.length === 0);
      assert(!st.ask && st.cleared.length === 0 && !st.wipe.shown && st.running === 1, '「消す」と、はたも光もなくなり、ボタンも消える');
      assert((await page.evaluate(() => Euclid.progress.perfects().length + Euclid.progress.doorsSeen().length + Euclid.progress.endingSeen().length)) === 0 && st.perfect.length === 0 && st.ship === null, '「消す」と、完璧の記録と、とびらと船を見せた記録も消え、船もいなくなる');
      await sleep(100); await shot('wiped');
      st = await reopen();
      assert(st.cleared.length === 0 && !st.wipe.shown, '消したあとは、開き直しても空のまま');
    }

    st = await snap();
    assert(st.cancels === 0, `pointercancel は起きていない（${st.cancels}）`);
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
