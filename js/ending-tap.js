// エンディングで、さわった所の返事（2026-12-24、子どもの要望）。見送り・花火・夜明けの場面。呼ぶのは ending.js。
//   見送り → カニは1回転、竜は火、カモメは宙返り、まつりの友だちは音符、トーテムは火が大きくなる、風船はわれる、石像は びっくりして、つづけると へんな顔
//   花火 → ならんだしるしは もう一度光る、灯台は光が太くなる、小船ははねる、空は小さな火花、海は青く光る波紋
//   夜明け → 下のとおり（空・海・船は、見送りでも同じ）
//   字 → はずんで、1文字に1つの音（出てくるときと同じ音）。なぞっても鳴る
//   空 → 紙ふぶき / 海 → 水しぶきと波紋。ときどきイルカ / 船 → 子どもがばんざいして、とびはねる
//
// 守ること:
//   - どこをさわっても、何か返す（はずれを作らない）。さわらなくても、場面はそのまま見られる
//   - 海の返事は、水平線からの下がりに比例した大きさ（遠いほど小さい。船と同じ割合。原則6）
//   - 光る返事は小さくし、同じ所では続けて出さない（広い所をちらつかせない。光に弱い子のため）
//   - 音は、曲（ハ長調）の5つの音だけ（ド・レ・ミ・ソ・ラ）。でたらめにさわっても、曲とけんかしない
//   - 紙ふぶきは、島・字・船のうしろに描く。手前にとばす葉と、われた風船の紙は、石像の顔までとどかない大きさにする
//   - 夜の空の返事は、形のない小さな火花だけ。しるしの花火は11発で、さわってもふえない（ending-data.js の冒頭）
//
// 数を決める所は DOM に触れないので、Node でも確かめられる（test/ending-tap.test.js）。
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./ending-data.js') : root.Euclid.endingData, node ? require('./ending-score.js') : root.Euclid.endingScore, node ? null : root.Euclid.endingFx);
  if (node) module.exports = api;
  else { root.Euclid = root.Euclid || {}; root.Euclid.endingTap = api; }
})(typeof self !== 'undefined' ? self : this, function (data, score, fx) {
  'use strict';
  const TAU = Math.PI * 2;
  const SKY = ['G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6'].map(score.midi), SEA = ['C3', 'D3', 'E3', 'G3', 'A3', 'C4', 'D4', 'E4'].map(score.midi); // 画面の左から右へ、高くなる
  const MAX = { sky: 14, sea: 12, dolphin: 3, spark: 8, star: 6, leaf: 8, note: 14 }; // いちどに出しておく数。こえたら、いちばん古いものを片づける
  const LIFE = { sky: 2.2, sea: 1.5, dolphin: 1.6, spark: 1.1, star: 0.4, leaf: 1.6, note: 1.3 }; // 消えるまでの秒
  const JUMP = 1.05; // イルカが、とび出してからもぐるまで（秒）
  const SURE = 4; // 海をこの回数さわるうちに、1回はイルカが出る
  const HOP = 0.5, STIFF = 190; // 字がはねる高さの上限（字の大きさの割合）と、ばねの強さ
  const LEAP = 0.36, FALL = 9.5; // 船の子どもがはねる高さの上限（船の大きさの割合）と、落ちる速さのふえ方
  const DIP = 0.065, SWAY = 60; // 船がしずむ深さの上限（同じ割合）と、もどる強さ
  const AGAIN = 0.35; // 同じ所で、つぎに光らせるまで（秒）

  // 円の島の風船（石像から横へ dx はなれている）がわれたときに、紙がとぶ長さ。石像の顔（はばの半分は 0.2s より小さい）まで、とどかせない。
  // 紙は、とぶ長さの0.2倍の大きさで、その2.25倍ぶん横にゆれる（drawFront の leaf と、ending-fx.js の confetti）
  function scraps(dx, s) { return Math.max(0, Math.min(s * 0.42, (dx - s * 0.2) / 1.45)); }

  // 船 b の体か帆を、さわったか
  function onShip(p, b) {
    const dx = Math.abs(p.x - b.x) / b.s, dy = (p.y - b.y) / b.s;
    return (dx < 1.18 && dy > -0.4 && dy < 0.38) || (dx < 0.74 && dy > -2.1 && dy <= -0.4);
  }

  // 夜明けで、さわった所に何があるか。v: { w, h, t: 場面が始まってからの秒, ship: 船（dawnShip）, hz: 水平線の高さ, gold: 金の船出か }
  function dawnHit(p, v) {
    const L = data.letters(v.w, v.h, v.gold);
    for (let i = 0; i < L.length; i++) {
      if (v.t > data.DAWN.TEXT + i * data.DAWN.LETTER + 0.1 && Math.abs(p.x - L[i].x) <= L[i].F * 0.5 && Math.abs(p.y - L[i].y) <= L[i].F * 0.72) return { kind: 'letter', i: i };
    }
    if (onShip(p, v.ship)) return { kind: 'ship' };
    return { kind: p.y < v.hz ? 'sky' : 'sea' };
  }

  // 海の返事の大きさ。船と同じ所なら船の0.62倍で、水平線に近いほど小さい
  function seaSize(y, v) { return (v.ship.s * 0.62 * (y - v.hz)) / (v.ship.y - v.hz); }

  // 見送りと花火の役が鳴らす音
  const FIVE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88]; // ド・レ・ミ・ソ・ラ
  const COLS = ['255,214,120', '255,140,170', '130,214,255', '170,240,150', '214,170,255']; // 夜の火花の色
  const DARE = 3, BORED = 2.2; // 石像: この回数つづけてさわると へんな顔、この秒数たつと いつもの顔

  // 役（カニ・竜・石像など）ごとの、はねる高さの上限と、動きをはじめからやり直すまでの秒
  const CAST = {
    crab: { leap: 0.42, every: 0.6 }, dragon: { leap: 0.2, every: 0.55 }, gull: { leap: 0, every: 0.8 }, friend: { leap: 0.22, every: 0.3 }, totem: { leap: 0, every: 0.5 }, statue: { leap: 0.05, every: 0.3 },
    balloon: { leap: 0, every: 99 }, isle: { leap: 0, every: 0 }, mark: { leap: 0, every: 0.45 }, light: { leap: 0, every: 0.7 }, boat: { leap: 0.55, every: 0.5 },
  };

  function spring() { return { y: 0, v: 0 }; }
  function swing(s, k, c, dt) { for (let i = 0; i < 4; i++) { s.v += (-k * s.y - c * s.v) * (dt / 4); s.y += (s.v * dt) / 4; } }

  // play(list): 音を鳴らす。list は [音色, 何秒あと, { n, d, g }] の列（ending-sound.js の 'tap'）
  // random: イルカが出るかどうかの くじ（省くと Math.random）、gold: 金の船出か（空の返事が金の紙と星になり、さいごの字と音が変わる）
  function create(play, random, gold) {
    random = random || Math.random;
    const tones = gold ? score.GOLD_LETTERS : score.LETTERS, hops = tones.map(spring), sparks = tones.map(function () { return -9; });
    const kid = { y: 0, v: 0, until: -9 }, hull = spring();
    const acts = {}; // 役ごとの { at: 動きはじめた時刻, last: さいごにさわられた時刻, n: 続けてさわられた回数, y, v: はねる高さと速さ }
    let pops = [], seed = 0, quiet = 0, heard = -9;

    function count(kind) { return pops.filter(function (q) { return q.kind === kind; }).length; }
    function add(q) {
      if (count(q.kind) >= MAX[q.kind]) pops.splice(pops.findIndex(function (o) { return o.kind === q.kind; }), 1);
      q.seed = seed = (seed + 1) % 997;
      pops.push(q);
    }
    function sound(now, list) { if (now - heard < 0.035) return; heard = now; play(list); } // 何本もの指でいっぺんにさわっても、音がわれないように

    function poke(kind, i, now) {
      const key = kind + i, C = CAST[kind], a = acts[key] || (acts[key] = { at: -99, last: -99, n: 0, y: 0, v: 0 });
      a.n = now - a.last < BORED ? a.n + 1 : 1;
      a.last = now;
      if (now - a.at > C.every) a.at = now;
      a.v = Math.max(a.v, Math.sqrt(2 * FALL * Math.max(0, C.leap - a.y)));
      return a;
    }
    // 役のいまの動き。y: はねた高さ、t: 動きはじめてからの秒、face: 石像の顔（0〜2）
    function act(kind, i, now) {
      const a = acts[kind + i];
      if (!a) return { y: 0, t: 99, on: false, face: 0 };
      const late = now - a.last;
      return { y: a.y, t: now - a.at, on: true, face: a.n >= DARE ? (late < BORED ? 2 : 0) : late < 0.9 ? 1 : 0 };
    }
    function ding(voice, n, g, late, d) { return [voice, late || 0, { n: n, d: d || 0.4, g: g }]; }
    function notes(x, y, s, n, now) { for (let k = 0; k < n; k++) add({ kind: 'note', x: x + (k - (n - 1) / 2) * s * 0.9, y: y, s: s, at: now - k * 0.06 }); } // 音符を n こ

    const ANSWER = {
      // ---- 見送りの役。hit: 役の場所（ending.js の spot） ----
      crab: function (hit, p, v, now) { // 1回転ジャンプ。はさみをチョキチョキ
        poke('crab', hit.i, now);
        sound(now, [0, 0.1, 0.2].map(function (q) { return ding('wood', FIVE[10 + hit.i], 0.9, q, 0.05); }).concat([ding('marimba', FIVE[5 + hit.i], 0.8), ding('marimba', FIVE[7 + hit.i], 0.7, 0.12)]));
      },
      dragon: function (hit, p, v, now) { // 火をボッ。三つ子で、ド・ミ・ソ
        poke('dragon', hit.i, now);
        sound(now, [['air', 0, { d: 0.5, g: 0.9 }], ['kick', 0, { d: 0.2, g: 0.7 }], ding('brass', [60, 64, 67][hit.i], 0.6, 0, 0.35)]);
      },
      gull: function (hit, p, v, now) { poke('gull', hit.i, now); sound(now, [['gull', 0, { d: 0.6, g: 0.9 }], ding('harp', FIVE[8 + hit.i], 0.6)]); }, // 宙返り
      friend: function (hit, p, v, now) { // たいこ・ちょうちん・はた。音符がとび出す
        poke('friend', hit.i, now);
        notes(hit.x, hit.y - hit.s * 0.5, hit.s * 0.16, hit.i ? 2 : 3, now);
        sound(now, hit.i ? [ding('flute', FIVE[hit.i + 6], 0.8, 0, 0.16), ding('flute', FIVE[hit.i + 8], 0.8, 0.14, 0.3)] : [['taiko', 0, { d: 0.5, g: 1 }], ['taiko', 0.16, { d: 0.4, g: 0.7 }]]);
      },
      totem: function (hit, p, v, now) { poke('totem', 0, now); sound(now, [['air', 0, { d: 0.5, g: 0.8 }], ['crackle', 0.05, { d: 0.7, g: 0.5 }]]); }, // 火が大きくなる
      statue: function (hit, p, v, now) { // びっくりして、つづけるとへんな顔
        const n = poke('statue', 0, now).n;
        sound(now, n < DARE ? [ding('wood', 60, 0.9, 0, 0.05), ding('marimba', n === 1 ? 55 : 57, 0.9)] : n === DARE ? [72, 69, 67, 60].map(function (q, i) { return ding('brass', q, 0.6, i * 0.1, i === 3 ? 0.4 : 0.1); }) : [ding('brass', FIVE[(n * 3) % 5], 0.55, 0, 0.2), ding('wood', 60, 0.8, 0, 0.05)]);
      },
      balloon: function (hit, p, v, now) {
        poke('balloon', hit.i, now);
        add({ kind: 'leaf', x: hit.x, y: hit.y, s: hit.s, size: hit.s * 0.2, at: now });
        sound(now, [['pop', 0, { d: 0.2, g: 0.9 }], ding('bell', FIVE[4 + (hit.i % 9)], 0.35)]);
      },
      isle: function (hit, p, v, now) { // 島のしげみ。石像の顔（top より上）へは、とどかない大きさにする
        add({ kind: 'leaf', x: p.x, y: p.y, s: Math.max(4, Math.min(hit.s * 0.3, p.y - hit.top)), size: hit.s * 0.06, at: now });
        sound(now, [['shaker', 0, { d: 0.05, g: 0.8 }], ding('marimba', SKY[column(p, v)], 0.7)]);
      },
      // ---- 花火の夜の役 ----
      mark: function (hit, p, v, now) { poke('mark', hit.i, now); sound(now, [ding('bell', FIVE[hit.i + 2], 0.7, 0, 0.9), ding('harp', FIVE[hit.i + 2] + 12, 0.4, 0.05)]); }, // ならんだしるしが、もう一度光る
      light: function (hit, p, v, now) { poke('light', hit.i, now); sound(now, [ding('bell', hit.i ? 84 : 79, 0.6, 0, 0.9), ding('bell', hit.i ? 88 : 84, 0.5, 0.12, 0.9)]); },
      boat: function (hit, p, v, now) {
        poke('boat', hit.i, now);
        notes(hit.x, hit.y - hit.s * 1.2, hit.s * 0.42, 1, now);
        sound(now, [ding('flute', FIVE[5 + hit.i], 0.7, 0, 0.14), ding('flute', FIVE[7 + hit.i], 0.7, 0.12, 0.24)]);
      },
      letter: function (hit, p, v, now) {
        const n = tones[hit.i];
        hops[hit.i].v = -Math.sqrt(STIFF * Math.max(0, HOP * HOP - hops[hit.i].y * hops[hit.i].y)); // 続けてさわっても、HOP より上へは行かない
        if (now - sparks[hit.i] > AGAIN) sparks[hit.i] = now;
        sound(now, [['bell', 0, { n: n, d: 0.9, g: 0.75 }], ['marimba', 0, { n: n, d: 0.4, g: 0.6 }]]);
      },
      ship: function (hit, p, v, now) {
        kid.v = Math.max(kid.v, Math.sqrt(2 * FALL * Math.max(0, LEAP - kid.y))); // 続けてさわっても、LEAP より上へは行かない
        kid.until = now + 1.1;
        hull.v = Math.max(hull.v, Math.sqrt(SWAY * Math.max(0, DIP * DIP - hull.y * hull.y)));
        sound(now, [['flute', 0, { n: 79, d: 0.16, g: 0.75 }], ['flute', 0.13, { n: 84, d: 0.34, g: 0.85 }], ['wood', 0, { n: 72, d: 0.05, g: 0.6 }]]);
      },
      sky: function (hit, p, v, now) {
        const near = pops.some(function (q) { return (q.star || q.kind === 'star') && now - q.at < AGAIN && Math.hypot(q.x - p.x, q.y - p.y) < Math.min(v.w, v.h) * 0.12; });
        if (v.front && !near) add({ kind: 'star', x: p.x, y: p.y, at: now }); // 島や岬のうしろの返事でも、さわった所が光る
        if (v.night) { // 夜は、形のない小さな火花だけ（しるしの花火は11発。12発めに見せない）
          add({ kind: 'spark', x: p.x, y: p.y, at: now });
          sound(now, [['pop', 0, { d: 0.2, g: 0.35 }], ding('harp', SKY[column(p, v)] + 12, 0.7, 0.02)]);
          return;
        }
        add({ kind: 'sky', x: p.x, y: p.y, at: now, star: !near && !v.front });
        sound(now, [['pop', 0, { d: 0.2, g: 0.45 }], ['harp', 0.02, { n: SKY[column(p, v)], d: 0.6, g: 0.75 }]]);
      },
      sea: function (hit, p, v, now) {
        const s = seaSize(p.y, v), far = (p.y - v.hz) / (v.h - v.hz) < 0.2; // 遠すぎる所では、イルカが点になる
        add({ kind: 'sea', x: p.x, y: p.y, s: s, at: now });
        quiet++;
        if (far || v.night || count('dolphin') >= MAX.dolphin || (quiet < SURE && random() >= 0.3)) {
          sound(now, [['splash', 0, { d: 0.45, g: 0.42 }], ['marimba', 0, { n: SEA[column(p, v)], d: 0.4, g: 0.7 }]]);
          return;
        }
        quiet = 0;
        add({ kind: 'dolphin', x: p.x, y: p.y, s: s, dir: p.x - (v.cam || 0) > v.w * 0.62 ? -1 : 1, at: now }); // 画面のまんなかのほうへとぶ
        sound(now, [['splash', 0, { d: 0.6, g: 0.55 }], ['splash', JUMP, { d: 0.5, g: 0.4 }]].concat([72, 76, 79, 84].map(function (n, i) { return ['harp', i * 0.07, { n: n, d: 0.6, g: 0.6 }]; })));
      },
    };
    function column(p, v) { return Math.max(0, Math.min(7, Math.floor(((p.x - (v.cam || 0)) / v.w) * 8))); }

    // 場面が変わるとき。前の場面の返事を残さない（場面ごとに、画面の座標がちがう）
    function reset() { pops = []; Object.keys(acts).forEach(function (k) { delete acts[k]; }); kid.y = kid.v = 0; kid.until = -9; }

    // 時間を dt 秒すすめる
    function update(now, dt) {
      hops.forEach(function (s) { swing(s, STIFF, 8, dt); });
      swing(hull, SWAY, 5, dt);
      if (kid.y > 0 || kid.v > 0) {
        kid.v -= FALL * dt;
        kid.y += kid.v * dt;
        if (kid.y <= 0) { kid.y = 0; kid.v = now < kid.until ? 1.7 : 0; } // ついたら、もう1回はねる
      }
      Object.keys(acts).forEach(function (key) {
        const a = acts[key];
        if (a.y <= 0 && a.v <= 0) return;
        a.v -= FALL * dt;
        a.y = Math.max(0, a.y + a.v * dt);
        if (a.y === 0) a.v = 0;
      });
      pops = pops.filter(function (q) { return now - q.at < LIFE[q.kind]; });
    }

    // 空の返事。light: 絵を軽くする段（ending.js）
    function drawSky(ctx, w, h, now, light) {
      const u = Math.min(w, h);
      pops.forEach(function (q) {
        if (q.kind !== 'sky') return;
        const a = now - q.at;
        fx.confetti(ctx, q.x, q.y, a, { n: light ? 12 : 20, seed: q.seed, ang: -Math.PI / 2, spread: TAU * 0.95, power: u * 0.17, size: u * 0.02, life: LIFE.sky, gold: gold });
        if (q.star) fx.twinkle(ctx, q.x, q.y, u * 0.05 * Math.sin(Math.PI * Math.min(1, a / 0.4)), '255,255,255', 0.9 * (1 - a / 0.4));
      });
    }

    // 夜の火花（花火の紙に描くと、海にも映る）
    function drawSparks(ctx, w, h, now, light) {
      const u = Math.min(w, h), n = light ? 12 : 20;
      pops.forEach(function (q) {
        if (q.kind !== 'spark') return;
        const a = now - q.at, k = a / LIFE.spark, grow = 1 - Math.exp(-4 * a), rnd = fx.seeded(q.seed + 3);
        fx.light(ctx, q.x, q.y, u * 0.09 * (1 - a / 0.3), COLS[q.seed % 5], 0.9 * (1 - a / 0.3)); // まんなかの光
        for (let j = 0; j < n; j++) {
          const g = (j + rnd() * 0.8) * 2.4, r = u * 0.105 * grow * (0.35 + 0.65 * rnd()), z = u * (0.016 + 0.012 * rnd());
          const x = q.x + Math.cos(g) * r, y = q.y + Math.sin(g) * r + u * 0.05 * a * a;
          fx.light(ctx, x, y, z * (1.3 - 0.6 * k), COLS[(q.seed + (j % 3 ? 0 : 2)) % 5], 1.3 * (1 - k));
        }
      });
    }

    // いちばん手前の返事（さわった所の光・葉・音符）
    function drawFront(ctx, w, h, now) {
      const u = Math.min(w, h);
      pops.forEach(function (q) {
        const a = now - q.at;
        if (q.kind === 'star') fx.twinkle(ctx, q.x, q.y, u * 0.045 * Math.sin(Math.PI * Math.min(1, a / 0.4)), '255,255,255', 0.9 * (1 - a / 0.4));
        if (q.kind === 'leaf') fx.confetti(ctx, q.x, q.y, a, { n: 14, seed: q.seed, ang: -Math.PI / 2, spread: TAU * 0.95, power: q.s, size: q.size, life: LIFE.leaf });
        if (q.kind === 'note' && a > 0) {
          const s = q.s, k = a / LIFE.note, x = q.x + Math.sin(a * 5 + q.seed) * s * 0.4, y = q.y - s * (0.6 + 5 * k);
          ctx.save();
          ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
          ctx.translate(x, y);
          ctx.rotate(0.2 * Math.sin(a * 6 + q.seed));
          ctx.lineCap = 'round';
          [['#4a2716', s * 0.42], [fx.COLORS[q.seed % 6], s * 0.2]].forEach(function (c) { // ふちどりと、色
            ctx.strokeStyle = ctx.fillStyle = c[0];
            ctx.lineWidth = c[1];
            ctx.beginPath(); ctx.moveTo(s * 0.28, 0); ctx.lineTo(s * 0.28, -s * 1.3); ctx.quadraticCurveTo(s * 0.45, -s * 0.95, s * 0.8, -s * 0.85); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(0, 0, s * 0.3 + c[1] * 0.3, s * 0.2 + c[1] * 0.3, -0.35, 0, TAU); ctx.fill();
          });
          ctx.restore();
        }
      });
    }

    // 海の返事のうち、水ぎわの高さが from〜to のもの。glow: 夜光虫のように青く光る
    function drawSea(ctx, from, to, now, glow) {
      pops.forEach(function (q) {
        if ((q.kind !== 'sea' && q.kind !== 'dolphin') || q.y <= from || q.y > to) return;
        const a = now - q.at;
        if (q.kind === 'dolphin') {
          ctx.save();
          ctx.translate(q.x, 0);
          ctx.scale(q.dir, 1);
          fx.leap(ctx, q.s * 1.5, q.y, q.s, q.s * 3, q.s * 1.6, a / JUMP);
          ctx.restore();
          return;
        }
        fx.splash(ctx, q.x, q.y, q.s, a / 1.4);
        if (glow) for (let j = 0; j < 12; j++) { // 広がる、青い光のつぶ
          const g = (j * 2.4) % TAU, r = q.s * (0.3 + 1.5 * (1 - Math.exp(-2.2 * a))) * (0.6 + 0.4 * ((j * 7) % 5) / 4);
          fx.light(ctx, q.x + Math.cos(g) * r, q.y + Math.sin(g) * r * 0.24, q.s * 0.16, '110,235,255', 0.9 * (1 - a / LIFE.sea));
        }
        [0.12, 0.34].forEach(function (late) { // 波紋
          const k = (a - late) / 1.1, r = q.s * (0.3 + 1.6 * k);
          if (k <= 0 || k >= 1) return;
          ctx.strokeStyle = 'rgba(255,255,255,' + 0.75 * (1 - k) + ')';
          ctx.lineWidth = Math.max(1, q.s * 0.05);
          ctx.beginPath(); ctx.ellipse(q.x, q.y, r, r * 0.2, 0, 0, TAU); ctx.stroke();
        });
      });
    }

    return {
      answer: function (hit, p, v, now) { ANSWER[hit.kind](hit, p, v, now); },
      update: update, reset: reset, act: act, drawSky: drawSky, drawSparks: drawSparks, drawFront: drawFront, drawSea: drawSea,
      // i 番めの字の、はずみ。y: 上下（字の大きさの割合）、v: その速さ、lit: さいごに光らせてからの秒
      letter: function (i, now) { return { y: hops[i].y, v: hops[i].v, lit: now - sparks[i] }; },
      // 船。dip: しずみ、jump: 子どもがはねた高さ（どちらも船の大きさの割合）、cheer: ばんざい
      ship: function (now) { return { dip: hull.y, jump: kid.y, cheer: now < kid.until || kid.y > 0 }; },
      count: count,
    };
  }

  return { create: create, dawnHit: dawnHit, onShip: onShip, scraps: scraps, seaSize: seaSize, SKY: SKY, SEA: SEA, MAX: MAX, LIFE: LIFE, SURE: SURE, CAST: CAST, DARE: DARE, BORED: BORED };
});
