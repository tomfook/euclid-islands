// 「夕日のトーテム」の通しプレイ（ヘッドレス Chrome で、index.html?game=shadow を file:// のまま開いて遊ぶ）。
//
// 使い方:
//   node e2e/shadow.play.js <mouse|touch> [seed]
//
// 環境変数:
//   CHROME_PATH  Chrome の実行ファイル（既定: /usr/bin/google-chrome）
//   E2E_SHOTS    スクリーンショットを保存するディレクトリ（指定したときだけ撮る。撮ったら開いて見ること）
//   E2E_SIZE     画面の大きさ（例: 390x844。既定は mouse が 1280x800、touch が 820x1180）
//
// ゲームの状態は、ゲームが出している動作確認用の窓（Euclid.current.debug）から読む。
'use strict';
const path = require('path');
const fs = require('fs');
const run = require('./run.js');
const Night = require('../js/shadow-night-levels.js'); // 問題は遊ぶたびに変わるので、夜の面の正解と外れは、出た問題から計算する

const mode = process.argv[2];
if (mode !== 'mouse' && mode !== 'touch') {
  console.error('usage: node e2e/shadow.play.js <mouse|touch> [seed]');
  process.exit(2);
}
const seed = process.argv[3] || (mode === 'mouse' ? 3 : 5);
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?game=shadow&seed=' + seed;
const shotsDir = process.env.E2E_SHOTS || '';
const size = (process.env.E2E_SIZE || (mode === 'touch' ? '820x1180' : '1280x800')).split('x').map(Number);
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok', m); };

run(async (browser) => {
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
  await page.setViewport({ width: size[0], height: size[1], deviceScaleFactor: 1, hasTouch: mode === 'touch', isMobile: mode === 'touch' });
  await page.goto(URL);
  await sleep(300);
  await page.evaluate(() => { window.__cancels = 0; document.getElementById('stage').addEventListener('pointercancel', () => window.__cancels++); });
  const cdp = await page.createCDPSession();
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `shadow-${mode}-${name}.png`) }); };

  // 昼の面・題名・さいごの場面の状態（night は、夜の面が動いている間だけ true）
  const snap = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state, Lv = Euclid.shadowLevels;
    const base = { night: !!d.night(), title: !!s.title, ending: !!s.ending, endingFor: s.ending ? d.now() - s.endingAt : 0, titleButton: d.titleButton(), faceStars: d.run.faces(), cancels: window.__cancels, unit: d.view.s };
    if (s.ending) base.kids = s.kids.map((k) => ({ x: k.x, at: d.P(k.x, k.h / 2), shadow: Lv.fireShadow(k.h, Math.abs(k.x), 3.3) }));
    if (s.title || s.ending || base.night) return base;
    const q = s.q;
    return Object.assign(base, {
      face: s.face, qi: s.qi, n: s.level.questions.length, max: s.level.max, q,
      blocks: s.blocks, column: Array.from({ length: 11 }, (_, y) => d.P(0, y)), pile: s.pile ? { n: s.pile.n, done: s.pile.done } : null, shadowTip: d.P(d.shade(d.piled()), 0),
      stick: d.P(s.stickX, 0), stickTop: d.P(s.stickX, q.h), stickTip: d.P(s.stickX + d.stickShade(), 0), stone: d.P(q.D, 0),
      turned: d.turned(), slope: d.stickShade() / q.h,
      solved: s.solved, miss: s.lastMiss, marks: s.marks.slice(), next: d.nextReady(), busy: d.busy(), button: d.button(), handle: d.handle(), demo: s.demo ? s.demo.kind : null, hint: d.hintText(),
    });
  });
  // 夜の面の状態
  const nsnap = () => page.evaluate(() => {
    const d = Euclid.current.debug.night();
    if (!d) return { night: false };
    const s = d.state, u = d.view.s;
    return {
      night: true, kind: s.kind, qi: s.qi, n: s.level.questions.length, intro: d.introOn(), stack: s.stack.slice(), d: s.d, lit: s.lit, auto: !!s.auto, show: d.showing() && d.showing().kind, showK: d.showing() && d.showing().k, missed: s.missed,
      solved: s.solvedAt >= 0, marks: s.marks.slice(), next: d.nextReady(), button: d.button(), hint: d.hintText(), unit: u, can: d.canIgnite(), douse: d.canDouse(), tag: d.fireTag(), fire: d.firePoint(), mid: d.floor(0, 17),
      hole: s.q.hole, pieces: s.q.pieces.map((p, i) => Object.assign({ at: { x: s.pos[i].x, y: s.pos[i].y - p.h * u * 0.4 }, box: [s.pos[i].x - p.b * u / 2, s.pos[i].y - p.h * u, s.pos[i].x + p.b * u / 2, s.pos[i].y], fitAt: d.fitPlace(i) }, p)),
    };
  });
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  let finger = null;
  const down = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(x, y); await page.mouse.down(); } };
  const move = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(x, y); };
  const up = async () => { if (mode === 'touch') { await T('touchEnd', [finger]); finger = null; } else await page.mouse.up(); };
  const tap = async (p) => { await down(p.x, p.y); await sleep(40); await up(); await sleep(60); };
  // 条件が満たされるまで状態を読み直す。時間切れなら最後の状態を返す
  const untilOf = async (read, pred, ms) => {
    const end = Date.now() + ms;
    let st = await read();
    while (!pred(st) && Date.now() < end) { await sleep(30); st = await read(); }
    return st;
  };
  const until = (pred, ms = 3000) => untilOf(snap, pred, ms);
  const nuntil = (pred, ms = 15000) => untilOf(nsnap, pred, ms);
  const goNext = async () => {
    const st = await until((s) => s.next, 12000);
    if (!st.next) throw new Error('ASSERT: 次へのボタンが出ない');
    await tap(st.button);
  };
  // a から b まで引く。途中の状態を check で見る（false を返したら、あとで分かる）
  const drag = async (a, b, opt = {}) => {
    await down(a.x, a.y); await sleep(30);
    let clean = true;
    for (let i = 1; i <= 10; i++) {
      await move(a.x + ((b.x - a.x) * i) / 10, a.y + ((b.y - a.y) * i) / 10);
      await sleep(15);
      if (opt.check && !opt.check(await snap())) clean = false;
    }
    if (opt.shot) await shot(opt.shot);
    await up(); await sleep(60);
    return Object.assign(await snap(), { clean });
  };
  // つむ段の数を n にする（指は少しずれる）
  const setBlocks = async (n) => {
    const s0 = await until((s) => !s.busy, 8000);
    const a = s0.column[s0.blocks], b = s0.column[n];
    const s1 = await drag({ x: a.x + 4, y: a.y + 0.2 * s0.unit }, { x: b.x - 6, y: b.y + 0.35 * s0.unit }, { check: (s) => Number.isInteger(s.blocks) && !s.pile });
    if (s1.blocks !== n || !s1.clean) throw new Error(`ASSERT: ${n}段にならない（${s1.blocks}）`);
    return s1;
  };
  const buildIt = async () => {
    let s0 = await until((s) => !s.busy, 8000);
    await tap(s0.button);
    s0 = await until((s) => s.pile && !s.pile.done, 1500);
    if (!s0.pile) throw new Error('ASSERT: 積みはじめない');
    return until((s) => s.pile && s.pile.done, 8000);
  };
  // くぼみの先と棒の先を結ぶ線を、トーテムの所までのばした高さ（画面の点から読む）
  const readHeight = (s) => {
    const rise = (s.stick.y - s.stickTop.y) / Math.abs(s.stickTip.x - s.stick.x);
    return Math.round((Math.abs(s.stone.x - s.column[0].x) * rise) / s.unit);
  };

  // 棒の先とトーテムの先の、上の角の扇の中の色（画面の点）。どちらもピンクなら true
  const pinkFans = () => page.evaluate(() => {
    const d = Euclid.current.debug, q = d.state.q, c = document.querySelector('#stage canvas') || document.querySelector('canvas');
    const tip = d.P(q.D, 0);
    return [d.P(q.stick, q.h), d.P(0, q.H)].map((top) => {
      const half = Math.atan2(tip.x - top.x, tip.y - top.y) / 2; // 真下と、光の線の、まんなかの向き
      const r = d.view.s * 0.35, k = d.view.dpr;
      const [R, G, B] = c.getContext('2d').getImageData(Math.round((top.x + Math.sin(half) * r) * k), Math.round((top.y + Math.cos(half) * r) * k), 1, 1).data;
      return R > 180 && R - G > 60 && B > G;
    });
  });

  // 夜の面の、当たったあと: 火の前の小さい形と、かべの大きい形の、てっぺんから inset だけ下の色
  const bothColors = (inset) => page.evaluate((inset) => {
    const d = Euclid.current.debug.night(), s = d.state, Lv = Euclid.shadowNightLevels, c = document.querySelector('canvas');
    const small = Lv.heightOf(s.stack.map((i) => s.q.pieces[i])), big = Lv.heightOf(s.q.hole);
    return [[d.floor(0, s.d), small], [d.wall(0, 0), big]].map(([foot, h]) =>
      Array.from(c.getContext('2d').getImageData(Math.round(foot.x * d.view.dpr), Math.round((foot.y - (h - inset) * d.view.s) * d.view.dpr), 1, 1).data).slice(0, 3));
  }, inset);
  // 面2の ますの線が見えているか。下から1本めの横の線と、そのすぐ下の ますの中との、明るさの差。板（list の番号）と、かべの形の順
  // big: かべの形の ますが、板の ますごと大きくなっているか（当たったあと）
  const grids = async (list, big) => {
    const all = await page.evaluate((list, big) => {
      const d = Euclid.current.debug.night(), s = d.state, u = d.view.s, c = document.querySelector('canvas').getContext('2d'), CELL = Euclid.shadowNightLevels.CELL;
      const light = (x, y) => { const p = c.getImageData(Math.round(x * d.view.dpr), Math.round(y * d.view.dpr), 1, 1).data; return p[0] + p[1] + p[2]; };
      const at = list.map((i) => ({ x: s.pos[i].x, y: s.pos[i].y, cell: CELL, l: s.q.pieces[i] }));
      const w = d.wall(0, 0), k = big ? s.q.hole[0].b / s.q.pieces[list[0]].b : 1;
      at.push({ x: w.x, y: w.y, cell: CELL * k, l: s.q.hole[0] });
      return at.map((g) => {
        const half = (g.l.b + ((g.l.t - g.l.b) * g.cell) / g.l.h) / 2; // 1本めの線の所での、形のはばの半分
        const y = g.y - g.cell * u;
        // 線の上の数か所で読み、いちばんはっきりした所を使う（まんなかには友だちがいて、振る手が線をかくすことがある）。形のふちと、たての線の上は、よける
        const found = [0.9, 0.75, 0.65, 0.55, 0.4, 0.3].filter((v) => {
          const n = (g.l.b / 2 - half * v) / g.cell;
          return Math.abs(n - Math.round(n)) > 0.12 && (1 - v) * half * u > 3;
        }).map((v) => {
          const x = g.x - half * v * u;
          let dark = Infinity;
          for (let j = -2; j <= 2; j++) dark = Math.min(dark, light(x, y + j));
          return light(x, y + 5) - dark;
        });
        return found.length ? Math.max(...found) : null;
      });
    }, list, big);
    // 読む点が1つも残らないと、「ますが無い」の確かめが、何も読まずに通ってしまう
    if (all.includes(null)) throw new Error(`ASSERT: ますの線を読む点が無い（${all}）`);
    return all;
  };
  // 面3の ますの、たての線が見えているか。形の段ごとに、たての線と、その左右の明るさの差（線が明るいとプラス）の、まんなかの値。2ますより せまい段は null
  //   1本めの線だけを読むと、画面が小さいとき、形のふちや角の扇に当たる（スマホの横向き。2026-12-25）ので、どの線も読む
  //   what: 'pieces'（板の1まいずつ）/ 'stack'（積んだ形）/ 'hole'（石）/ 'big'（積んだ形が、かべで大きくなったもの）。by は、ますの大きさが、板の ますの何ばいか
  const lines = (what, by = 1) => page.evaluate((what, by) => {
    const d = Euclid.current.debug.night(), s = d.state, u = d.view.s, dpr = d.view.dpr, canvas = document.querySelector('canvas');
    const { data, width } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height); // 読む点が多いので、1回で写す
    const light = (x, y) => { const k = (Math.round(y * dpr) * width + Math.round(x * dpr)) * 4; return data[k] + data[k + 1] + data[k + 2]; };
    const size = Euclid.shadowNightLevels.BUILD_CELL * by;
    const pile = (foot, list) => { let y = 0; return list.map((l) => { const at = { x: foot.x, y: foot.y - y * u, l }; y += l.h; return at; }); };
    const all = what === 'pieces' ? s.q.pieces.map((l, i) => ({ x: s.pos[i].x, y: s.pos[i].y, l }))
      : what === 'stack' ? pile(d.floor(0, s.d), s.stack.map((i) => s.q.pieces[i]))
        : pile(d.wall(0, 0), what === 'hole' ? s.q.hole : s.stack.map((i) => s.q.pieces[i]).map((l) => ({ b: l.b * by, t: l.t * by, h: l.h * by })));
    // かべの形は、火の前に積んだ板にかくれることがある。かくれた点は読まない
    const own = s.stack.map((i) => s.q.pieces[i]), foot = d.floor(0, s.d);
    const hidden = (px, py) => {
      const v = (foot.y - py) / u;
      return (what === 'hole' || what === 'big') && v > -1 && v < Euclid.shadowNightLevels.heightOf(own) + 1 && Math.abs(px - foot.x) < (Euclid.shadowNightLevels.widthAt(own, Math.max(0, v - 1)) / 2 + 1) * u;
    };
    // さいごの問題は、当たったあと、上の角と地面の角に扇が出る。扇の上は読まない（扇の半径は js/shadow-night.js の TIP と BASE）
    const fans = [];
    if (s.q.free && (what === 'stack' || what === 'big')) {
      const low = all[0], high = all[all.length - 1];
      fans.push({ x: high.x, y: high.y - high.l.h * u, r: 6 }, { x: low.x - (low.l.b / 2) * u, y: low.y, r: 3 }, { x: low.x + (low.l.b / 2) * u, y: low.y, r: 3 });
    }
    const onFan = (px, py) => fans.some((f) => Math.hypot(px - f.x, py - f.y) < f.r * u + 7);
    return all.map(({ x, y, l }) => {
      const n = Math.round(l.b / size);
      if (n < 2) return null;
      const found = [];
      for (let i = 1; i < n; i++) for (let v = 0.04; v < 0.97; v += 0.04) {
        const dx = -l.b / 2 + i * size;
        const h = l.h * v, half = (l.b + (l.t - l.b) * v) / 2;
        const off = Math.abs(h / size - Math.round(h / size)) * size * u; // よこの線からの遠さ
        if ((half - Math.abs(dx)) * u < 7 || off < 3) continue;
        const px = x + dx * u, py = y - h * u;
        if (hidden(px, py) || onFan(px, py)) continue;
        const side = (light(px - 5, py) + light(px + 5, py)) / 2;
        found.push([-1, 0, 1].map((j) => light(px + j, py) - side).sort((a, b) => Math.abs(b) - Math.abs(a))[0]);
      }
      found.sort((a, b) => a - b);
      return found.length ? Math.round(found[Math.floor(found.length / 2)]) : null;
    });
  }, what, by);
  const seen = (list, test) => { const v = list.filter((x) => x !== null); return v.length > 0 && v.every(test); };
  const isPink = ([R, G, B]) => R > 180 && R - G > 60 && B > G;

  try {
    let st = await snap();
    assert(st.title, 'タイトル画面から始まる');
    await sleep(700); await shot('title');
    await tap(st.titleButton);

    // ===== 面1: 夕方。かげの先を、くぼみにはめる =====
    console.log(`[${mode}] 面1`);
    st = await until((s) => !s.title);
    assert(st.face === 1 && st.n === 4 && !st.pile && st.busy && Math.abs(st.blocks - st.q.H) >= 2, '面1から始まる。はじめの数は、答えとちがう');
    const high = st.slope;
    await sleep(200); await shot('f1-banner');
    await tap(st.button);
    st = await until((s) => s.turned > 0.4, 6000);
    assert(!st.pile && st.turned < 1, '日が沈んでいる間は、まだ積めない');
    await shot('f1-sink');
    st = await until((s) => s.demo === 'height', 8000);
    assert(st.demo === 'height' && st.slope > high * 1.5, '日が沈んで棒の影がのびたあと、段の数を決めるおてほんが出る');
    await sleep(900); await shot('f1-start');
    const lengths = [];
    const answers = [];
    const flips = new Set();
    const slopes = [];
    for (let i = 0; i < 4; i++) {
      st = await until((s) => s.face === 1 && s.qi === i && !s.busy, 9000);
      const q = st.q;
      lengths.push(q.h);
      answers.push(q.H);
      flips.add(q.flip);
      slopes.push(st.slope);
      assert(Math.abs(st.stickTip.x - st.stone.x) < 0.5, `問題${i + 1}: 棒（${q.h}段）の影の先は、くぼみの先に合っている`);
      if (i === 0) {
        const x0 = st.stick.x;
        st = await drag(st.stickTop, { x: st.stickTop.x + 2 * st.unit, y: st.stickTop.y });
        assert(Math.abs(st.stick.x - x0) < 0.01, '棒は、動かせない');
        // 数のバッジの上下の三角を押すと、1段ずつ動く
        const arrow = (s, dir) => ({ x: s.handle.x, y: s.handle.y - dir * (s.handle.r + 9) });
        await setBlocks(2);
        await sleep(700);
        await tap(arrow(await snap(), 1));
        assert((await snap()).blocks === 3, '上の三角を押すと、1段ふえる');
        await sleep(700);
        await tap(arrow(await snap(), -1));
        assert((await snap()).blocks === 2, '下の三角を押すと、1段へる');
        await sleep(700);
        const same = arrow(await snap(), 1);
        await tap(same); await tap(same);
        assert((await snap()).blocks === 4, '同じ所を続けて押すと、同じ向きに2段動く（逆の三角に当たらない）');
        await sleep(700);
        const far = arrow(await snap(), -1);
        for (let k = 0; k < 5; k++) await tap(far);
        assert((await snap()).blocks === 1, '押しすぎても、1段で止まる');
        await sleep(700);
        const from = arrow(await snap(), 1);
        st = await drag(from, { x: from.x, y: from.y - 2 * st.unit });
        assert(st.blocks === 3, '三角から引いても、取っ手として動く');
        await setBlocks(q.H - 1);
        st = await buildIt();
        assert(!st.solved && st.miss === -1 && st.marks[0] === null && Math.abs(st.shadowTip.x - st.stone.x) > 0.5 * st.unit, '1段少ないと、影の先がくぼみにとどかない');
        await sleep(700); await shot('f1-miss');
        // 積んだままの間、ボタンは「くずす」。押すと点線の図にもどり、もう1回押すと積む
        assert(/くずして、つみなおそう/.test(st.hint), '外れたら、くずして積みなおすことを言う');
        await tap(st.button);
        st = await snap();
        assert(!st.pile && st.blocks === q.H - 1, '外れたあとのボタンは、積まずに、くずす');
        assert(/どこに あたるかな/.test(st.hint) && !/のばし|むすん/.test(st.hint), 'くずしたあとのヒントは、考え方をたずねる（線を引っぱれるようには言わない）');
        await sleep(300); await shot('f1-undone');
        // 外れる向きは2つある。1段多いほうも試す
        await setBlocks(q.H + 1);
        st = await buildIt();
        const past = (st.shadowTip.x - st.stone.x) * Math.sign(st.stone.x - st.column[0].x);
        assert(!st.solved && st.miss === 1 && st.marks[0] === null && past > 0.5 * st.unit && /とおりすぎた/.test(st.hint), '1段多いと、影の先がくぼみを通りすぎる');
        await sleep(700); await shot('f1-miss-over');
      }
      assert(readHeight(st) === q.H, `問題${i + 1}: くぼみと棒の先を結ぶ線を目でのばすと、${q.H}段と読める`);
      await setBlocks(q.H);
      await shot(`f1-q${i + 1}`);
      st = await buildIt();
      assert(st.solved && st.marks[i] === (i === 0 ? 'hit' : 'star') && Math.abs(st.shadowTip.x - st.stone.x) < 0.5, `問題${i + 1}: ${q.H}段で、影の先がくぼみにはまる${i === 0 ? '（3回めなので星はつかない）' : '。1回なので星'}`);
      await sleep(1100); await shot(`f1-swell${i + 1}`);
      st = await until((s) => /とがりかたは おなじ/.test(s.hint), 4000);
      assert(/とがりかたは おなじ/.test(st.hint), `問題${i + 1}: 棒の小さい三角が大きくなって、トーテムの三角に重なる`);
      assert((await pinkFans()).join() === 'true,true', `問題${i + 1}: 上の角（ピンク）が、棒の先とトーテムの先の2か所に出る`);
      await shot(`f1-same${i + 1}`);
      if (i === 0 || i === 3) { await sleep(1500); await shot(`f1-wood${i + 1}`); }
      await goNext();
      if (i === 1) { await until((s) => s.turned > 0.45, 3000); await shot('f1-sink3'); }
    }
    assert(lengths.every((h) => h === 1) && flips.size === 1, '棒は、どの問題でも1段。太陽はずっと同じほう');
    assert([3, 4].includes(answers[0]) && new Set(answers).size >= 3 && answers.every((H, i) => H >= 2 && H <= 5 && H !== answers[i - 1]), `答えは2段から5段。1問めは3段か4段で、同じ数は続かない（${answers}）`);
    assert(slopes.every((v, i) => !i || v > slopes[i - 1] * 1.1), `日は問題ごとに沈み、影が長くなる（1段の影が ${slopes.map((v) => v.toFixed(2)).join(' → ')}）`);

    // ===== 面2: 夜。板を1まい選ぶ =====
    console.log(`[${mode}] 面2`);
    let nt = await nuntil((s) => s.night, 3000);
    assert(nt.night && nt.kind === 'pick' && nt.n === 2 && nt.intro && nt.lit < 0.3, '面1のあとは夜。集めたまきに、これから火がつく');
    assert(/まき/.test(nt.hint), 'まきで、たき火をする話が出る');
    await sleep(500); await shot('f2-banner');
    nt = await nuntil((s) => /どうなる/.test(s.hint) && s.lit === 1);
    await sleep(2600); await shot('f2-intro');
    nt = await nuntil((s) => !s.intro);
    await sleep(1900); await shot('f2-start');
    const npull = async (a, b, hold) => {
      await down(a.x, a.y);
      for (let i = 1; i <= 10; i++) { await move(a.x + ((b.x - a.x) * i) / 10, a.y + ((b.y - a.y) * i) / 10); await sleep(16); }
      if (hold) await hold();
      await up(); await sleep(60);
      return nsnap();
    };
    // 合わないことを見せて止まる所を、終わるまで集める
    let missHints = [];
    const watchMiss = async (name) => {
      missHints = [];
      const seen = [];
      const end = Date.now() + 15000;
      nt = await nsnap();
      while (nt.auto && !nt.missed && Date.now() < end) { // 面3では、影がそのまま残る
        if (nt.show && !seen.includes(nt.show)) { seen.push(nt.show); missHints.push(nt.hint); await sleep(300); await shot(`${name}-${nt.show}`); }
        await sleep(30);
        nt = await nsnap();
      }
      return seen;
    };
    for (let i = 0; i < 2; i++) {
      nt = await nuntil((s) => s.qi === i && !s.solved);
      const right = nt.pieces.findIndex((p) => p.fitAt !== null);
      const seenGrid = await grids([0, 1, 2], false);
      assert(!nt.stack.length && seenGrid.length === 4 && seenGrid.slice(0, 3).every((g) => g > 25) && Math.abs(seenGrid[3]) < 10, `問題${i + 1}: 選ぶ前から、3まいの板に ますが見えていて、石には無い（線の濃さ ${seenGrid.map(Math.round)}）`);
      if (i === 1) {
        // 横の合う所と、高さの合う所が、別々に見える外れの板
        const kinds = nt.pieces.map((p) => Night.stops([p], nt.hole).map((x) => x.kind));
        const wrong = kinds.findIndex((k) => k.length === 2);
        nt = await npull(nt.pieces[wrong].at, nt.mid);
        assert(nt.stack[0] === wrong && nt.auto && !nt.solved, '合わない板は、自分で動いて見せる');
        const seen = await watchMiss('f2-miss');
        assert(seen.join() === kinds[wrong].join() && !nt.solved && nt.marks[1] === null, `横の合う所と、高さの合う所が、別々に見える（${seen}）`);
        assert(/^よこを あわせると、たかさが .+\n.*ほそながさが ちがうね$/.test(missHints[seen.indexOf('foot')]) && /^たかさを あわせると、よこが .+\n.*ほそながさが ちがうね$/.test(missHints[seen.indexOf('height')]), '横と高さの、どちらを合わせても合わないことと、ほそながさがちがうことを言う');
        await sleep(300);
        assert(/どこに おいても、ほそながさは かわらない/.test((await nsnap()).hint), '置く所を変えても変わらないことを言う');
        await tap(nt.pieces[right].at); // タップでも運べる
      } else await npull(nt.pieces[right].at, nt.mid);
      nt = await nuntil((s) => s.solved);
      assert(nt.solved && nt.marks[i] === (i ? 'hit' : 'star') && Math.abs(nt.d - nt.pieces[right].fitAt) < 1e-6, `問題${i + 1}: 合う板は、ちょうどの所で止まって扉が開く`);
      await sleep(700); await shot(`f2-fit${i + 1}`);
      const k = nt.hole[0].b / nt.pieces[right].b;
      assert(nt.hint === `ぴったり！ よこも たても ${k}ばい\nおおきく なっても、ほそながさは おなじ！`, `問題${i + 1}: よこも たても 同じだけ（${k}ばい）大きくなったことを言う`);
      await sleep(1800); await shot(`f2-cells${i + 1}`);
      nt = await nuntil((s) => s.next);
      const grid = await grids([right], true);
      assert(grid.length === 2 && grid.every((g) => g > 25), `問題${i + 1}: 扉が開いたあとも、同じ数の ますが、小さい板と大きい形の2か所に残る（線の濃さ ${grid.map(Math.round)}）`);
      await shot(`f2-open${i + 1}`);
      await tap(nt.button);
    }

    // ===== 面3: 夜。板を積む =====
    console.log(`[${mode}] 面3`);
    nt = await nuntil((s) => s.kind === 'build' && s.lit === 0);
    assert(nt.kind === 'build' && nt.n === 4 && !nt.stack.length, '面3: 火が小さくなって、板を積むところから');
    await sleep(1800); await shot('f3-start');
    const find = (c) => nt.pieces.findIndex((p) => p.b === c.b && p.t === c.t && p.h === c.h);
    const put = async (c) => {
      nt = await nsnap();
      const i = find(c);
      const top = nt.stack.reduce((a, k) => a + nt.pieces[k].h, 0);
      const was = nt.stack.length;
      nt = await npull(nt.pieces[i].at, { x: nt.mid.x + 5, y: nt.mid.y - (top + nt.pieces[i].h * 0.4 + 2) * nt.unit });
      if (nt.stack.length !== was + 1 || nt.stack[was] !== i || nt.auto) throw new Error('ASSERT: 板が積めない ' + JSON.stringify(c));
      await sleep(250);
    };
    const clear = async () => {
      nt = await nsnap();
      while (nt.stack.length) { await tap(nt.pieces[nt.stack[nt.stack.length - 1]].at); await sleep(250); nt = await nsnap(); }
    };
    // 出た問題から、外れの積み方と、合う積み方を作る
    const plan = (i, q) => {
      const all = [];
      const go = (used) => { if (used.length) all.push(used); if (used.length < Night.MAX_STACK) q.pieces.forEach((p) => { if (!used.includes(p)) go(used.concat([p])); }); };
      go([]);
      const good = all.filter((s) => Night.solves(s, q.hole)).sort((a, b) => b.length - a.length || Night.heightOf(b) - Night.heightOf(a))[0];
      const rows = q.hole.map((l) => q.pieces.filter((p) => Night.same([p], [l])).sort((a, b) => a.h - b.h)); // 石の段と同じ形の板
      return [
        () => ({ good, bad: [good[0], rows[1][0]], why: '大きい板と小さい板をまぜると合わない' }),
        () => ({ good, bad: [rows[0].find((p) => p !== good[0]), good[1]], why: '同じ形でも、大きさのそろわない足では合わない' }),
        () => ({ good, bad: rows.map((r) => r[0]), why: 'ぜんぶ小さい板でも合わない' }),
        () => ({ good, bad: [good[2]], why: '三角1まいは、小さすぎてとどかない' }),
      ][i]();
    };
    for (let i = 0; i < 4; i++) {
      nt = await nuntil((s) => s.qi === i && s.lit === 0);
      await sleep(250);
      nt = await nsnap();
      assert(nt.pieces.every((p) => p.box[0] >= 0 && p.box[2] <= size[0] && p.box[1] >= 0 && p.box[3] <= size[1]), `問題${i + 1}: 板は、ぜんぶ画面の中にある`);
      const { good, bad, why } = plan(i, nt);
      let on = await lines('pieces');
      assert(seen(on, (v) => v < -20), `問題${i + 1}: 積む前から、板に ますが見えている（線の濃さ ${on}）`);
      on = await lines('hole');
      assert(seen(on, (v) => Math.abs(v) < 8), `問題${i + 1}: 石には、ますが無い（${on}）`);
      await tap(nt.fire);
      assert(!(await nsnap()).auto, '何も積まないうちは、火がつかない');
      for (const c of bad) await put(c);
      await sleep(200); await shot(`f3-q${i + 1}`);
      nt = await nsnap();
      await tap(i % 2 ? nt.tag : nt.fire);
      assert((await nsnap()).auto, '火をタップすると、もえあがる');
      const kinds = await watchMiss(`f3-miss${i + 1}`);
      assert(kinds.length === 1 && !nt.solved, `問題${i + 1}: ${why}（${kinds}）`);
      if (i === 3) assert(await page.evaluate(() => Euclid.lastClear) === null, 'さいごの問題が解けるまでは、攻略にならない');
      if (i < 3) {
        assert(kinds[0] === 'foot' && /^したの だんは ぴったり！/.test(missHints[0]), '下の段が合う所で止まって、ほかの段に目を向ける');
        await sleep(2500);
        nt = await nsnap();
        assert(nt.auto && nt.show === 'foot' && nt.lit === 1 && /いしの ますと そろうかな/.test(nt.hint), '外れた影は、板をさわるまで残る');
        on = await lines('hole', nt.showK);
        assert(seen(on, (v) => v > 60), `外れたときだけ、影の ますが石の上までのびて、なんます分かを数えられる（線の明るさ ${on}）`);
        await shot(`f3-count${i + 1}`);
      } else assert(kinds[0] === 'small' && /もっと つんで/.test(nt.hint), '形は合っているので、もっと積むように言う');
      nt = await nsnap();
      assert(nt.douse, `問題${i + 1}: 外れて火がついている間は、「ひを けす」が出る`);
      await shot(`f3-lit${i + 1}`);
      const kept = nt.stack.join();
      // 火がついている間のタップは、どこをさわっても、火が消えるだけ（ふだ・ござの板・積んだ板）
      const rest = nt.pieces.findIndex((p, k) => !nt.stack.includes(k));
      await tap([nt.tag, nt.pieces[rest].at, nt.pieces[nt.stack[0]].at, nt.tag][i]);
      nt = await nsnap();
      assert(!nt.auto && nt.can && nt.stack.join() === kept, `問題${i + 1}: 火が消えて、積む番にもどる。板は、乗りも外れもしない`);
      if (i === 0) assert(/つんだ いたを タップすると、ござに もどるよ/.test(nt.hint), 'まだ板を外したことがない子には、外し方を言う');
      await sleep(500); await shot(`f3-out${i + 1}`);
      await clear();
      if (i === 1) {
        // かさを先に置いて、あとから足を下に差しこむ
        await put(good[1]);
        nt = await nsnap();
        const leg = find(good[0]);
        nt = await npull(nt.pieces[leg].at, { x: nt.mid.x, y: nt.mid.y - nt.unit });
        assert(nt.stack[0] === leg && nt.stack.length === 2, '足を、かさの下に差しこめる');
        await sleep(300);
      } else for (const c of good) await put(c);
      nt = await nsnap();
      await tap(nt.fire);
      nt = await nuntil((s) => s.solved);
      assert(nt.solved && nt.marks[i] === 'hit', `問題${i + 1}: 大きさのそろった積み方で、影がぴったりはまる`);
      if (i === 3) assert(await page.evaluate(() => Euclid.lastClear) === 'shadow', 'さいごの問題が解けた瞬間に、攻略になる');
      await sleep(700); await shot(`f3-fit${i + 1}`);
      nt = await nuntil((s) => s.next);
      const big = nt.hole[0].b / nt.pieces[nt.stack[0]].b;
      const both = [await lines('stack'), await lines('big', big)];
      assert(both.every((l) => seen(l, (v) => v < -20)), `問題${i + 1}: 扉が開いたあとも、同じ数の ますが、小さい形と大きい形の2か所に残る（線の濃さ ${both.join(' / ')}）`);
      if (i < 3) assert(nt.hint.endsWith(Number.isInteger(big) ? `どの だんも、よこも たても ${big}ばい！` : 'どの だんも、おなじだけ おおきく なった！'), `問題${i + 1}: どの段も同じだけ大きくなったことを言う（${big}ばい）`);
      if (i === 3) assert((await bothColors(4)).every(isPink), '問題4: 上の角（ピンク）が、積んだ小さい山と大きい山の2か所に残る');
      await shot(`f3-open${i + 1}`);
      await tap(nt.button);
    }

    // ===== さいご: まつり =====
    st = await until((s) => s.ending);
    assert(st.ending && !st.night && st.faceStars.join() === '3,1,0', `面3のあとは、まつりへ。星は、面1で3つ・面2で1つ・面3で0（${st.faceStars}）`);
    await sleep(1800); await shot('ending');
    // 火の影は、立つ場所で変わる
    st = await snap();
    assert(st.kids.length === 6, '扉から出てきた友だちが、6人ともいる');
    const k0 = st.kids[3];
    st = await drag({ x: k0.at.x, y: k0.at.y }, { x: k0.at.x + 0.9 * st.unit, y: k0.at.y });
    assert(st.kids[3].x > k0.x + 0.6 && st.kids[3].shadow > k0.shadow * 1.3, '火から遠ざけると、影が長くなる');
    await sleep(200); await shot('ending-far');
    st = await until((s) => s.endingFor > 3.6, 6000);
    await tap(st.titleButton);
    st = await until((s) => s.title);
    assert(st.title, 'ボタンでタイトルへ戻る');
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
