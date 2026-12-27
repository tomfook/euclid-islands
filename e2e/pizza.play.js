// 「カニのなわばり」の通しプレイ（ヘッドレス Chrome で、index.html?game=pizza を file:// のまま開いて遊ぶ）。
//
// 使い方:
//   node e2e/pizza.play.js <mouse|touch> [seed]
//
// 環境変数:
//   CHROME_PATH  Chrome の実行ファイル（既定: /usr/bin/google-chrome）
//   E2E_SHOTS    スクリーンショットを保存するディレクトリ（指定したときだけ撮る。撮ったら開いて見ること）
//   E2E_SIZE     画面の大きさ（例: 390x844。既定は mouse が 1280x800、touch が 820x1180）
//
// ゲームの状態は、ゲームが出している動作確認用の窓（Euclid.current.debug）から読む。
// 場所の計算は、ゲームと同じ決まり（Euclid.pizzaLevels）を使う。指は、寄せる幅（0.35歩）より少しだけずらして置く。
'use strict';
const path = require('path');
const fs = require('fs');
const run = require('./run.js');

const mode = process.argv[2];
if (mode !== 'mouse' && mode !== 'touch') {
  console.error('usage: node e2e/pizza.play.js <mouse|touch> [seed]');
  process.exit(2);
}
const seed = process.argv[3] || (mode === 'mouse' ? 3 : 5);
const URL = 'file://' + path.resolve(__dirname, '../index.html') + '?game=pizza&seed=' + seed;
const shotsDir = process.env.E2E_SHOTS || '';
const size = (process.env.E2E_SIZE || (mode === 'touch' ? '820x1180' : '1280x800')).split('x').map(Number);
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ok', m); };
const L = require('../js/pizza-levels.js');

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
  const shot = async (name) => { if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `pizza-${mode}-${name}.png`) }); };

  const snap = () => page.evaluate(() => {
    const d = Euclid.current.debug, s = d.state;
    const out = {
      title: s.title, titleButton: d.titleButton(), outButton: d.outButton(), stars: d.run.faces(), cancels: window.__cancels, unit: d.view.s,
      face: s.face, round: s.round, food: s.food, tries: s.tries, msg: s.msg, busy: d.busy(), cleared: !!s.cleared,
      crabs: (s.crabs || []).map((c) => ({ x: c.x, y: c.y })), kind: s.kind, anim: !!s.anim, walk: !!s.walk, blocked: !!s.blocked,
      marks: (s.marks || []).map((m) => ({ p: m.p, win: m.win.slice(), big: !!m.big })),
      roads: (s.roads || []).map((r) => ({ i: r.i, j: r.j, k: r.k })), ring: s.ring ? { k: s.ring.k, r: s.ring.r, c: s.ring.c } : null,
      star: s.star ? s.star.on : null, buttons: d.buttons(),
    };
    if (s.face === 4) {
      const f = d.free();
      out.free = { age: s.t - s.free.at, melting: !!s.free.last, crabs: f.crabs, demo: f.demo, shell: f.shell, moved: f.moved, babies: f.babies.map((b) => ({ x: b.x, y: b.y, k: b.k, size: b.size })) };
    }
    if (s.face === 3 && s.field) {
      out.f3 = {
        rivals: s.field.rivals, fish: s.field.fish, placed: s.placed, fails: s.fails, knows: s.knows, hint: d.hint(), drag: !!s.drag, idle: s.idle,
        race: !!s.race, result: s.result ? { win: s.result.win, n: s.result.n.slice(), k: s.result.k, meet: !!s.result.meet, borders: s.result.borders.length } : null,
        spots: s.spots.map((q) => ({ p: q.p, n: q.n })), demo: d.demo(),
      };
    }
    return out;
  });
  const toScreen = (p) => page.evaluate((q) => Euclid.current.debug.W2S(q), p);
  const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  let finger = null;
  const down = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchStart', [finger]); } else { await page.mouse.move(x, y); await page.mouse.down(); } };
  const move = async (x, y) => { if (mode === 'touch') { finger = { x, y, id: 1 }; await T('touchMove', [finger]); } else await page.mouse.move(x, y); };
  const up = async () => { if (mode === 'touch') { await T('touchEnd', [finger]); finger = null; } else await page.mouse.up(); };
  const tapScreen = async (p) => { await down(p.x, p.y); await sleep(40); await up(); await sleep(60); };
  const tapWorld = async (p) => tapScreen(await toScreen(p));
  // 条件が満たされるまで状態を読み直す。時間切れなら最後の状態を返す
  const until = async (pred, ms = 4000) => {
    const end = Date.now() + ms;
    let st = await snap();
    while (!pred(st) && Date.now() < end) { await sleep(30); st = await snap(); }
    return st;
  };
  const pressButton = async (label, ms = 6000) => {
    const st = await until((s) => s.buttons.some((b) => b.label === label), ms);
    const b = st.buttons.find((x) => x.label === label);
    if (!b) throw new Error(`ASSERT: 「${label}」のボタンが出ない（${JSON.stringify(st.buttons.map((x) => x.label))}）`);
    await tapScreen(b);
  };

  // 次へ進む矢印を押す。その前に、矢印が画面の中にあり、カニと魚にかぶらないことを見る
  const pressNext = async () => {
    const st = await until((s) => s.buttons.some((b) => b.label === 'next'), 6000);
    const near = await page.evaluate(() => {
      const d = Euclid.current.debug, b = d.nextButton(), s = d.state, u = d.view.s;
      const gap = (size) => (p) => { const q = d.W2S(p); return Math.hypot(q.x - b.x, q.y - b.y) - b.r - size * u; };
      const gaps = s.crabs.map(gap(0.5)).concat(s.face === 3 ? s.field.fish.map(gap(0.33)) : []);
      return { gap: Math.min(...gaps), inside: b.x - b.r >= 0 && b.x + b.r <= innerWidth && b.y - b.r >= 0 && b.y + b.r <= innerHeight };
    });
    assert(near.inside && near.gap >= 0, `面${st.face}の${st.round}回目: 次への矢印は画面の中にあり、カニにも魚にもかぶらない（すきま ${near.gap.toFixed(1)}px）`);
    await pressButton('next');
  };

  // えさを置いて、走り終わるまで待つ。返す値: 置いたしるし（置けなければ null）
  const place = async (p) => {
    let st = await until((s) => !s.busy, 8000);
    if (st.busy) throw new Error('ASSERT: えさを置ける状態にならない');
    const before = st.food;
    await tapWorld(p);
    st = await until((s) => s.food > before || s.blocked, 1500);
    if (st.food === before) return null;
    st = await until((s) => !s.anim, 6000);
    return st.marks[st.marks.length - 1] || null;
  };
  // i と j のカニの道の上の、t の所（0〜1 は浜の上の道のはしからはし）。指は道から off 歩ずらす
  const onRoad = (cs, i, j, t, off) => {
    const seg = L.bisectorInBeach(cs[i], cs[j]);
    const q = { x: seg[0].x + (seg[1].x - seg[0].x) * t, y: seg[0].y + (seg[1].y - seg[0].y) * t };
    const len = L.dist(cs[i], cs[j]);
    return { x: q.x + ((cs[j].x - cs[i].x) / len) * off, y: q.y + ((cs[j].y - cs[i].y) / len) * off };
  };
  const sameWin = (a, b) => a.length === b.length && a.every((x, k) => x === b[k]);
  let wobble = 1;
  const nextWobble = () => { wobble = -wobble; return wobble * 0.25; }; // 寄せる幅 0.35歩の内がわ

  try {
    let st = await snap();
    assert(st.title, 'タイトル画面から始まる');
    await sleep(800);
    await shot('title');
    await tapScreen(st.titleButton);

    // ===== 面1: 2ひき =====
    console.log(`[${mode}] 面1`);
    st = await until((s) => !s.title && s.face === 1);
    assert(st.face === 1 && st.round === 1 && st.food === 0, '面1の1回目から始まる');
    assert(st.crabs[0].y === st.crabs[1].y && Math.abs(st.crabs[0].x + st.crabs[1].x - L.W) < 1e-9, '1回目: 2ひきは左右に同じ高さ');
    await sleep(300);
    await shot('f1-banner');
    for (let round = 1; round <= 3; round++) {
      st = await until((s) => s.round === round && !s.walk && !s.busy, 8000);
      const cs = st.crabs;
      if (round === 1) {
        // 外れ: 道から2歩離れた所。近いほうのカニが先に着き、そのカニの色のしるしが残る
        const miss = onRoad(cs, 0, 1, 0.35, 2);
        const m = await place(miss);
        const nearer = L.dist(cs[0], miss) < L.dist(cs[1], miss) ? 0 : 1;
        assert(m && sameWin(m.win, [nearer]), '外れると、近いほうのカニだけが先に着き、しるしが残る');
        await shot('f1-miss');
        // 外れのしるしのすぐそば（0.15歩）は、置けない
        st = await snap();
        await tapWorld({ x: miss.x + 0.15, y: miss.y });
        st = await until((s) => s.blocked, 1500);
        assert(st.blocked && st.food === 1 && /ちかくに/.test(st.msg), '外れのしるしのすぐそばには置けない（えさは減らない）');
        await sleep(200);
        await shot('f1-blocked');
        // 外れる向きは2つある。道の反対がわでは、もう1ぴきのカニだけが先に着く
        const miss2 = onRoad(cs, 0, 1, 0.65, -2);
        const m2 = await place(miss2);
        const nearer2 = L.dist(cs[0], miss2) < L.dist(cs[1], miss2) ? 0 : 1;
        assert(nearer2 !== nearer && m2 && sameWin(m2.win, [nearer2]), '道の反対がわで外れると、もう1ぴきのカニだけが先に着く');
        await shot('f1-miss-other');
      }
      const ts = [0.12, 0.38, 0.62, 0.88];
      for (let k = 0; k < 4; k++) {
        const m = await place(onRoad(cs, 0, 1, ts[k], nextWobble()));
        assert(m && sameWin(m.win, [0, 1]), `${round}回目: 道から0.25歩ずれた所でも、道へ寄せて、2ひき同時に着く（${k + 1}つめ）`);
        if (round === 1 && k === 0) {
          // 貝がらから0.6歩の所は、道の上でも置けない
          st = await snap();
          const near = onRoad(cs, 0, 1, ts[0] + 0.6 / L.dist(...L.bisectorInBeach(cs[0], cs[1])), 0);
          await tapWorld(near);
          st = await until((s) => s.blocked, 1500);
          assert(st.blocked && st.marks.length === 3, '貝がらから1.0歩より近い所には置けない');
          await shot('f1-shell');
        }
      }
      st = await until((s) => s.cleared && s.roads.length === 1 && s.roads[0].k === 1, 5000);
      assert(st.cleared && st.roads.length === 1, `${round}回目: 貝がらが4つたまると、道が出る`);
      if (round === 1) { await sleep(300); await shot('f1-road'); }
      if (round < 3) {
        await pressNext();
        st = await until((s) => s.round === round + 1);
        assert(st.walk, `${round + 1}回目: カニが歩いて場所を変える`);
        const next = st.crabs;
        assert(L.dist(cs[0], next[0]) + L.dist(cs[1], next[1]) <= L.dist(cs[0], next[1]) + L.dist(cs[1], next[0]) + 1e-9, '同じ色のカニは、同じ側へ歩く');
        if (round === 1) { await sleep(600); await shot('f1-walk'); }
      }
    }
    st = await until((s) => s.star !== null);
    assert(st.food === 14 && st.star === true && st.stars[0] === 1, `面1のおしまい: えさ14こで、星（えさ ${st.food}、星 ${st.star}）`);
    await sleep(700);
    await shot('f1-star');
    await pressNext();

    // ===== 面2: 3びき =====
    console.log(`[${mode}] 面2`);
    const kinds = [];
    const dirs = [];
    for (let round = 1; round <= 3; round++) {
      st = await until((s) => s.face === 2 && s.round === round && !s.busy, 8000);
      assert((round > 1 || st.food === 0) && st.marks.length === 0 && st.roads.length === 0, `面2の${round}問目: しるしも道も無い`);
      kinds.push(st.kind);
      const cs = st.crabs;
      dirs.push(L.outward(cs));
      const cc = L.circumcenter(cs[0], cs[1], cs[2]);
      if (round === 1) await shot('f2-start');
      if (round > 1) await shot(`f2-start${round}`);
      // 道が長い2組を選ぶ
      const pairs = [[0, 1], [0, 2], [1, 2]].map(([i, j]) => ({ i, j, len: L.firstEdgeLength(cs, i, j) })).sort((a, b) => b.len - a.len).slice(0, 2);
      if (round === 1) {
        // 2ひきの道の上でも、3びきめのほうが近い所では、3びきめが先に食べる
        let probe = null;
        for (const pr of [[0, 1], [0, 2], [1, 2]]) {
          const k3 = 3 - pr[0] - pr[1];
          for (let t = 0.02; t < 0.98 && !probe; t += 0.02) {
            const q = onRoad(cs, pr[0], pr[1], t, 0);
            const far = [[pr[0], k3], [pr[1], k3]].every(([a, b]) => {
              const len = L.dist(cs[a], cs[b]); const m = L.mid(cs[a], cs[b]);
              return Math.abs(((q.x - m.x) * (cs[b].x - cs[a].x) + (q.y - m.y) * (cs[b].y - cs[a].y)) / len) > 0.6;
            });
            if (far && L.canTouch(cs, q) && L.dist(q, cs[k3]) < L.dist(q, cs[pr[0]]) - 0.6 && L.dist(q, cc) > 2) probe = { q, k3 };
          }
        }
        assert(probe, '道の上で、3びきめのほうが近い所がある');
        const m = await place(probe.q);
        assert(m && sameWin(m.win, [probe.k3]), '2ひきの道の上でも、3びきめのほうが近い所では、3びきめが先に食べる');
        await shot('f2-third');
      }
      const placed = []; // この問題で置いた貝がらの場所（ほかの道の貝がらとも離す）
      for (const pr of pairs) {
        // その2ひきがいちばん近い所を、道の上に2つ（離して）さがす
        const spots = [];
        for (let t = 0.04; t < 0.96 && spots.length < 2; t += 0.02) {
          const q = onRoad(cs, pr.i, pr.j, t, 0);
          const k3 = 3 - pr.i - pr.j;
          if (!L.canTouch(cs, q) || L.dist(q, cs[k3]) < L.dist(q, cs[pr.i]) + 0.6 || L.dist(q, cc) < 1.2) continue;
          if (placed.some((x) => L.dist(x, q) < 1.6)) continue;
          if (spots.every((s) => s.t + 1.6 / L.dist(...L.bisectorInBeach(cs[pr.i], cs[pr.j])) < t)) spots.push({ t, q });
        }
        assert(spots.length === 2, `${round}問目: ${pr.i}と${pr.j}の道に、貝がらを2つ置ける所がある`);
        for (const sp of spots) {
          placed.push(sp.q);
          const m = await place(onRoad(cs, pr.i, pr.j, sp.t, nextWobble()));
          assert(m && sameWin(m.win, [pr.i, pr.j]), `${round}問目: ${pr.i}と${pr.j}で はんぶんこ`);
          if (round === 1 && pr === pairs[0] && sp === spots[0]) {
            // 貝がらとほぼ同じ場所（0.2歩）には置けない。0.6歩はなれれば置けるが、近すぎるので道は出ない
            const len = L.dist(...L.bisectorInBeach(cs[pr.i], cs[pr.j]));
            const beside = (d) => onRoad(cs, pr.i, pr.j, sp.t + d / len, 0);
            st = await until((s) => !s.busy, 8000);
            const before = st.food;
            await tapWorld(beside(0.2));
            st = await until((s) => s.blocked, 1500);
            assert(st.blocked && st.food === before, '面2: 貝がらとほぼ同じ場所には置けない');
            await shot('f2-blocked');
            const m2 = await place(beside(0.6));
            st = await snap();
            assert(m2 && sameWin(m2.win, [pr.i, pr.j]) && st.food === before + 1 && st.roads.length === 0 && /もっと はなれた/.test(st.msg), '面2: 貝がらから0.6歩の所には置ける。近すぎるので、道はまだ出ない');
            await shot('f2-close');
          }
        }
        st = await until((s) => s.roads.some((r) => r.i === pr.i && r.j === pr.j));
        assert(st.roads.some((r) => r.i === pr.i && r.j === pr.j), `${round}問目: 離れた貝がらが2つで、その道が出る`);
      }
      st = await until((s) => !s.busy, 5000);
      if (round === 1) { await sleep(200); await shot('f2-roads'); }
      // 2本の道が交わる所の近く（0.25歩ずらす）で、3びき同時に着く
      const a = round * 1.7;
      const m = await place({ x: cc.x + Math.cos(a) * 0.25, y: cc.y + Math.sin(a) * 0.25 });
      assert(m && m.big && m.win.length === 3, `${round}問目: 道が交わる所で、3びきみんなで はんぶんこ`);
      st = await until((s) => s.ring && s.ring.k === 1, 5000);
      assert(st.cleared && st.ring && [0, 1, 2].every((i) => Math.abs(L.dist(st.ring.c, cs[i]) - st.ring.r) < 1e-9), `${round}問目: 3びきを通る輪がかかれる`);
      await sleep(300);
      await shot(round === 1 ? 'f2-ring' : `f2-ring${round}`);
      if (round < 3) await pressNext();
    }
    assert(kinds.join() === 'in,out,out', `面2: 1問目は内がわ、2・3問目は外がわ（${kinds.join(', ')}）`);
    assert(L.turn(dirs[1], dirs[2]) >= L.TURN, `面2の3問目: 答えの向きが、2問目から${L.TURN}度以上変わる（${dirs[1].toFixed()}度 → ${dirs[2].toFixed()}度）`);
    st = await until((s) => s.star !== null);
    assert(st.food === 17 && st.star === true && st.stars[1] === 1, `面2のおしまい: えさ17こで、星（えさ ${st.food}）`);
    await sleep(700);
    await shot('f2-star');
    await pressNext();

    // ===== 面3: じんとり =====
    console.log(`[${mode}] 面3`);
    // 自分のカニを、to へ運んで放す
    const carry = async (to, steps = 8, name = '') => {
      st = await snap();
      const from = await toScreen(st.crabs[0]);
      const end = await toScreen(to);
      await down(from.x, from.y);
      await sleep(30);
      for (let k = 1; k <= steps; k++) { await move(from.x + ((end.x - from.x) * k) / steps, from.y + ((end.y - from.y) * k) / steps); await sleep(20); }
      st = await until((s) => s.f3.drag, 1000);
      assert(st.f3.drag, 'カニをつかんで運んでいる');
      if (name) await shot(name);
      await up();
      await sleep(60);
    };
    // いまの場所で「よーい ドン」を押し、結果が出るまで待つ
    const go = async (name) => {
      await pressButton('よーい ドン');
      if (name) { await until((s) => s.f3.race, 1500); await sleep(1200); await shot(name); }
      return until((s) => s.f3.result && s.f3.result.k === 1, 9000);
    };
    const same = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 1e-9;
    for (let round = 1; round <= 3; round++) {
      st = await until((s) => s.face === 3 && s.round === round && s.f3 && !s.f3.race, 8000);
      const f = st.f3;
      assert(f.rivals.length === (round === 1 ? 1 : 2) && !f.placed && !st.buttons.length, `${round}回目: 相手は${round === 1 ? 1 : 2}ひき。置くまで「よーい ドン」は出ない`);
      const stand = L.SPOTS.filter((p) => L.canStand(f, p));
      const win = stand.find((p) => L.winsAt(p, f.rivals, f.fish) && L.steady(f, p));
      if (round === 1) {
        assert(!f.knows, 'はじめは「きみの カニ」の札が出ている');
        await sleep(400);
        await shot('f3-start');
        // しばらく触らないと、おてほんの指が出る。勝てる所へは引っぱらない
        st = await until((s) => s.f3.demo && s.f3.demo.crab, 6000);
        assert(st.f3.demo && !L.winsAt(L.placeAt(f, L.demoTarget(f)), f.rivals, f.fish), 'しばらく触らないと、おてほんの指がカニを少し引っぱる（勝てる所へは運ばない）');
        await sleep(500);
        await shot('f3-demo');
        // カニを押しただけなら、置いたことにしない
        await tapWorld(L.HOME);
        st = await snap();
        assert(!st.f3.placed && same(st.crabs[0], L.HOME) && !st.buttons.length, 'カニを押しただけでは、置いたことにならない');
        // 相手の真上で放すと、すぐ横に止まる
        await carry(f.rivals[0]);
        st = await snap();
        assert(st.f3.placed && Math.abs(L.dist(st.crabs[0], f.rivals[0]) - L.RIVAL_GAP) < 0.2 && L.canStand(f, st.crabs[0]), '相手の上で放すと、すぐ横の置ける所に止まる');
        // 魚のまん中では負ける
        const bad = L.easySpots(f)[0];
        await carry(bad);
        st = await snap();
        assert(same(st.crabs[0], bad) && st.f3.knows && st.f3.hint.roads.length === 0, '放した所に止まる。ためす前は、分かれ目は出ない');
        st = await go('f3-race');
        assert(!st.f3.result.win && st.f3.spots.length === 1 && same(st.f3.spots[0].p, bad) && st.f3.spots[0].n === st.f3.result.n[0] && st.tries === 1 && st.f3.result.borders >= 1,
          '魚のまん中では負ける。なわばりと分かれ目が出て、ためした所に取った数が残る');
        await shot('f3-lose');
        await pressButton('もういちど おく');
        st = await until((s) => !s.f3.race && !s.f3.result);
        const old = JSON.stringify(st.f3.hint.roads);
        assert(st.f3.hint.alpha < 0.5 && st.f3.hint.roads.length >= 1 && !st.buttons.length, '置き直すとき、前の分かれ目がうすく残る。同じ所では「よーい ドン」は出ない');
        await carry({ x: win.x, y: win.y }, 8, 'f3-again');
        st = await snap();
        assert(JSON.stringify(st.f3.hint.roads) === old, 'カニを動かしても、残っている分かれ目は動かない');
      }
      if (round === 2) {
        // 4回負けると、カニと一緒に動く分かれ目が出る
        const lose = stand.filter((p) => !L.winsAt(p, f.rivals, f.fish));
        for (let k = 0; k < L.HELP_AT; k++) {
          await carry(lose[Math.floor(((k + 0.5) * lose.length) / L.HELP_AT)]);
          st = await go();
          assert(!st.f3.result.win && st.f3.fails === k + 1, `負け ${k + 1}回`);
          await pressButton('もういちど おく');
          st = await until((s) => !s.f3.race && !s.f3.result);
        }
        const first = JSON.stringify(st.f3.hint.roads);
        assert(st.f3.hint.alpha > 0.5 && /おたすけ/.test(st.msg), '4回負けると、おたすけの分かれ目が出る');
        await carry({ x: win.x, y: win.y }, 8, 'f3-help');
        st = await snap();
        assert(JSON.stringify(st.f3.hint.roads) !== first && JSON.stringify(st.f3.hint.roads) === JSON.stringify(L.borders([win].concat(f.rivals))), 'おたすけの分かれ目は、カニと一緒に動く');
      }
      if (round === 3) await carry({ x: win.x + 0.1, y: win.y - 0.1 });
      st = await snap();
      assert(same(st.crabs[0], win), `${round}回目: 勝てる所に置いた`);
      if (round === 3) assert(await page.evaluate(() => Euclid.lastClear) === null, 'さいごの問題が解けるまでは、攻略にならない');
      st = await go();
      assert(st.f3.result.win, `${round}回目: 相手より多くとって、かち`);
      const n = st.f3.result.n;
      assert(n[0] > Math.max(...n.slice(1)) && Math.abs(n.reduce((a, b) => a + b, 0) - L.NFISH) < 1e-9, `${round}回目: とった数の合計は魚の数`);
      if (round === 2) { await sleep(300); await shot('f3-win2'); }
      if (round < 3) await pressNext();
    }
    st = await until((s) => s.star !== null);
    assert(st.tries === 8 && st.star === false && st.stars[2] === 0, `面3のおしまい: ためした数8で、星はない（${st.tries}）`);
    assert(await page.evaluate(() => Euclid.lastClear) === 'pizza', 'さいごの問題が解けた瞬間に、攻略になる');
    assert(await page.evaluate(() => Euclid.lastPerfect) === false, '星を1つ落としたので、完璧ではない');
    await sleep(700);
    await shot('f3-star');
    const last = st.crabs;
    await sleep(1500);
    st = await snap();
    assert(st.face === 3 && st.buttons.map((b) => b.label).join() === 'next', '面3のさいごも、いつもの次への矢印。押すまで、結果の画面は変わらない');
    await pressNext();

    // ===== おまけ: 3びきを好きに動かす =====
    console.log(`[${mode}] おまけ`);
    st = await until((s) => s.free);
    assert(st.free && st.free.crabs.every((c, i) => same(c, last[i])) && st.stars.join() === '1,1,0', 'おまけは、面3のさいごの場所のまま始まる');
    assert(st.free.babies.some((b) => b.k < 0), 'はじめは、まだ色の届いていない子ガニがいる');
    assert(st.free.melting && !st.buttons.length, '面3のさいごの画面から、とけて変わる');
    // 矢印は、3秒たつまで出ない。出る所を先に押しても、何も起きない
    const out = st.outButton;
    const press = async (p) => { await down(p.x, p.y); await sleep(40); await up(); await sleep(80); };
    if (st.free.age < 2) {
      await press(out);
      st = await snap();
      assert(st.free && !st.title, '矢印が出る前に、その所を押しても、題名へ行かない');
    }
    await sleep(500);
    await shot('free-spread');
    // どの子ガニも、いちばん近いカニの色
    const colored = (s) => s.free.babies.every((b) => b.k === L.nearest(s.free.crabs, b));
    st = await until((s) => s.free.babies.every((b) => b.k >= 0), 6000);
    assert(colored(st), '色が広がりきると、どの子ガニも、いちばん近いカニの色になる');
    // しばらく触らないと、おてほんの指が、ぼうしの無いカニを動かす
    st = await until((s) => s.free.demo && s.free.demo.moving && !same(s.free.crabs[s.free.demo.i], last[s.free.demo.i]), 6000);
    assert(st.free.demo && st.free.demo.i > 0, `しばらく触らないと、おてほんの指が、ぼうしの無いカニを動かす（${st.free.demo && st.free.demo.i}）`);
    await sleep(1500);
    st = await snap();
    assert(colored(st), 'おてほんのあいだも、子ガニの色が合っている');
    await shot('free-demo');
    // カニを押しただけなら、おてほんの途中の所に止まり、しばらくすると、また おてほんが出る
    const led = st.free.demo.i;
    await tapWorld(st.free.crabs[led]);
    st = await snap();
    assert(!st.free.demo && !st.free.moved && L.dist(st.free.crabs[led], last[led]) > 0.3, 'おてほんの途中で押すと、カニは見えている所に止まる');
    st = await until((s) => s.free.demo, 5000);
    assert(st.free.demo, '押しただけなら、おてほんがまた出る');
    // カニ i を to へ運ぶ。返す値: 放す前の状態
    const pull = async (i, to, name) => {
      const a = await toScreen((await snap()).free.crabs[i]);
      const z = await toScreen(to);
      await down(a.x + 4, a.y + 3);
      for (let k = 1; k <= 12; k++) { await move(a.x + 4 + ((z.x - a.x) * k) / 12, a.y + 3 + ((z.y - a.y) * k) / 12); await sleep(20); }
      await sleep(80);
      const held = await snap();
      if (name) await shot(name);
      await up();
      await sleep(60);
      return held;
    };
    const near = (p, q) => L.dist(p, q) < 1e-6;
    // 画面の色: 子ガニ・カニ・貝がら・分かれ目から離れた砂の色が、いちばん近いカニのなわばりの色か
    const painted = () => page.evaluate(() => {
      const d = Euclid.current.debug, L = Euclid.pizzaLevels, f = d.free(), c = document.getElementById('stage'), g = c.getContext('2d');
      const mix = [[0xf9, 0xa9, 0x4e], [0x86, 0xa6, 0xff], [0x86, 0xcf, 0x68]].map((m) => [0xee, 0xd0, 0x89].map((v, n) => (v + m[n]) / 2));
      const out = { n: 0, bad: 0, seen: [0, 0, 0] };
      for (let x = 0.5; x < L.W; x += 0.35) for (let y = L.SEA + 0.6; y < L.H - 0.2; y += 0.35) {
        const p = { x, y }, ds = f.crabs.map((q) => L.dist(q, p)), k = L.nearest(f.crabs, p), so = ds.slice().sort((a, b) => a - b);
        if (so[0] < 1 || so[1] - so[0] < 0.3 || f.babies.some((b) => L.dist(b, p) < 0.45) || (f.shell && L.dist(f.shell, p) < 0.6)) continue;
        const q = d.W2S(p), px = g.getImageData(Math.round(q.x * d.view.dpr), Math.round(q.y * d.view.dpr), 1, 1).data;
        const off = mix.map((m) => Math.abs(m[0] - px[0]) + Math.abs(m[1] - px[1]) + Math.abs(m[2] - px[2]));
        out.n++;
        out.seen[k]++;
        if (off.indexOf(Math.min(...off)) !== k) out.bad++;
      }
      return out;
    });
    // 3びきを、答えが浜のまんなかに来る所へ運ぶ（ぼうしの無いカニも動かせる）
    const want = [{ x: 4, y: 8 }, { x: 7.5, y: 2.8 }, { x: 12.5, y: 7.5 }];
    for (const s of [0, 1, 2]) await pull(s, { x: [1.2, 8, 14.8][s], y: [9, 9.2, 9][s] }); // いちど下へ並べて、通り道をあける
    for (const s of [0, 1, 2]) {
      const held = await pull(s, want[s], s === 1 ? 'free-drag' : '');
      assert(near(held.free.crabs[s], want[s]) && colored(held), `${s} のカニを運べる。放す前から、子ガニの色が合っている`);
    }
    st = await snap();
    const cc = L.circumcenter(...want);
    assert(st.free.shell && near(st.free.shell, cc), '3びきから同じ遠さの所に、貝がらが出る');
    await sleep(500);
    st = await snap();
    assert(st.free.babies.every((b) => b.size === (L.babyHidden(st.free.crabs, st.free.shell, b) ? 0 : 1)), 'カニと貝がらの下の子ガニはかくれ、ほかは全部出ている（縮んだまま残らない）');
    let ink = await painted();
    assert(ink.bad === 0 && Math.min(...ink.seen) > 5, `砂の色は、いちばん近いカニのなわばりの色（${ink.n} か所、${ink.seen}）`);
    await shot('free-3');
    st = await until((s) => s.free.demo, 3500);
    assert(!st.free.demo && st.free.moved, '一度動かしたら、おてほんは出ない');
    // ほかのカニの上へ運ぶと、重ならずに となりに止まる。浜の外へは出ない
    await pull(0, { x: want[2].x + 0.2, y: want[2].y });
    st = await snap();
    assert(Math.abs(L.dist(st.free.crabs[0], st.free.crabs[2]) - L.FREE_GAP) < 1e-6, 'ほかのカニの上へ運ぶと、重ならずに となりに止まる');
    await pull(0, { x: 0.1, y: 1 });
    st = await snap();
    assert(near(st.free.crabs[0], { x: L.FREE_AREA.x0, y: L.FREE_AREA.y0 }), '海へ運んでも、浜の上に止まる');
    // 一直線に並べると、貝がらが消える
    const line = [{ x: 3, y: 4 }, { x: 8, y: 5.5 }, { x: 13, y: 7 }];
    await pull(1, line[1]);
    await pull(2, line[2]);
    await pull(0, line[0]);
    st = await snap();
    assert(st.free.crabs.every((c, i) => near(c, line[i])) && colored(st) && !st.free.shell, '一直線に並べると、貝がらが消える');
    await sleep(500);
    ink = await painted();
    assert(ink.bad === 0 && Math.min(...ink.seen) > 5, `一直線でも、砂の色は、いちばん近いカニのなわばりの色（${ink.n} か所）`);
    await shot('free-line');
    assert(!st.free.melting, '前の画面は残っていない');
    // カニを矢印の上まで引っぱって放しても、題名へは行かない
    await pull(1, await page.evaluate((b) => Euclid.current.debug.S2W(b), out));
    st = await snap();
    assert(st.free && !st.title, 'カニを矢印の上で放しても、題名へ行かない');
    await press(out);
    st = await until((s) => s.title);
    assert(st.title && st.stars.join() === '1,1,0', '矢印を押すと、題名に戻り、星の合計が出る');
    await sleep(800);
    await shot('end');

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
