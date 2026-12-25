// エンディング「はたの船出」の通しプレイ（ヘッドレス Chrome で、index.html を file:// のまま開く）。
// 11本を攻略した記録を先に入れておき、地図に船が来る → 港で帆を上げる → 見送り → 花火 → 夜明け → 地図へ戻る、を通す。
// 途中で「ちず」ボタンでやめられること、見おわったあとも船が残ってもう一度見られること、記録の残り方、11本とも特別なはたのときの「金の船出」も確かめる。約2分。
//
// 使い方:
//   node e2e/ending.play.js <mouse|touch>
//
// 環境変数:
//   CHROME_PATH  Chrome の実行ファイル（既定: /usr/bin/google-chrome）
//   E2E_SHOTS    スクリーンショットを保存するディレクトリ（指定したときだけ撮る。撮ったら開いて見ること）
'use strict';
const path = require('path');
const fs = require('fs');
const { say } = require('../js/lang.js'); // 英語で流すとき（english.js）は、画面の字も英語
const run = require('./run.js');

const mode = process.argv[2];
if (mode !== 'mouse' && mode !== 'touch') {
  console.error('usage: node e2e/ending.play.js <mouse|touch>');
  process.exit(2);
}
const URL = 'file://' + path.resolve(__dirname, '../index.html');
const shotsDir = process.env.E2E_SHOTS || '';
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok', m); };
const TEN = ['treasure', 'pizza', 'triangle', 'shoot', 'laser', 'water', 'rail', 'shadow', 'tile', 'fold'];

run(async (browser) => {
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
  await page.evaluateOnNewDocument(() => {
    // __waiting: 動いている画面の数（map.play.js と同じ）。__held が true のあいだは、ゲームのコマを進めない（下の held）
    const waiting = window.__waiting = new Map();
    const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
    let last = 0;
    window.requestAnimationFrame = (f) => {
      const id = ++last, turn = (t) => { if (window.__held) { waiting.set(id, raf(turn)); return; } waiting.delete(id); f(t); };
      waiting.set(id, raf(turn));
      return id;
    };
    window.cancelAnimationFrame = (id) => { caf(waiting.get(id)); waiting.delete(id); };
    // iPad にだけある、音の扱いの設定のまね。'auto' のままだと、消音モードで鳴らない
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
  });
  if (mode === 'touch') await page.setViewport({ width: 820, height: 1180, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  else await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 1 });
  const cdp = await page.createCDPSession();
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `ending-${mode}-${name}.png`) }); };

  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  let finger = null;
  const down = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(x, y); await page.mouse.down(); } };
  const move = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(x, y); };
  const up = async () => { if (mode === 'touch') { await T('touchEnd', [finger]); finger = null; } else await page.mouse.up(); };
  const tap = async (p) => { await down(p.x, p.y); await sleep(40); await up(); await sleep(60); };

  // ゲームの時計を止めているあいだに act をする。場所や時刻を読んでから指が届くまでに、PC が混んでいると0.1〜0.4秒かかり、
  // そのあいだに風船は指の先から外れ、「出て0.5秒は効かない」ボタンは効くようになる（2026-12-26 に測った）。指は本物の入力のまま送る
  const hold = (on) => page.evaluate((v) => { window.__held = v; }, on);
  const held = async (act) => { await hold(true); const r = await act(); await hold(false); return r; };

  const snap = () => page.evaluate(() => {
    const out = { screen: Euclid.screen, canvases: document.querySelectorAll('canvas').length, running: window.__waiting.size, seen: Euclid.progress.endingSeen(), backHidden: document.getElementById('toMap').hidden, wipeHidden: document.getElementById('wipe').hidden };
    const b = document.getElementById('toMap').getBoundingClientRect();
    out.back = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    if (!Euclid.current) return out;
    const d = Euclid.current.debug;
    if (Euclid.screen === 'title') out.button = Object.assign({ shown: d.buttonShown() }, d.layout().button);
    if (Euclid.screen === 'map') {
      const s = Euclid.islandMapData.ship(innerWidth, innerHeight);
      out.ship = d.ship;
      out.goldShip = d.goldShip;
      out.at = { x: s.x, y: s.y - s.s * 0.5 };
      out.ready = d.onShip(out.at);
    }
    if (Euclid.screen === 'ending') Object.assign(out, { gold: d.gold, scene: d.state.scene, hoist: d.state.rope.hoist, pull: d.state.rope.pull, grip: d.grip(), button: d.button(), buttonShown: d.buttonShown() });
    return out;
  });
  const until = async (pred, ms, what) => {
    const end = Date.now() + ms;
    let st = await snap();
    while (!pred(st)) {
      if (Date.now() > end) throw new Error('ASSERT: 待っても来ない: ' + what + ' ' + JSON.stringify(st));
      await sleep(40);
      st = await snap();
    }
    return st;
  };
  const scene = (name, ms) => until((s) => s.scene === name, ms, name);
  // つなを、1回で引ける長さより長く引く
  const pull = async () => {
    const a = await snap();
    await down(a.grip.x, a.grip.y);
    for (let i = 1; i <= 10; i++) { await move(a.grip.x + i, a.grip.y + (a.grip.s * 0.55 * i) / 10); await sleep(16); }
    const b = await snap();
    await up();
    return { rose: b.hoist - a.hoist, hoist: b.hoist, pull: b.pull };
  };
  const fromTitle = async () => {
    await page.goto(URL);
    const v = await until((s) => s.screen === 'title' && s.button && s.button.shown, 5000, 'タイトル画面');
    await sleep(500);
    await tap(v.button);
    return until((s) => s.screen === 'map' && s.canvases === 1, 8000, '地図');
  };

  try {
    // 10本では、船は来ない
    await page.goto(URL);
    await page.evaluate((keys) => keys.forEach((k) => Euclid.progress.add(k)), TEN);
    let st = await fromTitle();
    assert(st.ship === null && !st.ready && st.seen.length === 0, '10本の攻略では、船は来ない');
    // さいごの1本
    await page.evaluate(() => Euclid.progress.add('pythagoras'));
    st = await fromTitle();
    assert(st.ship === 'coming' && st.seen.join() === 'ship', '11本を攻略して地図を開くと、船が来る（見せたことが記録に残る）');
    assert(await page.evaluate(() => Euclid.endingSound.ready()), '船をタップする前に、タイトル画面のタップで音が起きている（iPad では、船のタップでは起こせない）');
    await tap(st.at);
    st = await snap();
    assert(st.screen === 'map', '船が来る前にそこを押しても、始まらない');
    await shot('map-coming');
    st = await until((s) => s.ready, 6000, '船');
    await sleep(700); await shot('map-ship');
    // 船を押して、外で離す
    await down(st.at.x, st.at.y); await sleep(30); await move(st.at.x + 200, st.at.y + 40); await sleep(30); await up(); await sleep(60);
    assert((await snap()).screen === 'map', '船を押してから外で離すと、始まらない');
    await tap(st.at);
    st = await snap();
    assert(st.screen === 'ending' && st.scene === 'lift' && !st.backHidden && st.wipeHidden && st.canvases === 1, '船をタップすると、エンディングが始まる（「ちず」ボタンが出る）');
    await sleep(900); await shot('lift');
    // 途中でやめる
    await scene('port', 5000);
    await tap(st.back);
    st = await until((s) => s.screen === 'map', 1000, '地図');
    assert(st.ship === 'waiting' && st.ready && st.seen.join() === 'ship' && st.running === 1, '途中で「ちず」ボタンを押すと地図へ戻り、船は待っている');
    await sleep(200); await shot('map-waiting');
    await tap(st.at);
    st = await scene('port', 5000);
    await sleep(500); await shot('port');
    // 帆を上げる。つなから遠い所を引いても上がらない
    await down(st.grip.x, st.grip.y - st.grip.s * 1.5); await move(st.grip.x, st.grip.y); await up();
    assert((await snap()).hoist === 0, 'つなから遠い所を引いても、帆は上がらない');
    // 矢印の上のはしと下のはしを押しても、つなをつかめる（矢印をなぞる子がいる）
    for (const dy of [0, 0.435]) {
      await down(st.grip.x + st.grip.s * 1.12, st.grip.y + st.grip.s * dy);
      const held = await page.evaluate(() => Euclid.current.debug.state.grab !== null);
      await up();
      assert(held, `矢印の${dy ? '下' : '上'}のはしを押しても、つなをつかめる`);
    }
    const one = await pull();
    assert(Math.abs(one.rose * 1.3 - one.pull) < 0.001 && one.pull > 0.4, `引いた長さと、帆の上がった長さが同じ（${one.pull.toFixed(3)}・${(one.rose * 1.3).toFixed(3)}）`);
    await sleep(450); await shot('port-half');
    const two = await pull();
    assert(two.hoist > one.hoist && two.hoist < 1, '2回めでは、まだ上がりきらない');
    await sleep(450);
    assert((await pull()).hoist === 1, '3回引くと、帆が上がりきる');
    await sleep(700); await shot('port-full');
    // 見送り・花火は、見ているだけで進む
    await scene('shore', 5000);
    const session = () => page.evaluate(() => navigator.audioSession.type);
    assert(await session() === 'playback', 'エンディングのあいだは、iPad の消音モードでも鳴る設定になっている');
    // 音のボタン
    const mute = () => page.evaluate(() => {
      const b = document.getElementById('mute'), r = b.getBoundingClientRect(), s = Euclid.endingLastSound.debug.state();
      return { hidden: b.hidden, x: r.left + r.width / 2, y: r.top + r.height / 2, pressed: b.getAttribute('aria-pressed'), saved: Euclid.progress.muted(), running: s.running, gain: s.gain };
    });
    let m = await mute();
    assert(!m.hidden && m.running && m.gain > 0.8 && m.pressed === 'false', '船のタップから、音が鳴っている');
    await tap(m); await sleep(400); m = await mute();
    assert(m.gain < 0.01 && m.pressed === 'true' && m.saved && (await snap()).scene === 'shore', '音のボタンで音が消え、場面はそのまま進む');
    await shot('shore-muted');
    await tap(m); await sleep(400); m = await mute();
    assert(m.gain > 0.8 && m.pressed === 'false' && !m.saved, 'もう一度押すと、音が戻る');
    // 見送り: 役をさわると返事をする。描いている場所（spots）を、そのままさわる
    const passed = (sec) => page.waitForFunction((q) => Euclid.current.debug.since() >= q, { timeout: 15000, polling: 30 }, sec);
    const poke = (kind, i) => held(async () => {
      const p = await page.evaluate((k, n) => { const d = Euclid.current.debug, q = d.spots().find((s) => s.kind === k && s.i === n); return q && { x: q.x - (d.look().cam || 0), y: q.y }; }, kind, i);
      assert(p && p.x > 0 && p.y > 0, `${kind}${i} が画面の中にいる`);
      await tap(p);
      return page.evaluate((k, n) => { const a = Euclid.current.debug.tap.act(k, n, 0); return { on: a.on, face: a.face }; }, kind, i);
    });
    const count = (kind) => page.evaluate((k) => Euclid.current.debug.tap.count(k), kind);
    assert((await poke('statue', 0)).face === 1, '石像をさわると、びっくりする');
    await poke('statue', 0);
    assert((await poke('statue', 0)).face === 2, '石像を続けて3回さわると、へんな顔をする');
    await shot('shore-statue');
    assert((await poke('crab', 2)).on, 'カニをさわると、返事をする');
    await passed(4.6);
    assert((await poke('dragon', 0)).on && (await poke('dragon', 1)).on, '竜をさわると、火をはく');
    await tap(await page.evaluate(() => ({ x: innerWidth * 0.5, y: innerHeight * 0.08 })));
    assert(await count('sky') >= 1, '空をさわると、紙ふぶきが出る');
    await held(async () => tap(await page.evaluate(() => { const d = Euclid.current.debug, v = d.look(); return { x: v.ship.x - v.cam, y: v.ship.y }; })));
    assert(await page.evaluate(() => Euclid.current.debug.tap.ship(0).cheer), '見送りでも、船をさわると子どもがばんざい');
    // 船の前にある風船は、船が先に返事をするので、選ばない
    const [balloon, popped] = await held(async () => {
      const i = await page.evaluate(() => { const d = Euclid.current.debug, v = d.look(), q = d.spots().filter((s) => s.kind === 'balloon' && s.x - v.cam > 60 && s.x - v.cam < innerWidth - 60 && s.y > 80 && !Euclid.endingTap.onShip(s, v.ship)).pop(); return q ? q.i : null; });
      assert(i !== null, 'さわれる風船がある');
      return [i, (await poke('balloon', i)).on];
    });
    assert(popped, '風船をさわると、われる');
    await passed(await page.evaluate(() => Euclid.current.debug.since() + 0.05)); // 役の場所（spots）は、つぎのコマで描き直される
    assert(await page.evaluate((i) => !Euclid.current.debug.spots().some((s) => s.kind === 'balloon' && s.i === i), balloon), 'われた風船は、もう出ない');
    await shot('shore');
    await scene('night', 9000);
    assert(await count('sky') === 0 && await count('leaf') === 0, '場面が変わると、前の場面の返事は残らない');
    await passed(3.2);
    assert((await poke('mark', 0)).on, 'ならんだ花火のしるしをさわると、もう一度光る');
    assert((await poke('light', 1)).on && (await poke('boat', 0)).on, '灯台と小船をさわると、返事をする');
    await tap(await page.evaluate(() => ({ x: innerWidth * 0.5, y: innerHeight * 0.45 })));
    assert(await count('spark') >= 1 && await count('sky') === 0, '夜の空をさわると、紙ふぶきではなく、小さな火花が出る');
    await shot('night-touched');
    await passed(8.6); await shot('night-boss');
    await passed(12); await shot('night-all');
    assert(await page.evaluate(() => new Set(Euclid.current.debug.spots().filter((s) => s.kind === 'mark').map((s) => s.i)).size) === 11, 'さわっても、しるしの花火は11発のまま');
    assert((await snap()).seen.join() === 'ship', '夜明けまでは、見おわったことにしない');
    st = await scene('dawn', 8000);
    assert(st.seen.join() === 'ship,sail', '夜明けになると、見おわったことが記録に残る');
    // 出てすぐのボタンは、押しても地図へ戻らない（海を続けてたたいている子が、うっかり押さないように）。出たところで時計を止めて、押す
    await page.waitForFunction(() => Euclid.current.debug.buttonShown() && (window.__held = true), { timeout: 5000, polling: 16 });
    const shownFor = await page.evaluate(() => Euclid.current.debug.since() - Euclid.endingData.DAWN.BUTTON);
    assert(shownFor < 0.5, `ボタンが出てから0.5秒たたないうちに押す（${shownFor.toFixed(2)}秒）`);
    await tap((await snap()).button);
    st = await snap();
    await hold(false);
    assert(st.screen === 'ending', 'さいごのボタンは、出てすぐには効かない');
    await sleep(700); await shot('dawn');
    // さわった所が返事をする
    const touched = () => page.evaluate(() => {
      const d = Euclid.current.debug, w = innerWidth, h = innerHeight, t = d.since(), ship = Euclid.endingData.dawnShip(w, h, t);
      return { sky: d.tap.count('sky'), sea: d.tap.count('sea'), dolphin: d.tap.count('dolphin'), cheer: d.tap.ship(0).cheer, letters: Euclid.endingData.letters(w, h), at: { sky: { x: w * 0.5, y: h * 0.38 }, sea: { x: w * 0.55, y: h * 0.9 }, ship: { x: ship.x, y: ship.y } } };
    });
    const before = await touched();
    await tap(before.at.sky); await tap(before.at.sea); await tap(before.at.ship);
    let hit = await touched();
    assert(hit.sky >= 1 && hit.sea >= 1 && hit.cheer, '空をさわると紙ふぶき、海をさわると水しぶき、船をさわると子どもがばんざい');
    await sleep(120); await shot('dawn-touched');
    for (let i = 0; i < 4 && !hit.dolphin; i++) { await tap(before.at.sea); hit = await touched(); }
    assert(hit.dolphin >= 1, '海を何回かさわると、イルカがとぶ');
    // 字をなぞると、6文字とも順にはずむ。速さは、指が届いたその場で読む（コマごとに読むと、コマの間が長いときに見のがす）
    await page.evaluate(() => {
      const t = Euclid.current.debug.tap, hops = window.__hops = [];
      const read = () => { for (let i = 0; i < 6; i++) if (t.letter(i, 0).v < -3 && !hops.includes(i)) hops.push(i); };
      ['pointerdown', 'pointermove'].forEach((k) => window.addEventListener(k, read)); // canvas の受け口より、あとに呼ばれる
    });
    await down(before.letters[0].x, before.letters[0].y);
    for (const q of before.letters.slice(1)) { await sleep(80); await move(q.x, q.y); }
    await sleep(120); await up();
    assert((await page.evaluate(() => window.__hops.join())) === '0,1,2,3,4,5', '字をなぞると、6文字が順にはずむ');
    // 海から指をすべらせてボタンの上で離しても、地図へは戻らない
    await down(before.at.sea.x, before.at.sea.y); await move(st.button.x, st.button.y); await sleep(30); await up();
    assert((await snap()).screen === 'ending', '海から指をすべらせて、ボタンの上で離しても、地図へは戻らない');
    await tap(st.button);
    st = await snap();
    assert(st.screen === 'map' && st.canvases === 2 && st.wipeHidden && (await mute()).hidden, 'さいごのボタンで、夜明けが消えながら地図に変わる');
    const under = await page.evaluate((p) => document.elementFromPoint(p.x, p.y).id, st.at);
    assert(under === 'leaving', '消えるあいだは、上の画面が指を受け止める');
    st = await until((s) => s.canvases === 1, 3000, '消えきる');
    assert(st.ship === 'home' && st.running === 1 && st.backHidden && !st.wipeHidden, '地図には、帆を張った船が残る');
    await sleep(200); await shot('map-home');
    await sleep(700);
    assert(await session() === 'auto', '地図へ戻ると、その設定も元に戻る');
    // もう一度見られる。つなをはなさずに、上下に動かしても上がる
    await tap(st.at);
    st = await scene('port', 5000);
    await sleep(200);
    await down(st.grip.x, st.grip.y);
    for (let k = 0; k < 4; k++) for (const y of [0.15, 0.3, 0.5, 0.3, 0.1]) { await move(st.grip.x, st.grip.y + st.grip.s * y); await sleep(16); }
    await up();
    assert((await snap()).hoist === 1, 'もう一度見られる。つなをはなさずに、上下に動かしても上がりきる');
    await tap(st.back);
    st = await until((s) => s.screen === 'map', 1000, '地図');
    assert(st.ship === 'home', '見おわったあとは、途中でやめても、帆を張った船のまま');
    // 金の船出。特別なはたが10本では、ふつうのまま
    await page.evaluate((keys) => keys.forEach((k) => Euclid.progress.addPerfect(k)), TEN);
    st = await fromTitle();
    assert(st.ship === 'home' && !st.goldShip, '特別なはたが10本では、船は金にならない');
    await tap(st.at);
    assert(!(await snap()).gold, '特別なはたが10本では、いつものエンディング');
    await page.evaluate(() => Euclid.progress.addPerfect('pythagoras'));
    st = await fromTitle();
    assert(st.goldShip, '11本とも特別なはたになると、地図の船が金になる');
    await sleep(200); await shot('gold-map');
    await tap(st.at);
    st = await snap();
    assert(st.gold && st.scene === 'lift', '金の船をタップすると、金の船出が始まる');
    await page.waitForFunction(() => Euclid.current.debug.since() > 2.3, { timeout: 5000, polling: 16 }); await shot('gold-lift');
    await scene('port', 5000);
    await sleep(200); await shot('gold-port');
    for (let i = 0; i < 3; i++) { await pull(); await sleep(450); }
    assert((await snap()).hoist === 1, '金の船でも、つなを3回引くと帆が上がりきる');
    await sleep(300); await shot('gold-port-full');
    await scene('shore', 5000);
    await passed(1); // 場面が変わったコマでは、まだ役が描かれていない
    assert((await poke('statue', 0)).face === 1, '金の船出でも、石像をさわると、びっくりする');
    await passed(4.4); await shot('gold-shore');
    await scene('night', 12000);
    await passed(7.6); await shot('gold-night-boss');
    await passed(13); await shot('gold-night-all');
    assert(await page.evaluate(() => new Set(Euclid.current.debug.spots().filter((s) => s.kind === 'mark').map((s) => s.i)).size) === 11, '金の船出でも、しるしの花火は11発');
    await scene('dawn', 9000);
    await passed(3.8); await shot('gold-dawn');
    const spelled = await page.evaluate(() => Euclid.endingData.letters(innerWidth, innerHeight, true));
    for (const q of spelled) await tap(q);
    assert(spelled.map((q) => q.c).join('') === say('ありがとう') && await page.evaluate((n) => [...Array(n).keys()].every((i) => Euclid.current.debug.tap.letter(i, 1e9).lit < 1e9), spelled.length), `金の船出のさいごの字は「${say('ありがとう')}」で、どの字もさわると光る`);
    st = await snap();
    await tap(st.button);
    st = await until((s) => s.screen === 'map' && s.canvases === 1, 5000, '地図');
    assert(st.goldShip, '見おわると、金の船のまま地図へ戻る');
    // 記録を消すと、船も消える
    await page.evaluate(() => { document.getElementById('wipe').click(); document.getElementById('askYes').click(); });
    st = await snap();
    assert(st.ship === null && !st.goldShip && st.seen.length === 0, '「きろくを けす」で、船も消える');
    // 直接開く
    await page.goto(URL + '?game=ending&face=3');
    st = await snap();
    assert(st.screen === 'ending' && st.scene === 'night' && st.backHidden, '?game=ending&face=3 で、花火から始まる');
    assert(st.seen.length === 0 && !st.gold, '?game= では、記録に残さない');
    await page.goto(URL + '?game=ending&gold=1');
    assert((await snap()).gold, '?game=ending&gold=1 で、金の船出になる');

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
