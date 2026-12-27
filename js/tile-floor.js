// 「宝石の神殿」の、面2のつづき「ゆかを つくろう」の場面（2026-12-27、作者が触れる仮のページで決めた）。js/tile.js が呼び出す。
//
// 遊びの流れ: 10こめのもようが外がわから消えて、くいのまわりの宝石だけが残る。盆の宝石を、好きな辺へ運んでくっつける。
//   ぐるりがぴったりうまったかどに、金のくいが光ってつく。置いた宝石もつかんで動かせる。盆へ運べば片づく。「もどす」で1手もどる。
//   勝ち負けも星も無い（攻略は、10こめを見つけたときに決まっている）。3秒たつと、題名へ進む矢印と、星の合計が出る
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 置ける所・かさなり・うまったかは、js/tile-floor-levels.js が整数で決める。絵に合わせて寄せない
//   - 点線は、入るかどうかに関係なく、同じ決まり（指にいちばん近い所）で出す。入らない所で放すと、かさなった所を赤く見せて、
//     元の所へ帰す（面1・2と同じ）。入らない所を黙って飛ばすと、点線が遠くへ飛んで、わけが分からない
//   - 金のくいは、ぐるりが360度うまったかどにだけつける。宝石を動かして すきまがあいたら、消す
//   - おてほんの手は、宝石も行く先も1回ごとに変える（決まった並べ方へさそわない）
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const L = Euclid.tileFloorLevels;
  const art = Euclid.scenery;
  const pics = Euclid.tileArt;

  const TAU = Math.PI * 2;
  const RAD = Math.PI / 180;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const NEAR = 4.1; // くいから、この長さまでが見える大きさ（辺の長さ1）
  const ZOOM = 0.7; // もようの大きさから近づく時間（秒）
  const FADE = 0.45; // 前の画面が、とけて消える時間
  const FLY = 0.16; // 放した宝石が、行き先へ入る時間
  const HOLD = 0.95; // かさなった所を見せておく時間（面1・2と同じ）
  const HOME = 0.3; // かさなった宝石が帰る時間（面1・2と同じ）
  const IDLE = 5; // まだ1つも置いていないとき、これだけ触らないと、おてほんの手が出る
  const DEMO = 2.4; // おてほん1回の時間
  const OUT_AT = 3; // 題名へ進む矢印が出るまで（カニのなわばりのおまけ・夕日のトーテムのまつりと同じ）
  const HINT = 'すきな ところに ならべて みよう';
  const PAST = 300; // 「もどす」で もどれる手の数

  // 盆での向き（度）と、大きさ（盆の1ますに対する、辺の長さ）
  const REST = { 3: 180, 4: 0, 6: 0, 12: 0, rhomb: -15, trap: 180 };
  const ICON = { 3: 0.5, 4: 0.42, 6: 0.29, 12: 0.155, rhomb: 0.36, trap: 0.36 };
  // 元の形（まんなかが原点、かど0から出る辺が水平）
  const BASE = {};
  L.TRAY.forEach(function (s) {
    const t = L.pose(s, 0, [0, 0, 0, 0], 0);
    BASE[s] = L.points(t).map(function (p) { return { x: p.x - t.c.x, y: p.y - t.c.y }; });
  });

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function mid(a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; }
  function ease(t) { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function pop(t) { t = clamp(t, 0, 1); return Math.max(0, 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2)); }
  function turned(p, a) { const c = Math.cos(a), s = Math.sin(a); return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }; }
  // 向き a から b へ、いちばん少ない回り方で着く向き（回すと元の形に重なる宝石は、そのぶん近い）
  function nearTurn(a, b, s) { const T = L.TURN[s] * RAD; return a + (b - a) - T * Math.round((b - a) / T); }

  // o: { ctx, view, random, run, slots, onFloor, sideways, undoButton, hand, done }（js/tile.js の画面の割りつけを使う）
  function create(o) {
    const ctx = o.ctx, view = o.view;
    const S = { at: 0, turn: 0, from: 1, tiles: [], past: [], pegs: {}, drag: null, tap: null, fly: null, gone: null, demo: null, quiet: 0, placed: 0 };
    let before = null; // 前の画面（とけて消える）

    // 前の画面を覚えておく（場面が変わる直前に呼ぶ）
    function keep(canvas) {
      before = document.createElement('canvas');
      before.width = canvas.width;
      before.height = canvas.height;
      before.getContext('2d').drawImage(canvas, 0, 0);
    }

    function enter(seq, turn, now, from) {
      S.at = S.quiet = now;
      S.turn = turn;
      S.from = before ? from : 0; // 直接開いたとき（?face=3）は、近づく動きを出さない
      S.tiles = L.start(seq);
      S.past = [];
      S.pegs = {};
      S.drag = S.tap = S.fly = S.gone = S.demo = null;
      S.placed = 0;
      pegs(now);
    }

    // ---- 場所（計算の座標は、くいが原点。画面では turn だけ回っている） ----

    function scale(near, now) { return S.from ? S.from + (near - S.from) * ease((now - S.at) / ZOOM) : near; }
    function at(p) { const q = turned(p, S.turn); return { x: view.cx + q.x * view.scale, y: view.cy + q.y * view.scale }; }
    function toFloor(p) { return turned({ x: (p.x - view.cx) / view.scale, y: (p.y - view.cy) / view.scale }, -S.turn); }
    function shape(t) { return L.points(t).map(at); }
    function angleOf(t) { return t.d * 30 * RAD + S.turn; }
    // 宝石のまんなかが、見えている床の中にあれば置ける（はしは、柱の下や床の外へ はみ出してよい）
    function inside(c) {
      const q = turned(c, S.turn), k = view.scale;
      return Math.abs(q.x) < (view.w - view.left - view.right) / 2 / k - 0.45 && Math.abs(q.y) < (view.h - view.top - view.band - view.trayH) / 2 / k - 0.25;
    }
    function places(s) { return L.places(S.tiles, s, inside); }
    function slotOf(s) { return o.slots().filter(function (t) { return t.n === s; })[0]; }
    function rest(s) { const t = slotOf(s); return { x: t.x, y: t.y - t.size * 0.13 }; }
    function icon(s) { return slotOf(s).size * ICON[s]; }
    function outButton() { return o.sideways() ? { x: view.left / 2 - 2, y: view.h - 162, r: 27 } : { x: view.w - 40, y: 38, r: 27 }; }
    // 説明の札。せまい画面では、右上の矢印にかからないように左へ寄せる（矢印が出る前から。出たときに札が動かないように）
    function hintW() { return o.sideways() ? view.w - view.right : view.w; }
    function hintRight() { return o.sideways() ? undefined : outButton().x - outButton().r - 6; }
    function outReady(now) { return now - S.at > OUT_AT; }

    // ---- 遊び ----

    // うまったかどに、くいを立てる。うまっていないかどのくいは消す
    function pegs(now) {
      const full = L.full(S.tiles), have = {};
      let fresh = 0;
      full.forEach(function (v) { have[v.key] = S.pegs[v.key] || { p: L.xy(v.p), at: now + 0.09 * fresh++ }; });
      S.pegs = have;
    }
    function save(tiles) { S.past.push(tiles); if (S.past.length > PAST) S.past.shift(); }

    function down(p, now) {
      S.quiet = now;
      if (S.fly) land(now); // 動いているとちゅうに触ったら、すぐ着ける
      S.tap = { start: p };
      const s = o.slots().filter(function (t) { return Math.abs(p.x - t.x) <= t.size / 2 + 4 && Math.abs(p.y - t.y) <= t.size / 2 + 5; })[0];
      if (s) {
        S.drag = { s: s.n, start: p, pos: p, at: rest(s.n), a: REST[s.n] * RAD, k: icon(s.n), grab: { x: 0, y: 0 }, moved: false };
        return;
      }
      if (!o.onFloor(p) || p.y < view.top) return;
      const q = toFloor(p), t = S.tiles.filter(function (t) { return holds(L.points(t), q); })[0];
      if (!t) return;
      const c = at(t.c);
      S.drag = { s: t.s, tile: t, start: p, pos: c, at: c, a: angleOf(t), k: view.scale, grab: { x: c.x - p.x, y: c.y - p.y }, moved: false };
    }
    function holds(pts, p) { return pts.every(function (a, i) { const b = pts[(i + 1) % pts.length]; return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= 0; }); }

    function move(p, now) {
      const d = S.drag;
      S.quiet = now;
      if (!d) return;
      if (!d.moved) {
        if (dist(p, d.start) <= 8) return;
        d.moved = true;
        if (d.tile) { // 床の宝石を持ち上げた
          d.before = S.tiles;
          S.tiles = S.tiles.filter(function (t) { return t !== d.tile; });
          pegs(now);
        }
        d.list = places(d.s);
      }
      d.pos = { x: p.x + d.grab.x, y: p.y + d.grab.y };
      d.to = o.onFloor(d.pos) ? L.nearest(d.list, toFloor(d.pos), d.to) : null;
    }

    function up(p, now) {
      const d = S.drag, tap = S.tap;
      if (d) move(p, now);
      S.drag = S.tap = null;
      S.quiet = now;
      if (d && d.moved) {
        drop(d, now);
        return;
      }
      if (!tap || dist(tap.start, p) > 14) return;
      if (outReady(now) && dist(p, outButton()) <= outButton().r + 12) o.done();
      else if (S.past.length && dist(p, o.undoButton()) <= o.undoButton().r + 12) {
        S.tiles = S.past.pop();
        pegs(now);
      }
    }

    function drop(d, now) {
      if (!d.to) { // 盆の上で放した。床の宝石なら、片づける
        if (d.before) save(d.before);
        S.gone = { s: d.s, from: d.at, a: d.a, k: d.k, at: now };
        return;
      }
      S.fly = { s: d.s, from: d.at, a: d.a, k: d.k, to: d.to, at: now, tile: d.tile, before: d.before };
      if (d.to.over) {
        S.fly.red = S.tiles.map(function (t) { return L.common(t, d.to); }).filter(function (q) { return q.length > 2; });
        return;
      }
      save(d.before || S.tiles);
      S.placed++;
    }
    function land(now) {
      const f = S.fly;
      S.fly = null;
      if (!f.red) S.tiles = S.tiles.concat(f.to);
      else if (f.before) S.tiles = f.before;
      pegs(now);
    }

    // 指がとぎれたら、持っていた宝石は元の所へ
    function cancel() {
      const d = S.drag;
      S.drag = S.tap = null;
      if (d && d.before) { S.tiles = d.before; pegs(S.quiet); }
    }

    function tick(now) {
      if (S.fly && now - S.fly.at >= FLY + (S.fly.red ? HOLD + HOME : 0)) land(now);
      if (S.gone && now - S.gone.at > 0.22) S.gone = null;
      if (before && now - S.at > FADE) before = null;
      const idle = now - Math.max(S.quiet, S.at + 0.8) - IDLE;
      if (S.placed || S.past.length || S.drag || S.fly || idle < 0) { S.demo = null; return; }
      const n = Math.floor(idle / DEMO);
      if (!S.demo || S.demo.n !== n) {
        const s = L.TRAY[(n * 2 + 1 + (Math.floor(n / 3) % 2)) % L.TRAY.length], list = places(s).filter(function (t) { return !t.over; });
        S.demo = { n: n, s: s, to: list[Math.floor(o.random() * list.length)] };
      }
      S.demo.t = idle / DEMO - n;
    }

    // ---- 描画 ----

    function path(pts) {
      ctx.beginPath();
      pts.forEach(function (p) { ctx.lineTo(p.x, p.y); });
      ctx.closePath();
    }
    function gem(s, pts, now) { if (isNaN(s)) pics.drawCut(ctx, pts, s); else pics.drawGem(ctx, pts, Number(s), now); }
    // 形 s を、まんなか c・向き a・辺の長さ k で描く
    function gemAt(s, c, a, k, now, alpha) {
      ctx.save();
      ctx.globalAlpha *= alpha;
      gem(s, BASE[s].map(function (p) { const q = turned(p, a); return { x: c.x + q.x * k, y: c.y + q.y * k }; }), now);
      ctx.restore();
    }
    function outline(t) {
      ctx.save();
      path(shape(t));
      ctx.fillStyle = 'rgba(255, 243, 208, 0.14)';
      ctx.fill();
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#fff3d0';
      ctx.stroke();
      ctx.restore();
    }

    function drawPegs(now) {
      const r = Math.max(4, view.scale * 0.082);
      Object.keys(S.pegs).forEach(function (k, i) {
        const g = S.pegs[k], t = now - g.at;
        if (t <= 0) return;
        const p = at(g.p), z = pop(t / 0.35), glow = Math.max(0.1, view.scale * (0.3 + 0.03 * Math.sin(now * 2 + i)) * z);
        art.disc(ctx, p.x, p.y, glow, art.rad(ctx, p.x, p.y, 0, glow, ['rgba(255, 236, 150, 0.85)', 'rgba(255, 220, 100, 0)']));
        if (t < 0.8) { // ついた瞬間の、広がる光
          const u = t / 0.8;
          ctx.strokeStyle = 'rgba(255, 240, 170, ' + (1 - u) + ')';
          ctx.lineWidth = 3 * (1 - u) + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, view.scale * (0.1 + 0.75 * ease(u)), 0, TAU);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, ' + (1 - u) + ')';
          pics.spark(ctx, p.x, p.y, view.scale * 0.6 * Math.sin(Math.PI * Math.min(1, u * 1.4)));
        }
        pics.drawStud(ctx, p.x, p.y, r * z);
        const w = Math.sin(now * 1.3 + i * 2.1); // ときどき光る
        if (w > 0.9) { ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'; pics.spark(ctx, p.x, p.y, view.scale * 2.2 * (w - 0.9)); }
      });
    }

    // 放した宝石。入らないときは、かさなった所を赤く見せてから、元の所（盆か、床の前の場所）へ帰る
    function drawFly(now) {
      const f = S.fly, el = now - f.at, c = at(f.to.c), a = nearTurn(f.a, angleOf(f.to), f.s), alpha = f.red ? 0.62 : 1;
      if (el < FLY || !f.red) {
        const t = ease(el / FLY);
        gemAt(f.s, mid(f.from, c, t), f.a + (a - f.a) * t, f.k + (view.scale - f.k) * t, now, alpha);
        return;
      }
      const u = ease((el - FLY - HOLD) / HOME), home = f.tile ? at(f.tile.c) : rest(f.s);
      const b = nearTurn(a, f.tile ? angleOf(f.tile) : REST[f.s] * RAD, f.s), k = f.tile ? view.scale : icon(f.s);
      gemAt(f.s, mid(c, home, u), a + (b - a) * u, view.scale + (k - view.scale) * u, now, alpha);
      if (u > 0) return;
      const red = f.red.map(function (q) { return q.map(at); });
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.fillStyle = '#e63946';
      ctx.globalAlpha = 0.8 + 0.15 * Math.sin((el - FLY) * 14);
      red.forEach(function (q) { path(q); ctx.fill(); });
      // 白いふち: どの色の宝石の上でも、かさなった所が分かるように
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      red.forEach(function (q) { path(q); ctx.stroke(); });
      ctx.restore();
      // ふきだしは、赤い所の上に出す（赤い所をかくさない）。上がせまければ、下に出す
      const all = [].concat.apply([], red).sort(function (p, q) { return p.y - q.y; }), high = all[0], low = all[all.length - 1];
      if (high.y - 50 > view.top) bubble(high.x, high.y - 34);
      else bubble(low.x, low.y + 34);
    }
    function bubble(x, y) {
      const text = Euclid.lang.say('かさなる');
      ctx.save();
      ctx.font = '800 18px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(text).width + 24;
      x = clamp(x, view.left + w / 2 + 6, view.w - view.right - w / 2 - 6);
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - 16, w, 32, 16);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = '#c1121f';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#c1121f';
      ctx.fillText(text, x, y + 1);
      ctx.restore();
    }

    // 床の上の宝石とくい（柱より下にかく）
    function drawFloor(now) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(view.left, view.top, view.w - view.left - view.right, view.h - view.top - view.band - view.trayH);
      ctx.clip();
      S.tiles.forEach(function (t) { gem(t.s, shape(t), now); });
      if (S.drag && S.drag.to) outline(S.drag.to);
      if (S.fly && !S.fly.red) drawFly(now);
      drawPegs(now);
      pics.drawStud(ctx, view.cx, view.cy, Math.max(5, view.scale * 0.1));
      ctx.restore();
    }

    // 宝石箱の中の宝石・ボタン・説明・運んでいる宝石
    function drawOver(now) {
      const d = S.drag && S.drag.moved ? S.drag : null;
      o.slots().forEach(function (t, i) {
        const c = rest(t.n);
        if (!d) c.y += Math.sin(now * 3 + i * 1.1) * 1.6;
        gemAt(t.n, c, REST[t.n] * RAD, icon(t.n), now, d && !d.tile && d.s === t.n ? 0.3 : 1);
      });
      pics.textButton(ctx, o.undoButton(), 'もどす', S.past.length > 0);
      pics.hint(ctx, hintW(), HINT, undefined, hintRight());
      drawOut(now);
      if (S.fly && S.fly.red) drawFly(now);
      if (S.gone) {
        const g = S.gone, t = clamp((now - g.at) / 0.22, 0, 1);
        gemAt(g.s, mid(g.from, rest(g.s), t), g.a, g.k + (icon(g.s) - g.k) * t, now, 0.9 * (1 - t));
      }
      if (d) { // 行き先に近づくと、そこへ吸いつく
        const c = d.to && at(d.to.c), snap = !!c && dist(c, d.pos) < Math.max(view.scale * 0.42, 24);
        d.at = snap ? mid(d.at, c, 0.45) : d.pos;
        d.k += (view.scale - d.k) * 0.25;
        if (d.to) d.a += (nearTurn(d.a, angleOf(d.to), d.s) - d.a) * 0.3;
        gemAt(d.s, d.at, d.a, d.k, now, snap ? 0.96 : 0.86);
      }
      if (S.demo && S.demo.to) drawDemo(now);
      if (before) {
        ctx.save();
        ctx.globalAlpha = clamp(1 - (now - S.at) / FADE, 0, 1);
        ctx.drawImage(before, 0, 0, view.w, view.h);
        ctx.restore();
      }
    }
    function drawDemo(now) {
      const g = S.demo, u = ease((g.t - 0.12) / 0.55), p = mid(rest(g.s), at(g.to.c), u), a = REST[g.s] * RAD, k = icon(g.s);
      ctx.save();
      ctx.globalAlpha = 0.9 * clamp(Math.min(g.t / 0.1, (1 - g.t) / 0.15), 0, 1);
      outline(g.to);
      gemAt(g.s, p, a + (nearTurn(a, angleOf(g.to), g.s) - a) * u, k + (view.scale - k) * u, now, 1);
      ctx.translate(p.x + 4, p.y + 6);
      o.hand(ctx, 46);
      ctx.restore();
    }
    // 題名へ進む矢印と、星の合計。星の合計は、広い画面では矢印の左、せまい画面では「もどす」の反対がわ、スマホの横向きでは矢印の上
    function drawOut(now) {
      const t = now - S.at - OUT_AT, b = outButton();
      if (t <= 0) return;
      pics.playButton(ctx, b, pop(t / 0.4) * (1 + 0.05 * Math.sin(now * 4)));
      ctx.save();
      ctx.globalAlpha = clamp(t / 0.4, 0, 1);
      if (o.sideways()) art.starTotal(ctx, b.x, b.y - b.r - 22, o.run, 12);
      else if (view.w >= 700) art.starTotal(ctx, b.x - b.r - 58, b.y, o.run, 15);
      else art.starTotal(ctx, view.w - o.undoButton().x, o.undoButton().y, o.run, 15);
      ctx.restore();
    }

    return {
      NEAR: NEAR, state: S, keep: keep, enter: enter, scale: scale, tick: tick, down: down, move: move, up: up, cancel: cancel, drawFloor: drawFloor, drawOver: drawOver,
      // 動作確認用
      at: at, places: places, outButton: outButton, outReady: outReady, hintBox: function (ctx) { return pics.hintBox(ctx, hintW(), HINT, hintRight()); },
    };
  }

  Euclid.tileFloor = { create: create };
})(typeof self !== 'undefined' ? self : this);
