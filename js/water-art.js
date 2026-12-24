// 「水かがみの入り江」の絵: カモメ・ひな・巣・魚・うき・がけ・空と雲・ひもの板。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - がけのあいだ（遊ぶ所）には、動かない物を置かない。水面のどこを選ぶかの目印に見えるため（空にあるのは、流れる雲だけ）
//   - ななめの線（光のすじなど）を、空にも水にも描かない。道に見えるため
//   - 面2の岩だなは、どれも同じ絵にする。がけのしまも、岩だなの高さと合わせない
//   - 魚の体のはば（大きさの 0.48 倍）は、つかまえられるはんい（levels.CATCH_R）。ひれや尾を、体のはばの外へ出さない
//   - 水に映る絵は、ここで描いた物を、そのまま上下に返したもの（映りこみだけの絵は、描かない）
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const art = Euclid.scenery;
  const TAU = Math.PI * 2;

  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }

  // ---- 生き物 ----

  // カモメ（右向き。体のまんなかが原点。s は体の長さのめやす）。
  // flap: 羽ばたき（-1 〜 1。null なら羽をたたんで立つ）。young: 若いカモメ（茶色のまだら）
  function gull(ctx, s, flap, young) {
    const C = young
      ? { body: ['#f4ecdd', '#e2d6c0', '#bfae92'], wing: ['#c9bba3', '#a5957b', '#6d604c', '#4d4336'], tail: '#8d7f69', edge: '#5b4f40', beak: '#c98a3a' }
      : { body: ['#ffffff', '#ffffff', '#c6d8e6'], wing: ['#cfdbe4', '#9db2c3', '#56646f', '#333e47'], tail: '#e3ebf1', edge: '#465664', beak: '#ffb02e' };
    const standing = flap === null;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.edge;
    ctx.lineWidth = Math.max(1.1, s * 0.03);
    const wing = function (x, k) { // 広げた羽。つけ根が x、k は大きさ
      const f = flap;
      ctx.beginPath();
      ctx.moveTo(s * (x + 0.36 * k), -s * 0.03);
      ctx.bezierCurveTo(s * (x + 0.36 * k), -s * 0.4 * f * k, s * (x + 0.16 * k), -s * 0.7 * f * k, s * (x - 0.2 * k), -s * 0.84 * f * k);
      ctx.quadraticCurveTo(s * (x - 0.13 * k), -s * 0.62 * f * k, s * (x - 0.12 * k), -s * 0.46 * f * k);
      ctx.quadraticCurveTo(s * (x - 0.15 * k), -s * 0.22 * f * k, s * (x - 0.09 * k), s * 0.04);
      ctx.quadraticCurveTo(s * (x + 0.14 * k), s * 0.1, s * (x + 0.36 * k), -s * 0.03);
      ctx.closePath();
      ctx.fillStyle = art.lin(ctx, s * (x + 0.12 * k), 0, s * (x - 0.2 * k), -s * 0.84 * f * k, [[0, C.wing[0]], [0.58, C.wing[1]], [0.7, C.wing[2]], [1, C.wing[3]]]);
      ctx.fill();
      ctx.stroke();
    };
    if (standing) {
      // 足と、水かき
      ctx.save();
      ctx.strokeStyle = '#f0952b';
      ctx.lineWidth = Math.max(1.5, s * 0.045);
      ctx.beginPath();
      [-0.05, 0.07].forEach(function (x) { ctx.moveTo(s * x, s * 0.16); ctx.lineTo(s * x, s * 0.37); ctx.lineTo(s * (x + 0.07), s * 0.38); });
      ctx.stroke();
      ctx.restore();
    } else wing(-0.1, 0.86); // 向こうがわの羽
    // 尾
    ctx.fillStyle = C.tail;
    ctx.beginPath(); ctx.moveTo(-s * 0.26, -s * 0.09); ctx.lineTo(-s * 0.6, -s * 0.07); ctx.lineTo(-s * 0.57, s * 0.06); ctx.lineTo(-s * 0.26, s * 0.12); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 体と頭（ひとつながり）
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, -s * 0.05);
    ctx.bezierCurveTo(-s * 0.18, -s * 0.18, s * 0.04, -s * 0.19, s * 0.19, -s * 0.18);
    ctx.quadraticCurveTo(s * 0.24, -s * 0.305, s * 0.36, -s * 0.305);
    ctx.bezierCurveTo(s * 0.48, -s * 0.305, s * 0.53, -s * 0.2, s * 0.5, -s * 0.11);
    ctx.bezierCurveTo(s * 0.47, -s * 0.02, s * 0.42, s * 0.03, s * 0.36, s * 0.09);
    ctx.bezierCurveTo(s * 0.22, s * 0.22, -s * 0.04, s * 0.22, -s * 0.18, s * 0.16);
    ctx.quadraticCurveTo(-s * 0.34, s * 0.08, -s * 0.36, -s * 0.05);
    ctx.closePath();
    ctx.fillStyle = art.lin(ctx, 0, -s * 0.3, 0, s * 0.21, C.body);
    ctx.fill();
    ctx.stroke();
    if (young) [[-0.05, 0.12], [0.08, 0.13], [0.2, 0.06], [0.27, -0.03], [0.3, -0.24]].forEach(function (p) { art.oval(ctx, p[0] * s, p[1] * s, s * 0.028, s * 0.017, 'rgba(110, 92, 66, 0.6)'); });
    // くちばし
    ctx.fillStyle = C.beak;
    ctx.beginPath(); ctx.moveTo(s * 0.495, -s * 0.21); ctx.quadraticCurveTo(s * 0.62, -s * 0.2, s * 0.7, -s * 0.1); ctx.quadraticCurveTo(s * 0.6, -s * 0.09, s * 0.5, -s * 0.095); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 目とほほ
    art.oval(ctx, s * 0.43, -s * 0.105, s * 0.038, s * 0.026, 'rgba(255, 130, 120, 0.45)');
    art.disc(ctx, s * 0.41, -s * 0.195, Math.max(1.3, s * 0.032), '#1f262d');
    art.disc(ctx, s * 0.42, -s * 0.207, Math.max(0.5, s * 0.012), '#ffffff');
    if (standing) {
      // たたんだ羽（先が黒い）
      ctx.beginPath();
      ctx.moveTo(s * 0.17, -s * 0.09);
      ctx.bezierCurveTo(s * 0.02, -s * 0.21, -s * 0.24, -s * 0.13, -s * 0.56, -s * 0.01);
      ctx.bezierCurveTo(-s * 0.28, s * 0.13, s * 0.08, s * 0.16, s * 0.17, -s * 0.09);
      ctx.closePath();
      ctx.fillStyle = art.lin(ctx, s * 0.17, -s * 0.05, -s * 0.56, 0, [[0, C.wing[0]], [0.6, C.wing[1]], [0.72, C.wing[2]], [1, C.wing[3]]]);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha *= 0.4;
      ctx.beginPath(); ctx.moveTo(s * 0.08, s * 0.02); ctx.quadraticCurveTo(-s * 0.1, s * 0.07, -s * 0.24, s * 0.035); ctx.moveTo(s * 0.06, -s * 0.05); ctx.quadraticCurveTo(-s * 0.1, 0, -s * 0.26, -s * 0.02); ctx.stroke();
    } else wing(-0.16, 1);
    ctx.restore();
  }

  function mix(a, b, t) { return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join() + ')'; }

  // ひな（下のはしが原点）。grown は 0 〜 1（うぶ毛の黄色から、若いカモメの色へ）
  function chick(ctx, s, grown, open) {
    const k = s * (0.5 + 0.4 * grown), g = Math.min(1, grown * 1.3);
    const light = mix([255, 250, 224], [246, 239, 226], g), mid = mix([247, 224, 150], [222, 210, 188], g), deep = mix([214, 176, 92], [172, 154, 126], g);
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#6b5636';
    ctx.lineWidth = Math.max(1.1, s * 0.032);
    if (grown < 0.45) { // 頭のうぶ毛
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) { ctx.moveTo(k * (0.06 + i * 0.06), -k * 1.06); ctx.quadraticCurveTo(k * (0.05 + i * 0.09), -k * 1.2, k * (0.04 + i * 0.16), -k * 1.27); }
      ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(0, -k * 0.32, k * 0.4, k * 0.4, 0, 0, TAU);
    ctx.fillStyle = art.rad(ctx, k * 0.1, -k * 0.5, 0, k * 0.62, [light, mid, deep]); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(k * 0.06, -k * 0.82, k * 0.29, 0, TAU);
    ctx.fillStyle = art.rad(ctx, k * 0.12, -k * 0.95, 0, k * 0.44, [light, mid, deep]); ctx.fill(); ctx.stroke();
    if (grown >= 0.3) { // 羽（育つと大きくなる）
      const w = k * (0.25 + 0.4 * grown);
      ctx.fillStyle = art.lin(ctx, k * 0.1, 0, -k * 0.6, 0, ['#c4b59b', '#9b8b71']);
      ctx.beginPath(); ctx.ellipse(-k * 0.18, -k * 0.36, w * 0.75, w * 0.42, 0.35, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#ffa51f';
    ctx.beginPath();
    (open ? [[0.28, 0.94], [0.6, 1.08], [0.38, 0.82], [0.6, 0.7], [0.28, 0.72]] : [[0.31, 0.92], [0.58, 0.82], [0.31, 0.74]]).forEach(function (p) { ctx.lineTo(k * p[0], -k * p[1]); });
    ctx.closePath(); ctx.fill(); ctx.stroke();
    art.oval(ctx, k * 0.1, -k * 0.74, k * 0.07, k * 0.045, 'rgba(255, 120, 100, 0.5)');
    art.disc(ctx, k * 0.15, -k * 0.9, Math.max(1.3, k * 0.055), '#23282e');
    art.disc(ctx, k * 0.17, -k * 0.92, Math.max(0.5, k * 0.02), '#ffffff');
    ctx.restore();
  }

  // 巣（まんなかが原点）。はばは s。小枝を編んだ、おわんの形
  const TWIGS = (function () { // 小枝 [x0, y0, x1, y1]。色ごとに3つに分ける
    const q = art.rng(17), t = [[], [], []];
    for (let i = 0; i < 27; i++) {
      const x = (q() - 0.5) * 0.8, y = 0.02 + q() * 0.2 * (1 - Math.pow(Math.abs(x) / 0.5, 2)), a = (q() - 0.5) * 0.9, l = 0.07 + q() * 0.07;
      t[i % 3].push([x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l]);
    }
    return t;
  })();
  function nest(ctx, s) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const bowl = function () {
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -s * 0.1);
      ctx.quadraticCurveTo(-s * 0.42, s * 0.3, 0, s * 0.3);
      ctx.quadraticCurveTo(s * 0.42, s * 0.3, s * 0.5, -s * 0.1);
      ctx.quadraticCurveTo(0, s * 0.1, -s * 0.5, -s * 0.1);
      ctx.closePath();
    };
    // ふちから出た小枝
    ctx.strokeStyle = '#7a5023';
    ctx.lineWidth = Math.max(1.2, s * 0.035);
    ctx.beginPath();
    [[-0.44, -0.04, -0.6, -0.13], [-0.4, 0.06, -0.55, 0.06], [0.44, -0.04, 0.59, -0.16], [0.4, 0.07, 0.54, 0.05], [0.22, 0.24, 0.36, 0.3]].forEach(function (p) { ctx.moveTo(p[0] * s, p[1] * s); ctx.lineTo(p[2] * s, p[3] * s); });
    ctx.stroke();
    bowl();
    ctx.fillStyle = art.lin(ctx, 0, -s * 0.1, 0, s * 0.3, ['#c08a48', '#8a5a28', '#5f3b18']);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ['#5f3d1a', '#e0b06a', '#a8743a'].forEach(function (c, i) {
      ctx.strokeStyle = c;
      ctx.lineWidth = Math.max(1, s * 0.028);
      ctx.beginPath();
      TWIGS[i].forEach(function (p) { ctx.moveTo(p[0] * s, p[1] * s); ctx.lineTo(p[2] * s, p[3] * s); });
      ctx.stroke();
    });
    ctx.restore();
    bowl();
    ctx.strokeStyle = '#5a3a18';
    ctx.lineWidth = Math.max(1.1, s * 0.028);
    ctx.stroke();
    ctx.strokeStyle = '#e8bd7a'; // ふち
    ctx.lineWidth = Math.max(1.2, s * 0.04);
    ctx.beginPath(); ctx.moveTo(-s * 0.46, -s * 0.075); ctx.quadraticCurveTo(0, s * 0.115, s * 0.46, -s * 0.075); ctx.stroke();
    ctx.restore();
  }

  // 魚（まんなかが原点。右向き）
  function fish(ctx, s) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#98480f';
    ctx.lineWidth = Math.max(1.2, s * 0.04);
    ctx.fillStyle = '#ff8f2a';
    ctx.beginPath(); ctx.moveTo(-s * 0.32, 0); ctx.quadraticCurveTo(-s * 0.5, -s * 0.1, -s * 0.62, -s * 0.22); ctx.quadraticCurveTo(-s * 0.54, 0, -s * 0.62, s * 0.22); ctx.quadraticCurveTo(-s * 0.5, s * 0.1, -s * 0.32, 0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.24, 0, 0, TAU);
    ctx.fillStyle = art.lin(ctx, 0, -s * 0.24, 0, s * 0.24, ['#ff9a30', '#ffb648', '#fff0c2']);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'; // 白いおび
    ctx.beginPath(); ctx.ellipse(s * 0.08, 0, s * 0.045, s * 0.26, 0, 0, TAU); ctx.ellipse(-s * 0.18, 0, s * 0.035, s * 0.24, 0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.24, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ff8f2a'; // 胸びれ
    ctx.beginPath(); ctx.ellipse(-s * 0.04, s * 0.07, s * 0.09, s * 0.05, -0.5, 0, TAU); ctx.fill();
    art.disc(ctx, s * 0.24, -s * 0.05, s * 0.05, '#23282e');
    art.disc(ctx, s * 0.255, -s * 0.065, s * 0.018, '#ffffff');
    ctx.restore();
  }

  // 水のしずく（まんなかが原点）
  function drop(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.quadraticCurveTo(r * 0.95, -r * 0.05, r * 0.72, r * 0.45);
    ctx.arc(0, r * 0.35, r * 0.73, 0.14, Math.PI - 0.14);
    ctx.quadraticCurveTo(-r * 0.95, -r * 0.05, 0, -r * 1.25);
    ctx.closePath();
    ctx.fillStyle = art.lin(ctx, 0, -r, 0, r, ['#8fe0ff', '#3fb4ee', '#1b86cf']);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath(); ctx.ellipse(-r * 0.3, r * 0.3, r * 0.13, r * 0.26, 0.3, 0, TAU); ctx.fill();
  }

  // うき（まんなかが原点）。used: もう飛ばした場所（まんなかが白い）
  function float(ctx, r, color, used) {
    art.disc(ctx, 0, r * 0.12, r + 2, 'rgba(10, 50, 80, 0.28)');
    art.disc(ctx, 0, 0, r + 1.5, '#ffffff');
    art.disc(ctx, 0, 0, r, color);
    art.disc(ctx, 0, 0, r, art.rad(ctx, -r * 0.35, -r * 0.45, 0, r * 1.5, ['rgba(255, 255, 255, 0.5)', 'rgba(255, 255, 255, 0)', 'rgba(0, 20, 50, 0.32)']));
    if (used) art.disc(ctx, 0, 0, r * 0.42, '#ffffff');
  }

  // ---- 景色 ----

  // 面ごとの空と海の色。空の下のほうと、海の上のほうは、道・扇・魚が見えるように、うすい色にする
  const THEMES = [
    { sky: ['#4aaeea', '#9ad8f6', '#eaf8fb'], sea: '46, 158, 206', deep: '14, 84, 146', cloud: null },
    { sky: ['#2f9fe6', '#86d2f6', '#e8fbf4'], sea: '52, 178, 200', deep: '12, 100, 150', cloud: null },
    { sky: ['#ee7a62', '#fbb07c', '#fff0cc'], sea: '178, 142, 214', deep: '72, 60, 160', cloud: ['rgba(255, 236, 214, 0.35)', 'rgba(246, 140, 130, 0.55)'] },
  ];

  function sky(ctx, w, top, oy, theme) {
    ctx.fillStyle = art.lin(ctx, 0, 0, 0, oy, theme.sky);
    ctx.fillRect(0, top, w, oy - top + 40);
  }

  // 雲1つ（使い回す絵）。大きさは 5.2r × 2.4r、下のはしのまんなかが (2.6r, 2.35r)
  function cloudSheet(r, dpr, theme) {
    return art.sheet(r * 5.2, r * 2.4, dpr, function (g) {
      art.cloud(g, r * 2.6, r * 2.35, r);
      if (!theme.cloud) return;
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = art.lin(g, 0, 0, 0, r * 2.35, theme.cloud);
      g.fillRect(0, 0, r * 5.2, r * 2.4);
    });
  }

  // がけの面のでこぼこ（高さの割合 t = 0 〜 1、番号 i）。s の何倍、奥へ引くか
  function jag(i, seed) { return 0.16 * Math.sin(i * 2.1 + seed) + 0.1 * i / 8; }

  // 岩だな。上の面は、カモメの足もとの高さ
  function ledge(ctx, atX, x0, dir, y, s) {
    const slab = function () {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * s * 0.5, y);
      ctx.lineTo(atX - dir * s * 0.24, y);
      ctx.quadraticCurveTo(atX - dir * s * 0.32, y + s * 0.15, atX + dir * s * 0.08, y + s * 0.22);
      ctx.quadraticCurveTo(atX + dir * s * 0.5, y + s * 0.3, x0 + dir * s * 0.5, y + s * 0.62);
      ctx.closePath();
    };
    slab();
    ctx.fillStyle = art.lin(ctx, 0, y, 0, y + s * 0.5, ['#f0cd97', '#c4935d', '#8f6338']);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(100, 62, 28, 0.35)';
    ctx.lineWidth = Math.max(1, s * 0.025);
    ctx.beginPath();
    [[0.02, 0.1, 0.2, 0.24], [0.42, 0.12, 0.52, 0.34], [0.76, 0.14, 0.72, 0.42]].forEach(function (p) { ctx.moveTo(atX + dir * p[0] * s, y + p[1] * s); ctx.lineTo(atX + dir * p[2] * s, y + p[3] * s); });
    ctx.stroke();
    ctx.restore();
    slab();
    ctx.strokeStyle = '#84592f';
    ctx.lineWidth = Math.max(1.3, s * 0.03);
    ctx.stroke();
    // 上の草（どの岩だなも同じ）
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3f8f48';
    ctx.lineWidth = Math.max(3, s * 0.1);
    ctx.beginPath(); ctx.moveTo(atX - dir * s * 0.21, y + s * 0.045); ctx.lineTo(x0 + dir * s * 0.4, y + s * 0.045); ctx.stroke();
    ctx.strokeStyle = '#8fd267';
    ctx.lineWidth = Math.max(1.5, s * 0.05);
    ctx.beginPath(); ctx.moveTo(atX - dir * s * 0.21, y + s * 0.02); ctx.lineTo(x0 + dir * s * 0.4, y + s * 0.02); ctx.stroke();
  }

  // がけ1つ。c: { x: 岩だなの先（カモメか巣）の画面の x, h: 岩だなの高さ, dir: がけが広がる向き（右なら 1）, seed: 形と色のもと, ledges: 岩だなの高さの列（省くと h に1つ） }
  // v: { w, s: 間かく, oy: 水面 }
  function cliff(ctx, c, v) {
    const s = v.s, oy = v.oy, dir = c.dir, q = art.rng(Math.round(c.seed * 100));
    const x0 = c.x + dir * s * 0.95, topY = oy - (c.h + 1.5) * s, bottom = oy + s * 0.3;
    const far = dir > 0 ? Math.max(v.w + 60, x0 + s * 2) : Math.min(-60, x0 - s * 2), wide = Math.abs(far - x0) / s; // がけのはば（間かくの何倍か）
    const X = function (u) { return x0 + dir * u * s; }; // u: がけの面から奥へ
    const rim = function (u) { return topY - s * 0.5 * Math.min(1, u / wide); }; // 上のはし
    const at = function (x, y, draw) { ctx.save(); ctx.translate(x, y); draw(); ctx.restore(); };
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // 上の木（草にかくれるように、先に描く）
    for (let i = Math.min(12, Math.floor(wide / 1.3)); i >= 1; i--) {
      const u = 0.75 + i * 1.3 + q() * 0.4, k = (i * 5 + Math.round(c.seed * 10)) % 4;
      if (u > wide) continue;
      at(X(u), rim(u) + s * 0.06, function () {
        if (k === 1) art.palm(ctx, s * (2 + q() * 0.4), -dir * 0.16, 0);
        else if (k === 3) art.pointTree(ctx, s * (1.2 + q() * 0.3), 0);
        else art.roundTree(ctx, s * (1.05 + q() * 0.35), k === 2 ? 1 : 2);
      });
    }
    (c.ledges || [c.h]).forEach(function (h) { ledge(ctx, c.x, x0, dir, oy - h * s + s * 0.36, s); });
    // がけの形
    const edge = [];
    for (let i = 0; i <= 8; i++) edge.push([X(jag(i, c.seed)), oy + (topY - oy) * i / 8]);
    const body = function () {
      ctx.beginPath();
      ctx.moveTo(x0, bottom);
      edge.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
      ctx.lineTo(far, topY - s * 0.5);
      ctx.lineTo(far, bottom);
      ctx.closePath();
    };
    body();
    ctx.fillStyle = art.lin(ctx, X(0), 0, X(5.5), 0, ['#efca94', '#d3a16b', '#b27e4c']);
    ctx.fill();
    ctx.save();
    ctx.clip();
    // 岩のそう。あつみも色もまちまちで、下がわほど、くぼんで暗い
    const TONES = [[214, 150, 96], [246, 214, 164], [198, 128, 80], [232, 184, 128], [178, 112, 70], [240, 200, 146]];
    let y = topY + s * 0.15, k = Math.floor(q() * 6);
    while (y < bottom) {
      const h = Math.max(1, s * (0.3 + q() * q() * 1.1)), p1 = q() * TAU, p2 = q() * TAU, c0 = TONES[k % 6];
      const wave = function (u) { return y + (Math.sin(u * 0.9 + p1) * 0.09 + Math.sin(u * 2.3 + p2) * 0.045) * s; };
      ctx.beginPath();
      for (let u = -0.4; u <= wide + 0.4; u += 0.3) ctx.lineTo(X(u), wave(u));
      ctx.lineTo(far, y + h + s * 0.3); ctx.lineTo(X(-0.4), y + h + s * 0.3); // つぎの段の下に、少しかくれる
      ctx.closePath();
      const tone = function (m, a) { return 'rgba(' + c0.map(function (v) { return Math.round(v * m); }).join() + ',' + a + ')'; };
      ctx.fillStyle = art.lin(ctx, 0, y - s * 0.1, 0, y + h + s * 0.1, [[0, tone(1.08, 0.8)], [0.3, tone(1, 0.75)], [1, tone(0.8, 0.8)]]);
      ctx.fill();
      // とぎれとぎれの、段のかげと、たてのわれ目
      ctx.beginPath();
      for (let u = q() * 1.2; u < wide; u += 1 + q() * 2) {
        const len = 0.5 + q() * 1.1;
        for (let t = 0; t <= 1; t += 0.25) { const x = X(u + len * t), yy = wave(u + len * t); if (t) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); }
        if (h > s * 0.42 && q() < 0.6) { const v = u + q() * 0.6, d = (q() - 0.5) * 0.22; ctx.moveTo(X(v), wave(v) + s * 0.05); ctx.lineTo(X(v + d), y + h * 0.45); ctx.lineTo(X(v + d * 0.4), y + h * 0.8); }
      }
      ctx.strokeStyle = 'rgba(92, 52, 24, 0.34)'; ctx.lineWidth = Math.max(1, s * 0.03); ctx.stroke();
      y += h; k += 1 + Math.floor(q() * 2);
    }
    // 岩の面（ひろい明るい所と暗い所）と、つぶ
    for (let i = 0; i < wide * 2.2; i++) {
      const x = X(q() * wide), yy = topY + s * 0.4 + q() * (oy - topY - s * 0.4), a = s * (0.25 + q() * 0.4), b = s * (0.1 + q() * 0.16);
      ctx.beginPath(); ctx.moveTo(x - a, yy); ctx.lineTo(x - a * 0.5, yy - b); ctx.lineTo(x + a * 0.6, yy - b * 0.8); ctx.lineTo(x + a, yy + b * 0.2); ctx.lineTo(x + a * 0.1, yy + b); ctx.closePath();
      ctx.fillStyle = i % 2 ? 'rgba(255, 240, 206, 0.2)' : 'rgba(104, 58, 28, 0.11)'; ctx.fill();
    }
    for (let i = 0; i < wide * 5; i++) art.oval(ctx, X(q() * wide), topY + s * 0.4 + q() * (oy - topY), s * (0.02 + q() * 0.03), s * 0.018, i % 2 ? 'rgba(92, 52, 24, 0.3)' : 'rgba(255, 244, 214, 0.45)');
    // 奥ほど暗く、日の当たる面は明るい
    ctx.fillStyle = art.lin(ctx, X(0), 0, X(5), 0, ['rgba(255, 236, 196, 0.22)', 'rgba(150, 90, 50, 0)', 'rgba(110, 60, 34, 0.22)']);
    ctx.fillRect(Math.min(X(-0.4), far), topY - s, Math.abs(far - X(-0.4)), bottom - topY + s);
    [[0.3, 0.2], [0.13, 0.42]].forEach(function (e) {
      ctx.beginPath();
      edge.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
      for (let i = 8; i >= 0; i--) ctx.lineTo(edge[i][0] + dir * s * e[0] * (0.75 + 0.5 * Math.sin(i * 2.7 + c.seed * 3)), edge[i][1]);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 246, 216, ' + e[1] + ')'; ctx.fill();
    });
    // 草の下のかげと、水ぎわのぬれた所
    ctx.beginPath(); ctx.moveTo(X(-0.4), topY); ctx.lineTo(far, topY - s * 0.5); ctx.lineTo(far, topY + s * 0.3); ctx.lineTo(X(-0.4), topY + s * 0.8); ctx.closePath();
    ctx.fillStyle = art.lin(ctx, 0, topY - s * 0.3, 0, topY + s * 0.75, ['rgba(70, 44, 20, 0.5)', 'rgba(70, 44, 20, 0)']);
    ctx.fill();
    ctx.fillStyle = art.lin(ctx, 0, oy - s * 0.5, 0, oy, ['rgba(60, 70, 60, 0)', 'rgba(50, 66, 60, 0.45)']);
    ctx.fillRect(Math.min(X(-0.4), far), oy - s * 0.5, Math.abs(far - X(-0.4)), s * 0.85);
    // たれるつる（面から離れた所だけ）
    for (let u = 1.1 + q() * 0.5; u < wide; u += 1.5 + q() * 1.5) {
      const L = s * (0.5 + q() * 0.8), n = Math.round(L / (s * 0.13)), yy = rim(u) + s * 0.15, sway = (q() - 0.5) * 0.3;
      ctx.strokeStyle = '#4a8a44'; ctx.lineWidth = Math.max(1.2, s * 0.03);
      ctx.beginPath(); ctx.moveTo(X(u), yy); ctx.quadraticCurveTo(X(u + sway), yy + L * 0.5, X(u + sway * 0.6), yy + L); ctx.stroke();
      for (let i = 1; i <= n; i++) {
        const t = i / n, x = X(u + 2 * t * (1 - t) * sway + t * t * sway * 0.6), z = i % 2 ? 1 : -1;
        ctx.save(); ctx.translate(x + z * s * 0.05, yy + L * t); ctx.rotate(z * 0.6);
        art.oval(ctx, 0, 0, s * 0.07 * (1.15 - t * 0.4), s * 0.042, i % 3 ? '#6dbb58' : '#4b9b4c');
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(x0, bottom); edge.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    ctx.strokeStyle = '#84592f'; ctx.lineWidth = Math.max(1.5, s * 0.035); ctx.stroke();
    // 上の草（ふちが、がけの面へたれる）
    const cap = function (dy, deep, fill) {
      ctx.beginPath();
      ctx.moveTo(X(-0.02), rim(0) + dy + s * 0.12);
      ctx.quadraticCurveTo(X(-0.03), rim(0) + dy - s * 0.1, X(0.3), rim(0.3) + dy - s * 0.1);
      for (let u = 0.6; u < wide + 0.5; u += 0.5) ctx.lineTo(X(u), rim(u) + dy - s * (0.1 + 0.03 * Math.sin(u * 3 + c.seed)));
      for (let i = Math.floor(wide / 0.34) + 2; i > 0; i--) { const u = i * 0.34; const d = deep * (0.55 + 0.45 * Math.abs(Math.sin(u * 5.3 + c.seed))); ctx.quadraticCurveTo(X(u - 0.02), rim(u) + dy + s * d * 1.5, X(u - 0.34), rim(u) + dy + s * d * 0.5); }
      ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
    };
    cap(s * 0.1, 0.3, '#2f7f45');
    cap(0, 0.22, art.lin(ctx, 0, topY - s * 0.6, 0, topY + s * 0.3, ['#a6e070', '#62b655']));
    for (let u = 0.35 + q() * 0.3; u < wide; u += 0.45 + q() * 0.6) {
      const r = q();
      at(X(u), rim(u) - s * 0.08, function () {
        if (r < 0.68) art.tuft(ctx, s * (0.16 + q() * 0.1), r < 0.34 ? '#4fa24f' : '#86cf62');
        else { ctx.translate(0, -s * 0.05); art.flower(ctx, s * 0.085, ['#ffffff', '#ff8fa6', '#ffd85e'][Math.floor(r * 31) % 3]); }
      });
    }
    ctx.restore();
  }

  // 遠くの島かげ（題名と、さいごの場面だけ。遊ぶ画面では、目印になるので置かない）
  function farIsles(ctx, w, s, oy, color) {
    const hill = function (x, r, h, fill) { ctx.beginPath(); ctx.moveTo(x - r, oy); ctx.bezierCurveTo(x - r * 0.55, oy, x - r * 0.35, oy - h, x, oy - h); ctx.bezierCurveTo(x + r * 0.35, oy - h, x + r * 0.6, oy, x + r, oy); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
    hill(w / 2 - s * 1.35, s * 1.6, s * 0.95, art.lin(ctx, 0, oy - s, 0, oy, [color[0], color[1]]));
    hill(w / 2 + s * 0.4, s * 1.25, s * 0.62, art.lin(ctx, 0, oy - s, 0, oy, [color[1], color[2]]));
    hill(w / 2 + s * 1.9, s * 1.35, s * 0.5, art.lin(ctx, 0, oy - s, 0, oy, [color[0], color[1]]));
  }

  // 手前の、下の両すみの葉と花
  function corners(ctx, w, h, size) {
    [[0, 1], [w, -1]].forEach(function (c, i) {
      ctx.save(); ctx.translate(c[0], h); ctx.scale(c[1], -1); art.cornerFronds(ctx, size, 0); ctx.restore();
      [[0.27, 0.24, 0.24, '#ff7d92', '#d3204f'], [0.62, 0.15, 0.16, '#ffd05a', '#f07f1e']].slice(i).forEach(function (f, k) {
        ctx.save(); ctx.translate(c[0] + c[1] * f[0] * size, h - f[1] * size); art.hibiscus(ctx, f[2] * size, k + i, f[3], f[4]); ctx.restore();
      });
    });
  }

  // ---- 板 ----

  // 木のわくの板（左上が x, y）
  function board(ctx, x, y, w, h) {
    rr(ctx, x + 1, y + 7, w, h, 13); ctx.fillStyle = 'rgba(30, 40, 50, 0.24)'; ctx.fill();
    rr(ctx, x, y + 4, w, h, 13); ctx.fillStyle = '#7d4c22'; ctx.fill();
    rr(ctx, x, y, w, h, 13); ctx.fillStyle = art.lin(ctx, 0, y, 0, y + h, ['#d9a05c', '#b57a3c', '#a86f35']); ctx.fill();
    ctx.strokeStyle = '#7d4c22'; ctx.lineWidth = 1.5; ctx.stroke();
    rr(ctx, x + 5, y + 5, w - 10, h - 10, 9); ctx.fillStyle = art.lin(ctx, 0, y, 0, y + h, ['#fffaea', '#fbecc6']); ctx.fill();
    ctx.strokeStyle = 'rgba(120, 75, 25, 0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  }

  // ひも。x0 から x1 まで（はしは、まっすぐに切る。長さをくらべるため）
  function rope(ctx, x0, x1, y, th, color) {
    if (x1 <= x0) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y - th / 2, x1 - x0, th); ctx.clip();
    ctx.fillStyle = color; ctx.fillRect(x0, y - th / 2, x1 - x0, th);
    ctx.beginPath(); // より目
    for (let x = x0 - th; x < x1 + th; x += th * 1.1) { ctx.moveTo(x, y + th * 0.6); ctx.lineTo(x + th * 0.7, y - th * 0.6); }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)'; ctx.lineWidth = Math.max(1, th * 0.2); ctx.stroke();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)'; ctx.fillRect(x0, y + th * 0.22, x1 - x0, th * 0.3);
    ctx.restore();
  }

  Euclid.waterArt = {
    gull: gull, chick: chick, nest: nest, fish: fish, drop: drop, float: float,
    THEMES: THEMES, sky: sky, cloudSheet: cloudSheet, cliff: cliff, farIsles: farIsles, corners: corners, board: board, rope: rope,
  };
})(typeof self !== 'undefined' ? self : this);
