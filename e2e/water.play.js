// 「水かがみの入り江」の通しプレイ（ヘッドレス Chrome で、index.html?game=water を file:// のまま開いて遊ぶ）。
//
// 使い方:
//   node e2e/water.play.js <mouse|touch> [seed]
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

const mode = process.argv[2];
if (mode !== 'mouse' && mode !== 'touch') {
  console.error('usage: node e2e/water.play.js <mouse|touch> [seed]');
  process.exit(2);
}
const seed = process.argv[3] || (mode === 'mouse' ? 3 : 5);
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?game=water&seed=' + seed;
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
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `water-${mode}-${name}.png`) }); };

  const snap = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state, Lv = Euclid.waterLevels;
    const base = { title: !!s.title, ending: !!s.ending, endingFor: s.ending ? d.now() - s.endingAt : 0, titleButton: d.titleButton(), faceStars: d.run.faces(), cancels: window.__cancels };
    if (s.title || s.ending) return base;
    const q = s.q;
    // 面2: 3つのしるしと魚の、画面の横のすきまのうち、いちばんせまいもの（間かくの何倍か。重なれば負）
    const clearOf = (p, g) => Math.min(...[[g.back, g.aIn], [g.fore, g.aOut], [g.fore, g.aDown]].map(([a, b]) => {
      const c = a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) / 2;
      const x = d.P(p.x, 0).x + Math.cos(c) * Lv.FAN_R * d.view.s * Lv.dotPlace(q, p.route.start.y);
      return Math.abs(x - d.P(q.catchX, 0).x) / d.view.s - Lv.CATCH_R - Lv.DOT_R;
    }));
    // 扇の大きさ（度）。left: カモメのほう、right: 巣のほう、down: 水の下（left と向かい合う）
    const fansOf = (p) => {
      const g = d.fanAngles(p), gap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180 / Math.PI;
      return { left: gap(g.back, g.aIn), right: gap(g.fore, g.aOut), down: gap(g.fore, g.aDown), dots: d.now() >= d.dotsAt(p) + 0.35, clear: s.kind === 'perch' ? clearOf(p, g) : null };
    };
    return Object.assign(base, {
      face: s.face, practice: s.level.practice, kind: s.kind, qi: s.qi, n: s.level.questions.length, q, best: s.best,
      spots: Lv.spots(q).map((x) => d.P(x, 0)), unit: d.view.s,
      press: s.press ? s.press.spot : undefined, dragging: !!s.drag,
      fly: s.fly ? s.fly.spot : undefined, flying: !!s.fly, flown: s.flown.slice(), tries: s.tries,
      paths: s.paths.map((p) => {
        // 画面に出ている、裏返した道の先と、ふれた場所・カモメを結ぶ線
        const end = d.P(q.d, p.route.goal.y * d.flipK(p)), A = d.P(0, p.route.start.y), T = d.P(p.x, 0);
        const off = Math.abs((end.x - A.x) * (T.y - A.y) - (end.y - A.y) * (T.x - A.x)) / Math.hypot(end.x - A.x, end.y - A.y) / d.view.s;
        return { spot: p.spot, touch: T, from: p.route.start.y, best: p.best, flip: d.flipK(p), end, off, flipSet: p.flipAt !== null, inOut: [p.route.alphaIn, p.route.alphaOut], fans: fansOf(p) };
      }),
      mirror: d.P(q.d, -q.b), goal: d.P(q.d, q.fish ? -q.b : q.b), gull: d.P(0, q.a),
      solved: s.solved, shownSolved: s.solved && d.now() >= s.solvedAt, next: d.nextReady(), busy: d.busy(), calm: d.calm(), marks: s.marks.slice(),
      perch: s.perch, perchAt: [1, 2, 3, 4, 5, 6].map((k) => d.P(0, k)), catchAt: s.kind === 'perch' ? d.P(q.catchX, 0) : null, catchR: Lv.CATCH_R * d.view.s,
      demo: s.demo ? s.demo.kind : null, demoSpot: d.demoSpot(), button: d.button(), hint: d.hintText(), grown: s.grown,
    });
  });
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  let finger = null;
  const down = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(x, y); await page.mouse.down(); } };
  const move = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(x, y); };
  const up = async () => { if (mode === 'touch') { await T('touchEnd', [finger]); finger = null; } else await page.mouse.up(); };
  const tap = async (p) => { await down(p.x, p.y); await sleep(40); await up(); await sleep(60); };
  // 条件が満たされるまで状態を読み直す。時間切れなら最後の状態を返す
  const until = async (pred, ms = 3000) => {
    const end = Date.now() + ms;
    let st = await snap();
    while (!pred(st) && Date.now() < end) { await sleep(30); st = await snap(); }
    return st;
  };
  // 場所 x をタップして飛ばし、着いて落ち着くまで待つ。指は、間かくの0.3倍ずれる（向きは交互）
  let wobble = 1;
  const flyTo = async (x, opt = {}) => {
    let st = await until((s) => !s.busy, 6000);
    const p = st.spots[x];
    wobble = -wobble;
    await tap({ x: p.x + wobble * 0.3 * st.unit, y: p.y + 0.3 * st.unit });
    st = await until((s) => s.flying);
    if (!st.flying || st.fly !== x) throw new Error(`ASSERT: 場所${x}へ飛ばない（${JSON.stringify(st.fly)}）`);
    if (opt.mid) { await sleep(opt.midWait || 900); await shot(opt.mid); }
    return until((s) => !s.flying, 4000);
  };
  const goNext = async () => {
    const st = await until((s) => s.next, 9000);
    if (!st.next) throw new Error('ASSERT: 次へのボタンが出ない');
    await tap(st.button);
  };

  try {
    let st = await snap();
    assert(st.title, 'タイトル画面から始まる');
    await sleep(700);
    await shot('title');
    await tap(st.titleButton);

    // ===== れんしゅう: とんで くらべよう =====
    console.log(`[${mode}] れんしゅう`);
    st = await until((s) => !s.title);
    assert(st.face === 0 && st.practice && st.kind === 'compare' && st.n === 1 && st.calm === 0 && st.paths.length === 0, 'れんしゅう: 波があって映っていない。道はまだ無い');
    await sleep(200); await shot('p-banner');
    st = await until((s) => s.demo === 'tap', 8000);
    assert(st.demo === 'tap' && st.demoSpot !== st.best, '何もしないでいると、場所をタップするおてほんが出る（答えの場所は指さない）');
    await sleep(1100); await shot('p-demo');

    // 1回めで、いちばん短い道を飛ばす
    st = await flyTo(st.best, { mid: 'p-fly' });
    assert(!st.solved && st.flown.length === 1 && st.paths[0].flip === 1 && st.calm === 0, '1回めでいちばん短い道を飛ばしても、裏返らない（合図も出ない）');
    const hintAfterBest = st.hint;
    // 押したまま横へすべらせる: 場所がかわるだけで、道も長さも出ない
    st = await until((s) => !s.busy);
    const far = st.best === st.q.d - 1 ? 0 : st.q.d;
    await down(st.spots[0].x, st.spots[0].y); await sleep(40);
    for (let x = 0; x <= st.q.d; x++) { await move(st.spots[x].x, st.spots[x].y + 4); await sleep(20); }
    st = await until((s) => s.press === s.q.d);
    assert(st.press === st.q.d && !st.flying && st.paths.length === 1 && st.flown.length === 1, '押したまま横へすべらせると、場所がかわるだけ（道もひもも増えない）');
    await shot('p-press');
    // 水面から離れた所で離すと、やめる
    await move(st.spots[2].x, st.spots[2].y - st.unit * 4); await sleep(40);
    st = await until((s) => s.press === null);
    await up(); await sleep(100);
    st = await snap();
    assert(!st.flying && st.flown.length === 1, '水面から離れた所で離すと、飛ばない');
    st = await flyTo(far);
    assert(!st.solved && st.flown.length === 2 && st.hint === hintAfterBest, '2本めでも、まだ裏返らない。ひとことも、いちばん短い道を飛ばす前と後で変わらない');
    await sleep(300); await shot('p-two');
    const other = [1, 2, 3, 4].find((x) => x !== st.best && x !== far);
    st = await flyTo(other);
    assert(st.solved && !st.shownSolved && st.paths.length === 3, 'いちばん短い道をふくむ3本がそろうと、裏返しが始まる');
    st = await until((s) => s.paths.some((p) => p.flip < 0.7 && p.flip > -0.7), 4000);
    await shot('p-flip');
    st = await until((s) => s.shownSolved && s.calm === 1, 8000);
    assert(st.paths.every((p) => p.flip === -1 && Math.hypot(p.end.x - st.mirror.x, p.end.y - st.mirror.y) < 0.5), 'どの道も、裏返すと同じ1か所（映った巣）に着く');
    assert(st.paths.filter((p) => p.off < 0.01).length === 1 && st.paths.find((p) => p.off < 0.01).spot === st.best, '一直線になるのは、いちばん短い道だけ');
    assert(st.paths.filter((p) => Math.abs(p.inOut[0] - p.inOut[1]) < 1e-9).length === 1, '左右の扇が同じ大きさなのも、いちばん短い道だけ');
    await sleep(900); await shot('p-solved');
    // 分かったあとも、ほかの場所を試せる
    const extra = st.spots.map((_, x) => x).find((x) => !st.flown.includes(x));
    st = await flyTo(extra);
    st = await until((s) => s.paths.length === 4 && s.paths.every((p) => p.flip === -1), 4000);
    assert(st.paths.length === 4 && st.paths.every((p) => Math.hypot(p.end.x - st.mirror.x, p.end.y - st.mirror.y) < 0.5) && st.marks[0] === 'hit' && st.grown === 1, '分かったあとに飛ばした道も、裏返って同じ所に着く');
    await goNext();

    // ===== 面1: 水かがみ =====
    console.log(`[${mode}] 面1`);
    st = await until((s) => s.face === 1);
    assert(st.kind === 'mirror' && !st.practice && st.n === 6 && st.calm === 1 && !st.q.fish, '練習1問のあと、すぐ面1: 巣が水に映っている。1問めは魚ではない');
    await sleep(2300); await shot('f1-start');
    let sawFish = false;
    let sawSame = false;
    const flips = [];
    for (let i = 0; i < 6; i++) {
      st = await until((s) => s.face === 1 && s.qi === i && !s.busy);
      flips.push(st.q.flip);
      if (st.q.a === st.q.b) sawSame = st.best * 2 === st.q.d;
      const tag = st.q.fish ? `問題${i + 1}（魚）` : `問題${i + 1}`;
      if (i === 0) {
        // となりの場所。外れる向きは2つある（カモメに近い・巣に近い）ので、両方を試す
        const best = st.best;
        assert(best > 0 && best < st.q.d, `${tag}: 答えの両どなりに、場所がある`);
        for (const miss of [best - 1, best + 1]) {
          const side = miss < best ? 'カモメに近いほう' : '巣に近いほう';
          await flyTo(miss);
          st = await until((s) => !s.busy && s.paths.length === 1 && s.paths[0].spot === miss, 6000);
          assert(!st.solved && st.paths.length === 1 && st.paths[0].spot === miss && st.paths[0].flip === -1 && st.paths[0].off > 0.4 && st.marks[0] === null, `${tag}: となりの場所（${side}）では、裏返しても折れている。まだ終わらない`);
          const m = st.paths[0].fans;
          assert(!m.dots && Math.abs(m.right - m.down) < 1e-6 && Math.abs(m.left - m.down) > 10, `${tag}: 外れた道（${side}）では、水の下の扇が、向かいの扇とちがう大きさ（${Math.abs(m.left - m.down).toFixed(0)}度ちがう）。しるしも出ない`);
          await shot(miss < best ? 'f1-miss' : 'f1-miss-far');
        }
        await flyTo(st.best);
        st = await until((s) => s.shownSolved, 4000);
        assert(st.marks[0] === 'hit' && st.paths.length === 1, `${tag}: 3回めで当たる（星はつかない）`);
        await sleep(900); await shot('f1-hit');
      } else {
        if (st.q.fish) { sawFish = true; await shot('f1-fish'); }
        await flyTo(st.best, st.q.fish ? { mid: 'f1-fish-fly', midWait: 1100 } : {});
        st = await until((s) => s.shownSolved, 4000);
        assert(st.marks[i] === 'star', `${tag}: 1回でいちばん短い道を飛ばすと星`);
        st = await until((s) => s.next, 4000);
        const m = st.paths[0].fans;
        assert(st.next && m.dots && Math.abs(m.left - m.right) < 1e-6 && Math.abs(m.left - m.down) < 1e-6, `${tag}: 水の下の扇が、向かいの扇と同じ大きさ。次へのボタンが出るまでに、しるしが付く`);
        if (st.q.fish) {
          await sleep(400);
          st = await snap();
          assert(st.paths[0].flip === 1 && !st.paths[0].flipSet && st.paths[0].off < 0.01 && Math.hypot(st.goal.x - st.mirror.x, st.goal.y - st.mirror.y) < 0.5, `${tag}: 裏返さなくても一直線`);
          await shot('f1-fish-hit');
        } else if (i === 1) { await sleep(400); await shot('f1-star'); }
      }
      await goNext();
    }
    assert(sawFish && sawSame && flips.includes(true) && flips.includes(false), '魚の問題と、同じ高さでまんなかが答えの問題があった。左右の両方の向きがある');

    // ===== 面2: どこから とぶ？ =====
    console.log(`[${mode}] 面2`);
    st = await until((s) => s.face === 2);
    assert(st.kind === 'perch' && st.n === 5 && st.calm === 1 && st.perch === st.perchAt.length && st.perch !== st.q.a, '面2: 巣が水に映り、魚が水面に顔を出している。カモメは、いちばん上の岩だなから始まる（答えではない）');
    await sleep(2300); await shot('f2-start');
    st = await until((s) => s.demo === 'move', 8000);
    assert(st.demo === 'move', '何もしないでいると、カモメを動かすおてほんが出る');
    await sleep(900); await shot('f2-demo');
    // カモメをつかんで、高さ to の岩だなまで動かす（指は、間かくの0.3倍ずれる）
    const dragTo = async (to) => {
      let s0 = await until((s) => !s.busy, 8000);
      const from = s0.perchAt[s0.perch - 1];
      const dest = s0.perchAt[to - 1];
      const grab = { x: from.x + 0.3 * s0.unit, y: from.y - 0.3 * s0.unit };
      await down(grab.x, grab.y);
      const n0 = s0.paths.length;
      const seen = [];
      for (let i = 1; i <= 8; i++) {
        await move(grab.x + i * 2, grab.y + ((dest.y - from.y) * i) / 8);
        await sleep(15);
        const mid = await snap();
        seen.push(Number.isInteger(mid.perch) && mid.paths.length === n0 && !mid.flying);
      }
      s0 = await until((s) => s.perch === to);
      await up(); await sleep(80);
      const s1 = await snap();
      if (s1.perch !== to) throw new Error(`ASSERT: 高さ${to}に動かない（${s1.perch}）`);
      return Object.assign(s1, { clean: seen.every(Boolean) });
    };
    for (let i = 0; i < 5; i++) {
      st = await until((s) => s.face === 2 && s.qi === i && !s.busy);
      if (i > 0) assert(st.perch === st.perchAt.length && st.perch !== st.q.a, `問題${i + 1}: カモメは、また いちばん上から始まる`);
      if (i === 0) {
        st = await dragTo(st.q.a + 1);
        assert(st.clean, '動かしているあいだは、岩だなの高さだけで止まり、道も出ない');
        await sleep(300); await shot('f2-placed');
        await tap(st.button);
        st = await until((s) => s.flying);
        st = await until((s) => !s.flying, 4000);
        st = await until((s) => !s.busy, 4000);
        assert(!st.solved && st.paths.length === 1 && st.paths[0].off < 0.01 && Math.abs(st.paths[0].touch.x - st.catchAt.x) > st.catchR * 1.9, '1つ高い岩だなからだと、いちばん短い道（裏返すと一直線）が、魚の横を通りすぎる');
        st = await until((s) => s.paths[0].fans.dots, 2000);
        const m = st.paths[0].fans;
        assert(!st.solved && m.dots && Math.abs(m.left - m.right) < 1e-6 && Math.abs(m.left - m.down) < 1e-6, '魚を外した道も、いちばん短い道なので、3つの扇が同じ大きさで、しるしも付く');
        assert(m.clear > -0.02, `高い岩だなから外したとき、しるしは魚にかくれない（${m.clear.toFixed(3)}）`);
        await shot('f2-miss');
        st = await dragTo(st.q.a);
        assert(st.paths.length === 1 && st.paths[0].from === st.q.a + 1, '岩だなを変えても、前の道は出発した高さのまま残る');
        await tap(st.button);
        st = await until((s) => s.flying);
        assert(st.paths.length === 0, '次に飛ばすと、前の道は消える');
        st = await until((s) => s.shownSolved, 6000);
        assert(st.marks[0] === 'hit' && st.paths[0].off < 0.01 && Math.abs(st.paths[0].touch.x - st.catchAt.x) < 0.5, '合う岩だなからだと、魚をつかまえる。2回めなので星はつかない');
        await sleep(700); await shot('f2-hit');
      } else {
        // 岩だなをタップしても移る
        if (i === 1) {
          await tap(st.perchAt[st.q.a - 1]);
          st = await until((s) => s.perch === s.q.a);
          assert(st.perch === st.q.a && !st.flying, '岩だなをタップすると、そこへ移る（まだ飛ばない）');
        } else {
          if (i === 2) {
            // 1つ低い岩だなから外す: 魚は、巣のほうの扇に入る
            st = await dragTo(st.q.a - 1);
            await tap(st.button);
            st = await until((s) => s.paths.length === 1 && s.paths[0].fans.dots && !s.busy, 8000);
            const m = st.paths[0].fans;
            assert(!st.solved && m.dots && m.clear > -0.02, `低い岩だなから外したときも、しるしは魚にかくれない（${m.clear.toFixed(3)}）`);
            await shot('f2-miss-low');
          }
          st = await dragTo(st.q.a);
        }
        if (i === 4) await shot('f2-last');
        if (i === 4) assert(await page.evaluate(() => Euclid.lastClear) === null, 'さいごの問題が解けるまでは、攻略にならない');
        await tap(st.button);
        if (i === 1) {
          const t = await page.evaluate(() => { const f = Euclid.current.debug.state.fly; return f ? (f.route.len1 + f.route.len2 * 0.5) / 8.5 : 1; });
          await sleep(Math.max(0, t * 1000 - 150)); await shot('f2-carry');
        }
        st = await until((s) => s.shownSolved, 6000);
        if (i === 2) assert(st.marks[i] === 'hit', `問題${i + 1}: 2回めなので星はつかない`);
        else assert(st.marks[i] === 'star', `問題${i + 1}: 1回でつかまえると星`);
        if (i === 1) {
          st = await until((s) => s.next, 4000);
          const m = st.paths[0].fans;
          assert(st.next && m.dots && Math.abs(m.left - m.right) < 1e-6 && Math.abs(m.left - m.down) < 1e-6, `問題${i + 1}: 当たった道にも、次へのボタンが出るまでに、同じしるしが付く`);
        }
        if (i === 4) assert(await page.evaluate(() => Euclid.lastClear) === 'water', 'さいごの問題が解けた瞬間に、攻略になる');
        if (i === 4) { await sleep(900); await shot('f2-star'); }
      }
      await goNext();
    }
    st = await until((s) => s.ending);
    assert(st.ending && st.faceStars.join() === '5,3', `面2のあとは、飛び立つ場面へ。星は、面1で5つ・面2で3つ（${st.faceStars}）`);
    await sleep(2600); await shot('ending-fly');
    st = await until((s) => s.endingFor > 4.5, 6000);
    await sleep(900); await shot('ending');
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
