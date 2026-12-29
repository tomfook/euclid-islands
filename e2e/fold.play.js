// 「まつりの切り紙」の通しプレイ（ヘッドレス Chrome で、index.html?game=fold を file:// のまま開いて遊ぶ）。
//
// 使い方:
//   node e2e/fold.play.js <mouse|touch> [seed]
//
// 環境変数:
//   CHROME_PATH  Chrome の実行ファイル（既定: /usr/bin/google-chrome）
//   E2E_SHOTS    スクリーンショットを保存するディレクトリ（指定したときだけ撮る。撮ったら開いて見ること）
//   E2E_SIZE     画面の大きさ（例: 390x844）
'use strict';
const path = require('path');
const fs = require('fs');
const { say } = require('../js/lang.js'); // 英語で流すとき（english.js）は、画面の字も英語
const puppeteer = require('puppeteer-core');

const mode = process.argv[2];
if (mode !== 'mouse' && mode !== 'touch') {
  console.error('usage: node e2e/fold.play.js <mouse|touch> [seed]');
  process.exit(2);
}
const seed = process.argv[3] || (mode === 'mouse' ? 5 : 9);
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?game=fold&seed=' + seed;
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const shotsDir = process.env.E2E_SHOTS || '';
const size = (process.env.E2E_SIZE || (mode === 'touch' ? '820x1180' : '1280x800')).split('x').map(Number);
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok', m); };

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    const logs = [];
    page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
    page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
    await page.setViewport({ width: size[0], height: size[1], deviceScaleFactor: 1, hasTouch: mode === 'touch', isMobile: mode === 'touch' });
    await page.goto(URL);
    await sleep(400);
    // 画面に出ている文字を集める（1コマぶん）
    await page.evaluate(() => {
      const P = CanvasRenderingContext2D.prototype, fill = P.fillText;
      let cur = [];
      P.fillText = function (t) { cur.push(t); return fill.apply(this, arguments); };
      const loop = () => { if (cur.length) { window.__texts = cur; cur = []; } requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    });
    const cdp = await page.createCDPSession();
    const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `fold-${mode}-${size.join('x')}-${name}.png`) }); };
    const snap = () => page.evaluate(() => {
      const d = Euclid.current.debug, s = d.state, L = Euclid.foldLevels;
      const r = s.round;
      return {
        title: s.title, done: !!s.done, phase: s.phase, i: s.roundIndex, n: s.rounds.length, hung: s.hung.length, stars: d.starCount(),
        face: s.face, kind: r && r.kind, side: r && r.side, now: s.side, way: r && r.way, limit: r && r.limit, sides: r && r.sides, left: r && d.left(), ways: d.wayButtons(), paints: d.paints(), paint: r && r.paint, caption: r && !s.title ? d.caption() : '', card: r && r.limit ? d.countCard() : null, texts: window.__texts || [], cuts: r && r.cuts, free: r && !r.target,
        path: s.path ? s.path.length : 0, history: s.history ? s.history.length : 0, snip: !!s.snip, hover: s.hover || null,
        canCut: d.canCut(), canOpen: d.canOpen(), canUndo: d.canUndo(), nextReady: d.nextReady(),
        result: s.result ? { ok: s.result.ok, star: s.result.star, free: s.result.free } : null,
        shape: s.keep && r ? L.keyOf(L.unfold(s.side, s.keep)) : '', target: r && r.target ? L.keyOf(r.target) : '',
        buttons: { start: d.titleButton(), open: d.openButton(), undo: d.undoButton(), next: d.nextButton() },
        boxes: d.boxes(), view: { w: d.view.w, h: d.view.h },
      };
    });
    const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    let finger = null;
    const down = async (p) => { if (mode === 'touch') { finger = { x: p.x, y: p.y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(p.x, p.y); await page.mouse.down(); } };
    const move = async (p) => { if (mode === 'touch') { finger = { x: p.x, y: p.y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(p.x, p.y); };
    const up = async () => { if (mode === 'touch') { await T('touchEnd', []); finger = null; } else await page.mouse.up(); };
    const tap = async (p) => { await down(p); await sleep(40); await up(); await sleep(40); };
    const until = async (pred, what, ms = 4000) => {
      const end = Date.now() + ms;
      let st = await snap();
      while (!pred(st) && Date.now() < end) { await sleep(25); st = await snap(); }
      if (!pred(st)) throw new Error('TIMEOUT: ' + what + ' ' + JSON.stringify({ phase: st.phase, i: st.i, path: st.path, history: st.history }));
      return st;
    };
    const px = (p) => page.evaluate((p) => Euclid.current.debug.toScreen(p), p);
    const drag = async (a, b) => {
      await down(a);
      for (let k = 1; k <= 6; k++) { await move({ x: a.x + (b.x - a.x) * k / 6, y: a.y + (b.y - a.y) * k / 6 }); await sleep(12); }
      await up();
    };
    // 1か所切る。how: 'drag'（点から点へ引っぱる）/ 'tap'（点を順にタップ）。
    // 指は、点の間かくの0.3ずつ、たてよこにずらす（ずれたタップで、となりの点までのびないことも確かめる）
    const cut = async (pts, how) => {
      const before = await until((s) => s.canCut, '切れる');
      const q = [];
      for (const p of pts) { const s = await px(p); const k = before.boxes.sheet.k * 0.3; q.push({ x: s.x + k, y: s.y - k }); }
      if (how === 'tap') {
        await tap(q[0]);
        await until((s) => s.path === 1, 'はじめの点');
        for (let k = 1; k < q.length; k++) { await tap(q[k]); if (k < q.length - 1) await until((s) => s.path === k + 1, 'つぎの点'); }
      } else {
        for (let k = 1; k < q.length; k++) { await drag(q[k - 1], q[k]); if (k < q.length - 1) await until((s) => s.path === k + 1, 'つぎの点'); }
      }
      return until((s) => s.history === before.history + 1 && !s.snip, '切れて落ちる');
    };
    // 一筆でなぞる（角でも指を離さない。おてほんの手と同じ動き）。wobble: 指のゆれ（点の間かくに対する割合）
    const trace = async (pts, wobble, release = true) => {
      const k = (await snap()).boxes.sheet.k;
      const q = [];
      for (const p of pts) q.push(await px(p));
      await down(q[0]);
      let n = 0;
      for (let i = 1; i < q.length; i++) {
        const a = q[i - 1], b = q[i], steps = Math.max(6, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 12));
        for (let j = 1; j <= steps; j++) {
          const w = wobble * k * Math.sin(n++ * 0.9);
          await move({ x: a.x + (b.x - a.x) * j / steps + w, y: a.y + (b.y - a.y) * j / steps - w });
          await sleep(8);
        }
      }
      if (release) await up();
    };
    const open = async () => {
      const st = await until((s) => s.canOpen, 'ひらくボタン');
      await tap(st.buttons.open);
      return until((s) => s.nextReady, '開いた結果');
    };

    await shot('title');
    await tap((await snap()).buttons.start);
    let st = await until((s) => !s.title, '始まる');
    assert(st.kind === 'free' && st.free, 'はじめの1まいは、見本なし');
    st = await until((s) => s.phase === 'cut', '折りおわる');
    await sleep(2700); // ふだが消えて、おてほんの手が動いている
    await shot('free-demo');
    assert(!st.canOpen && !st.canUndo, '切る前は、ひらく・もどすが出ない');
    const at = (side, u, v) => page.evaluate((s, u, v) => Euclid.foldLevels.at(s, u, v), side, u, v);
    const sq = [];
    for (const [u, v] of [[0, 2], [2, 2], [2, 5], [0, 5]]) sq.push(await at(st.side, u, v));

    // 紙のまんなかからは切りはじめられない
    await tap(await px(await at(st.side, 2, 4)));
    assert((await snap()).path === 0, '紙のまんなかからは、切りはじめられない');
    // もどす: 点を1つずつ、切った所もまるごと
    await drag(await px(sq[0]), await px(sq[1]));
    st = await until((s) => s.path === 2, '1本');
    await shot('free-path');
    await tap(st.buttons.undo); st = await until((s) => s.path === 1, 'もどす');
    await tap(st.buttons.undo); st = await until((s) => s.path === 0, 'もどす');
    const whole = st.shape;
    st = await cut(sq, 'drag');
    assert(st.shape !== whole, '切ると、紙の形が変わる');
    await tap(st.buttons.undo); st = await until((s) => s.history === 0, '切った所をもどす');
    assert(st.shape === whole, '「もどす」で、切る前の紙にもどる');
    st = await cut(sq, 'tap');
    assert(true, '点を順にタップしても切れる');
    await tap(st.buttons.undo); st = await until((s) => s.history === 0, 'もどす');
    // 一筆でなぞっても、点ごとに離したときと同じ形に切れる。まっすぐな線は、途中の点で曲がらない
    const lines = [[[0, 2], [2, 4], [0, 6]], [[0, 2], [2, 2], [2, 5], [0, 5]], [[0, 3], [2, 1], [3, 3], [0, 7]], [[0, 1], [4, 4]], [[0, 2], [3, 4], [0, 6]]];
    for (const line of lines) {
      const pts = [];
      for (const [u, v] of line) pts.push(await at(st.side, u, v));
      const want = await page.evaluate((side, c) => { const L = Euclid.foldLevels; return L.keyOf(L.unfold(side, L.cutAll(side, [c]))); }, st.side, pts);
      for (const wobble of [0, 0.12]) {
        await trace(pts, wobble);
        st = await until((s) => s.history === 1 && !s.snip, '一筆で切れる ' + JSON.stringify(line));
        assert(st.shape === want, `一筆でなぞって切れる ${JSON.stringify(line)}（指のゆれ ${wobble}）`);
        await tap(st.buttons.undo); st = await until((s) => s.history === 0 && s.canCut, 'もどす');
      }
    }
    await trace([sq[0], sq[1], sq[2]], 0, false);
    st = await until((s) => s.path >= 2, '一筆の途中');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await up(); await sleep(60);
    assert((await snap()).path === 0, '一筆の途中で指が取られたら、押す前にもどる');
    st = await cut(sq, 'tap');
    await shot('free-cut');
    st = await open();
    assert(st.result.free && st.result.ok && !st.result.star, '見本なしの紙は、開くだけ（星はつかない）');
    await sleep(500); await shot('free-open');
    await tap(st.buttons.next);

    for (let i = 1; i < st.n; i++) {
      st = await until((s) => s.i === i && s.phase === 'cut', `${i}問め`);
      console.log(`[${mode}] ${i}: ${st.kind} ${st.side}`);
      await shot(`r${i}-${st.kind}`);
      const wrongFirst = i === 2 || i === 3;
      if (wrongFirst) {
        // 2問めは、1問めと同じ側（折り目）を切ってしまう。3問めは、折り目の反対の側に同じ四角をあける
        const flip = await page.evaluate((side, c) => { const L = Euclid.foldLevels; return c.map((p) => { const u = Math.abs((L.vertical(side) ? p.x : p.y) - 4), v = L.vertical(side) ? p.y : p.x; return L.at(side, 4 - u, v); }); }, st.side, st.cuts[0]);
        await cut(flip, 'drag');
        st = await open();
        assert(!st.buttons.next.r && st.texts.includes(say('もういちど')), 'ちがったときは、字のある「もういちど」');
        assert(!st.result.ok && !st.result.star && st.hung === i, '折り目と反対の側を切ると、見本とちがう形に開く（つるされない）');
        await sleep(400); await shot(`r${i}-wrong`);
        await tap(st.buttons.next);
        st = await until((s) => s.phase === 'cut' && s.history === 0, '新しい紙');
        assert(st.i === i && st.shape === whole, '「もういちど」で、同じ問題を新しい紙でやり直す');
      }
      // 切る順番は、問題の書き方と逆にする回もある
      const cuts = i % 2 ? st.cuts : st.cuts.slice().reverse().map((c) => c.slice().reverse());
      for (const c of cuts) {
        if (i % 2) { const h = (await until((s) => s.canCut, '切れる')).history; await trace(c, 0.12); await until((s) => s.history === h + 1 && !s.snip, '一筆で切れる'); } else await cut(c, 'tap');
      }
      st = await snap();
      assert(st.shape === st.target, '切った紙を開くと、見本と同じになるはず');
      await shot(`r${i}-cut`);
      st = await open();
      assert(st.buttons.next.r >= 30 && !st.texts.includes(say('もういちど')), '同じに開いたら、次へ進むのは丸い▶');
      assert(st.result.ok && st.result.star === !wrongFirst, `見本と同じに開く（星: ${st.result.star}）`);
      await sleep(300); await shot(`r${i}-open`);
      await tap(st.buttons.next);
      await until((s) => s.hung === i + 1, 'ひもにつるされる');
    }
    st = await until((s) => s.done, 'おわりの画面');
    assert(st.hung === 7 && st.stars === 4, `7まいつるされて、星は4つ（${st.stars}）`);
    await sleep(2000); await shot('done');
    await tap(st.buttons.next);

    // ---- 面2「どこで おる？」 ----
    const choose = async (way) => {
      const st = await until((s) => s.phase === 'choose', '折り方を選ぶ');
      await tap(st.ways.find((b) => b.key === way));
      return until((s) => s.phase === 'cut' && s.now === st.sides[way], '折る ' + way);
    };
    for (let i = 0; i < 6; i++) {
      st = await until((s) => s.face === 1 && s.i === i && s.phase === 'choose', `面2の${i + 1}問め`);
      console.log(`[${mode}] 面2-${i}: ${st.kind} ${st.way} ${st.side}`);
      st = await until((s) => s.texts.includes(String(s.limit)) && s.texts.includes(say('かい')), '切れる回数の札');
      assert(!st.canCut && !st.canOpen, '折り方を選ぶまでは切れない。切れる回数が札に出ている');
      const c = st.card, sh = st.boxes.sheet, sm = st.boxes.sample;
      const apart = (b) => Math.abs(c.x - b.x) >= (c.w + b.size) / 2 || Math.abs(c.y - b.y) >= (c.h + b.size) / 2;
      assert(c.w >= 60 && c.x + c.w / 2 <= st.view.w && c.x - c.w / 2 >= 0 && c.y - c.h / 2 >= 0 && apart(sh) && apart(sm), `札は画面の中にあり、紙にも見本にも重ならない（はば ${Math.round(c.w)}）`);
      if (i === 0) { await sleep(2100); await down(st.ways.find((b) => b.key === 'Q')); await sleep(120); }
      await shot(`w${i}-${st.kind}`);
      if (i === 0) { await move({ x: st.view.w / 2, y: st.view.h / 2 }); await up(); await sleep(60); assert((await snap()).phase === 'choose', 'ボタンの外で離すと、折らない'); }
      const wrongFold = i === 0;
      if (wrongFold) {
        // 折り方をまちがえて、同じ切り方をする
        const other = st.way === 'V' ? 'H' : 'V';
        await choose(other);
        const wrong = await page.evaluate((to, from, cuts) => {
          const L = Euclid.foldLevels;
          // 折り目からの長さと、折り目にそった長さを読み、ちがう折り目の側に同じ形を置く
          return cuts[0].map((p) => { const v = L.vertical(from); return L.at(to, Math.abs((v ? p.x : p.y) - 4), v ? p.y : p.x); });
        }, st.sides[other], st.side, st.cuts);
        await cut(wrong, 'tap');
        st = await snap();
        st = await until((s) => s.texts.includes(String(s.limit - 1)), '札の数字');
        assert(st.left === st.limit - 1, '切ると、札の数字がへる');
        st = await open();
        assert(!st.result.ok && !st.result.star, '折り方をまちがえると、見本とちがう形に開く');
        await sleep(300); await shot(`w${i}-wrong`);
        await tap(st.buttons.next);
        st = await until((s) => s.phase === 'choose', '折る前の紙');
      }
      if (st.kind === 'four2') {
        // 4つ折りの見本を「たて」で折る。たてでも左右は合っているが、決まった回数では切りきれない
        await choose('V');
        const part = await page.evaluate((to, from, c) => c.map((p) => {
          const L = Euclid.foldLevels; // 4つ折りのときと同じ切り方を、残っている側の上下どちらかに置く
          return L.at(to, Math.abs(p.x - 4), p.y);
        }), st.sides.V, st.side, st.cuts[1]);
        await cut(part, 'tap');
        await cut(part.map((p) => ({ x: p.x, y: 8 - p.y })), 'tap');
        st = await snap();
        assert(st.left === 0 && st.caption === 'ひらいて みよう', '回数を使いきった');
        await sleep(700); await shot(`w${i}-V-cut`);
        st = await open();
        assert(!st.result.ok && !st.result.star, '4つ折りの見本は、たてだけでは回数が足りない');
        await sleep(1200); await shot(`w${i}-V-open`);
        await tap(st.buttons.next);
        st = await until((s) => s.phase === 'choose', '折る前の紙');
      }
      if (st.kind === 'none' || st.kind === 'four') {
        // 開く前なら、選び直しても星はなくならない
        await choose('A');
        await shot(`w${i}-A`);
        const k = await page.evaluate((side) => [Euclid.foldLevels.at(side, 3, 0), Euclid.foldLevels.at(side, 8, 3)], st.sides.A);
        await cut(k, 'drag');
        st = await snap();
        await tap(st.buttons.undo); await until((s) => s.history === 0, 'もどす');
        await tap(st.buttons.undo); st = await until((s) => s.phase === 'choose', '折る前までもどる');
        assert(true, '「もどす」で、折り方を選ぶところまでもどれる');
      }
      st = await choose(st.way);
      await shot(`w${i}-folded`);
      const cuts = i % 2 ? st.cuts : st.cuts.slice().reverse().map((c) => c.slice().reverse());
      for (const c of cuts) {
        if (i % 2) { const h = (await until((s) => s.canCut, '切れる')).history; await trace(c, 0.08); await until((s) => s.history === h + 1 && !s.snip, '一筆で切れる'); } else await cut(c, 'tap');
      }
      st = await snap();
      assert(st.left === 0 && st.shape === st.target, '決まった回数で、見本と同じになる');
      await drag(await px(st.cuts[0][0]), await px(st.cuts[0][1]));
      assert((await snap()).path === 0, '回数を使いきったら、もう切れない');
      await sleep(700); await shot(`w${i}-cut`);
      await tap(st.buttons.open);
      await sleep(st.way === 'Q' ? 550 : 300); await shot(`w${i}-opening`);
      st = await until((s) => s.nextReady, '開いた結果');
      assert(st.result.ok && st.result.star === !(wrongFold || st.kind === 'four2'), `見本と同じに開く（星: ${st.result.star}）`);
      await sleep(300); await shot(`w${i}-open`);
      await tap(st.buttons.next);
      await until((s) => s.hung === i + 1, 'ひもにつるされる');
    }
    st = await until((s) => s.done, '面2のおわり');
    assert(st.hung === 6 && st.stars === 4, `6まいつるされて、星は4つ（${st.stars}）`);
    await sleep(1800); await shot('done2');
    await tap(st.buttons.next);

    // ---- 面3「じゆうに つくろう」 ----
    const works = [['E', [[[4, 1], [3, 1], [2, 0]], [[1, 1], [2, 1], [2, 2]]]], ['Q', [[[0, 2], [2, 2], [2, 0]], [[4, 3], [3, 4]]]], ['A', [[[2, 2], [5, 3], [5, 5]]]],
      ['N', [[[0, 2], [5, 2], [5, 3], [0, 3]]]], ['V', [[[0, 3], [2, 1], [3, 3], [0, 7]]]], ['Z', [[[3, 0], [4, 2], [5, 0]]]]];
    for (let i = 0; i < 6; i++) {
      const [way, cuts] = works[i];
      st = await until((s) => s.face === 2 && s.i === i && s.phase === 'choose', `面3の${i + 1}まいめ`);
      console.log(`[${mode}] 面3-${i}: ${way}`);
      if (i === 0) await sleep(2100);
      const want = (i * 3 + 1) % 7;
      await tap(st.paints[want]);
      st = await until((s) => s.paint === want, '紙の色');
      await shot(`f${i}-choose`);
      const lay = async () => {
        const s = await choose(way);
        for (const c of cuts) { const pts = []; for (const [u, v] of c) pts.push(await at(s.sides[way], u, v)); await cut(pts, 'tap'); }
      };
      await lay();
      await sleep(700); await shot(`f${i}-cut`);
      st = await snap();
      if (way === 'E') { await tap(st.buttons.open); await sleep(250); await shot('f0-opening1'); await sleep(850); await shot('f0-opening2'); st = await until((s) => s.nextReady, '開く'); } else st = await open();
      assert(st.result.free && !st.result.star, `${way}: 開く（星はない）`);
      if (i === 0) {
        await tap(st.buttons.undo);
        await until((s) => s.phase === 'choose' && s.hung === 0 && s.paint === want, 'もういちど');
        assert(true, '「もういちど」で、かざらずに作り直せる。紙の色はそのまま');
        await lay();
        st = await open();
      }
      await sleep(900); await shot(`f${i}-open`);
      st = await snap();
      assert(!st.buttons.next.r && st.texts.includes(say('かざる')) && st.texts.includes(say('もういちど')), '面3は、「かざる」と「もういちど」を字で選ぶ');
      if (i === 5) assert(await page.evaluate(() => Euclid.lastClear) === null, 'さいごの問題が解けるまでは、攻略にならない');
      await tap(st.buttons.next);
      await until((s) => s.hung === i + 1, 'かざる');
    }
    st = await until((s) => s.done, '面3のおわり');
    assert(st.buttons.next.r >= 30, 'さいごに題名へ戻るのも、丸い▶');
    assert(st.hung === 6, '6まいかざると、おまつりがはじまる');
    assert(await page.evaluate(() => Euclid.lastClear) === 'fold', 'さいごの問題が解けた瞬間に、攻略になる');
    await sleep(2600); await shot('done3');
    await tap(st.buttons.next);
    st = await until((s) => s.title, '題名へもどる');
    await sleep(700); await shot('title-after');

    // 指が取られたとき（ほかの画面へ切りかわった）: 押す前にもどり、つづきができる
    await tap(st.buttons.start);
    st = await until((s) => s.phase === 'cut' && !s.title, '2回め');
    const a = await px(await at(st.side, 0, 2)), b = await px(await at(st.side, 2, 3));
    await down(a); await move(b); await sleep(50);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await up(); await sleep(80);
    st = await snap();
    assert(st.path === 0 && st.canCut, '指が取られたら、押す前にもどる');
    const errs = logs.filter((l) => /PAGEERROR|error/i.test(l));
    assert(errs.length === 0, `コンソールにエラーなし${errs.length ? ': ' + errs.join(' / ') : ''}`);
    console.log('PASS', mode);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
