// 「レーザー」の面データと光の道すじ。DOM に触れないので Node でも検証できる。
//
// 部屋の中に、レーザー・鏡（支点のまわりに回る）・的がある。レーザーはいつも鏡の支点をねらっている。
// 鏡は表だけが光を返し、裏に当たった光は止まる。
// 光の向きは、いつも本当の反射で決める（geometry.js の reflectDir。入る角と出る角が等しい）。
// 当たりの許容は、的の見た目の大きさと光の太さだけ（HIT_R）。
//
// 鏡の向き theta: 鏡の線の向きが (cos θ, sin θ)。表の向き（法線）は (−sin θ, cos θ)。
// 座標は画面と同じく y が下向き。単位は「目もり」。
(function (root, factory) {
  'use strict';
  const geo = typeof module === 'object' && module.exports ? require('./geometry.js') : root.Euclid.geo;
  const api = factory(geo);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid.laserLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function (geo) {
  'use strict';

  const ROOM = { x0: -8, x1: 8, y0: -5, y1: 5 };
  const MIRROR_HALF = 1.3; // 鏡の長さの半分
  const TARGET_R = 0.7; // 的の見た目の半径
  const BEAM_HALF = 0.08; // 光の太さの半分
  const HIT_R = TARGET_R + BEAM_HALF; // 光の線が、的の絵に少しでもかかれば当たり
  const CORE_R = 0.08; // 的のまんなかのしん（絵の大きさ）。光の線がここにかかれば「どまんなか」
  const LASER_R = 0.55; // レーザーの機械の大きさ（はね返った光が戻ってきたら、そこで止まる）
  const DEG = Math.PI / 180;
  // 鏡の回し方。つまみの所で、当たりの幅は約8ピクセル、どまんなかは約2ピクセルしかないので、ゆっくり動かしたときは細かく回す
  const TURN_FINE = 0.2; // ゆっくりのとき、鏡が回る割合
  const TURN_SLOW = 50; // この速さ（ピクセル／秒）までは、いちばん細かい
  const TURN_FAST = 180; // この速さからは、指と同じだけ回る
  const TURN_SMOOTH = 80; // 速さをならす時間（ミリ秒）

  // 的をすべらせるレール（面2）。壁の少し内がわを1周する。的はこの上だけを動く
  // （鏡のすぐそばに置けると、どの向きの光にも当たってしまう）
  const RAIL = { x0: -7.2, x1: 7.2, y0: -4.2, y1: 4.2 };

  // 面1「見ながら」: 光を出したまま鏡を回す。的は順番に1つずつ出る。
  // 面2「はねる先」: 鏡は動かない。的をレールの上で動かして、光が来るはずの場所に置いてから撃つ。
  //   問題ごとに、レーザーの場所・鏡の場所と向き（theta）・的のはじめの場所（start）が変わる。
  //   光が鏡に入る角は、浅いもの（約25度）から深いもの（約65度）まである。
  //   的のはじめの場所は、鏡の表がわで、光の来ない場所（的への扇が、はじめから見える）。
  //   的への扇が、入る角より広すぎる始まりと、せますぎる始まりを混ぜる（いつも同じ向きに直せばよい、にしない）。
  //   レーザーはレールから離す（レールの上のどこに的を置いても、はね返る前の光や機械にかからない）。
  // 面3「1発で」: 光は撃ったときだけ出る。的の順番は遊ぶたびに変える。
  //   レーザーと的の、鏡からの距離をそろえない（「鏡の表を、レーザーと的のまんなかに向ける」では当たらない）。
  // どの的も、光が鏡に12度以上の角で当たって返る場所に置く（かすめるような反射は、扇が見えず、素通りに見える）。
  // start は、面のはじめの鏡の向き（表がレーザーを向き、どの的にも当たらない向き）。
  const DEFS = [
    {
      live: true,
      shuffle: false,
      laser: { x: -7, y: 0 },
      mirror: { x: 0, y: 0 },
      start: 100 * DEG,
      targets: [{ x: 0.5, y: -4 }, { x: 4.5, y: 4 }, { x: -4.5, y: 3.5 }],
    },
    {
      live: false,
      predict: true,
      shuffle: true,
      questions: [
        { laser: { x: -4.5, y: 2.6 }, mirror: { x: 0, y: 0.5 }, theta: 20 * DEG, start: { x: 5.2, y: 4.2 } },
        { laser: { x: -0.7, y: 1.9 }, mirror: { x: 1, y: -1 }, theta: -35 * DEG, start: { x: 4, y: 4.2 } },
        { laser: { x: -4.8, y: 2.2 }, mirror: { x: -0.5, y: 1 }, theta: 100 * DEG, start: { x: -1.4, y: -4.2 } },
        { laser: { x: 2.6, y: -2.1 }, mirror: { x: 0.5, y: 0.8 }, theta: 160 * DEG, start: { x: -3.8, y: -4.2 } },
      ],
    },
    {
      live: false,
      shuffle: true,
      laser: { x: -7, y: 3.2 },
      mirror: { x: 0, y: 0 },
      start: 60 * DEG,
      targets: [{ x: -1.2, y: -4.1 }, { x: 5.6, y: 1.4 }, { x: -3.4, y: -1.8 }, { x: 4.2, y: 3.6 }],
    },
  ];

  function unit(v) {
    const l = Math.hypot(v.x, v.y);
    return { x: v.x / l, y: v.y / l };
  }

  function mirrorDir(theta) { return { x: Math.cos(theta), y: Math.sin(theta) }; }
  function mirrorNormal(theta) { return { x: -Math.sin(theta), y: Math.cos(theta) }; }

  function mirrorEnds(level, theta) {
    const m = mirrorDir(theta);
    const c = level.mirror;
    return [
      { x: c.x - m.x * MIRROR_HALF, y: c.y - m.y * MIRROR_HALF },
      { x: c.x + m.x * MIRROR_HALF, y: c.y + m.y * MIRROR_HALF },
    ];
  }

  // レーザーが出す光の向き（鏡の支点へ）
  function laserDir(level) {
    return unit({ x: level.mirror.x - level.laser.x, y: level.mirror.y - level.laser.y });
  }

  // 部屋の中の点 o から向き d へ進んで、壁に着くまでの道のり
  function rayRoom(o, d) {
    let t = Infinity;
    if (d.x > 1e-12) t = Math.min(t, (ROOM.x1 - o.x) / d.x);
    if (d.x < -1e-12) t = Math.min(t, (ROOM.x0 - o.x) / d.x);
    if (d.y > 1e-12) t = Math.min(t, (ROOM.y1 - o.y) / d.y);
    if (d.y < -1e-12) t = Math.min(t, (ROOM.y0 - o.y) / d.y);
    return Math.max(t, 0);
  }

  // 光の道すじ。target は、いま出ている的（無ければ null）。
  // 返す値:
  //   segs   光の線分の列（レーザー → 鏡 → …）
  //   bounce 鏡の表ではね返ったときの記録（at: はね返った場所、alphaIn / alphaOut: 入る角と出る角（鏡の面から測る）、
  //          inDir: はね返った場所からレーザーのほうへ向かう向き、outDir: 出ていく向き、mIn / mOut: 扇をかく鏡の面の向き）
  //   stop   'target'（的に当たった）/ 'wall' / 'back'（鏡の裏で止まった）/ 'laser'（レーザーに戻った）
  function trace(level, theta, target) {
    let o = { x: level.laser.x, y: level.laser.y };
    let d = laserDir(level);
    const segs = [];
    let bounce = null;
    let stop = 'wall';
    for (let k = 0; k < 4; k++) {
      let best = rayRoom(o, d);
      let kind = 'wall';
      const ends = mirrorEnds(level, theta);
      const tm = geo.raySegment(o, d, ends[0], ends[1]);
      if (tm !== null && tm < best) { best = tm; kind = 'mirror'; }
      if (target) {
        const tt = geo.rayCircle(o, d, target, HIT_R);
        if (tt !== null && tt < best) { best = tt; kind = 'target'; }
      }
      if (k > 0) {
        const tl = geo.rayCircle(o, d, level.laser, LASER_R);
        if (tl !== null && tl < best) { best = tl; kind = 'laser'; }
      }
      const p = { x: o.x + d.x * best, y: o.y + d.y * best };
      segs.push({ a: o, b: p });
      if (kind !== 'mirror') { stop = kind; break; }
      const n = mirrorNormal(theta);
      const dn = d.x * n.x + d.y * n.y;
      if (dn >= 0) { stop = 'back'; break; }
      const r = geo.reflectDir(d, n);
      const m = mirrorDir(theta);
      const inDir = { x: -d.x, y: -d.y };
      const mIn = inDir.x * m.x + inDir.y * m.y >= 0 ? m : { x: -m.x, y: -m.y };
      const mOut = { x: -mIn.x, y: -mIn.y };
      bounce = {
        at: p,
        inDir: inDir,
        outDir: r,
        mIn: mIn,
        mOut: mOut,
        alphaIn: Math.acos(geo.clamp(inDir.x * mIn.x + inDir.y * mIn.y, -1, 1)),
        alphaOut: Math.acos(geo.clamp(r.x * mOut.x + r.y * mOut.y, -1, 1)),
      };
      o = p;
      d = r;
    }
    return { segs: segs, bounce: bounce, stop: stop, end: segs[segs.length - 1].b, hit: stop === 'target' };
  }

  // 的に当たった光の線が、的のまんなかからどれだけ離れて通ったか（目もり）
  function centerOffset(tr, target) {
    const s = tr.segs[tr.segs.length - 1];
    const d = unit({ x: s.b.x - s.a.x, y: s.b.y - s.a.y });
    return Math.abs((target.x - s.a.x) * d.y - (target.y - s.a.y) * d.x);
  }

  // どまんなか: 当たった光の線が、的のしんの絵に少しでもかかっている（当たりと同じ決め方）
  function bullseye(tr, target) {
    return tr.hit && centerOffset(tr, target) <= CORE_R + BEAM_HALF;
  }

  // 鏡の表（法線）を点 p のほうへ向けたときの theta
  function facing(level, p) {
    const n = unit({ x: p.x - level.mirror.x, y: p.y - level.mirror.y });
    return Math.atan2(-n.x, n.y);
  }

  // 的のまんなかへ光を送る theta（表の向きが、レーザーへの向きと的への向きのちょうど間）
  function aim(level, target) {
    const c = level.mirror;
    const u = unit({ x: level.laser.x - c.x, y: level.laser.y - c.y });
    const v = unit({ x: target.x - c.x, y: target.y - c.y });
    return facing(level, { x: c.x + u.x + v.x, y: c.y + u.y + v.y });
  }

  // 当たる theta の幅（ラジアン）。aim のまわりを細かく調べる
  function hitWidth(level, target) {
    const t0 = aim(level, target);
    const step = 0.02 * DEG;
    let lo = 0;
    let hi = 0;
    while (lo < 40 * DEG && trace(level, t0 - lo - step, target).hit) lo += step;
    while (hi < 40 * DEG && trace(level, t0 + hi + step, target).hit) hi += step;
    return lo + hi;
  }

  // p にいちばん近い、レールの上の点
  function railPoint(p) {
    const x = geo.clamp(p.x, RAIL.x0, RAIL.x1);
    const y = geo.clamp(p.y, RAIL.y0, RAIL.y1);
    const dl = x - RAIL.x0, dr = RAIL.x1 - x, dt = y - RAIL.y0, db = RAIL.y1 - y;
    const m = Math.min(dl, dr, dt, db);
    if (m === dl) return { x: RAIL.x0, y: y };
    if (m === dr) return { x: RAIL.x1, y: y };
    if (m === dt) return { x: x, y: RAIL.y0 };
    return { x: x, y: RAIL.y1 };
  }

  // はね返った光がレールを横切る場所（鏡の表に当たらないときは null）
  function railAnswer(level, theta) {
    const b = trace(level, theta, null).bounce;
    if (!b) return null;
    const o = b.at, d = b.outDir;
    let t = Infinity;
    if (d.x > 1e-12) t = Math.min(t, (RAIL.x1 - o.x) / d.x);
    if (d.x < -1e-12) t = Math.min(t, (RAIL.x0 - o.x) / d.x);
    if (d.y > 1e-12) t = Math.min(t, (RAIL.y1 - o.y) / d.y);
    if (d.y < -1e-12) t = Math.min(t, (RAIL.y0 - o.y) / d.y);
    return { x: o.x + d.x * t, y: o.y + d.y * t };
  }

  // 面を組み立てる。面ごとに左右を裏返し（random）、shuffle の面は的の順番を変える
  function build(def, random) {
    const rnd = random || Math.random;
    const flip = rnd() < 0.5;
    const fx = function (p) { return { x: flip ? -p.x : p.x, y: p.y }; };
    const shuffle = function (list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        const t = list[i];
        list[i] = list[j];
        list[j] = t;
      }
    };
    if (def.predict) {
      const questions = def.questions.map(function (q) {
        return { laser: fx(q.laser), mirror: fx(q.mirror), theta: flip ? -q.theta : q.theta, start: fx(q.start) };
      });
      if (def.shuffle) shuffle(questions);
      // laser / mirror は、いま出ている問題のもの（本体が問題ごとに入れかえる）
      return {
        live: false, predict: true, flip: flip, questions: questions,
        laser: questions[0].laser, mirror: questions[0].mirror, start: questions[0].theta,
        targets: questions.map(function (q) { return q.start; }),
      };
    }
    const targets = def.targets.map(fx);
    if (def.shuffle) shuffle(targets);
    return {
      live: def.live,
      predict: false,
      flip: flip,
      laser: fx(def.laser),
      mirror: fx(def.mirror),
      // 左右を裏返すと、鏡の線の向きは θ → −θ（表の向きも裏返った位置で同じ側を向く）
      start: flip ? -def.start : def.start,
      targets: targets,
    };
  }

  // 鏡を回す指の速さ（ピクセル／秒）を、ならす。v: いままでの速さ、dist: 動いた長さ、ms: かかった時間。
  // ならさないと、指をはなす瞬間のぶれ（数ピクセルが一瞬で動く）を、速い動きと取りちがえる
  function smoothSpeed(v, dist, ms) {
    const t = Math.max(1, ms);
    return v + ((dist / t) * 1000 - v) * (1 - Math.exp(-t / TURN_SMOOTH));
  }

  // 指が鏡のまわりを回った角のうち、鏡が何割だけ回るか。ゆっくりなら5分の1、さっと動かすと同じだけ
  function turnGain(v) {
    return geo.clamp(TURN_FINE + ((1 - TURN_FINE) * (v - TURN_SLOW)) / (TURN_FAST - TURN_SLOW), TURN_FINE, 1);
  }

  // 画面の上の説明（2行まで）。答えは書かない（2つの角が同じこと、どこへ置けば・どちらへ向ければ当たるか）。
  // s: { face: 面（0から）, hit: 当たったところか, missed: 外れた光が見えているか, done: 面の的を全部当て終えたか }
  function hintText(s) {
    if (s.done) return [];
    if (s.hit) return ['あたった！'];
    if (s.face === 0) return ['かがみを まわして、', 'はねかえった ひかりを すいしょうに あてよう'];
    if (s.face === 1) {
      if (s.missed) return ['はずれ！ ひかりは べつの ところへ いったね'];
      return ['ひかりは かがみで はねかえって、どこへ いくかな？', 'そこへ はなを うごかして、下の ボタンで ひかりを だそう'];
    }
    if (s.missed) return ['はずれ！ かがみの むきを かえて、', 'もういちど 下の ボタンで ひかりを だそう'];
    return ['はねかえった ひかりが たまごに あたるように、かがみを まわそう', 'むきを きめたら、下の ボタンで ひかりを だそう'];
  }

  return {
    hintText: hintText,
    ROOM: ROOM, MIRROR_HALF: MIRROR_HALF, TARGET_R: TARGET_R, BEAM_HALF: BEAM_HALF, HIT_R: HIT_R, CORE_R: CORE_R, LASER_R: LASER_R, RAIL: RAIL, DEFS: DEFS,
    mirrorDir: mirrorDir, mirrorNormal: mirrorNormal, mirrorEnds: mirrorEnds, laserDir: laserDir,
    smoothSpeed: smoothSpeed, turnGain: turnGain,
    trace: trace, centerOffset: centerOffset, bullseye: bullseye, facing: facing, aim: aim, hitWidth: hitWidth, railPoint: railPoint, railAnswer: railAnswer, build: build,
  };
});
