// 「大きな帆」（引き継ぎ書の「切って貼ってピタゴラス」。形の島のボス）の問題と判定。DOM に触れないので Node でも検証できる。
//
// 学びの芯（画面には出さない）: 直角をはさむ2つの正方形の広さを合わせると、向かいの正方形の広さとちょうど同じになる。
// 直角でなければ、合わない（余るか足りない）。
//
// どの面も、2まいの正方形の布（左が a、右が b）を横に並べ、下のふちの1点 p から、左の布の左上と右の布の右上へ切る。
// 切れた2つの三角を、左は左上の角を中心に左回りに、右は右上の角を中心に右回りに、4分の1回す。
//   - p = b のときだけ、すきまなく1枚の正方形（1辺は2本の切る線の長さ）になる
//   - それ以外では、2つのかけらの先が上で合わない（左の先の高さ a + p、右の先の高さ a + 2b − p）
// 面1は p を子どもが選ぶ。面2・面3は p = b で切る（どちらの布を選んでも、できるのは1辺が √(a²+b²) の正方形）。
//
// 判定はすべて整数で行う（面1は p === b、面2・面3は a² + b² と c² の大小）。
// 単位は「ます」（布の1目もり）。座標は数学の向き（y は上が正）。
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.pythagorasLevels = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FACES = 3;

  function shuffle(list, random) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  function pick(list, random) { return list[Math.floor(random() * list.length)]; }
  function sign(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }

  // ---- 切って回す（どの面も同じ）----

  // 2まいの布（左 a・右 b）を点 p で切ったかけら。poly は元の場所の多角形、pivot は回す中心、turn は回す向き（左回りが正）。
  // 0: まんなか（動かない）、1: 左のかけら、2: 右のかけら。左のかけらの面2・面3での回し方は、面1と同じ
  function pieces(a, b, p) {
    const n = a + b;
    return [
      { poly: [[0, a], [p, 0], [n, b], [a, b], [a, a]], pivot: [0, 0], turn: 0 },
      { poly: [[0, 0], [p, 0], [0, a]], pivot: [0, a], turn: Math.PI / 2 },
      { poly: [[p, 0], [n, 0], [n, b]], pivot: [n, b], turn: -Math.PI / 2 },
    ];
  }

  // 回し終えたあとの、2つのかけらの先の高さ（同じなら、すきまなく1枚になる）
  function tips(a, b, p) { return { left: a + p, right: a + 2 * b - p }; }

  // p = b で切って回したときの正方形の4つの角（下・右・上・左の順）
  function square(a, b) { return [[b, 0], [a + b, b], [a, a + b], [0, a]]; }

  // ---- 面1「ぬのを きろう」: 切る点を選ぶ ----

  // 組の分け方: 大きい布が左か右か、2本の切る線の長さ（できる正方形の1辺）が整数か。各組から1つずつ出し、順番を変える。
  // どの点が正解かは「左はしから右の布の1辺ぶん」なので、大きい布の左右を変えると、正解の場所が左寄りにも右寄りにもなる。
  // 1辺が整数にならない組（4・2 など）も入れる（3・4・5 だけの特別な決まりに見せない）
  const FACE1_GROUPS = [
    [[4, 3]],                 // 大きい布が左、1辺は5
    [[3, 4]],                 // 大きい布が右、1辺は5
    [[4, 2], [5, 2], [5, 3]], // 大きい布が左、1辺は整数にならない
    [[2, 4], [2, 5], [3, 5]], // 大きい布が右、1辺は整数にならない
  ];
  function buildFace1(random) {
    return shuffle(FACE1_GROUPS.map(function (g) { const q = pick(g, random); return { a: q[0], b: q[1] }; }), random);
  }
  // 選べる点（下のふちの目もり。両はしは三角ができないので選べない）
  function face1Points(r) { const out = []; for (let p = 1; p < r.a + r.b; p++) out.push(p); return out; }
  function face1Ok(r, p) { return p === r.b; }
  // 外れの点でも最後まで回すので、どの点を選んでも収まる高さ（ます）
  function face1Height(r) { return Math.max(r.a + r.b, 2 * r.a + r.b - 1, r.a + 2 * r.b - 1); }

  // ---- 面2「たりない ぬの」: 帆と布1まいから、もう1まいを選ぶ ----

  // [帆の1辺, 決まった布の1辺]。答えの布は、帆の広さから決まった布の広さを引いた広さ。
  // 小さい帆（3・4・5）の組を先に、その2倍（6・8・10）の組をあとに出す。順番を変えるのは、組の中だけ。
  // さいごは、3・4・5 の何倍でもない 5・12・13。3つめの数は選ぶ布で、この問題だけ決めておく
  // （答えの両どなりの布をかならず入れて、足りない外れにも、はみ出す外れにも出会えるようにする）
  const FACE2_GROUPS = [[[5, 4], [5, 3]], [[10, 8], [10, 6]], [[13, 12, [1, 4, 5, 6]]]];

  // 選ぶ布は4まい。答えと「帆と布の1辺の差」（かならず足りない）を入れ、残り2まいは答えに近い大きさ。
  // 小さい順に並べると、差の布はいつもいちばん小さい（差は答えより小さい）。答えが何番めに来るかは、
  // 置ける並びの中から等しく選ぶ（近い布を勝手に選ぶと、答えが3番めにかたよる）
  function face2Options(c, a, random) {
    const b = Math.round(Math.sqrt(c * c - a * a));
    const diff = c - a;
    const below = [], above = [b + 1, b + 2];
    for (let n = diff + 1; n < b; n++) below.push(n);
    // 答えより小さい近い布を k まい（0〜2）。置ける k だけから選ぶ
    const ks = [0, 1, 2].filter(function (k) { return k <= below.length; });
    const k = pick(ks, random);
    const near = shuffle(below, random).slice(0, k).concat(above.slice(0, 2 - k));
    return { b: b, diff: diff, options: [diff, b].concat(near).sort(function (x, y) { return x - y; }) };
  }
  function buildFace2(random) {
    const sails = FACE2_GROUPS.reduce(function (out, g) { return out.concat(shuffle(g, random)); }, []);
    return sails.map(function (q) {
      const o = face2Options(q[0], q[1], random);
      return { c: q[0], a: q[1], b: o.b, diff: o.diff, options: q[2] ? q[2].slice() : o.options };
    });
  }
  // 選んだ布 n で組んだ正方形と帆: −1 帆に足りない（まわりがあく）、0 ぴったり、1 帆からはみ出す
  function face2Fit(r, n) { return sign(r.a * r.a + n * n - r.c * r.c); }

  // ---- 面3「ほばしらを たてる」: 2本の棒の角を決める ----

  // 甲板の棒 a（青い布）と、ほばしら b（オレンジの布）の根もとをつなぐ。ほばしらの先と甲板の棒の先をロープで結び、
  // ロープの外がわに帆のわくがある。ほばしらは、ロープの長さ c が整数になる角度でだけ止まる。
  // 布がちょうど帆になるのは c² = a² + b²（2本の棒が直角）のときだけ
  function snaps(a, b) {
    const out = [];
    for (let c = Math.abs(a - b) + 1; c < a + b; c++) out.push({ c: c, th: Math.acos((a * a + b * b - c * c) / (2 * a * b)) });
    return out;
  }
  // 組んだ正方形と帆: 1 布があまる（はみ出す）、0 ぴったり、−1 布が足りない
  function face3Fit(r, c) { return sign(r.a * r.a + r.b * r.b - c * c); }
  // ほばしらを画面のたてにしたとき、いちばん近い止まり場所（甲板が傾いていれば、答えとはちがう）
  function verticalSnap(r) {
    const want = Math.PI / 2 - r.beta * Math.PI / 180;
    return snaps(r.a, r.b).reduce(function (best, s) { return Math.abs(s.th - want) < Math.abs(best.th - want) ? s : best; });
  }

  // 面3の問題: 1問めは甲板が平ら（ほばしらをたてにすれば合う）。2・3問めは甲板が傾いていて、たてにすると外れる。
  // 傾きの向きは2問で逆にする（たてにすると、布があまる問題と、足りない問題の両方に出会う）。4問めは大きい布（6・8）。
  // どちらの布を甲板にするか、船の向き（m: 1 は右向き、−1 は左向き）、はじめの止まり場所は、遊ぶたびに変える
  const TILTS = [15, 20, 25, 30];
  function face3Round(a, b, beta, random) {
    const s = snaps(a, b);
    const answer = Math.round(Math.sqrt(a * a + b * b));
    const starts = s.filter(function (q) { return q.c !== answer; });
    return { a: a, b: b, beta: beta, m: random() < 0.5 ? 1 : -1, c0: pick(starts, random).c };
  }
  function buildFace3(random) {
    const legs = function (x, y) { return random() < 0.5 ? [x, y] : [y, x]; };
    const sgn = random() < 0.5 ? 1 : -1;
    const l1 = legs(3, 4), l2 = legs(3, 4), l3 = legs(3, 4), l4 = legs(6, 8);
    return [
      face3Round(l1[0], l1[1], 0, random),
      face3Round(l2[0], l2[1], sgn * pick(TILTS, random), random),
      face3Round(l3[0], l3[1], -sgn * pick(TILTS, random), random),
      face3Round(l4[0], l4[1], (random() < 0.5 ? 1 : -1) * pick(TILTS, random), random),
    ];
  }

  // 面3の形（ちょうつがいが原点、左右反転の前）。th はほばしらと甲板の棒の角。
  // 正方形は { P: 角, e1: 1辺の向き, e2: もう1辺の向き, n: 1辺 } で持つ（P + i·e1 + j·e2、0 ≤ i, j ≤ n）
  function rig(r, th) {
    const a = r.a, b = r.b, be = r.beta * Math.PI / 180;
    const dB = [Math.cos(be), Math.sin(be)], dM = [Math.cos(be + th), Math.sin(be + th)];
    const H = [0, 0], E = [a * dB[0], a * dB[1]], M = [b * dM[0], b * dM[1]];
    const c = Math.hypot(M[0] - E[0], M[1] - E[1]);
    const dR = [(M[0] - E[0]) / c, (M[1] - E[1]) / c];
    let nR = [dR[1], -dR[0]];
    if (nR[0] * (E[0] + M[0]) + nR[1] * (E[1] + M[1]) < 0) nR = [-nR[0], -nR[1]]; // 帆は、ちょうつがいと反対がわ
    return {
      H: H, E: E, M: M, c: c,
      base: { P: H, e1: dB, e2: [dB[1], -dB[0]], n: a },   // 甲板の棒の布は、ほばしらと反対がわ
      mast: { P: H, e1: dM, e2: [-dM[1], dM[0]], n: b },   // ほばしらの布は、甲板の棒の先と反対がわ
      sail: { P: E, e1: dR, e2: nR, n: c },
    };
  }
  function corners(sq) {
    const s = sq.n;
    return [sq.P, [sq.P[0] + s * sq.e1[0], sq.P[1] + s * sq.e1[1]],
      [sq.P[0] + s * (sq.e1[0] + sq.e2[0]), sq.P[1] + s * (sq.e1[1] + sq.e2[1])], [sq.P[0] + s * sq.e2[0], sq.P[1] + s * sq.e2[1]]];
  }

  // ---- 画面の説明（答えは書かない。書くのは、問いかけ・操作・起きたことだけ）----
  // face: 0〜2、phase: 'pick'（選ぶ・動かす）| 'move'（切って動かしている）| 'result'、fit: 結果（−1, 0, 1）
  function hintText(s) {
    if (s.phase === 'move') return s.face === 0 ? ['きって、うごかすよ'] : ['きって、ほに あてて みるよ'];
    if (s.phase === 'result') {
      if (s.fit === 0) return s.first ? ['ぴったり！ 1かいめで できた！'] : ['ぴったり！ ほが できた！'];
      if (s.face === 0) return ['ましかくに ならなかった', 'ほかの てんで きって みよう'];
      if (s.face === 1) return [s.fit < 0 ? 'ほに たりなかった' : 'ほから はみだした', 'ほかの ぬので ためして みよう'];
      return [s.fit > 0 ? 'ぬのが あまった' : 'ぬのが たりなかった', 'ほばしらを うごかして、もう いちど'];
    }
    if (s.face === 0) return ['2まいの ぬのを きって、1まいの ましかくの ほに しよう', 'きる ところを、したの てんから えらんでね'];
    if (s.face === 1) return ['この ぬのと あわせて、ほに ちょうど なる ぬのは どれ？', 'えらんで、きって みよう'];
    return ['ほばしらを うごかすと、ほの おおきさが かわるよ', '2まいの ぬので、ちょうど できる おおきさに しよう'];
  }

  return {
    FACES: FACES,
    pieces: pieces, tips: tips, square: square,
    FACE1_GROUPS: FACE1_GROUPS, buildFace1: buildFace1, face1Points: face1Points, face1Ok: face1Ok, face1Height: face1Height,
    FACE2_GROUPS: FACE2_GROUPS, face2Options: face2Options, buildFace2: buildFace2, face2Fit: face2Fit,
    TILTS: TILTS, snaps: snaps, face3Fit: face3Fit, verticalSnap: verticalSnap, buildFace3: buildFace3, rig: rig, corners: corners,
    hintText: hintText,
  };
});
