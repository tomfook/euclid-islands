// 「レーザー」の通しプレイ（ヘッドレス Chrome で、index.html?game=laser を file:// のまま開いて遊ぶ）。
//
// 使い方:
//   node e2e/laser.play.js <mouse|touch> [seed]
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
  console.error('usage: node e2e/laser.play.js <mouse|touch> [seed]');
  process.exit(2);
}
const seed = process.argv[3] || (mode === 'mouse' ? 4 : 8);
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?game=laser&seed=' + seed;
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
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `laser-${mode}-${name}.png`) }); };

  const snap = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state, Lv = Euclid.laserLevels;
    if (s.title) return { title: true, titleButton: d.titleButton(), faceStars: d.run.faces(), cancels: window.__cancels };
    const tr = d.currentTrace();
    const b = tr.bounce;
    return {
      title: false, face: s.face, live: s.live, predict: !!s.predict, target: { x: s.target.x, y: s.target.y }, targetScreen: d.toScreen(s.target),
      onRail: !s.predict || Math.hypot(Lv.railPoint(s.target).x - s.target.x, Lv.railPoint(s.target).y - s.target.y) < 1e-9,
      answer: s.predict ? Lv.railAnswer(s.level, s.theta) : null, answerScreen: s.predict ? d.toScreen(Lv.railAnswer(s.level, s.theta)) : null, ti: s.targetIndex, n: s.level.targets.length, theta: s.theta,
      aim: Lv.aim(s.level, s.target), facingTarget: Lv.facing(s.level, s.target),
      mirror: d.toScreen(s.level.mirror), knob: d.toScreen(d.knobWorld()), radius: Lv.MIRROR_HALF * d.view.scale,
      hit: tr.hit, stop: tr.stop, equal: b ? Math.abs(b.alphaIn - b.alphaOut) < 1e-9 : null,
      fire: !!s.fire, traces: s.traces.map((t) => ({ stop: t.tr.stop, equal: t.tr.bounce ? Math.abs(t.tr.bounce.alphaIn - t.tr.bounce.alphaOut) < 1e-9 : null })),
      shots: s.shots, hitAt: s.hitAt, bull: !!s.bull, marks: s.marks.slice(), done: s.done, busy: d.busy(), settling: d.settling(), drag: s.drag ? (s.drag.active ? 'active' : 'pressed') : null,
      demo: s.demo ? s.demo.kind : null, fireButton: d.fireButton(), next: d.nextButton(), cancels: window.__cancels,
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
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  // つまみをつかんで、鏡の向きを to まで回す。each は途中の各点で呼ぶ。
  // 鏡は、指がゆっくりだと指より少しだけ回るので、子どもと同じように、鏡の向きを見ながら、のこりの分だけ指を進める
  const turnTo = async (to, each) => {
    let st = await snap();
    const c = st.mirror, r = st.radius;
    let a = st.theta;
    await down(st.knob.x, st.knob.y);
    for (let i = 0; i < 400; i++) {
      const left = wrap(to - st.theta);
      if (Math.abs(left) < 0.001) break; // どまんなかの幅（片がわ約0.013）より、ずっと小さく合わせる
      a += Math.sign(left) * Math.min(0.12, Math.max(Math.abs(left) * 0.8, 0.002));
      await move(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r);
      await sleep(20);
      if (each) await each();
      st = await snap();
    }
    await up();
    await sleep(60);
    st = await snap();
    if (Math.abs(wrap(st.theta - to)) >= 0.003) throw new Error(`ASSERT: 鏡が、ねらいの向きにならない（のこり ${wrap(to - st.theta)}）`);
    return st;
  };

  // 上の説明が、いまの場面のものになっていて、部屋と重ならない
  const checkHint = async (name, word) => {
    const h = await page.evaluate(() => {
      const d = Euclid.current.debug;
      return { text: d.hintLines().join(''), bottom: Euclid.hintPlate.bottom(d.view.w, d.view.h), top: d.toScreen({ x: 0, y: Euclid.laserLevels.ROOM.y0 }).y };
    });
    assert(h.text.includes(word) && h.top >= h.bottom, `${name}: 上の説明が、いまの場面の文（${word}）で、部屋と重ならない`);
  };

  try {
    let st = await snap();
    assert(st.title, 'タイトル画面から始まる');
    await shot('title');
    // 当たりは丸で決めるので、当てる前の絵は、どれもその丸をうめて、はみ出さない
    const fill = await page.evaluate(() => {
      const T = Euclid.laserTargets, r = 100, c = 200;
      return T.FACES.map((kind) => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = c * 2;
        const ctx = cv.getContext('2d');
        ctx.translate(c, c);
        T.draw(ctx, kind, r, 0, 10);
        const px = ctx.getImageData(0, 0, c * 2, c * 2).data;
        let holes = 0, out = 0;
        for (let y = 0; y < c * 2; y++) for (let x = 0; x < c * 2; x++) {
          const d = Math.hypot(x + 0.5 - c, y + 0.5 - c), a = px[(y * c * 2 + x) * 4 + 3];
          if (d < r * 0.94 && a < 250) holes++;
          if (d > r * 1.04 && a > 5) out++;
        }
        return { kind, holes, out };
      });
    });
    assert(fill.length === 3 && fill.every((f) => f.holes === 0 && f.out === 0), `当てる前の的の絵は、どれも当たりの丸をうめて、はみ出さない（${fill.map((f) => `${f.kind} ${f.holes}/${f.out}`).join(', ')}）`);
    // 背景の飾りは部屋の外だけ。床は1色のままで、外がわの色は、どれも的より暗い（横長・縦長・スマホの横向き）
    const cave = await page.evaluate(() => {
      const L = Euclid.laserLevels, out = [];
      for (const [w, h] of [[1280, 800], [820, 1180], [844, 390]]) {
        // 部屋の大きさと場所は、js/laser.js の layout と同じ決め方
        const top = Euclid.hintPlate.bottom(w, h), band = Math.max(96, Math.min(160, h * 0.16));
        const unit = Math.min((w - 24) / (L.ROOM.x1 - L.ROOM.x0), (h - top - band - 12) / (L.ROOM.y1 - L.ROOM.y0));
        const my = top + (h - top - band) / 2;
        const box = { x0: w / 2 + L.ROOM.x0 * unit, x1: w / 2 + L.ROOM.x1 * unit, y0: my + L.ROOM.y0 * unit, y1: my + L.ROOM.y1 * unit };
        Euclid.laserCave.THEMES.forEach((theme, face) => {
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          const ctx = cv.getContext('2d');
          Euclid.laserCave.paint(ctx, { w, h, unit, box }, face);
          const px = ctx.getImageData(0, 0, w, h).data;
          const floor = [1, 3, 5].map((i) => parseInt(theme.floor.slice(i, i + 2), 16));
          let stained = 0, brightest = 0;
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const inX = Math.min(x - box.x0, box.x1 - x), inY = Math.min(y - box.y0, box.y1 - y);
            if (inX > 5 && inY > 5 && inX + inY > 30) { if (floor.some((v, k) => Math.abs(px[i + k] - v) > 1)) stained++; }
            else if (inX < -4 || inY < -4) brightest = Math.max(brightest, px[i], px[i + 1], px[i + 2]);
          }
          out.push({ stained, brightest });
        });
      }
      return out;
    });
    assert(cave.length === 9 && cave.every((c) => c.stained === 0), '岩壁と飾りは、床の上に1点も出ない（3つの面・3つの画面の大きさ）');
    assert(cave.every((c) => c.brightest > 80 && c.brightest <= 135), `岩壁と飾りは暗い色だけ（いちばん明るい所で ${Math.max(...cave.map((c) => c.brightest))}／255）`);
    await sleep(500);
    await tap(st.titleButton);

    // ===== 面1: 見ながら =====
    console.log(`[${mode}] 面1`);
    st = await snap();
    assert(st.face === 0 && st.live && st.n === 3 && !st.hit && st.equal === true, '面1: 光が出ていて、はね返った光は入る角と出る角が等しい。最初は的に当たっていない');
    await checkHint('面1', 'すいしょう');
    await shot('f1-start');
    st = await until((s) => s.demo === 'turn', 7000);
    assert(st.demo === 'turn', '何もしないでいると、鏡を回すおてほんが出る');
    await shot('f1-demo');
    // つまみを、1ピクセルずつゆっくり12ピクセル動かす。鏡は、とばずに、指よりずっと細かく回る
    {
      const c = st.mirror, r = st.radius, a0 = st.theta;
      const seen = [a0];
      await down(st.knob.x, st.knob.y);
      for (let i = 1; i <= 12; i++) {
        await move(c.x + Math.cos(a0 + i / r) * r, c.y + Math.sin(a0 + i / r) * r);
        await sleep(40);
        seen.push((await snap()).theta);
      }
      await up(); await sleep(60);
      st = await snap();
      const jump = Math.max(...seen.slice(1).map((v, i) => Math.abs(wrap(v - seen[i]))));
      const all = wrap(st.theta - a0), whole = 12 / r;
      assert(all > 0.05 * whole && all < 0.35 * whole && jump < 0.6 / r, `つまみをゆっくり動かすと、鏡は指の${Math.round((all / whole) * 100)}%だけ回り、とばない`);
    }
    for (let i = 0; i < 3; i++) {
      st = await until((s) => s.ti === i && !s.busy, 3000);
      let allEqual = true;
      let litWhileDragging = false;
      st = await turnTo(st.aim + 0.01, async () => {
        const mid = await snap();
        if (mid.equal === false) allEqual = false;
        if (mid.hitAt >= 0) litWhileDragging = true;
      });
      assert(allEqual, `的${i + 1}: 回している途中も、入る角と出る角はいつも等しい`);
      assert(!litWhileDragging, `的${i + 1}: 回している途中（指を離す前）は、当たりにならない`);
      st = await until((s) => s.hitAt >= 0 || s.ti !== i, 2000);
      assert(st.marks[i] === 'star' && st.bull, `的${i + 1}: 光を的のまんなかに当てて指を離すと、当たりで星（どまんなか）`);
      if (i === 0) { await sleep(300); await shot('f1-hit'); }
    }
    st = await until((s) => s.done, 3000);
    assert(st.done, '面1の的を全部当てると、次へのボタンが出る');
    await sleep(900);
    // ▶をつづけて2回押す。2回めは撃つボタンの場所だが、撃てない
    await tap(st.next);
    await tap(st.next);
    st = await snap();
    assert(st.face === 1 && st.settling && !st.fire && st.shots === 0, '面2へ進む▶を2度押ししても、撃たない');

    // ===== 面2: はねる先（鏡は動かない。的を動かして予想する） =====
    console.log(`[${mode}] 面2`);
    st = await until((s) => !s.title && s.face === 1);
    assert(st.face === 1 && st.predict && !st.live && st.n === 4 && !st.fire && st.traces.length === 0, '面2: 光は撃つまで出ない。鏡は動かせない');
    await checkHint('面2', 'はなを');
    await shot('f2-start');
    st = await until((s) => s.demo === 'move', 7000);
    assert(st.demo === 'move', '何もしないでいると、的を動かすおてほんが出る');
    await shot('f2-demo');
    // 的を、レールの上の to（画面の座標）まで動かす
    const slideTo = async (to, world) => {
      let s0 = await snap();
      const from = s0.targetScreen;
      await down(from.x, from.y);
      let onRail = true;
      for (let i = 1; i <= 10; i++) {
        await move(from.x + ((to.x - from.x) * i) / 10, from.y + ((to.y - from.y) * i) / 10);
        await sleep(12);
        const mid = await snap();
        if (!mid.onRail) onRail = false;
      }
      s0 = await until((s) => Math.hypot(s.target.x - world.x, s.target.y - world.y) < 0.02);
      await up();
      await sleep(60);
      return Object.assign(s0, { stayedOnRail: onRail });
    };
    // 鏡をつかんで回そうとしても、回らない
    const theta0 = st.theta;
    await down(st.mirror.x + 20, st.mirror.y); await move(st.mirror.x + 20, st.mirror.y + 60); await sleep(40); await up(); await sleep(60);
    st = await snap();
    assert(st.theta === theta0, '面2の鏡は回らない');
    // 1問め: 的を動かさずに撃つ（外れる）
    await tap(st.fireButton);
    st = await until((s) => !s.fire && s.traces.length === 1, 3000);
    assert(st.traces[0].stop !== 'target' && st.traces[0].equal === true, `的を動かさずに撃つと外れる（${st.traces[0].stop}）。外れた光は、入る角と出る角が等しい`);
    await checkHint('面2で外れたあと', 'はずれ');
    await sleep(200); await shot('f2-miss');
    st = await until((s) => s.traces.length === 0 && !s.busy, 3000);
    assert(st.traces.length === 0 && !st.busy, '外れた光は、少しのあいだ見えてから消える（跡は残らない）');
    await shot('f2-miss-gone');
    // 外れる向きは2つある。光の来る場所の、レールの両がわに置いて撃つ
    const sides = await page.evaluate(() => {
      const d = Euclid.current.debug, s = d.state, Lv = Euclid.laserLevels;
      // 鏡の向きを少し変えたときに光の来る場所を使う（答えが角のそばでも、角を回った所が取れる）
      return [-1, 1].map((sign) => {
        for (let k = 0.05; k < 0.5; k += 0.01) {
          const p = Lv.railAnswer(s.level, s.theta + sign * k);
          if (!Lv.trace(s.level, s.theta, p).hit) return { world: p, screen: d.toScreen(p) };
        }
        return null;
      });
    });
    assert(sides.every(Boolean), '光の来る場所の両がわに、外れる場所がある');
    for (let i = 0; i < 2; i++) {
      await slideTo(sides[i].screen, sides[i].world);
      await tap(st.fireButton);
      st = await until((s) => !s.fire && s.traces.length === 1, 3000);
      assert(st.traces.length === 1 && st.traces[0].stop !== 'target' && st.traces[0].equal === true && st.marks[0] !== 'hit' && st.shots === i + 2, `光の来る場所の${i ? '反対' : '片'}がわに置くと外れる`);
      await sleep(200); await shot(`f2-miss-side${i + 1}`);
      st = await until((s) => s.traces.length === 0 && !s.busy, 3000);
    }
    // 光の来る場所から少しずらして置く（当たるが、どまんなかではない）
    const off = await page.evaluate(() => {
      const d = Euclid.current.debug, s = d.state, Lv = Euclid.laserLevels;
      const ans = Lv.railAnswer(s.level, s.theta);
      const R = Lv.RAIL;
      const alongX = Math.abs(ans.y - R.y0) < 1e-6 || Math.abs(ans.y - R.y1) < 1e-6;
      for (const sign of [1, -1]) {
        for (let k = 0.05; k < 1.5; k += 0.05) {
          const p = Lv.railPoint({ x: ans.x + (alongX ? sign * k : 0), y: ans.y + (alongX ? 0 : sign * k) });
          const tr = Lv.trace(s.level, s.theta, p);
          const o = Lv.centerOffset(tr, p);
          if (tr.hit && o > 0.35 && o < 0.6) return { world: p, screen: d.toScreen(p) };
        }
      }
      return null;
    });
    assert(!!off, 'しんを外れて当たる場所が、レールの上にある');
    st = await slideTo(off.screen, off.world);
    assert(st.stayedOnRail && st.traces.length === 0 && st.hitAt < 0, '的はレールの上だけを動く。置いただけでは当たりにならない');
    await shot('f2-moved');
    await tap(st.fireButton);
    st = await until((s) => s.hitAt >= 0 || s.ti !== 0, 3000);
    assert(st.marks[0] === 'hit' && st.shots === 4 && !st.bull, '4発めで当たる（星はつかない）。しんを外れているので、どまんなかの演出は出ない');
    await sleep(350); await shot('f2-hit-edge');
    for (let i = 1; i < 4; i++) {
      st = await until((s) => s.ti === i && !s.busy && !s.settling, 5000);
      assert(!st.hit, `問題${i + 1}: 的のはじめの場所は、光の来る場所ではない`);
      st = await slideTo(st.answerScreen, st.answer);
      assert(st.stayedOnRail && !st.fire && st.traces.length === 0, `問題${i + 1}: 的を動かしているあいだは光が出ない`);
      if (i === 1) await shot('f2-guess');
      await tap(st.fireButton);
      if (i === 1) { await sleep(520); await shot('f2-flip-mid'); }
      st = await until((s) => s.hitAt >= 0 || s.ti !== i, 3000);
      assert(st.marks[i] === 'star' && st.bull, `問題${i + 1}: 光の来る場所ちょうどに置いて1発で当てると星。どまんなかの演出も出る`);
      if (i === 1) { await sleep(250); await shot('f2-star-flip'); await sleep(500); await shot('f2-star'); }
    }
    st = await until((s) => s.done, 3000);
    assert(st.done, '面2を全部当てると、次へのボタンが出る');
    await sleep(900);
    await tap(st.next);
    await tap(st.next);
    st = await snap();
    assert(st.face === 2 && st.settling && !st.fire && st.shots === 0, '面3へ進む▶を2度押ししても、撃たない');

    // ===== 面3: 1発で =====
    console.log(`[${mode}] 面3`);
    st = await until((s) => !s.title && s.face === 2);
    assert(st.face === 2 && !st.live && st.n === 4 && !st.fire && st.traces.length === 0, '面3: 光は撃つまで出ない');
    await checkHint('面3', 'たまご');
    await shot('f3-start');
    // 1つめの的: まず、ねらいから少しずらして撃つ（はね返るが外れる）
    st = await until((s) => !s.settling, 3000);
    st = await turnTo(st.aim + 0.25);
    await tap(st.fireButton);
    st = await until((s) => !s.fire && s.traces.length === 1, 3000);
    assert(st.traces[0].stop !== 'target' && st.traces[0].equal === true, `ずらして撃つと外れる（${st.traces[0].stop}）。外れた光は、入る角と出る角が等しいまま残る`);
    // 鏡を回しても、外れた光は撃ったときの鏡（うすい点線）といっしょに残る
    st = await turnTo(st.aim - 0.35);
    await shot('f3-miss-rotated');
    // 鏡の表を的に向けて撃つ（外れる）
    st = await turnTo(st.facingTarget);
    await shot('f3-aim-naive');
    await tap(st.fireButton);
    st = await until((s) => !s.fire && s.shots === 2, 3000);
    assert(st.shots === 2 && st.traces.length === 1 && st.traces[0].stop !== 'target', `鏡の表を的に向けて撃つと外れる（${st.traces[0] && st.traces[0].stop}）。残るのは直前の1発だけ`);
    await checkHint('面3で外れたあと', 'はずれ');
    await shot('f3-miss');
    // 裏をレーザーへ向けて撃つ: 表と同じように、入る角と出る角が等しいままはね返る
    st = await snap();
    const back = await page.evaluate(() => { const s = Euclid.current.debug.state, d = Euclid.laserLevels.laserDir(s.level); return Math.atan2(-d.x, d.y) + 0.4; });
    st = await turnTo(back);
    await tap(st.fireButton);
    st = await until((s) => !s.fire && s.shots === 3, 3000);
    assert(st.shots === 3 && st.traces.length === 1 && st.traces[0].stop !== 'target' && st.traces[0].equal === true, `鏡の裏に当たった光も、入る角と出る角が等しいままはね返る（${st.traces[0].stop}）`);
    await shot('f3-back');
    // 入る角と同じ角で出るように向けて撃つ（当たる）
    st = await turnTo(st.aim + 0.005);
    await tap(st.fireButton);
    st = await until((s) => s.hitAt >= 0 || s.ti !== 0, 3000);
    assert(st.marks[0] === 'hit' && st.shots === 4, '4発めで当たる（星はつかない）');
    await sleep(500); await shot('f3-hit');
    for (let i = 1; i < 4; i++) {
      st = await until((s) => s.ti === i && !s.busy && !s.settling, 5000);
      st = await turnTo(st.aim - 0.005);
      assert(!st.fire && st.traces.length === 0, `的${i + 1}: 回しているあいだは光が出ない`);
      if (i === 3) assert(await page.evaluate(() => Euclid.lastClear) === null, 'さいごの問題が解けるまでは、攻略にならない');
      await tap(st.fireButton);
      st = await until((s) => s.hitAt >= 0 || s.ti !== i, 3000);
      assert(st.marks[i] === 'star', `的${i + 1}: 1発で当てると星`);
      if (i === 3) assert(await page.evaluate(() => Euclid.lastClear) === 'laser', 'さいごの問題が解けた瞬間に、攻略になる');
      if (i === 1) { await sleep(500); await shot('f3-star'); }
    }
    st = await until((s) => s.done, 3000);
    assert(st.done, '面3の的を全部当てると、次へのボタンが出る');
    await sleep(900);
    await tap(st.next);
    st = await until((s) => s.title);
    assert(st.title && st.faceStars.join() === '3,3,3', `面3のあとはタイトルへ。星は、面1で3つ・面2で3つ・面3で3つ（${st.faceStars}）`);
    await shot('end');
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
