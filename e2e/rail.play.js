// 「合わせ鏡と 三つ子の竜」の通しプレイ（ヘッドレス Chrome で、index.html?game=rail を file:// のまま開いて遊ぶ）。
// 面1: 動かさずに投げると入らない → 竜を動かして食べさせる → 3切れいっぺん → 3つめを選ぶ（大きすぎる組は、どう動かしても入らない →
// 小さい組は食べられるが、まだすいている → ちょうどの組）。途中で、竜の上で放してものらない・さわると道が1本だけはっきりする・
// 席から席へ動かすと入れかわる・投げたあとは動かせない、も確かめる。
// 面2: 5切れから3つ → 6切れを2回（小さい組を先に食べさせて行きづまり、「1回 もどす」でやり直す）。面3: 9切れを3回（少ない組の△と、2回もどすのも確かめる）。さいごに攻略になり、題名へ。
// 合わせ鏡の間は、毎コマ、食べた三角が動かないことを確かめる。
//
// 使い方:
//   node e2e/rail.play.js <mouse|touch> [seed] [1|2|3 その面だけ]
//
// 環境変数:
//   CHROME_PATH  Chrome の実行ファイル（既定: /usr/bin/google-chrome）
//   E2E_SHOTS    スクリーンショットを保存するディレクトリ（指定したときだけ撮る。撮ったら開いて見ること）
//   E2E_SIZE     画面の大きさ（例: 1024x768）
//
// ゲームの状態は、ゲームが出している動作確認用の窓（Euclid.current.debug）から読む。
'use strict';
const path = require('path');
const fs = require('fs');
const run = require('./run.js');
const L = require('../js/rail-levels.js');

const mode = process.argv[2];
if (mode !== 'mouse' && mode !== 'touch') {
  console.error('usage: node e2e/rail.play.js <mouse|touch> [seed] [1|2|3]');
  process.exit(2);
}
const seed = process.argv[3] || (mode === 'mouse' ? 4 : 7);
const only = Number(process.argv[4] || 0);
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?game=rail&seed=' + seed + (only ? '&face=' + only : '');
const shotsDir = process.env.E2E_SHOTS || '';
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok', m); };

run(async (browser) => {
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
  const size = (process.env.E2E_SIZE || (mode === 'touch' ? '820x1180' : '1280x800')).split('x').map(Number);
  await page.setViewport({ width: size[0], height: size[1], deviceScaleFactor: 1, hasTouch: mode === 'touch', isMobile: mode === 'touch' });
  await page.goto(URL);
  await sleep(300);
  await page.evaluate(() => { window.__cancels = 0; document.getElementById('stage').addEventListener('pointercancel', () => window.__cancels++); });
  const cdp = await page.createCDPSession();
  let shotN = 0;
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `ra-${mode}-${String(shotN++).padStart(2, '0')}-${name}.png`) }); };

  const snap = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state;
    const base = { title: s.title, titleButton: d.titleButton(), cancels: window.__cancels, clear: Euclid.lastClear, stars: d.run.faces(), perfect: Euclid.lastPerfect };
    if (s.title) return base;
    const t = s.throwing, g = d.geom();
    return Object.assign(base, {
      face: s.face, i: s.stepIndex, kind: s.step.kind, fix: s.step.fix, stock: s.stock.map((q) => ({ a: q.a, gone: q.gone })), pick: s.pick.slice(), v: s.v.map((q) => ({ x: q.x, y: q.y })),
      g: g, next: Euclid.railLevels.nextButton(g, s.v), needs: d.needs(), ready: d.ready(), idle: d.idle(), canUndo: d.canUndo(), cleared: s.clearAt !== null, msg: s.msg, shade: s.shade.slice(),
      log: s.log.map((l) => ({ key: l.key, ok: l.ok, under: l.under })), hint: d.hintLines(), bubbles: [0, 1, 2].map(d.bubbleAt),
      throwing: t && { since: d.now() - t.at, over: t.over === null ? null : d.now() - t.over, good: t.good, plan: !!t.plan },
    });
  });
  const until = async (pred, ms = 9000) => {
    const end = Date.now() + ms;
    let st = await snap();
    while (!pred(st) && Date.now() < end) { await sleep(40); st = await snap(); }
    return st;
  };

  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  let finger = null;
  const down = async (p) => { if (mode === 'touch') { finger = { x: p.x, y: p.y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(p.x, p.y); await page.mouse.down(); } };
  const move = async (p) => { if (mode === 'touch') { finger = { x: p.x, y: p.y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(p.x, p.y); };
  const up = async () => { if (mode === 'touch') { await T('touchEnd', []); finger = null; } else await page.mouse.up(); };
  const tap = async (p) => { await down(p); await sleep(40); await up(); await sleep(60); };
  const drag = async (a, b, release = true) => {
    await down(a); await sleep(20);
    for (let i = 1; i <= 6; i++) { await move({ x: a.x + ((b.x - a.x) * i) / 6, y: a.y + ((b.y - a.y) * i) / 6 }); await sleep(15); }
    await sleep(30);
    if (release) { await up(); await sleep(60); }
  };
  const mid = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  const inTray = (st, i) => ({ x: st.g.slots[i].x, y: st.g.slots[i].y - st.g.sliceR * 0.6 });
  const onSeat = (st, k) => ({ x: st.g.seats[k].x, y: st.g.seats[k].y - st.g.seatR * 0.6 });
  // 大きさ a の、まだのせていないスイカ
  const free = (st, a) => st.stock.findIndex((q, i) => q.a === a && !q.gone && !st.pick.includes(i));

  // 大きさ a のスイカを、空いた席（無ければ k）へドラッグしてのせる
  const load = async (a, k) => {
    let st = await snap();
    const i = free(st, a), to = k === undefined ? st.pick.indexOf(null) : k;
    await drag(inTray(st, i), onSeat(st, to));
    st = await until((s) => s.pick[to] === i, 1500);
    if (st.pick[to] !== i) throw new Error(`ASSERT: ${a}度のスイカが席${to}にのらない（${st.pick}）`);
    return st;
  };

  // 竜を1ぴきずつ、いちばん口の足りる所へドラッグする。食べられる形になったか
  const pose = async () => {
    for (let r = 0; r < 5; r++) {
      const st = await snap(), g = st.g;
      if (L.margin(st.v, st.needs) >= -L.TOL) return true;
      let best = null;
      for (let i = 0; i < 3; i++) {
        for (let x = g.R; x < g.w; x += 13) {
          for (let y = g.top; y < g.floor; y += 13) {
            const c = L.room(g, { x, y });
            if (st.v.some((o, j) => j !== i && Math.hypot(o.x - c.x, o.y - c.y) < g.R * L.APART + 2)) continue;
            const u = st.v.slice(); u[i] = c;
            const m = L.margin(u, st.needs);
            if (!best || m > best.m) best = { m, i, c };
          }
        }
      }
      await drag(st.v[best.i], best.c);
    }
    const st = await snap();
    return L.margin(st.v, st.needs) >= -L.TOL;
  };

  // 投げて、終わるまで待つ。合わせ鏡の間、三角が動かないかを毎コマ見る
  const fire = async (name) => {
    let st = await snap();
    const v0 = st.v;
    if (!st.ready) throw new Error('ASSERT: 投げられない');
    await tap(mid(st.g.throwBtn));
    st = await until((s) => s.throwing, 1500);
    if (!st.throwing) throw new Error('ASSERT: 「なげる！」で投げられない');
    const watch = page.evaluate((v) => new Promise((done) => {
      const s = Euclid.current.debug.state;
      let bad = 0, n = 0, plan = false;
      (function f() {
        if (!s.throwing) return done({ bad, n, plan });
        plan = plan || !!s.throwing.plan;
        n++;
        if (s.v.some((q, i) => q.x !== v[i].x || q.y !== v[i].y)) bad++;
        requestAnimationFrame(f);
      })();
    }), v0);
    await drag(v0[1], { x: v0[1].x - 90, y: v0[1].y - 60 }); // 投げたあとは、動かせない
    if (name) {
      await until((s) => !s.throwing || s.throwing.since > 0.9); await shot(name + '-fly');
      for (const [n, t] of [['glass', 1.5], ['move', 2.4], ['line', 4.3]]) { st = await until((s) => !s.throwing || s.throwing.over > t); if (st.throwing) await shot(`${name}-${n}`); }
    }
    const w = await watch;
    assert(w.bad === 0 && w.n > 20, `投げてから終わるまで、三角は動かない（${w.n}コマ${w.plan ? '、合わせ鏡' : ''}）`);
    return until((s) => !s.throwing);
  };
  const nextStep = async (name) => {
    const st = await snap();
    if (name) await shot(name);
    assert(st.v.every((q) => Math.hypot(q.x - st.next.x, q.y - st.next.y) >= st.g.R * 1.05 + st.next.r), '次へ進む▶が、竜に重ならない');
    await tap(st.next);
  };
  const begin = async (face, i) => {
    const st = await until((s) => !s.title && s.face === face && s.i === i && !s.cleared);
    assert(st.face === face && st.i === i, `面${face + 1}の${i + 1}問め: ${st.kind} [${st.stock.map((q) => q.a)}]`);
    if (i === 0) await sleep(2100); // 面のふだが消えるまで
    await shot(`f${face + 1}-${i + 1}-start`);
    return snap();
  };

  try {
    let st = await until((s) => s.title, 3000);
    assert(st.title, '題名の画面が出る');
    await sleep(700);
    await shot('title');
    await tap({ x: size[0] / 2, y: size[1] * 0.5 });
    assert((await snap()).title, 'ボタンのほかを押しても始まらない');
    await tap(st.titleButton);

    if (!only || only === 1) {
      // ---- 1問め: 緑の竜だけ ----
      st = await begin(0, 0);
      st = await fire();
      assert(st.msg === 'miss' && !st.cleared, '動かさずに投げると、入らない');
      assert(await pose(), '竜を動かすと、口が足りる');
      st = await fire();
      assert(st.cleared && st.clear === null, '食べられて、1問めが終わる（まだ攻略ではない）');
      await nextStep('f1-1-done');

      // ---- 2問め: 3切れいっぺん ----
      st = await begin(0, 1);
      assert(st.ready, '3切れは、はじめからのっている');
      await drag(onSeat(st, 0), { x: size[0] / 2, y: size[1] * 0.45 });
      assert((await snap()).pick[0] === 0, 'はじめからのっているスイカは、外せない');
      assert(await pose(), '3びきとも食べられる形がある');
      await shot('f1-2-pose');
      st = await fire('f1-2');
      assert(st.cleared, '3びきとも食べて、2問めが終わる');
      await nextStep();

      // ---- 3問め: 3つめを選ぶ ----
      st = await begin(0, 2);
      const a = st.stock[0].a + st.stock[1].a, rest = st.stock.slice(2).map((q) => q.a).sort((x, y) => x - y), ans = L.FULL - a;
      const small = rest.filter((x) => x < ans).pop(), big = rest.find((x) => x > ans);
      await drag(inTray(st, free(st, big)), st.v[2]);
      assert((await snap()).pick[2] === null, '竜の上で放しても、のらない');
      await drag(inTray(st, free(st, big)), onSeat(st, 2), false);
      await sleep(200);
      st = await snap();
      assert(st.pick[2] === null && st.shade[2] > 0.9 && st.shade[0] < 0.35, '発射台に近づけると、放す前に、その道だけがはっきりする');
      await shot('f1-3-hover');
      await up();
      st = await until((s) => s.pick[2] !== null, 1500);
      assert(st.stock[st.pick[2]].a === big, '発射台で放すと、のる');
      assert(!(await pose()), `大きすぎる組（${a}+${big}）は、どう動かしても足りない`);
      st = await fire();
      assert(st.msg === 'miss' && st.pick[2] !== null && st.log.length === 1 && !st.log[0].ok, '入らず、×が残る。スイカは発射台にもどる');
      await shot('f1-3-miss');

      // 緑とオレンジの席は、かえられない
      for (const k of [0, 1]) {
        await drag(onSeat(st, k), { x: size[0] / 2, y: size[1] * 0.45 });
        st = await snap();
        assert(st.pick[k] === k && st.g.slots[k] === null, `投げたあとも、${k ? 'オレンジ' : '緑'}の席のスイカは外せない（台にもならばない）`);
      }
      const swap = free(st, small);
      await drag(inTray(st, swap), onSeat(st, 0));
      st = await until((s) => s.pick[2] === swap, 1500);
      assert(st.pick.join() === [0, 1, swap].join(), '緑の席の上で放しても、のるのは青の席');
      assert(st.stock.every((q) => !q.gone), 'のっている席へ重ねると、入れかわる');
      // さわると、その1本だけはっきり。スイカは外れない
      await until((s) => Math.max(...s.shade) < 0.35);
      for (const k of [0, 1, 2]) {
        await down(onSeat(st, k)); await sleep(220);
        const q = await snap();
        assert([0, 1, 2].every((j) => (j === k ? q.shade[j] > 0.9 : q.shade[j] < 0.35)), `発射台のスイカ${k + 1}にさわると、その道だけがはっきりする`);
        await up(); await sleep(60);
      }
      st = await snap();
      assert(st.ready, 'さわっただけでは、スイカは外れない');
      await drag(onSeat(st, 2), { x: size[0] / 2, y: size[1] * 0.45 });
      assert((await snap()).pick[2] === null, 'つまみ出すと、外れる');
      await sleep(300);
      await tap(inTray(st, free(await snap(), small)));
      assert((await snap()).ready, '台のスイカを軽く押しても、のる');
      assert(await pose(), `小さい組（${a}+${small}）は、足りる形がある`);
      st = await fire('f1-3-few');
      assert(st.msg === 'more' && !st.cleared && st.pick[2] !== null, '食べられるが、まだすいている（スイカは変えられる）');
      await load(ans, 2);
      assert(await pose(), `ちょうどの組（${a}+${ans}）は、足りる形がある`);
      st = await fire();
      assert(st.cleared && st.log.length === 3, '3問めが終わる');
      await nextStep('f1-3-done');
    }

    // 組 t を順にのせて、形をつくって投げる
    const feed = async (t, name) => {
      for (const x of t) await load(x);
      assert(await pose(), `${t.join('+')} の形がある`);
      if (name) await shot(name + '-pose');
      return fire(name);
    };

    if (!only || only === 2) {
      st = await begin(1, 0);
      const sizes = st.stock.map((q) => q.a), t = L.fullSets(sizes)[0].split(',').map(Number);
      for (const x of t) await load(x);
      st = await snap();
      const before = st.needs;
      await drag(onSeat(st, 0), onSeat(st, 2));
      st = await snap();
      assert(st.needs[0] === before[2] && st.needs[2] === before[0] && st.needs[1] === before[1], '席から席へ動かすと、入れかわる');
      assert(await pose(), t.join('+') + ' の形がある');
      st = await fire('f2-1');
      assert(st.cleared, '面2の1問めが終わる');
      await nextStep();
    }

    // 全部食べさせる面
    const feast = async (face, i) => {
      st = await begin(face, i);
      const sizes = st.stock.map((q) => q.a);
      if (face === 1) { // 小さい組を先に食べさせると、行きづまる
        const low = L.threes(sizes.length).map((q) => q.map((n) => sizes[n])).sort((x, y) => L.sum(x) - L.sum(y))[0];
        st = await feed(low);
        assert(!st.cleared && st.canUndo && st.stock.filter((q) => q.gone).length === 3, `小さい組（${low.join('+')}）も食べられて、3切れへる`);
        for (const q of st.stock.filter((s) => !s.gone)) await load(q.a);
        assert(!(await pose()), 'のこりの3切れは、どう動かしても足りない');
        st = await fire();
        assert(st.log[0].under, '少ない組は、記録に△で残る');
        assert(/もどす/.test(st.hint.join('')), `やり直せることが出る（${st.hint.join(' ')}）`);
        await shot('f2-2-stuck');
        const loaded = st.pick.join();
        await tap(mid(st.g.undoBtn));
        st = await snap();
        assert(st.stock.every((q) => !q.gone) && st.pick.join() === loaded && !st.canUndo && st.log[0].under, '「1回 もどす」で、食べた3切れが台に返る。発射台のスイカと△は、そのまま');
        for (let k = 0; k < 3; k++) await drag(onSeat(st, k), { x: size[0] / 2, y: size[1] * 0.45 });
        assert((await snap()).pick.every((q) => q === null), '発射台のスイカを、台へもどせる');
      }
      const ways = L.partitions(sizes)[0].split(' ').map((s) => s.split(',').map(Number));
      if (face === 2) { // ちょうどの組 → 少ない組 → 2回もどす
        st = await feed(ways[0]);
        assert(!st.log[0].under && st.log[0].ok, 'ちょうどの組は○');
        const left = st.stock.filter((q) => !q.gone).map((q) => q.a);
        const low = L.threes(left.length).map((q) => q.map((n) => left[n])).sort((x, y) => L.sum(x) - L.sum(y))[0];
        assert(L.sum(low) < L.FULL, `のこりに、少ない組がある（${low.join('+')}）`);
        st = await feed(low);
        assert(st.log[st.log.length - 1].under, '少ない組は△');
        await shot('f3-under');
        for (const gone of [3, 0]) {
          await tap(mid(st.g.undoBtn));
          st = await snap();
          assert(st.stock.filter((q) => q.gone).length === gone, `もどすと、食べたのは${gone}切れ`);
        }
        assert(!st.canUndo && st.log.length === 2, 'はじめまでもどると、ボタンは消える。記録はのこる');
      }
      for (let n = 0; n < ways.length; n++) {
        st = await feed(ways[n], n === 0 ? `f${face + 1}-${i + 1}` : '');
        assert(st.stock.filter((q) => q.gone).length === 3 * (n + 1), `${3 * (n + 1)}切れ食べた`);
      }
      assert(st.cleared && st.clear === (face === 2 ? 'rail' : null), face === 2 ? '面3のさいごの1回で、攻略になる' : '全部食べて終わる（まだ攻略ではない）');
      await nextStep(`f${face + 1}-${i + 1}-done`);
    };
    if (!only || only === 2) await feast(1, 1);
    if (!only || only === 3) {
      await feast(2, 0);
      st = await until((s) => s.title);
      assert(st.title, '面3の▶で、題名の画面に戻る');
      if (!only) assert(st.stars.join() === '1,1,0' && st.perfect === false, `投げ損じた問題には、星がない（${st.stars}）`);
      if (!only && mode === 'mouse') { // もう1回、面1から。1回も投げ損じずに、さいごまで
        await sleep(700); await shot('end');
        await tap(st.titleButton);
        for (const [face, i] of [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [2, 0]]) {
          st = await until((s) => !s.title && s.face === face && s.i === i && !s.cleared);
          const sizes = st.stock.map((q) => q.a);
          assert(face + i > 0 || st.stars.join() === ',,', 'はじめるボタンを押すと、星は0から');
          let sets = [[]];
          if (face === 0 && i === 2) sets = null;
          else if (face === 1 && i === 0) sets = [L.fullSets(sizes)[0].split(',').map(Number)];
          else if (face > 0) sets = L.partitions(sizes)[0].split(' ').map((s) => s.split(',').map(Number));
          if (!sets) { await load(L.FULL - sizes[0] - sizes[1], 2); sets = [[]]; }
          for (const t of sets) st = await feed(t);
          assert(st.cleared, `完璧の回: 面${face + 1}の${i + 1}問め`);
          await nextStep(face === 2 ? 'perfect-done' : '');
        }
        st = await until((s) => s.title);
        assert(st.stars.join() === '3,2,1' && st.perfect === true, `1回も投げ損じなければ、完璧と知らせる（${st.stars}）`);
        await sleep(700); await shot('perfect-title');
      }
    } else st = await snap();
    assert(st.cancels === 0, `pointercancel が起きない（${st.cancels}）`);
    const errors = logs.filter((l) => /PAGEERROR|error/i.test(l));
    assert(errors.length === 0, 'ページのエラーが無い' + (errors.length ? ': ' + errors.join(' / ') : ''));
    console.log('PASS rail ' + mode + (only ? ` 面${only}だけ` : ''));
  } catch (e) {
    console.log(logs.join('\n'));
    await shot('failed');
    throw e;
  }
});
