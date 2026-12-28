// 「宝石の神殿」の絵: 宝石・くい、神殿の広間（かべ・柱・たいまつ・石段・石の守り神）、題名の広間、宝石箱、説明やしるしのふだ。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 宝石のカット面は、ふちと、ふちと同じ形の内がわの面だけ。まんなかへ届く線は引かない
//     （六角形が「三角6まい」、正方形が「三角4まい」に見えると、ちがう並べ方を同じものと見てしまう）。
//     つやや光は、さかい目の無い ぼかしだけで付ける
//   - 宝石の外の形は、判定に使う頂点のまま。角を丸めず、外へはみ出す光や影も付けない（すきまや、かさなりが見えなくなる）
//   - 内がわの面は、いつも細い線でふちどる（ふちの面と色が近い向きでも、内がわが元の形に見えるように）
//   - 宝石の色に、赤（かさなりの合図）と白（面1のすきまの扇）は使わない
//   - 床は無地。目地・もよう・輪をかかない（石の並びや、すきまとまぎれる）。かべ・柱・石段にも、多角形のもようをかかない
//   - ひし形・台形（「ゆかを つくろう」だけ）も、同じ決まりで描く（drawCut）。台形の長い辺のまんなかの点は、かどに見せない
//   - 飾りは、床の外（かべ・柱・石段）にだけ置く。宝石に見える物は置かない（運べる宝石と まちがえる）
//
// drawGem・iconPoints は、島の地図でも使う。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const MINCHO = '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP", serif';
  const TEXT = '#fff3d0'; // 神殿の石（暗い色）の上に書く文字

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }
  function mix(a, b, t) { // '#rrggbb' どうしをまぜる
    const p = rgb(a), q = rgb(b);
    return '#' + p.map(function (v, i) { return Math.round(lerp(v, q[i], t)).toString(16).padStart(2, '0'); }).join('');
  }

  // ---- 宝石 ----

  // 宝石の色（角の数ごと）。main: まんなかの面、light・dark: ふちの面の、光が当たる側と、かげの側
  const STONE = {
    3: { main: '#ff62ae', light: '#ffc9e4', dark: '#ab2169' }, // ピンク
    4: { main: '#3a86ff', light: '#b2d6ff', dark: '#1744a6' }, // 青
    6: { main: '#1fc07e', light: '#aaf8d6', dark: '#086f45' }, // 緑
    8: { main: '#ffa01f', light: '#ffe2a4', dark: '#ab5b06' }, // だいだい
    12: { main: '#a064ff', light: '#e0caff', dark: '#5223ab' }, // むらさき
    rhomb: { main: '#22c3dd', light: '#c0f6ff', dark: '#0b6d86' }, // 水色
    trap: { main: '#ff9a1f', light: '#ffe2a4', dark: '#a85406' }, // だいだい（正八角形は、同じ場面に出ない）
  };
  const CUT = 0.22; // ふちの面のはば（辺の長さ 1 のとき）
  const SHADES = {}; // ふちの面の色。光は左上から。よく使う色を作りおきする
  const TABLE = {}; // まんなかの面の、色の移りかわり（左上の明るい所から、右下へ）
  Object.keys(STONE).forEach(function (n) {
    const c = STONE[n];
    SHADES[n] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 8 - 1; // -1（かげ）〜 1（光）
      SHADES[n].push(mix(c.main, t < 0 ? c.dark : c.light, Math.abs(t)));
    }
    // 1本の なめらかな坂にする（とちゅうで向きを変えると、そこに線が見える）
    TABLE[n] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, e = t * t * (3 - 2 * t); TABLE[n].push([t, mix(mix(c.main, c.light, 0.42), mix(c.main, c.dark, 0.2), e)]); }
  });

  function inRadius(n) { return 0.5 / Math.tan(Math.PI / n); } // まんなかから辺まで（辺の長さ 1）

  // 内がわの面は、外と同じ形を、この割合に縮めたもの
  function tableRatio(n) { return 1 - Math.min(CUT, inRadius(n) * 0.42) / inRadius(n); }

  // まんなかを原点にした正 n 角形（底の辺が水平）。盆や地図の絵に使う
  function iconPoints(n, r) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + Math.PI / n + (i * TAU) / n;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    return pts;
  }

  function middle(pts, n) {
    let x = 0, y = 0;
    for (let i = 0; i < n; i++) { x += pts[i].x / n; y += pts[i].y / n; }
    return { x: x, y: y };
  }

  // 十字の光（まんなかが x, y）
  function spark(ctx, x, y, s) {
    if (s < 0.8) return; // 点にしか見えない
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    if (s < 9) for (let i = 1; i < 8; i++) { const a = -Math.PI / 2 + (i * TAU) / 8, r = i % 2 ? s * 0.2 : s; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    else for (let i = 1; i <= 4; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 4, m = a - TAU / 8;
      ctx.quadraticCurveTo(x + Math.cos(m) * s * 0.13, y + Math.sin(m) * s * 0.13, x + Math.cos(a) * s, y + Math.sin(a) * s);
    }
    ctx.closePath();
    ctx.fill();
  }

  // きらめき: 内がわの面の左上に、小さな十字の光（ふちにはかからない）
  function drawGlint(ctx, pts, n, time) {
    const edge = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), c = middle(pts, n);
    const R = inRadius(n) * tableRatio(n) * edge;
    const s = Math.min(edge * 0.2, R * 0.46) * (0.7 + 0.3 * Math.sin(time * 2.2 + c.x * 0.021 + c.y * 0.034));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    spark(ctx, c.x - R * 0.25, c.y - R * 0.433 * (n === 3 ? 0.2 : 1), s);
  }

  // 宝石を1つ描く。pts は頂点（この形のまま。丸めたり縮めたりしない）。time はきらめきの時刻。
  // look: 'plain' は、集めたもようの小さい絵。ふちの面ときらめきを描かない（つぶれて見分けにくくなるため）。
  //       'still' は、きらめきだけ描かない（床の宝石。きらめきは、あとから重ねる）
  function drawGem(ctx, pts, n, time, look) {
    const plain = look === 'plain', c = middle(pts, n), k = tableRatio(n);
    const path = function (z) {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = c.x + (pts[i].x - c.x) * z, y = c.y + (pts[i].y - c.y) * z;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    const edge = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), R = inRadius(n) * k * edge;
    path(1);
    // まんなかの面: 左上のつや。さかい目の無い ぼかしだけ（1回だけぬる。運んでいる宝石は半分すけて、下が見える）
    ctx.fillStyle = plain ? STONE[n].main : art.lin(ctx, c.x - R * 0.55, c.y - R * 0.95, c.x + R * 0.55, c.y + R * 0.95, TABLE[n]);
    ctx.fill();
    if (!plain) {
      for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[(i + 1) % n];
        const mx = (p.x + q.x) / 2 - c.x, my = (p.y + q.y) / 2 - c.y;
        const lit = -(mx * 0.5 + my * 0.866) / Math.hypot(mx, my);
        // まんなかの面と同じ色にはしない（ふちの面が消えて、内がわが元の形に見えなくなる）
        const tone = lit >= 0 ? 0.3 + 0.7 * lit : -0.3 + 0.7 * lit;
        ctx.fillStyle = SHADES[n][Math.round((tone + 1) * 8)];
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.lineTo(c.x + (q.x - c.x) * k, c.y + (q.y - c.y) * k);
        ctx.lineTo(c.x + (p.x - c.x) * k, c.y + (p.y - c.y) * k);
        ctx.closePath();
        ctx.fill();
      }
      path(k);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'; // 内がわの面のふち
      ctx.lineWidth = clamp(edge * 0.022, 0.6, 1.8);
      ctx.stroke();
      if (look !== 'still') drawGlint(ctx, pts, n, time);
    }
    // 宝石をとめる金のわく
    path(1);
    ctx.strokeStyle = '#a8752a';
    ctx.lineWidth = plain ? 1.2 : 2.5;
    ctx.stroke();
    ctx.strokeStyle = '#ffe08c';
    ctx.lineWidth = plain ? 0.7 : 1.3;
    ctx.stroke();
  }

  // 正多角形でない宝石（ひし形 'rhomb'・台形 'trap'）。pts は、形の計算（tile-floor-levels.js）の頂点の順。
  // 内がわの面は、どの辺からも同じはばだけ内がわ
  function drawCut(ctx, pts, shape) {
    const P = shape === 'trap' ? pts.filter(function (_, i) { return i !== 1; }) : pts, n = P.length;
    const edge = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), c = middle(P, n);
    const w = Math.min(CUT, (shape === 'trap' ? 0.433 : 0.25) * 0.42) * edge;
    const L = P.map(function (p, i) { // 辺を内がわへずらした線
      const q = P[(i + 1) % n], d = Math.hypot(q.x - p.x, q.y - p.y), x = (q.x - p.x) / d, y = (q.y - p.y) / d;
      return { x: p.x - y * w, y: p.y + x * w, dx: x, dy: y };
    });
    const In = L.map(function (b, i) {
      const a = L[(i + n - 1) % n], t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / (a.dx * b.dy - a.dy * b.dx);
      return { x: a.x + a.dx * t, y: a.y + a.dy * t };
    });
    const path = function (list) {
      ctx.beginPath();
      list.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    path(P);
    ctx.fillStyle = art.lin(ctx, c.x - edge * 0.25, c.y - edge * 0.42, c.x + edge * 0.25, c.y + edge * 0.42, TABLE[shape]);
    ctx.fill();
    L.forEach(function (l, i) {
      const j = (i + 1) % n, lit = -(l.dy * 0.5 - l.dx * 0.866), tone = lit >= 0 ? 0.3 + 0.7 * lit : -0.3 + 0.7 * lit;
      ctx.fillStyle = SHADES[shape][Math.round((tone + 1) * 8)];
      path([P[i], P[j], In[j], In[i]]);
      ctx.fill();
    });
    path(In);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = clamp(edge * 0.022, 0.6, 1.8);
    ctx.stroke();
    path(P);
    ctx.strokeStyle = '#a8752a'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = '#ffe08c'; ctx.lineWidth = 1.3; ctx.stroke();
  }

  // 金のくい
  function drawStud(ctx, x, y, r) {
    art.disc(ctx, x, y, r + 1, '#5a3700');
    art.disc(ctx, x, y, r, art.rad(ctx, x - r * 0.35, y - r * 0.4, 0, r * 1.5, ['#fff8d8', '#ffd45e', '#c98512']));
  }

  // ---- 神殿の石 ----

  // 明るさ・向きをそろえた、うす紫の石。lit: 光の当たる所、mid: ふつう、dim: かげ、deep: いちばん暗い所
  const ROCK = { lit: '#c3b3e6', mid: '#8b7abb', dim: '#584781', deep: '#2c1f54' };
  const GOLD = ['#fff0b0', '#eebb4e', '#a86f1c'];

  // 横の石の帯（明るい上のはし・金の線・下のかげ）。y から下へ h
  function moulding(c, x, y, w, h) {
    c.fillStyle = art.lin(c, 0, y, 0, y + h, [[0, ROCK.lit], [0.16, ROCK.mid], [1, ROCK.dim]]);
    c.fillRect(x, y, w, h);
    c.fillStyle = art.lin(c, 0, y + h * 0.52, 0, y + h * 0.86, GOLD);
    c.fillRect(x, y + h * 0.52, w, h * 0.34);
  }

  // 柱（まんなかが x、上のはし y0・下のはし y1、胴のはば W）。shade: 0（手前）〜 1（奥。うしろの光にとけこむ色 haze）
  function pillar(c, x, y0, y1, W, shade, haze) {
    const tint = function (h) { return shade ? mix(h, haze, shade) : h; };
    const cap = W * 0.62, base = W * 0.5, r = W * 0.5;
    c.save();
    c.fillStyle = art.lin(c, x - r, 0, x + r, 0, [[0, tint('#6a5899')], [0.26, tint(ROCK.lit)], [0.55, tint(ROCK.mid)], [1, tint('#382967')]]);
    c.fillRect(x - r, y0 + cap * 0.6, W, y1 - y0 - cap * 0.6 - base * 0.6);
    // たてのみぞ。まるみに合わせて、はしほど細い
    [-0.78, -0.42, 0.02, 0.45, 0.8].forEach(function (k) {
      const gw = W * 0.085 * Math.sqrt(1 - k * k * 0.8), gx = x + k * r;
      c.fillStyle = 'rgba(40, 24, 86, ' + (0.42 * (1 - shade * 0.6)).toFixed(3) + ')';
      c.fillRect(gx - gw / 2, y0 + cap * 1.35, gw, y1 - y0 - cap * 1.35 - base * 1.5);
      c.fillStyle = 'rgba(235, 222, 255, ' + (0.28 * (1 - shade * 0.6)).toFixed(3) + ')';
      c.fillRect(gx + gw / 2, y0 + cap * 1.35, gw * 0.4, y1 - y0 - cap * 1.35 - base * 1.5);
    });
    const block = function (y, h, half, bulge) { // まるみのある石の段
      c.fillStyle = art.lin(c, x - half, 0, x + half, 0, [[0, tint('#7a68aa')], [0.28, tint('#d6c9f2')], [0.6, tint(ROCK.mid)], [1, tint('#3d2d6c')]]);
      c.beginPath();
      c.moveTo(x - half, y); c.lineTo(x + half, y);
      c.quadraticCurveTo(x + half + bulge, y + h / 2, x + half, y + h);
      c.lineTo(x - half, y + h);
      c.quadraticCurveTo(x - half - bulge, y + h / 2, x - half, y);
      c.fill();
      c.fillStyle = 'rgba(30, 16, 66, 0.35)';
      c.fillRect(x - half, y + h * 0.82, half * 2, h * 0.18);
    };
    const ring = function (y, h, half) {
      c.fillStyle = art.lin(c, x - half, 0, x + half, 0, [[0, tint('#b9812a')], [0.3, tint('#fff3bd')], [0.6, tint('#eebb4e')], [1, tint('#7d4f14')]]);
      c.fillRect(x - half, y, half * 2, h);
    };
    // 柱の頭: 上へひろがる
    c.fillStyle = art.lin(c, x - W * 0.7, 0, x + W * 0.7, 0, [[0, tint('#7a68aa')], [0.28, tint('#d6c9f2')], [0.6, tint(ROCK.mid)], [1, tint('#3d2d6c')]]);
    c.beginPath();
    c.moveTo(x - W * 0.68, y0 + cap * 0.42); c.lineTo(x + W * 0.68, y0 + cap * 0.42);
    c.quadraticCurveTo(x + W * 0.54, y0 + cap * 0.72, x + r, y0 + cap * 1.16);
    c.lineTo(x - r, y0 + cap * 1.16);
    c.quadraticCurveTo(x - W * 0.54, y0 + cap * 0.72, x - W * 0.68, y0 + cap * 0.42);
    c.fill();
    block(y0, cap * 0.44, W * 0.7, 0);
    ring(y0 + cap * 1.12, W * 0.1, W * 0.53);
    // 柱の台
    ring(y1 - base * 1.5, W * 0.1, W * 0.53);
    block(y1 - base * 1.32, base * 0.62, W * 0.58, W * 0.05);
    block(y1 - base * 0.72, base * 0.72, W * 0.7, 0);
    c.restore();
  }

  // たいまつの金の皿（火の下のはしが原点。火の大きさは s）
  function torchBowl(c, s) {
    c.fillStyle = art.lin(c, -s * 0.6, 0, s * 0.6, 0, [[0, '#b9812a'], [0.3, '#fff0b0'], [0.62, '#e6ae40'], [1, '#7d4f14']]);
    c.beginPath(); c.moveTo(-s * 0.14, s * 0.4); c.lineTo(s * 0.14, s * 0.4); c.lineTo(s * 0.07, s * 1.3); c.lineTo(-s * 0.07, s * 1.3); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-s * 0.66, -s * 0.02); c.quadraticCurveTo(-s * 0.5, s * 0.55, 0, s * 0.55); c.quadraticCurveTo(s * 0.5, s * 0.55, s * 0.66, -s * 0.02); c.closePath(); c.fill();
    art.oval(c, 0, -s * 0.02, s * 0.66, s * 0.15, '#7a4b12');
    art.oval(c, 0, 0, s * 0.54, s * 0.1, '#ff9d3c');
  }

  // 火のまわりの、広い明かり（描きためる絵に入れる）
  function torchGlow(c, x, y, s) {
    const g = s * 3.8;
    art.disc(c, x, y - s * 0.6, g, art.rad(c, x, y - s * 0.6, 0, g, [[0, 'rgba(255, 200, 110, 0.5)'], [0.35, 'rgba(255, 160, 70, 0.2)'], [0.7, 'rgba(255, 150, 60, 0.05)'], [1, 'rgba(255, 140, 50, 0)']]));
  }

  // たいまつの火（毎コマ）。火のそばだけ、明るさがゆらぐ
  function torchFire(ctx, x, y, s, now, seed) {
    const g = s * (1.7 + 0.14 * Math.sin(now * 8.3 + seed));
    art.disc(ctx, x, y - s * 0.55, g, art.rad(ctx, x, y - s * 0.55, 0, g, ['rgba(255, 214, 120, 0.42)', 'rgba(255, 170, 80, 0.13)', 'rgba(255, 150, 60, 0)']));
    ctx.save();
    ctx.translate(x, y);
    Euclid.shadowArt.drawFlame(ctx, s, now + seed); // 火の絵は「夕日のトーテム」と同じ
    ctx.restore();
  }

  // つる草。上のはし（x, y）から len だけ たれる
  function vine(c, q, x, y, len, s) {
    const bend = (q() - 0.5) * s * 2.4, at = function (t) { return [x + bend * Math.sin(t * 2.6), y + len * t]; };
    c.strokeStyle = '#1f6a4a';
    c.lineWidth = Math.max(1, s * 0.16);
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y);
    for (let i = 1; i <= 8; i++) { const p = at(i / 8); c.lineTo(p[0], p[1]); }
    c.stroke();
    const n = clamp(Math.round(len / (s * 0.62)), 2, 24);
    for (let i = 0; i < n; i++) {
      const p = at((i + 0.7) / n), d = i % 2 ? 1 : -1, z = s * (0.62 - 0.26 * i / n) * (0.85 + q() * 0.3);
      c.save();
      c.translate(p[0], p[1]);
      c.rotate(d * (0.75 + q() * 0.4));
      c.fillStyle = ['#2f9a5c', '#238250', '#4fb56a'][Math.floor(q() * 3)];
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(z * 0.62, z * 0.4, 0, z * 1.25); c.quadraticCurveTo(-z * 0.62, z * 0.4, 0, 0); c.fill();
      c.restore();
    }
  }

  // 石の守り神（足もとのまんなかが原点、高さは約 s）。mouth: 口を開けているか
  function guardian(c, s, mouth) {
    const line = '#2f2259', lit = '#c9bbea', mid = '#9483c0', dim = '#6a588f', deep = '#4b3b76';
    const shape = function (fill) { c.fillStyle = fill; c.fill(); c.strokeStyle = line; c.lineWidth = Math.max(1, s * 0.018); c.stroke(); };
    const ball = function (x, y, rx, ry, a, b) { c.beginPath(); c.ellipse(x * s, y * s, rx * s, ry * s, 0, 0, TAU); shape(art.lin(c, (x - rx) * s, (y - ry) * s, (x + rx * 0.7) * s, (y + ry) * s, [a, b])); };
    const curl = function (x, y, r, dir) { // うずまき
      ball(x, y, r, r, mid, dim);
      c.beginPath();
      for (let i = 0; i <= 14; i++) { const t = i / 14, a = dir * (0.6 + t * 5.4), z = r * s * (0.74 - 0.62 * t); c.lineTo(x * s + Math.cos(a) * z, y * s + Math.sin(a) * z); }
      c.strokeStyle = 'rgba(47, 34, 89, 0.75)'; c.lineWidth = Math.max(0.8, s * 0.016); c.stroke();
    };
    c.save();
    c.lineJoin = c.lineCap = 'round';
    art.oval(c, 0, 0, s * 0.46, s * 0.07, 'rgba(16, 8, 40, 0.42)');
    curl(-0.33, -0.36, 0.1, 1); curl(-0.37, -0.52, 0.085, 1); // しっぽ
    ball(0.02, -0.24, 0.31, 0.25, mid, deep); // からだ
    ball(-0.24, -0.1, 0.13, 0.12, mid, dim); ball(0.26, -0.1, 0.13, 0.12, dim, deep); // うしろ足
    [[-0.13, lit, mid], [0.13, mid, dim]].forEach(function (f) { // 前足
      c.beginPath(); c.roundRect((f[0] - 0.075) * s, -0.36 * s, 0.15 * s, 0.34 * s, 0.07 * s); shape(art.lin(c, (f[0] - 0.08) * s, 0, (f[0] + 0.08) * s, 0, [f[1], f[2]]));
      ball(f[0], -0.045, 0.105, 0.06, f[1], f[2]);
    });
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.86 + i / 8 * 1.28); curl(Math.cos(a) * 0.29, -0.62 + Math.sin(a) * 0.27, 0.088, Math.cos(a) < 0 ? 1 : -1); } // たてがみ
    ball(0, -0.6, 0.27, 0.235, lit, dim); // 顔
    [-1, 1].forEach(function (d) { // 目とまゆ
      ball(d * 0.12, -0.652, 0.06, 0.066, '#fff6cf', '#f0c264');
      art.disc(c, d * 0.112 * s, -0.648 * s, s * 0.034, line);
      art.disc(c, d * 0.112 * s - s * 0.012, -0.662 * s, s * 0.011, '#ffffff');
      c.beginPath(); c.moveTo(d * 0.055 * s, -0.752 * s); c.quadraticCurveTo(d * 0.13 * s, -0.8 * s, d * 0.205 * s, -0.728 * s); c.strokeStyle = deep; c.lineWidth = s * 0.034; c.stroke();
    });
    c.beginPath(); c.moveTo(-0.062 * s, -0.585 * s); c.quadraticCurveTo(0, -0.64 * s, 0.062 * s, -0.585 * s); c.quadraticCurveTo(0.05 * s, -0.53 * s, 0, -0.53 * s); c.quadraticCurveTo(-0.05 * s, -0.53 * s, -0.062 * s, -0.585 * s); shape(dim); // はな
    c.beginPath();
    if (mouth) { c.moveTo(-0.14 * s, -0.515 * s); c.quadraticCurveTo(0, -0.475 * s, 0.14 * s, -0.515 * s); c.quadraticCurveTo(0.1 * s, -0.4 * s, 0, -0.4 * s); c.quadraticCurveTo(-0.1 * s, -0.4 * s, -0.14 * s, -0.515 * s); shape('#4a2a5e'); }
    else { c.moveTo(-0.15 * s, -0.515 * s); c.quadraticCurveTo(-0.075 * s, -0.435 * s, 0, -0.488 * s); c.quadraticCurveTo(0.075 * s, -0.435 * s, 0.15 * s, -0.515 * s); c.strokeStyle = line; c.lineWidth = s * 0.022; c.stroke(); }
    [-1, 1].forEach(function (d) { c.beginPath(); const y = mouth ? -0.496 : -0.472; c.moveTo(d * 0.1 * s, y * s); c.lineTo(d * 0.08 * s, (y + 0.04) * s); c.lineTo(d * 0.058 * s, (y + 0.004) * s); c.closePath(); c.fillStyle = '#fff8e4'; c.fill(); }); // きば
    c.restore();
  }

  // すみの葉と花（すみが原点。左上へ広がる）。宵の色にしずめる
  function bush(c, s) {
    [[-2.75, 0.92, '#14523f', 0.1], [-2.35, 1.1, '#1d6b4c', 0.06], [-1.95, 1.16, '#14523f', 0], [-1.62, 1.02, '#1d6b4c', 0], [-2.55, 0.86, '#2f8c5c', 0.16], [-2.1, 0.92, '#2f8c5c', 0.05]].forEach(function (f) {
      art.frond(c, s * 0.08, s * 0.08, f[0], s * f[1], s * 0.15, f[3], f[2], 'rgba(170, 235, 180, 0.35)', 13);
    });
    [[-0.5, -0.34, 0.19, '#ff8fae', '#c92b62'], [-0.2, -0.62, 0.14, '#ffc878', '#de7030']].forEach(function (f, i) {
      c.save(); c.translate(f[0] * s, f[1] * s); art.hibiscus(c, f[2] * s, i ? 0.5 : -0.3, f[3], f[4]); c.restore();
    });
  }

  // ---- 広間（遊ぶ画面） ----

  // V: { w, h, top（かべの下のはし = 床の上のはし）, step（床の下のはし = 石段の上のはし）, foot（下の段の上のはし） }
  function pillarWidth(V) { return Math.max(4, Math.min(clamp(V.w * 0.055, 14, 64), (V.step - V.top) * 0.28)); } // 床がせまい画面では、細くする
  // 両わきの柱と、たいまつの場所（d: -1 左、1 右）
  function sidePillar(V, d) {
    const W = pillarWidth(V), x = d < 0 ? V.left + W * 0.62 : V.w - V.right - W * 0.62, high = Math.max(1, V.step - V.top);
    const s = Math.min(W * 0.5, high * 0.16);
    return { x: x, W: W, fire: { x: x, y: V.top + Math.max(W * 1.0 + s * 1.6, high * 0.3), s: s } };
  }

  // 柱1本（たて長の1まい。x, y は写す場所の左上）。もようが床いちめんに広がったときは、宝石の上へもう1度かさねる
  function pillarSheet(V, d, dpr) {
    const p = sidePillar(V, d), span = Math.ceil(p.W * 1.9), g = p.fire.s;
    const x = d < 0 ? V.left : Math.floor(V.w - V.right) - span + 1, y = Math.floor(V.top);
    const img = art.sheet(span, Math.max(1, V.step - y), dpr, function (c) {
      c.translate(-x, -y);
      pillar(c, p.x, V.top - 2, V.step, p.W, 0);
      c.globalCompositeOperation = 'source-atop'; // 火の明かりは、柱の上だけ（床の明かりは hall がぬる）
      art.disc(c, p.fire.x, p.fire.y - g * 0.6, g * 4, art.rad(c, p.fire.x, p.fire.y - g * 0.6, 0, g * 4, ['rgba(255, 196, 110, 0.7)', 'rgba(255, 160, 80, 0.3)', 'rgba(255, 150, 60, 0)']));
      c.globalCompositeOperation = 'source-over';
      c.translate(p.fire.x, p.fire.y);
      torchBowl(c, g);
      c.translate(-p.fire.x, -p.fire.y);
      vine(c, art.rng(d < 0 ? 21 : 34), p.x - d * p.W * 0.36, V.top, Math.min((V.step - V.top) * 0.34, p.W * 2.6), Math.max(3, p.W * 0.2));
    });
    return { img: img, x: x, y: y };
  }

  function hall(c, V, dpr) {
    const w = V.w, h = V.h, high = Math.max(1, V.step - V.top), cx = (V.left + w - V.right) / 2, cy = V.top + high / 2;
    // 床とかべの地の色。ぼかしだけなので、あらい絵（半分の細かさ）に描いて、ひきのばす
    const q = art.rng(8);
    art.stamp(c, art.sheet(w, h, 0.5, function (c) {
      // 床: みがいた石。無地
      c.fillStyle = art.lin(c, 0, V.top, 0, V.step, ['#2a1b57', '#38286a', '#473480']);
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) { // ごくうすい、石のむら
        const x = q() * w, y = V.top + q() * high, r = high * (0.25 + q() * 0.4);
        c.save(); c.translate(x, y); c.rotate(-0.5 + q() * 0.5); c.scale(2.1, 0.7);
        art.disc(c, 0, 0, r, art.rad(c, 0, 0, 0, r, [i % 2 ? 'rgba(178, 150, 240, 0.075)' : 'rgba(18, 8, 52, 0.12)', 'rgba(120, 90, 200, 0)']));
        c.restore();
      }
      const R = Math.max(w, high) * 0.56;
      c.fillStyle = art.rad(c, cx, cy, 0, R, ['rgba(255, 196, 122, 0.27)', 'rgba(255, 170, 110, 0.12)', 'rgba(255, 160, 110, 0)']);
      c.fillRect(0, V.top, w, high);
      [-1, 1].forEach(function (d) { // たいまつの明かりが、床にうつる
        const f = sidePillar(V, d).fire, r = Math.min(w * 0.3, high * 0.75);
        c.fillStyle = art.rad(c, f.x, f.y, 0, r, ['rgba(255, 164, 84, 0.42)', 'rgba(255, 140, 80, 0.14)', 'rgba(255, 140, 80, 0)']);
        c.fillRect(0, V.top, w, high);
      });
      c.fillStyle = art.lin(c, 0, V.top, 0, V.top + Math.min(46, high * 0.3), ['rgba(14, 6, 42, 0.62)', 'rgba(14, 6, 42, 0)']); // かべの落とすかげ
      c.fillRect(0, V.top, w, Math.min(46, high * 0.3));

      // 上のかべ
      c.fillStyle = art.lin(c, 0, 0, 0, V.top, ['#33255f', '#4d3c80', '#5e4c93']);
      c.fillRect(0, 0, w, V.top);
      for (let i = 0; i < 16; i++) {
        const x = q() * w, y = q() * V.top, r = 30 + q() * 60;
        c.save(); c.translate(x, y); c.scale(1.8, 0.5);
        art.disc(c, 0, 0, r, art.rad(c, 0, 0, 0, r, [i % 2 ? 'rgba(210, 190, 255, 0.09)' : 'rgba(20, 8, 56, 0.16)', 'rgba(120, 90, 200, 0)']));
        c.restore();
      }
      c.fillStyle = art.rad(c, cx, V.top * 0.7, 0, w * 0.42, ['rgba(255, 200, 130, 0.2)', 'rgba(255, 190, 120, 0)']);
      c.fillRect(0, 0, w, V.top);
    }), 0, 0, 0.5);
    const m = 8;
    moulding(c, 0, V.top - m, w, m);
    // かべの上から たれる つる草（文字のある まんなかには出さない）
    const side = Math.max(0, (w - 520) / 2);
    if (side > 60) for (let i = 0; i < 7; i++) [-1, 1].forEach(function (d) {
      const x = cx + d * (w / 2 - side * (0.1 + 0.13 * i) - q() * 14);
      vine(c, q, x, -4, V.top * (0.3 + q() * 0.42) * (1 - i * 0.07), 9);
    });

    // 石段: 上の段に宝石箱、下の段にボタン
    const lip = clamp(h * 0.017, 8, 13);
    const stair = function (y, y2, a, b) {
      c.fillStyle = art.lin(c, 0, y, 0, y2, [a, b]);
      c.fillRect(0, y, w, y2 - y);
      c.fillStyle = art.lin(c, 0, y, 0, y + Math.min(lip * 3.4, y2 - y), ['rgba(14, 6, 42, 0.5)', 'rgba(14, 6, 42, 0)']);
      c.fillRect(0, y, w, Math.min(lip * 3.4, y2 - y));
      moulding(c, 0, y, w, lip);
    };
    stair(V.step, V.foot, '#5a4888', '#493876');
    stair(V.foot, h, '#4a3978', '#2c1e55');
    c.fillStyle = art.rad(c, cx, V.foot, 0, w * 0.45, ['rgba(255, 196, 122, 0.22)', 'rgba(255, 180, 110, 0)']);
    c.fillRect(0, V.step + lip, w, h - V.step - lip);
    // すみの葉と、石の守り神。まんなかの宝石箱とボタンに かからない大きさで置く（両わきに物を置く画面では、場所がないので出さない）
    const room = w / 2 - V.half - 8, tall = h - V.step;
    const g = Math.min(tall * 0.62, room * 0.66, 190);
    if (!V.left) [-1, 1].forEach(function (d) {
      const x = d < 0 ? 0 : w;
      if (g > 56) { c.save(); c.translate(x - d * Math.max(g * 0.62, Math.min(room * 0.5, g * 1.15)), h - Math.max(6, (h - V.foot) * 0.14)); c.scale(-d, 1); guardian(c, g, d < 0); c.restore(); }
      const b = Math.min(tall * 0.5, w * 0.2, 130);
      if (b > 20) { c.save(); c.translate(x, h + b * 0.1); c.scale(d, 1); bush(c, b * (room > 150 ? 1 : 0.62)); c.restore(); }
    });
    if (V.left) [[0, V.left], [w - V.right, V.right]].forEach(function (s, i) { // 柱の外がわの かべ（宝石箱・ボタン・もようの枠を置く）
      c.fillStyle = art.lin(c, s[0], 0, s[0] + s[1], 0, i ? ['#43336f', '#574585'] : ['#574585', '#43336f']);
      c.fillRect(s[0], V.top, s[1], h - V.top);
      c.fillStyle = art.lin(c, 0, V.top, 0, V.top + 30, ['rgba(14, 6, 42, 0.5)', 'rgba(14, 6, 42, 0)']);
      c.fillRect(s[0], V.top, s[1], 30);
      c.fillStyle = '#2a1b52';
      c.fillRect(i ? s[0] : s[0] + s[1] - 3, V.top, 3, h - V.top);
    });
    [-1, 1].forEach(function (d) { // 両わきの柱
      const p = pillarSheet(V, d, dpr);
      art.oval(c, sidePillar(V, d).x, V.step, sidePillar(V, d).W * 0.95, sidePillar(V, d).W * 0.1, 'rgba(12, 6, 34, 0.45)');
      art.stamp(c, p.img, p.x, p.y, dpr);
    });
  }

  // ---- 題名の広間 ----

  // 奥へつづく柱の間。gy: まんなかの光の高さ（宝石の絵のまんなか）
  const DEPTH = [1, 0.64, 0.45, 0.34];
  function titlePlan(w, h, gy) {
    const u = Math.min(w, h), W = u * 0.13, half = w / 2 - W * 0.45, end = h * 0.93;
    return DEPTH.map(function (s) { return { s: s, W: W * s * (w < h ? 1.15 : 1), dx: half * s, y0: gy - (gy + u * 0.03) * s, y1: gy + (end - gy) * s }; });
  }
  function titleTorch(p, cx, d) {
    const s = p.W * 0.52;
    return { x: cx + d * p.dx, y: lerp(p.y0, p.y1, 0.52), s: s };
  }

  function titleHall(c, w, h, gy) {
    const cx = w / 2, P = titlePlan(w, h, gy), far = P[P.length - 1], HAZE = '#c98fae', q = art.rng(5);
    const out = { dx: w, y0: gy + (far.y0 - gy) * (w / far.dx), y1: gy + (far.y1 - gy) * (w / far.dx) }; // 画面の外まで のばした角
    const quad = function (a, b, d, e, fill) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fillStyle = fill; c.fill(); };
    c.fillStyle = '#1c1145';
    c.fillRect(0, 0, w, h);
    // 天じょう・両がわのかべ・床
    quad([cx - out.dx, out.y0], [cx + out.dx, out.y0], [cx + far.dx, far.y0], [cx - far.dx, far.y0], art.lin(c, 0, 0, 0, far.y0, ['#20144c', '#3a2769', '#7b4f8c']));
    [-1, 1].forEach(function (d) { quad([cx + d * out.dx, out.y0], [cx + d * far.dx, far.y0], [cx + d * far.dx, far.y1], [cx + d * out.dx, out.y1], art.lin(c, cx + d * w / 2, 0, cx + d * far.dx, 0, ['#261a55', '#4b3478', '#a06a97'])); });
    quad([cx - out.dx, out.y1], [cx + out.dx, out.y1], [cx + far.dx, far.y1], [cx - far.dx, far.y1], art.lin(c, 0, far.y1, 0, h, ['#b98099', '#5f437f', '#33245f']));
    // 奥のかべと、金色の光
    c.fillStyle = art.lin(c, 0, far.y0, 0, far.y1, ['#a8709b', '#f3c48e', '#ffdf9f']);
    c.fillRect(cx - far.dx, far.y0, far.dx * 2, far.y1 - far.y0);
    const G = Math.max(far.dx * 2.1, (far.y1 - far.y0) * 1.0);
    // 床にうつる光
    c.save();
    c.beginPath(); c.moveTo(cx - far.dx, far.y1); c.lineTo(cx + far.dx, far.y1); c.lineTo(cx + out.dx, out.y1); c.lineTo(cx - out.dx, out.y1); c.closePath(); c.clip();
    c.translate(cx, far.y1); c.scale(1, 1.25);
    const L = Math.max(1, (h - far.y1) * 0.8);
    c.fillStyle = art.rad(c, 0, 0, 0, L, ['rgba(255, 226, 160, 0.85)', 'rgba(255, 190, 130, 0.28)', 'rgba(255, 180, 130, 0)']);
    c.fillRect(-L, 0, L * 2, L);
    c.restore();
    // 柱を、奥から手前へ。手前ほど、はっきり
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i], shade = [0, 0.26, 0.5, 0.66][i];
      // 天じょうを横ぎる はり
      const bh = p.W * 0.5;
      if (p.y0 + bh > 0) {
        c.fillStyle = art.lin(c, 0, p.y0 - bh, 0, p.y0, [mix('#6a5898', HAZE, shade), mix('#3a2a69', HAZE, shade)]);
        c.fillRect(cx - p.dx - p.W, p.y0 - bh, (p.dx + p.W) * 2, bh);
        c.fillStyle = mix('#e0aa45', HAZE, shade);
        c.fillRect(cx - p.dx - p.W, p.y0 - bh * 0.24, (p.dx + p.W) * 2, Math.max(1, bh * 0.12));
      }
      [-1, 1].forEach(function (d) {
        const x = cx + d * p.dx;
        for (let k = 0; k < 8; k++) { // 床にうつる柱（ふちは、ぼかす）
          const z = p.W * (0.62 - k * 0.055);
          c.fillStyle = art.lin(c, 0, p.y1, 0, p.y1 + p.W * 2.4, ['rgba(166, 142, 218, 0.055)', 'rgba(166, 142, 218, 0)']);
          c.fillRect(x - z, p.y1, z * 2, p.W * 2.4);
        }
        pillar(c, x, p.y0, p.y1, p.W, shade, HAZE);
        if (i < 2) { const t = titleTorch(p, cx, d); torchGlow(c, t.x, t.y, t.s); c.save(); c.translate(t.x, t.y); torchBowl(c, t.s); c.restore(); }
      });
      if (i === 2) art.disc(c, cx, gy, G, art.rad(c, cx, gy, 0, G, ['rgba(255, 240, 196, 0.85)', 'rgba(255, 206, 140, 0.34)', 'rgba(255, 180, 130, 0)']));
    }
    // 題名のうしろを、おちついた色に
    c.fillStyle = art.lin(c, 0, 0, 0, h * 0.5, ['rgba(26, 14, 66, 0.72)', 'rgba(26, 14, 66, 0.5)', 'rgba(26, 14, 66, 0)']);
    c.fillRect(0, 0, w, h * 0.5);
    // 手前のつる草・葉・花・守り神
    const u = Math.min(w, h);
    [-1, 1].forEach(function (d) {
      for (let i = 0; i < 4; i++) vine(c, q, cx + d * (w / 2 - u * (0.05 + 0.085 * i)), -4, u * (0.34 - 0.06 * i) * (0.8 + q() * 0.4), u * 0.022);
      c.save(); c.translate(d < 0 ? 0 : w, 0); c.scale(-d, 1);
      const m = u * 0.24, leaf = art.sheet(m * 1.6, m * 1.5, 2, function (f) { art.cornerFronds(f, m, 0); f.globalCompositeOperation = 'source-atop'; f.fillStyle = 'rgba(30, 16, 74, 0.45)'; f.fillRect(0, 0, m * 1.6, m * 1.5); });
      c.drawImage(leaf, 0, 0, m * 1.6, m * 1.5);
      c.restore();
      const g = Math.min(u * 0.26, w * 0.17);
      c.save(); c.translate(cx + d * (w / 2 - Math.max(g * 0.9, w * 0.13)), h - u * 0.035); c.scale(-d, 1); guardian(c, g, d < 0); c.restore();
      c.save(); c.translate(d < 0 ? 0 : w, h + u * 0.02); c.scale(d, 1); bush(c, u * 0.2); c.restore();
    });
  }

  // ---- 宝石箱（盆） ----

  // slots: { x, y, size } の列。箱と、宝石を置く ビロードのくぼみ、形の名前の札
  function jewelBox(c, slots, names) {
    const a = slots[0], b = slots[slots.length - 1], pad = Math.min(11, a.size * 0.12), s = a.size;
    const x0 = a.x - s / 2 - pad, x1 = b.x + s / 2 + pad, down = b.y - a.y; // down: 縦にも並べるとき、はじめと終わりの段の差
    art.wood(c, (x0 + x1) / 2, a.y + down / 2, x1 - x0, s + 8 + down + (down ? 6 : 0), { dark: true, line: '#6d3f18', lineWidth: 3 });
    slots.forEach(function (t, i) {
      const x = t.x - s / 2, y = t.y - s / 2 + 1, hh = s * 0.73, r = Math.min(12, s * 0.12);
      c.beginPath(); c.roundRect(x, y, s, hh, r);
      c.fillStyle = art.rad(c, t.x, t.y - s * 0.14, 0, s * 0.62, ['#4a3488', '#2b1b5c', '#1b1040']);
      c.fill();
      c.save(); c.clip(); // くぼみの上のはしの、かげ
      c.fillStyle = art.lin(c, 0, y, 0, y + s * 0.16, ['rgba(8, 2, 26, 0.65)', 'rgba(8, 2, 26, 0)']);
      c.fillRect(x, y, s, s * 0.16);
      c.restore();
      c.strokeStyle = '#7d4f14'; c.lineWidth = 3.4; c.stroke();
      c.strokeStyle = '#f0c25a'; c.lineWidth = 1.8; c.stroke();
      const fs = Math.round(clamp(s * 0.155, 11, 17));
      c.beginPath(); c.roundRect(x + 1, t.y + s * 0.29, s - 2, s * 0.21, Math.min(6, s * 0.07));
      c.fillStyle = art.lin(c, 0, t.y + s * 0.29, 0, t.y + s * 0.5, ['#fff6dd', '#f3dca6']);
      c.fill();
      c.fillStyle = '#5a3d1c';
      c.font = '800 ' + fs + 'px ' + FONT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(names[i], t.x, t.y + s * 0.4, s * 0.94);
    });
  }

  // ---- 説明・しるし・ボタン ----

  // 上の説明の文。tone: undefined / 'good'（うまった・できた）/ 'no'（この ままでは できない）
  function hint(ctx, w, text, tone) {
    if (!text) return;
    const b = hintBox(ctx, w, text), fs = b.fs;
    text = Euclid.lang.say(text);
    ctx.save();
    ctx.font = '800 ' + fs + 'px ' + FONT;
    art.wood(ctx, b.x, 57, b.w, Math.max(26, fs * 1.62), { lineWidth: 3, line: tone === 'good' ? '#3f9a5c' : tone === 'no' ? '#cf7a2a' : undefined });
    ctx.fillStyle = tone === 'good' ? '#1c7040' : tone === 'no' ? '#a34c0c' : '#5a3d1c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, b.x, 57 + fs * 0.05);
    ctx.restore();
  }
  // 説明の札の、まんなかの x・はば・字の大きさ
  function hintBox(ctx, w, text) {
    text = Euclid.lang.say(text);
    let fs = clamp(w * 0.034, 15, 21);
    ctx.save();
    ctx.font = '800 ' + fs + 'px ' + FONT;
    let tw = ctx.measureText(text).width;
    const room = w - 20 - fs * 1.4;
    if (tw > room) { // 長い文は、おさまる大きさにする
      fs = Math.max(1, fs * room / tw);
      ctx.font = '800 ' + fs + 'px ' + FONT;
      tw = ctx.measureText(text).width;
    }
    ctx.restore();
    return { x: w / 2, w: tw + fs * 1.5, fs: fs };
  }

  function star(ctx, r, line) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const k = i % 2 ? r * 0.45 : r, a = -Math.PI / 2 + (i * TAU) / 10; ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = art.lin(ctx, 0, -r, 0, r, ['#ffe27a', '#ffb81c']);
    ctx.fill();
    ctx.strokeStyle = '#b07800';
    ctx.lineWidth = line;
    ctx.stroke();
  }

  function dark(ctx, x, y, w, h) { ctx.fillStyle = 'rgba(22, 10, 56, 0.55)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill(); }

  // 面1の上の列: 問題ごとのしるし。list: null（まだ）/ false（うめた）/ true（かさなり・もどす・こたえなしでうめた。星）
  function marks(ctx, w, list, at) {
    const n = list.length, gap = 30, x0 = w / 2 - ((n - 1) * gap) / 2;
    dark(ctx, x0 - 19, 8, (n - 1) * gap + 38, 29);
    list.forEach(function (m, i) {
      const x = x0 + i * gap, y = 22.5;
      if (m === true) { ctx.save(); ctx.translate(x, y); star(ctx, 12, 1.5); ctx.restore(); return; }
      art.disc(ctx, x, y, m === false ? 7.5 : i === at ? 7 : 5.5, m === false ? '#ff9a3d' : i === at ? '#ffffff' : 'rgba(255, 255, 255, 0.4)');
      if (m === false) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke(); }
    });
  }

  // 右上の小さい丸: いま何面か（face は 0 から）
  function faceDots(ctx, w, face, faces) {
    dark(ctx, w - 31 - (faces - 1) * 18, 12.5, 22 + (faces - 1) * 18, 20);
    for (let i = 0; i < faces; i++) art.disc(ctx, w - 20 - (faces - 1 - i) * 18, 22.5, 5, i === face ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.32)');
  }

  // 面2の上の文字（見つけた数）
  function count(ctx, w, text) {
    text = Euclid.lang.say(text);
    const fs = Math.round(clamp(w * 0.034, 15, 20));
    ctx.font = '800 ' + fs + 'px ' + FONT;
    const tw = ctx.measureText(text).width;
    dark(ctx, w / 2 - tw / 2 - 18, 7, tw + 36, 30);
    ctx.fillStyle = TEXT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, 23);
  }

  // 面2の枠: かべにほった丸いくぼみ（まんなかが原点）。on: 見つけたか
  function niche(ctx, size, on) {
    const r = size / 2;
    art.disc(ctx, 0, 0, r, on ? art.lin(ctx, -r, -r, r, r, GOLD) : art.lin(ctx, 0, -r, 0, r, ['#36275f', '#8a78b8']));
    art.disc(ctx, 0, 0, r * 0.89, on ? art.rad(ctx, 0, -r * 0.2, 0, r, ['#46308a', '#1c1044']) : art.lin(ctx, 0, -r, 0, r, ['#2a1b52', '#4a3a78']));
  }
  // いま見つけた（または、もう見つけてあった）並べ方の枠を、ふちどる
  function nicheRing(ctx, size) {
    ctx.strokeStyle = '#ff9a2b';
    ctx.lineWidth = Math.max(3, size * 0.075);
    ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, TAU); ctx.stroke();
  }

  // 文字の丸いボタン（「もどす」「こたえ」）
  function textButton(ctx, b, text, on) {
    text = Euclid.lang.say(text);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.font = '800 ' + Math.round(b.r * 0.42) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (on) {
      const y = art.button(ctx, b.r * 1.02, { edge: '#5a3212', rim: '#fff3d0', face: ['#c98a4e', '#a5682f', '#84501f'], flat: true });
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#5a3212';
      ctx.lineWidth = b.r * 0.1;
      ctx.strokeText(text, 0, y + b.r * 0.02);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, 0, y + b.r * 0.02);
    } else { // いまは押せない
      art.disc(ctx, 0, 0, b.r, 'rgba(22, 10, 56, 0.4)');
      ctx.strokeStyle = 'rgba(200, 184, 236, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(214, 200, 244, 0.42)';
      ctx.fillText(text, 0, 0);
    }
    ctx.restore();
  }

  // 字の入った横長のボタン。b: { x, y, w, h }（x, y はまんなか）、main: 先へ進むほう（オレンジ）か、k: 大きさの比（出てくる動き）
  function wideButton(ctx, b, text, main, k) {
    if (k <= 0) return;
    text = Euclid.lang.say(text);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(k, k);
    art.pill(ctx, -b.w / 2, -b.h / 2, b.w, b.h, main ? undefined : { edge: '#3a2566', face: ['#8f78cc', '#735bb2', '#5f479c'] });
    let fs = b.h * 0.42;
    ctx.font = '800 ' + fs + 'px ' + FONT;
    fs *= Math.min(1, (b.w - b.h * 0.6) / ctx.measureText(text).width);
    ctx.font = '800 ' + fs + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = main ? '#9a4a00' : '#2a1650';
    ctx.lineWidth = fs * 0.22;
    ctx.strokeText(text, 0, fs * 0.05);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 0, fs * 0.05);
    ctx.restore();
  }

  // 攻略した知らせ: 床の上の帯に、大きな「クリア！」と星の合計。b: { x, w: 帯の左はしと はば, y, h: 上はしと高さ, cy: 字と星のまんなか, F: 字の大きさ }、t: 出てからの時間
  function cleared(ctx, b, run, t) {
    const text = Euclid.lang.say('クリア！'), k = clamp(t / 0.25, 0, 1), cx = b.x + b.w / 2;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(22, 10, 56, 0.72)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#ffd45e';
    ctx.fillRect(b.x, b.y, b.w, 3);
    ctx.fillRect(b.x, b.y + b.h - 3, b.w, 3);
    let F = b.F;
    ctx.font = '900 ' + F + 'px ' + FONT;
    F *= Math.min(1, b.w * 0.86 / ctx.measureText(text).width);
    const u = clamp(t / 0.45, 0, 1) - 1, z = 1 + 2.2 * u * u * u + 1.2 * u * u; // 少し行きすぎてから止まる
    ctx.save();
    ctx.translate(cx, b.cy - b.F * 0.24);
    ctx.scale(Math.max(0.01, z), Math.max(0.01, z));
    ctx.font = '900 ' + F + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#6b3a00';
    ctx.lineWidth = F * 0.16;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = art.lin(ctx, 0, -F * 0.5, 0, F * 0.5, ['#fff6c0', '#ffd045', '#f0a010']);
    ctx.fillText(text, 0, 0);
    ctx.restore();
    art.starTotal(ctx, cx, b.cy + b.F * 0.66, run, Math.max(12, b.F * 0.17));
    ctx.restore();
  }

  function playButton(ctx, b, k) {
    if (k <= 0) return;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(k, k);
    art.playButton(ctx, b.r, false);
    ctx.restore();
  }

  // 題名。漢字にはふりがなを付ける（F: 字の大きさ、y: 字のまんなか）
  function title(ctx, x, y, F, chars, now) {
    const small = function (text, px, py, size) {
      ctx.font = '900 ' + Math.round(size) + 'px ' + MINCHO;
      ctx.strokeStyle = '#2c1560';
      ctx.lineWidth = size * 0.28;
      ctx.strokeText(text, px, py);
      ctx.fillStyle = '#fff1d0';
      ctx.fillText(text, px, py);
    };
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    small(Euclid.workName, x, y - F * 1.2, F * 0.3);
    art.titleRows(ctx, [chars], F, 1.05, { kana: 0.88 })[0].forEach(function (c) {
      const px = x + c.x, py = y + Math.sin(now * 1.6 + c.i * 0.5) * F * 0.03;
      ctx.save();
      ctx.translate(px, py);
      art.letter(ctx, c.ch, c.F, { dark: '#34167a', mid: '#8a4fd8' });
      ctx.restore();
      if (c.ruby) small(c.ruby, px, py - F * 0.7, F * 0.25);
    });
    ctx.restore();
  }

  Euclid.tileArt = {
    drawGem: drawGem, drawCut: drawCut, drawGlint: drawGlint, iconPoints: iconPoints, drawStud: drawStud, spark: spark,
    hall: hall, sidePillar: sidePillar, pillarSheet: pillarSheet, torchFire: torchFire, titleHall: titleHall, titlePlan: titlePlan, titleTorch: titleTorch,
    jewelBox: jewelBox, hint: hint, hintBox: hintBox, star: star, marks: marks, faceDots: faceDots, count: count, niche: niche, nicheRing: nicheRing, textButton: textButton, wideButton: wideButton, cleared: cleared, playButton: playButton, title: title,
  };
})(typeof self !== 'undefined' ? self : this);
