// 「カニのなわばり」（引き継ぎ書の「ピザのまんなか」）の決まりと問題づくり。DOM に触れないので Node でも検証できる。
//
// 浜は横 W 歩 × たて H 歩。上の SEA 歩は海。座標は左上が原点で、y は下が正（画面と同じ向き）。
// どのカニも同じ速さで走り、先に着いたカニがえさを食べる。同時に着けば「はんぶんこ」。
//
// 決まり（くずさないこと。くわしくは docs/games/pizza.md）:
//   - はんぶんこは、本当に同じ遠さの場所でだけ起こす。指のずれを許すのはタップの読み取りだけ（readTap）。
//     同じ遠さの道から TOL 歩より近ければ道の上へ、3びきの場所から TOL 歩より近ければそこへ寄せる。
//     道の上へ寄せた先が3びきの場所から TOL 歩より近いときも、そこへ寄せる（寄せないと、2ひきの貝がらが答えの真上に乗り、
//     見た目は正解の場所なのに「おくれた」と出て、そのまわりをふさぐ。2026-12-18）
//   - 前に置いた所の近くには置けない（blockers）。決めるのは指の場所だけで、置いたらどうなるかは見ない
//     （見ると、置けなかったことから道の上だと分かってしまう）。3びきの場所そのものは、いつでも置ける
//   - 面2でふさぐのは、貝がらも外れのしるしも SAME 歩だけ（blockR）。広くふさぐと、答えのそばの貝がらのせいで、
//     答えのあたりが「はなれた ところに おこう」と断られる。かわりに、道は SPACING 歩より離れた貝がらが2つそろうまで出さない
//     （apart。でないと、となりに並べるだけで道が出る。2026-12-18）
//   - 面1の道は、浜の上で ROAD_MIN 歩以上ある。貝がら1つが道を 2×SPACING ふさぐので、3つでも 4つめの場所が残る
//   - 面3（じんとり）は、魚と相手を整数の点に、自分のカニを STEP（4分の1歩）きざみの点に置く。どちらも2進数でちょうど表せるので、
//     2乗の遠さに誤差が出ない。同じ遠さは、ちょうど等しいときだけ
//   - おまけ（3びきを好きに動かす）は、置ける所をきざまない。どの子ガニも、いちばん近いカニの色になる（nearest）
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.pizzaLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const W = 16;
  const H = 10;
  const SEA = 1.4;
  const TOL = 0.35; // 指のずれを許す幅（歩）
  const SPACING = 1.0; // 面1: 貝がらから これより近くには、えさを置けない。面2: 道が出るのは、これだけ離れた貝がらが2つそろったとき。
  // 1.5 だと、面1で貝がら3つが道をふさぎ、4つめを置ける所がなくなることがあった（2026-12-18）
  const SAME = 0.3; // 外れた所の しるし（面2では貝がらも）から これより近く（ほぼ同じ場所）にも、えさを置けない
  const CRAB_R = 0.8; // カニの上には、えさを置けない
  const EDGE = 0.3; // 浜のはしから これより内がわにだけ置ける
  const GOAL1 = 4; // 面1: 貝がらがこれだけ集まると道になる
  const GOAL2 = 2; // 面2: 同じ2ひきの貝がらが（SPACING 歩より離れて）これだけ集まると、その2ひきの道になる
  const ROUNDS = 3; // どの面も3回（面2は3問）
  const TURN = 60; // 面2: 外がわの問題が続くとき、答えの向きを前の問題からこれだけ（度）以上変える
  const ROAD_MIN = 7; // 面1の道の、浜の上の長さ（歩）の下限
  const BAND = H - 2.2; // カニと答えの場所は、これより上に置く（下は、ことばの帯とボタン）
  const NFISH = 9; // 面3の魚
  const STEP = 0.25; // 面3: 自分のカニは、このきざみの点に置く（ちょうど表せる数にすること。0.1 などにすると、同じ遠さの判定がくるう）
  const RIVAL_GAP = 1.5; // 面3: 相手から これより近くには置けない（絵が重なる）
  const FISH_GAP = 0.7; // 面3: 魚から これより近くには置けない（魚がかくれる）
  const SHARE = [0.04, 0.12]; // 面3: 置ける点のうち、勝てる点の割合の下限と上限
  const HELP_AT = 4; // 面3: 同じ浜でこれだけ負けたら、カニを動かすあいだ、分かれ目の道を見せる
  const HOME = { x: 0.9, y: 2.5 }; // 面3: 自分のカニの まち場所（魚も相手も、x が2より小さい所には置かない）
  const FREE_GAP = 1.2; // おまけ: カニどうしは、これより近づかない（絵が重なる。同じ場所だと、なわばりが決まらない）
  const FREE_AREA = { x0: 0.6, y0: SEA + 0.75, x1: W - 0.6, y1: H - 0.6 }; // おまけ: カニを動かせる広さ（絵が浜からはみ出さない）
  const BABY_CRAB = 1.0; // おまけ: 子ガニは、カニから これより近くには出さない（カニの下にかくれる）
  const BABY_SHELL = 0.6; // おまけ: 子ガニは、金の貝がらから これより近くには出さない
  // 星: 数がこれ以下なら、もらえる。考えて置く子を模擬して決めた（docs/games/pizza.md の「星」）
  const STAR_AT = { 1: 18, 2: 23, 3: 5 };

  const TAU = Math.PI * 2;

  // ---- 幾何 ----

  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

  // q の角（度）
  function angleAt(p, q, r) {
    const a = Math.atan2(p.y - q.y, p.x - q.x);
    const b = Math.atan2(r.y - q.y, r.x - q.x);
    let d = Math.abs(a - b);
    if (d > Math.PI) d = TAU - d;
    return (d * 180) / Math.PI;
  }

  // 3点を通る輪の中心。一直線なら null
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < 1e-9) return null;
    const a2 = a.x * a.x + a.y * a.y;
    const b2 = b.x * b.x + b.y * b.y;
    const c2 = c.x * c.x + c.y * c.y;
    return {
      x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
    };
  }

  function onBeach(p, m) { return p.x >= m && p.x <= W - m && p.y >= SEA + m && p.y <= H - m; }

  // 2ひきから同じ遠さの道を、浜の四角（はしから m 歩内がわ）で切った線分。浜に出なければ null
  function bisectorInBeach(a, b, m) {
    if (m === undefined) m = EDGE;
    const c = mid(a, b);
    const len = dist(a, b);
    const d = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    let lo = -Infinity;
    let hi = Infinity;
    function clip(p, dv, mn, mx) {
      if (Math.abs(dv) < 1e-9) return p >= mn && p <= mx;
      let t1 = (mn - p) / dv;
      let t2 = (mx - p) / dv;
      if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
      lo = Math.max(lo, t1);
      hi = Math.min(hi, t2);
      return lo <= hi;
    }
    if (!clip(c.x, d.x, m, W - m) || !clip(c.y, d.y, SEA + m, H - m)) return null;
    return [{ x: c.x + d.x * lo, y: c.y + d.y * lo }, { x: c.x + d.x * hi, y: c.y + d.y * hi }];
  }

  // 面2: i と j がいちばん先に着く道の部分の、浜の上での長さ（0.1歩きざみで数える）
  function firstEdgeLength(cs, i, j) {
    const seg = bisectorInBeach(cs[i], cs[j], 0.8);
    if (!seg) return 0;
    const L = dist(seg[0], seg[1]);
    let n = 0;
    for (let s = 0; s <= L; s += 0.1) {
      const q = { x: seg[0].x + ((seg[1].x - seg[0].x) * s) / L, y: seg[0].y + ((seg[1].y - seg[0].y) * s) / L };
      const d = dist(q, cs[i]);
      const ok = cs.every(function (c, k) { return k === i || k === j || dist(q, c) > d + 0.3; }) &&
        cs.every(function (c) { return dist(q, c) > 1; });
      if (ok) n++;
    }
    return n * 0.1;
  }

  // ---- 面1: 2ひき ----

  function randPoint(random) {
    return { x: 1.8 + random() * (W - 3.6), y: SEA + 1.4 + random() * (H - SEA - 2.6) };
  }

  // round: 1〜3。before: 前の回のカニ（同じ色のカニが、同じ側へ歩いて移る）
  //   1回目: いちばん単純な形。左右に同じ高さで、答えは浜のまんなかの たての道
  //   2回目: 2ひきを結ぶ向きを 18〜35 度かたむけ、まんなかを左右に 1.2〜2.5 歩ずらす（道がななめで、浜のまんなかを通らない）
  //   3回目: どこでも。ただし、2ひきを結ぶ向きは 40 度より立てる（道が よこに近く ねる）
  function face1Crabs(round, random, before) {
    const Y = SEA + (H - SEA) / 2;
    if (round === 1) return [{ x: W / 2 - 3.5, y: Y }, { x: W / 2 + 3.5, y: Y }];
    for (let n = 0; n < 100000; n++) {
      let a;
      let b;
      if (round === 2) {
        const ang = (((18 + random() * 17) * Math.PI) / 180) * (random() < 0.5 ? 1 : -1);
        const d = 6 + random();
        const m = { x: W / 2 + (1.2 + random() * 1.3) * (random() < 0.5 ? 1 : -1), y: Y + (random() - 0.5) * 1.6 };
        a = { x: m.x - (Math.cos(ang) * d) / 2, y: m.y - (Math.sin(ang) * d) / 2 };
        b = { x: m.x + (Math.cos(ang) * d) / 2, y: m.y + (Math.sin(ang) * d) / 2 };
      } else {
        a = randPoint(random);
        const sgn = random() < 0.5 ? 1 : -1;
        const ang = ((40 + random() * 50) * Math.PI) / 180;
        const d = 4.5 + random() * 2.5;
        b = { x: a.x + Math.cos(ang) * d * sgn, y: a.y + Math.sin(ang) * d };
      }
      if (!onBeach(a, 1.4) || !onBeach(b, 1.4)) continue;
      if (Math.max(a.y, b.y) > BAND) continue;
      const seg = bisectorInBeach(a, b);
      if (!seg || dist(seg[0], seg[1]) < ROAD_MIN) continue;
      if (before && before.length === 2 && dist(before[0], b) + dist(before[1], a) < dist(before[0], a) + dist(before[1], b)) return [b, a];
      return [a, b];
    }
    throw new Error('面1のカニが置けない');
  }

  // ---- 面2: 3びき ----

  // 問題の形。1問目は答えが3びきの内がわ（'in'）、2・3問目は外がわ（'out'。3びきが、輪の半分より短い弧に並ぶ）。
  // 内がわの形は、3びきのまん中を押すだけで約4割当たるので、1問目だけにする（2026-12-27、作者の指摘と判断）
  function face2Kind(round) { return round === 1 ? 'in' : 'out'; }

  // 外がわの形で、まん中のカニ（角がいちばん大きい）から見た答えの向き（度）。外がわの形でなければ null
  function outward(cs) {
    if (!cs || cs.length !== 3) return null;
    for (let i = 0; i < 3; i++) {
      if (angleAt(cs[(i + 1) % 3], cs[i], cs[(i + 2) % 3]) <= 90) continue;
      const cc = circumcenter(cs[0], cs[1], cs[2]);
      return cc && (Math.atan2(cc.y - cs[i].y, cc.x - cs[i].x) * 180) / Math.PI;
    }
    return null;
  }

  // 2つの向き（度）のちがい。0〜180
  function turn(a, b) {
    const d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
  }

  // before: 前の問題のカニ。どちらも外がわの形なら、答えの向きを TURN 度以上変える。
  // 浜が横長で、外がわの形は8割ほどが「カニは上、答えは下」になる。変えないと、そっくりな問題が続く（2026-12-27、作者の判断）
  function face2Crabs(kind, random, before) {
    const last = kind === 'out' ? outward(before) : null;
    // くじで作れるのは、向きの決まりが無ければ約2千回に1回、あると、いちばん作りにくい向きで約1万7千回に1回。
    // 20万回であきらめると、平均で約300万回に1回（いちばん作りにくい向きでは約15万回に1回）、ゲームが止まる計算になる
    for (let n = 0; n < 1000000; n++) {
      const cs = [randPoint(random), randPoint(random), randPoint(random)];
      if (dist(cs[0], cs[1]) < 3.8 || dist(cs[1], cs[2]) < 3.8 || dist(cs[0], cs[2]) < 3.8) continue;
      const ang = [angleAt(cs[1], cs[0], cs[2]), angleAt(cs[0], cs[1], cs[2]), angleAt(cs[0], cs[2], cs[1])];
      const lo = Math.min.apply(null, ang);
      const hi = Math.max.apply(null, ang);
      if (kind === 'in' && !(lo >= 35 && hi <= 82)) continue;
      if (kind === 'out' && !(hi >= 110 && hi <= 140 && lo >= 15)) continue;
      const cc = circumcenter(cs[0], cs[1], cs[2]);
      if (!cc || !onBeach(cc, 1.2) || cc.y > BAND) continue;
      if (cs.some(function (p) { return dist(p, cc) < 1; })) continue;
      if (Math.max(cs[0].y, cs[1].y, cs[2].y) > BAND) continue;
      // 2組の2ひきは、はんぶんこの貝がらを離して2つ置ける長さがある。のこりの1組も、短くても浜の上に出る
      // （答えが外がわの形では、長い辺の2ひきの道が浜の上で短くなるので、3組とも長くはできない）
      const edges = [[0, 1], [0, 2], [1, 2]].map(function (e) { return firstEdgeLength(cs, e[0], e[1]); }).sort(function (x, y) { return x - y; });
      if (edges[0] < 1.8 || edges[1] < 4) continue;
      if (last !== null && turn(outward(cs), last) < TURN) continue;
      return cs;
    }
    throw new Error('面2のカニが置けない');
  }

  // ---- えさを置く（面1・面2） ----

  // 指の場所 p を読む。返す値: { p: えさを置く場所, all: 3びきの場所へ寄せたか }
  // 寄せるのは、同じ遠さの場所から TOL 歩より近いときだけ。道へ寄せるのは、その2ひきがいちばん近いときだけ
  // （ほかのカニのほうが近い所では、2ひきは食べられない）
  function readTap(cs, p) {
    const cc = cs.length === 3 ? circumcenter(cs[0], cs[1], cs[2]) : null;
    if (cc && dist(p, cc) < TOL) return { p: cc, all: true };
    let best = null;
    for (let i = 0; i < cs.length; i++) {
      for (let j = i + 1; j < cs.length; j++) {
        const m = mid(cs[i], cs[j]);
        const L = dist(cs[i], cs[j]);
        const u = { x: (cs[j].x - cs[i].x) / L, y: (cs[j].y - cs[i].y) / L };
        const t = (p.x - m.x) * u.x + (p.y - m.y) * u.y;
        if (Math.abs(t) >= TOL) continue;
        const q = { x: p.x - t * u.x, y: p.y - t * u.y };
        const dq = dist(q, cs[i]);
        if (cs.some(function (c, k) { return k !== i && k !== j && dist(q, c) <= dq + 1e-6; })) continue;
        if (!best || Math.abs(t) < best.t) best = { q: q, t: Math.abs(t) };
      }
    }
    if (best && cc && dist(best.q, cc) < TOL) return { p: cc, all: true };
    return { p: best ? best.q : { x: p.x, y: p.y }, all: false };
  }

  // そこに指を置けるか（浜の上で、カニの上でない）
  function canTouch(cs, p) {
    return onBeach(p, EDGE) && cs.every(function (c) { return dist(c, p) >= CRAB_R; });
  }

  // 前に置いた所のうち、指の場所 p をふさいでいるもの（空なら置ける）。
  // marks: { p, win }（win が2ひき以上なら貝がら）。all: 3びきの場所へ寄せたか（そこは、いつでも置ける）
  function blockers(cs, marks, p, all) {
    if (all) return [];
    return marks.filter(function (m) { return dist(m.p, p) < blockR(cs, m); });
  }

  // しるし m が、まわりをふさぐ広さ（歩）。広くふさぐのは、面1（2ひき）の貝がらだけ
  function blockR(cs, m) { return cs.length === 2 && m.win.length >= 2 ? SPACING : SAME; }

  // 面2: 同じ2ひきの貝がら shells の中に、q から SPACING 歩より離れたものがあるか（あれば、q の貝がらとで道が出る）
  function apart(shells, q) { return shells.some(function (m) { return dist(m.p, q) >= SPACING; }); }

  // えさの場所 q へ、カニが走る。返す値: { d: 遠さ, win: 先に着いたカニ（同時なら全部） }
  function race(cs, q) {
    const d = cs.map(function (c) { return dist(c, q); });
    const dmin = Math.min.apply(null, d);
    const win = [];
    d.forEach(function (v, i) { if (v - dmin < 1e-6) win.push(i); });
    return { d: d, win: win };
  }

  // ---- 面3: じんとり ----
  // 浜の魚は、いちばん近いカニのもの（同じ遠さなら分ける）。自分のカニ（0番）を好きな所に置いて「よーい ドン」。

  function sq(a, b) { return (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y); }

  // 魚 f をとるカニ（同じ遠さなら全部）
  function owners(cs, f) {
    const ds = cs.map(function (c) { return sq(c, f); });
    const m = Math.min.apply(null, ds);
    const out = [];
    ds.forEach(function (v, i) { if (v === m) out.push(i); });
    return out;
  }

  // カニごとの、とった数（分けた魚は 1/2 や 1/3）。6分の1を1とする整数で数えてから割るので、くらべても誤差が出ない
  function tally(cs, fish) {
    const n6 = cs.map(function () { return 0; });
    fish.forEach(function (f) {
      const w = owners(cs, f);
      w.forEach(function (i) { n6[i] += 6 / w.length; });
    });
    return n6.map(function (v) { return v / 6; });
  }

  // とった数の書き方（1½、⅓ など）
  function countText(v) {
    const n6 = Math.round(v * 6);
    const whole = Math.floor(n6 / 6);
    const frac = ['', '⅙', '⅓', '½', '⅔', '⅚'][n6 % 6];
    return (whole || !frac ? String(whole) : '') + frac;
  }

  // p に置いたら、相手より多くとれるか。tally と同じ数え方（6分の1を1とする整数）を、配列を作らずに行う
  // （問題づくりで、1つの浜につき千回ほど呼ぶ）
  function winsAt(p, rivals, fish) {
    const n = [0, 0, 0];
    for (let k = 0; k < fish.length; k++) {
      const mine = sq(p, fish[k]);
      const a = sq(rivals[0], fish[k]);
      const b = rivals.length > 1 ? sq(rivals[1], fish[k]) : Infinity;
      const m = Math.min(mine, a, b);
      const share = 6 / ((mine === m ? 1 : 0) + (a === m ? 1 : 0) + (b === m ? 1 : 0));
      if (mine === m) n[0] += share;
      if (a === m) n[1] += share;
      if (b === m) n[2] += share;
    }
    return n[0] > n[1] && n[0] > n[2];
  }

  function lattice(random) { return { x: 2 + Math.floor(random() * 13), y: 3 + Math.floor(random() * 6) }; }

  // 自分のカニを置ける点の全部（右下は、ことばの帯とボタン。BAND のすぐ下まで）
  const AREA = { x0: 0.75, y0: 2.25, x1: W - 0.75, y1: 8 };
  const SPOTS = [];
  for (let y = AREA.y0; y <= AREA.y1; y += STEP) for (let x = AREA.x0; x <= AREA.x1; x += STEP) SPOTS.push({ x: x, y: y });

  function canStand(field, p) {
    return field.rivals.every(function (q) { return sq(p, q) >= RIVAL_GAP * RIVAL_GAP; }) &&
      field.fish.every(function (q) { return sq(p, q) >= FISH_GAP * FISH_GAP; });
  }

  // 指を放した場所 p にいちばん近い、置ける点。置けない場所は無い（相手や魚の上なら、すぐ横へ寄る）
  function placeAt(field, p) {
    const snap = function (v, lo, hi) { return Math.min(hi, Math.max(lo, Math.round(v / STEP) * STEP)); };
    const near = { x: snap(p.x, AREA.x0, AREA.x1), y: snap(p.y, AREA.y0, AREA.y1) };
    if (canStand(field, near)) return near; // いちばん近い点に置けるなら、全部は見ない（問題づくりで何度も呼ぶ）
    let best = null;
    let bd = Infinity;
    SPOTS.forEach(function (q) {
      const d = sq(p, q);
      if (d < bd && canStand(field, q)) { best = q; bd = d; }
    });
    return { x: best.x, y: best.y };
  }

  // 考えなくてもできる置き方: 魚のまん中と、どれかの相手のすぐとなり（魚のまん中の側）
  function easySpots(field) {
    const n = field.fish.length;
    const c = {
      x: field.fish.reduce(function (t, f) { return t + f.x; }, 0) / n,
      y: field.fish.reduce(function (t, f) { return t + f.y; }, 0) / n,
    };
    return [c].concat(field.rivals.map(function (r) {
      const d = dist(c, r) || 1;
      return { x: r.x + ((c.x - r.x) / d) * RIVAL_GAP, y: r.y + ((c.y - r.y) / d) * RIVAL_GAP };
    })).map(function (p) { return placeAt(field, p); });
  }

  // 問題を作る（nr: 相手の数）。のこすのは、考えないと勝てず、考えれば勝てるものだけ:
  //   - 考えなくてもできる置き方（easySpots）では、どれも負ける
  //     （条件をつけないと、相手1ぴきでは、となりに置くだけで97%、魚のまん中で91%勝った。相手2ひきでは37%と62%）
  //   - 勝てる点は、置ける点の4〜12%（SHARE）。でたらめでは当たらない
  //   - まわりの8点に置いても勝てる点がある（指が少しずれても勝てる）
  //   - おてほんの指が、勝てる所を避けて引っぱれる（demoTarget）
  // 相手のとなりにも、勝てる所はほとんどの浜にある（魚は9ひきなので、相手が1ぴきなら必ずある）。
  // どの側に置くかは、分かれ目のどちらがわに魚が多いかを見ないと選べないので、そのままにする
  function makeField(nr, random) {
    for (let n = 0; n < 400000; n++) {
      const rivals = [];
      while (rivals.length < nr) {
        const p = lattice(random);
        if (rivals.every(function (q) { return sq(p, q) >= 9; })) rivals.push(p);
      }
      const fish = [];
      while (fish.length < NFISH) {
        const p = lattice(random);
        if (rivals.every(function (q) { return sq(p, q) >= 2; }) && fish.every(function (q) { return sq(p, q) >= 1; })) fish.push(p);
      }
      const field = { rivals: rivals, fish: fish };
      if (easySpots(field).some(function (p) { return winsAt(p, rivals, fish); })) continue;
      const stand = SPOTS.filter(function (p) { return canStand(field, p); });
      // 全部の点で勝ち負けを見ると重いので、先に9つに1つだけ見て、割合が大きく外れる浜を落とす
      const few = stand.filter(function (_, k) { return k % 9 === 0; });
      const rough = few.filter(function (p) { return winsAt(p, rivals, fish); }).length / few.length;
      if (rough < SHARE[0] / 3 || rough > SHARE[1] * 1.6) continue;
      const wins = stand.filter(function (p) { return winsAt(p, rivals, fish); });
      if (wins.length < SHARE[0] * stand.length || wins.length > SHARE[1] * stand.length) continue;
      if (wins.some(function (p) { return steady(field, p); }) && demoTarget(field)) return field;
    }
    throw new Error('面3の浜が作れない');
  }

  // まわりの8点に置いても勝てるか
  function steady(field, p) {
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        if (!winsAt({ x: p.x + i * STEP, y: p.y + j * STEP }, field.rivals, field.fish)) return false;
      }
    }
    return true;
  }

  // 面3のおてほん: 自分のカニを少し引っぱる先。そこで放すと勝てる所と、相手のそばへは引っぱらない（答えを指さない）。
  // どこへも引っぱれなければ null（そういう浜は makeField が出さない）
  function demoTarget(field) {
    const to = [[1.7, 1.1], [0, 1.7], [1.7, 0]].map(function (d) { return { x: HOME.x + d[0], y: HOME.y + d[1] }; });
    return to.find(function (p) {
      return field.rivals.every(function (r) { return dist(p, r) >= RIVAL_GAP; }) && !winsAt(placeAt(field, p), field.rivals, field.fish);
    }) || null;
  }

  // 分かれ目の全部（浜に出るものだけ）: { i, j, seg }
  function borders(cs) {
    const out = [];
    for (let i = 0; i < cs.length; i++) {
      for (let j = i + 1; j < cs.length; j++) {
        const seg = border(cs, i, j);
        if (seg) out.push({ i: i, j: j, seg: seg });
      }
    }
    return out;
  }

  // 分かれ目: i と j がいちばん近い、道（2ひきから同じ遠さの線）の部分。浜に出なければ null
  function border(cs, i, j) {
    const seg = bisectorInBeach(cs[i], cs[j], 0);
    if (!seg) return null;
    const L = dist(seg[0], seg[1]);
    let lo = null;
    let hi = null;
    for (let s = 0; s <= L; s += 0.02) {
      const q = { x: seg[0].x + ((seg[1].x - seg[0].x) * s) / L, y: seg[0].y + ((seg[1].y - seg[0].y) * s) / L };
      const d = sq(q, cs[i]);
      if (cs.every(function (c, k) { return k === i || k === j || sq(q, c) >= d - 1e-9; })) {
        if (lo === null) lo = s;
        hi = s;
      }
    }
    if (lo === null || hi - lo < 0.05) return null;
    const at = function (s) { return { x: seg[0].x + ((seg[1].x - seg[0].x) * s) / L, y: seg[0].y + ((seg[1].y - seg[0].y) * s) / L }; };
    return [at(lo), at(hi)];
  }

  // なわばり: 浜の四角（m があれば、左右と下を m 歩だけ外へ広げる）を、ほかのカニより近い側だけ残して切った多角形
  function region(cs, i, m) {
    m = m || 0;
    let poly = [{ x: -m, y: SEA }, { x: W + m, y: SEA }, { x: W + m, y: H + m }, { x: -m, y: H + m }];
    cs.forEach(function (c, j) {
      if (j === i) return;
      const a = { x: 2 * (c.x - cs[i].x), y: 2 * (c.y - cs[i].y) };
      const b = c.x * c.x + c.y * c.y - cs[i].x * cs[i].x - cs[i].y * cs[i].y;
      const inside = function (p) { return a.x * p.x + a.y * p.y <= b; };
      const out = [];
      poly.forEach(function (p, k) {
        const q = poly[(k + 1) % poly.length];
        const ip = inside(p);
        const iq = inside(q);
        if (ip) out.push(p);
        if (ip !== iq) {
          const t = (b - a.x * p.x - a.y * p.y) / (a.x * (q.x - p.x) + a.y * (q.y - p.y));
          out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
        }
      });
      poly = out;
    });
    return poly;
  }

  // ---- おまけ: 3びきを好きに動かす ----

  function inArea(p) {
    const e = 1e-9;
    return p.x >= FREE_AREA.x0 - e && p.x <= FREE_AREA.x1 + e && p.y >= FREE_AREA.y0 - e && p.y <= FREE_AREA.y1 + e;
  }

  // カニ i が p にいてよいか（浜の上で、ほかのカニから FREE_GAP 歩以上）
  function freeOk(cs, i, p) {
    return inArea(p) && cs.every(function (c, j) { return j === i || dist(c, p) >= FREE_GAP - 1e-9; });
  }

  // カニ i を p へ動かすとき、実際に止まる所。いてよい所のうち、p にいちばん近い点。
  // その点は、p をそのまま浜へ寄せた所か、ほかのカニのまわりの輪（半径 FREE_GAP）の上にある。
  // 輪の上なら、p に向いた点か、輪が浜のはし・もう1つの輪と交わる点のどれか
  function freeAt(cs, i, p) {
    const A = FREE_AREA;
    const G = FREE_GAP;
    const q = { x: Math.min(A.x1, Math.max(A.x0, p.x)), y: Math.min(A.y1, Math.max(A.y0, p.y)) };
    if (freeOk(cs, i, q)) return q;
    const list = [];
    const others = cs.filter(function (_, j) { return j !== i; });
    others.forEach(function (c) {
      const d = dist(c, p);
      const u = d < 1e-9 ? { x: 0, y: -1 } : { x: (p.x - c.x) / d, y: (p.y - c.y) / d };
      list.push({ x: c.x + u.x * G, y: c.y + u.y * G });
      [A.x0, A.x1].forEach(function (x) {
        const h = Math.sqrt(G * G - (x - c.x) * (x - c.x)); // 届かなければ NaN で、あとの freeOk が落とす
        list.push({ x: x, y: c.y - h }, { x: x, y: c.y + h });
      });
      [A.y0, A.y1].forEach(function (y) {
        const h = Math.sqrt(G * G - (y - c.y) * (y - c.y));
        list.push({ x: c.x - h, y: y }, { x: c.x + h, y: y });
      });
    });
    const m = mid(others[0], others[1]);
    const D = dist(others[0], others[1]);
    const h = Math.sqrt(G * G - (D * D) / 4);
    const n = { x: -(others[1].y - others[0].y) / D, y: (others[1].x - others[0].x) / D };
    list.push({ x: m.x + n.x * h, y: m.y + n.y * h }, { x: m.x - n.x * h, y: m.y - n.y * h });
    let best = null;
    list.forEach(function (r) {
      if (freeOk(cs, i, r) && (!best || dist(r, p) < dist(best, p))) best = r;
    });
    return best || { x: cs[i].x, y: cs[i].y };
  }

  // p にいちばん近いカニ
  function nearest(cs, p) {
    let k = 0;
    cs.forEach(function (c, i) { if (sq(c, p) < sq(cs[k], p)) k = i; });
    return k;
  }

  // おてほんの道すじ: カニの場所 c から出て、半径 r の輪をひとまわりして c へもどる。a: 輪のまんなかの向き。k: 0〜1
  function loopAt(c, r, a, k) {
    const t = a + Math.PI + k * TAU;
    return { x: c.x + r * (Math.cos(a) + Math.cos(t)), y: c.y + r * (Math.sin(a) + Math.sin(t)) };
  }

  // おてほんで動かすカニと道すじ: { i, r, a }。動かすのは、ぼうしの無いカニ（どのカニも動かせると伝わるように）。
  // 大きくまわれる道すじから順にさがす。どこへもまわれなければ null
  function freeDemo(cs) {
    for (let r = 1.5; r >= 0.5; r -= 0.25) {
      for (let i = 1; i < cs.length; i++) {
        for (let d = 0; d < 8; d++) {
          const a = (d / 8) * TAU;
          let ok = true;
          for (let k = 0; k < 24 && ok; k++) ok = freeOk(cs, i, loopAt(cs[i], r, a, k / 24));
          if (ok) return { i: i, r: r, a: a };
        }
      }
    }
    return null;
  }

  // 0〜1 の、ばらばらに見える数。n が同じなら、いつも同じ
  function hash(n) { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }

  // 子ガニの場所。浜いちめんに、少しずらして並べる（いつも同じ並び）
  function babySpots() {
    const out = [];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 12; c++) {
        const n = out.length + 1;
        out.push({
          x: 0.75 + (c + (r % 2 ? 0.75 : 0.25)) * ((W - 1.5) / 12) + (hash(n) - 0.5) * 0.45,
          y: Math.min(H - 0.45, SEA + 0.95 + r * 1.15 + (hash(n + 0.4) - 0.5) * 0.4),
        });
      }
    }
    return out;
  }

  // 子ガニ b をかくすか。カニと、金の貝がら shell（無ければ null）の下には出さない
  function babyHidden(cs, shell, b) {
    return dist(cs[nearest(cs, b)], b) < BABY_CRAB || (!!shell && dist(shell, b) < BABY_SHELL);
  }

  // ---- 星 ----

  // face: 1〜3。n: 面1・面2はえさの数、面3はためした数
  function starOf(face, n) { return n <= STAR_AT[face]; }

  return {
    W: W, H: H, SEA: SEA, TOL: TOL, SPACING: SPACING, SAME: SAME, CRAB_R: CRAB_R, EDGE: EDGE,
    GOAL1: GOAL1, GOAL2: GOAL2, ROUNDS: ROUNDS, ROAD_MIN: ROAD_MIN, BAND: BAND,
    NFISH: NFISH, STEP: STEP, RIVAL_GAP: RIVAL_GAP, FISH_GAP: FISH_GAP, SHARE: SHARE, HELP_AT: HELP_AT, HOME: HOME, SPOTS: SPOTS, STAR_AT: STAR_AT,
    FREE_GAP: FREE_GAP, FREE_AREA: FREE_AREA, BABY_CRAB: BABY_CRAB, BABY_SHELL: BABY_SHELL,
    dist: dist, mid: mid, angleAt: angleAt, circumcenter: circumcenter, onBeach: onBeach,
    bisectorInBeach: bisectorInBeach, firstEdgeLength: firstEdgeLength,
    face1Crabs: face1Crabs, face2Kind: face2Kind, face2Crabs: face2Crabs, outward: outward, turn: turn, TURN: TURN,
    readTap: readTap, canTouch: canTouch, blockers: blockers, blockR: blockR, apart: apart, race: race,
    sq: sq, owners: owners, tally: tally, countText: countText, winsAt: winsAt, makeField: makeField,
    canStand: canStand, placeAt: placeAt, easySpots: easySpots, steady: steady, demoTarget: demoTarget, border: border, borders: borders, region: region,
    freeOk: freeOk, freeAt: freeAt, nearest: nearest, loopAt: loopAt, freeDemo: freeDemo, hash: hash, babySpots: babySpots, babyHidden: babyHidden,
    starOf: starOf,
  };
});
