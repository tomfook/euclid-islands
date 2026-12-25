// 「夕日のトーテム」の絵: トーテム・島の子ども・火・まき、夕方の浜とまつりの夜の景色、石のふた、夜の岩かべ・扉・板・ござ、説明やしるしのふだ。
//
// 誤った理解を招かないための決まり（くずさないこと）:
//   - 太陽も月も描かない。光の来るほうの空を、ぼんやり明るくするだけ（光はどこでも平行。絵から線を引くと、物ごとに光の向きが変わる）
//   - 地面に立つ物（木・岩など）を、景色に足さない。足すなら、トーテムと同じ向き・同じ割合の影が要る。飾りは、砂にねている物・遠くの島・画面のはしの葉だけ
//   - トーテムと棒の輪郭は変えない（影の先は、いつも とがった先の影）。段の色は、影のぬり分けと同じ
//   - 岩かべ・扉・ござに、同じ間かくの線や、四角・三角の飾りをかかない。目もりや、石の形の手がかりに見える（数えてよいのは、板の ますだけ）
//   - 白い石と石のくぼみは無地にする。ますも、もようも、かかない
//
// drawBlock・drawKid・drawFriend は、島の地図・タイトル画面・エンディングでも使う。テスト（test/shadow-friends.test.js）が線の場所を控えるので、
// この3つは、まっすぐな線・quadraticCurveTo・arc・ellipse・rect だけで、単色をぬり重ねて描く。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  const levels = Euclid.shadowLevels;
  const art = Euclid.scenery;

  const TAU = Math.PI * 2;
  const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';
  const INK = '#4a3320';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(a, b, t) { // '#rrggbb' どうしをまぜる
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    return '#' + [16, 8, 0].map(function (sh) { return Math.round(lerp((pa >> sh) & 255, (pb >> sh) & 255, t)).toString(16).padStart(2, '0'); }).join('');
  }
  function poly(ctx, pts) { ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }

  // ---- トーテム ----

  // やり直しのボタン（くずす・ひを けす）の色。進めるボタン（オレンジ・黄）と見分ける
  const UNDO = { edge: '#2b4568', face: ['#9dbbe0', '#6488b8', '#476a9a'] };
  const BLOCKS = [
    { body: '#c8553d', dark: '#8f3526', eye: 'round' },
    { body: '#3d8f8a', dark: '#24605c', eye: 'sleep' },
    { body: '#e0a030', dark: '#a06c14', eye: 'wide' },
    { body: '#7a6bb0', dark: '#4f437c', eye: 'round' },
    { body: '#5f9e4a', dark: '#3c6b2c', eye: 'wide' },
  ];

  // トーテムの1段（下のはしのまんなかが原点。1段の高さは u）。k: 下から何こめか。top: いちばん上（とがった先）の段か。
  // light: 光の来るほう（-1: 左、1: 右）
  function drawBlock(ctx, u, k, top, light) {
    const b = BLOCKS[k % BLOCKS.length];
    const hw = u * levels.HALF;
    const sh = u * (1 - levels.PEAK); // 肩の高さ。ここから先は、まっすぐ細くなる
    const L = light || -1;
    const fine = u > 26; // 小さいときは、細かい線をはぶく
    const body = function () { poly(ctx, top ? [[-hw, 0], [hw, 0], [hw, -sh], [0, -u], [-hw, -sh]] : [[-hw, -u], [hw, -u], [hw, 0], [-hw, 0]]); };
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    body();
    ctx.fillStyle = b.body;
    ctx.fill();
    // 丸太のまるみ: 光のほうは明るく、反対は暗い
    [[L, 0.5, 'rgba(255, 244, 214, 0.2)'], [L, 0.74, 'rgba(255, 244, 214, 0.2)'], [-L, 0.42, 'rgba(40, 14, 30, 0.15)'], [-L, 0.7, 'rgba(40, 14, 30, 0.17)']].forEach(function (s) {
      const x = s[0] * hw, i = x * s[1];
      if (top) poly(ctx, [[x, 0], [x, -sh], [0, -u], [i, -sh], [i, 0]]);
      else poly(ctx, [[x, 0], [x, -u], [i, -u], [i, 0]]);
      ctx.fillStyle = s[2];
      ctx.fill();
    });
    // 段のさかい目の帯
    ctx.fillStyle = b.dark;
    ctx.fillRect(-hw, -u * 0.13, hw * 2, u * 0.13);
    if (fine) {
      ctx.fillStyle = 'rgba(255, 236, 190, 0.35)';
      ctx.fillRect(-hw, -u * 0.145, hw * 2, u * 0.022);
      ctx.fillStyle = '#f6dfae';
      poly(ctx, [[-u * 0.055, -u * 0.065], [0, -u * 0.105], [u * 0.055, -u * 0.065], [0, -u * 0.025]]);
      ctx.fill();
    }
    // 顔
    const ey = top ? -u * 0.4 : -u * 0.64;
    const ex = top ? u * 0.11 : u * 0.17;
    const er = top ? u * 0.065 : u * 0.1;
    ctx.strokeStyle = '#3a2716';
    if (!top && fine) { // 目のまわりの、ほりこみ
      ctx.fillStyle = b.dark;
      [-1, 1].forEach(function (d) { ctx.beginPath(); ctx.ellipse(d * ex, ey, er * 1.55, er * 1.42, 0, 0, TAU); ctx.fill(); });
      ctx.fillStyle = 'rgba(255, 240, 200, 0.28)'; // ひたいの帯
      ctx.fillRect(-hw, -u * 0.955, hw * 2, u * 0.05);
    }
    ctx.lineWidth = Math.max(1, u * 0.03);
    [-1, 1].forEach(function (d) {
      ctx.beginPath();
      if (b.eye === 'sleep') {
        ctx.strokeStyle = !top && fine ? '#fff3cf' : '#3a2716';
        ctx.arc(d * ex, ey - er * 0.3, er * 0.9, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.strokeStyle = '#3a2716';
        return;
      }
      ctx.ellipse(d * ex, ey, er * (b.eye === 'wide' ? 1.25 : 1), er, 0, 0, TAU);
      ctx.fillStyle = '#fff8e6';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2b1c10';
      ctx.beginPath();
      ctx.arc(d * ex, ey + er * 0.12, er * 0.52, 0, TAU);
      ctx.fill();
      if (!fine) return;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(d * ex + L * er * 0.2, ey - er * 0.12, er * 0.17, 0, TAU);
      ctx.fill();
    });
    if (!top) {
      if (fine) { // ほほ
        ctx.fillStyle = 'rgba(255, 214, 170, 0.3)';
        [-1, 1].forEach(function (d) { ctx.beginPath(); ctx.ellipse(d * u * 0.25, -u * 0.36, u * 0.055, u * 0.04, 0, 0, TAU); ctx.fill(); });
      }
      if (k % 3 === 0) {
        // くちばし
        ctx.fillStyle = '#f6c453';
        poly(ctx, [[-u * 0.1, -u * 0.46], [u * 0.1, -u * 0.46], [0, -u * 0.24]]);
        ctx.fill();
        if (fine) { ctx.fillStyle = 'rgba(160, 84, 10, 0.4)'; poly(ctx, [[0, -u * 0.46], [-L * u * 0.1, -u * 0.46], [0, -u * 0.24]]); ctx.fill(); }
        poly(ctx, [[-u * 0.1, -u * 0.46], [u * 0.1, -u * 0.46], [0, -u * 0.24]]);
      } else if (k % 3 === 1) { ctx.beginPath(); ctx.arc(0, -u * 0.42, u * 0.15, 0.2, Math.PI - 0.2); }
      else {
        // 歯の見える口
        const y0 = -u * 0.35, y1 = -u * 0.24, m = u * 0.17;
        poly(ctx, [[-m, y0], [m, y0], [m, y1], [-m, y1]]);
        ctx.fillStyle = '#6d2a1c';
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff8e6';
        for (let i = 0; i < 4; i++) { poly(ctx, [[-m + i * m / 2, y0], [-m + (i + 1) * m / 2, y0], [-m + (i + 0.5) * m / 2, y1 - u * 0.02]]); ctx.fill(); }
        poly(ctx, [[-m, y0], [m, y0], [m, y1], [-m, y1]]);
      }
      ctx.stroke();
    }
    body();
    ctx.lineWidth = Math.max(1.2, u * 0.035);
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }

  // 棒（足もとのまんなかが原点。はば w、高さ h、1段の高さ u）。トーテムのいちばん下の段と、同じ色・同じ帯
  function stick(ctx, w, h, u, light) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.fillStyle = BLOCKS[0].body;
    ctx.fillRect(-w / 2, -h, w, h);
    ctx.fillStyle = 'rgba(255, 244, 214, 0.34)';
    ctx.fillRect(light < 0 ? -w / 2 : w * 0.2, -h, w * 0.3, h);
    ctx.fillStyle = 'rgba(40, 14, 30, 0.24)';
    ctx.fillRect(light < 0 ? w * 0.2 : -w / 2, -h, w * 0.3, h);
    ctx.fillStyle = BLOCKS[0].dark;
    ctx.fillRect(-w / 2, -0.13 * u, w, u * 0.13);
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.4, u * 0.035);
    ctx.strokeRect(-w / 2, -h, w, h);
    ctx.restore();
  }

  // ---- 火とまき ----

  // 火（下のはしが原点）
  function drawFlame(ctx, s, t) {
    const w = 1 + 0.1 * Math.sin(t * 11);
    const h = 1 + 0.12 * Math.sin(t * 8.3 + 1);
    const sway = 0.06 * Math.sin(t * 5.1);
    const tongue = function (x, k, high, colors) {
      const tip = (sway + 0.05 * Math.sin(t * 7 + x * 9)) * s * k;
      x *= s;
      ctx.fillStyle = art.lin(ctx, 0, -s * 1.15 * k * high, 0, s * 0.04, colors);
      ctx.beginPath();
      ctx.moveTo(x + tip, -s * 1.15 * k * high);
      ctx.bezierCurveTo(x + s * 0.12 * k + tip * 0.5, -s * 0.75 * k, x + s * 0.5 * k * w, -s * 0.55 * k, x + s * 0.34 * k * w, -s * 0.16 * k);
      ctx.quadraticCurveTo(x + s * 0.2 * k, s * 0.04, x, s * 0.04);
      ctx.quadraticCurveTo(x - s * 0.2 * k, s * 0.04, x - s * 0.34 * k * w, -s * 0.16 * k);
      ctx.bezierCurveTo(x - s * 0.5 * k * w, -s * 0.5 * k, x - s * 0.1 * k + tip * 0.5, -s * 0.6 * k, x + tip, -s * 1.15 * k * high);
      ctx.closePath();
      ctx.fill();
    };
    tongue(-0.2, 0.6, 1 + 0.16 * Math.sin(t * 9.7), ['#ff7a2a', '#e8432a']);
    tongue(0.21, 0.54, 1 + 0.18 * Math.sin(t * 10.9 + 2), ['#ff7a2a', '#e8432a']);
    tongue(0, 1, h, ['#ff8a2b', '#f45a2a', '#e8432a']);
    tongue(0, 0.72, h, ['#ffc23a', '#ff9f1c']);
    tongue(0, 0.42, h, ['#fff6c0', '#ffe45e']);
  }

  // まきの束（下のはしのまんなかが原点。1本の太さは r）
  function drawWood(ctx, r) {
    ctx.save();
    ctx.lineWidth = Math.max(1, r * 0.2);
    art.oval(ctx, r * 0.1, r * 0.02, r * 2.3, r * 0.42, 'rgba(60, 35, 40, 0.28)');
    [[-1.02, -1], [1.02, -1], [0, -2.72]].forEach(function (c, i) {
      const x = c[0] * r, y = c[1] * r;
      art.disc(ctx, x, y, r, '#8a5a34');
      ctx.strokeStyle = '#4a2c18';
      ctx.stroke();
      art.disc(ctx, x, y, r * 0.7, art.rad(ctx, x - r * 0.15, y - r * 0.2, 0, r * 0.8, ['#fbdca6', '#dda968']));
      ctx.strokeStyle = 'rgba(150, 96, 44, 0.8)';
      ctx.beginPath(); ctx.arc(x + r * 0.06 * (i - 1), y, r * 0.36, 0.4, TAU - 0.5); ctx.stroke();
    });
    ctx.restore();
  }

  // たき火のまきと、まわりの小石（火のもとが原点。s は長さの単位）。hot: もえている度合い（0〜1）
  function campfire(ctx, s, hot) {
    ctx.save();
    art.oval(ctx, 0, s * 3.4, s * 9.4, s * 3, 'rgba(50, 24, 30, 0.4)');
    const stones = function (list) {
      list.forEach(function (p) {
        art.oval(ctx, p[0] * s, p[1] * s, p[2] * s, p[2] * 0.72 * s, '#4d4250');
        art.oval(ctx, p[0] * s * 0.985, (p[1] - 0.24) * s, p[2] * 0.86 * s, p[2] * 0.52 * s, mix('#8b7f8c', '#d79a6d', hot * 0.7));
      });
    };
    stones([[-6.6, 1.7, 1.15], [-4.3, 0.9, 0.95], [6.3, 1.4, 1.2], [4.2, 0.8, 0.85]]);
    // まき2本
    [[-1, 3.7, 2.0], [1, 3.6, 2.1]].forEach(function (m) {
      const x0 = m[0] * 5.4 * s, y0 = m[1] * s, x1 = -m[0] * 4.8 * s, y1 = m[2] * s;
      ctx.lineCap = 'butt';
      [['#3a2018', 2.2, 0], ['#7a4a2c', 1.7, 0], ['#a56b3e', 0.6, -0.42]].forEach(function (l) {
        ctx.strokeStyle = l[0]; ctx.lineWidth = l[1] * s;
        ctx.beginPath(); ctx.moveTo(x0, y0 + l[2] * s); ctx.lineTo(x1, y1 + l[2] * s); ctx.stroke();
      });
      art.oval(ctx, x0, y0, s * 0.75, s * 1.1, '#3a2018');
      art.oval(ctx, x0, y0, s * 0.52, s * 0.82, '#e9bf86');
      art.oval(ctx, x0, y0, s * 0.22, s * 0.38, '#b98650');
    });
    art.oval(ctx, 0, s * 2.7, s * 3.2, s * 0.9, 'rgba(255, ' + Math.round(110 + 60 * hot) + ', 40, ' + (0.35 + 0.4 * hot).toFixed(3) + ')'); // おき火
    stones([[-7.6, 3.7, 1.3], [-4.7, 5.0, 1.15], [-1.9, 5.5, 0.95], [1.4, 5.6, 1.2], [4.6, 5.1, 1.0], [7.4, 3.8, 1.25]]);
    ctx.restore();
  }

  // 火の粉（火のもとが原点）。n: 数、size: 火の高さ
  function sparks(ctx, size, n, t) {
    ctx.save();
    for (let i = 0; i < n; i++) {
      const p = (t * (0.32 + 0.05 * (i % 4)) + i * 0.618) % 1;
      const x = Math.sin(i * 2.4 + p * 5) * size * (0.12 + 0.34 * p) + ((i * 0.37) % 1 - 0.5) * size * 0.4;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
      art.disc(ctx, x, -size * (0.7 + p * 1.7), size * 0.02 * (1.5 - p), i % 2 ? '#ffd76a' : '#ff9d3c');
    }
    ctx.restore();
  }

  // ---- 島の子ども ----

  const KID_COLORS = ['#e5645c', '#4aa3d8', '#f0a73a', '#69b35a', '#9a7bd0', '#ee8fb0'];

  // 子どもの体の傾き（左右にゆれる）
  function leanOf(dance) { return 0.1 * Math.sin(dance); }

  // 島の子ども（足もとが原点。高さは hh）。
  // hold: 身につけるもの・手に持つもの（省ける）。場所は、高さ1の子どもの座標で書く。
  //   draw: その絵。体と同じ傾きの中で描くので、体・手・道具が いっしょに動く
  //   left・right: 手の先。省いた手は振る。leftElbow・rightElbow: ひじ（右は、省くと まっすぐのばし、腕は体のうしろを通る）
  //   blow: 口をすぼめる
  function drawKid(ctx, hh, color, dance, hold) {
    const oval = function (x, y, rx, ry, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(hh * x, hh * y, hh * rx, hh * ry, 0, 0, TAU); ctx.fill(); };
    ctx.save();
    ctx.rotate(leanOf(dance));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.2, hh * 0.032);
    const arm = 0.28 + 0.12 * Math.sin(dance * 2);
    ctx.save();
    ctx.strokeStyle = '#e9b48a';
    ctx.lineWidth = hh * 0.09;
    ctx.beginPath();
    if (!hold || !hold.left) {
      ctx.moveTo(-hh * 0.12, -hh * 0.46);
      ctx.lineTo(-hh * 0.3, -hh * (0.46 + arm));
    }
    if (!hold || !hold.right) {
      ctx.moveTo(hh * 0.12, -hh * 0.46);
      ctx.lineTo(hh * 0.3, -hh * (0.46 + 0.4 - arm * 0.5));
    } else if (!hold.rightElbow) {
      ctx.moveTo(hh * 0.12, -hh * 0.46);
      ctx.lineTo(hh * hold.right.x, hh * hold.right.y);
    }
    ctx.moveTo(-hh * 0.08, -hh * 0.2);
    ctx.lineTo(-hh * 0.09, -hh * 0.03);
    ctx.moveTo(hh * 0.08, -hh * 0.2);
    ctx.lineTo(hh * 0.09, -hh * 0.03);
    ctx.stroke();
    ctx.restore();
    // 服。すそへ広がって、白い帯がある
    const cloth = function () {
      ctx.beginPath();
      ctx.moveTo(-hh * 0.1, -hh * 0.55);
      ctx.lineTo(hh * 0.1, -hh * 0.55);
      ctx.quadraticCurveTo(hh * 0.13, -hh * 0.34, hh * 0.2, -hh * 0.14);
      ctx.quadraticCurveTo(0, -hh * 0.09, -hh * 0.2, -hh * 0.14);
      ctx.quadraticCurveTo(-hh * 0.13, -hh * 0.34, -hh * 0.1, -hh * 0.55);
      ctx.closePath();
    };
    cloth();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = 'rgba(40, 14, 40, 0.16)'; // かげ
    ctx.beginPath();
    ctx.moveTo(hh * 0.05, -hh * 0.54);
    ctx.lineTo(hh * 0.1, -hh * 0.55);
    ctx.quadraticCurveTo(hh * 0.13, -hh * 0.34, hh * 0.2, -hh * 0.14);
    ctx.quadraticCurveTo(hh * 0.15, -hh * 0.12, hh * 0.09, -hh * 0.115);
    ctx.quadraticCurveTo(hh * 0.08, -hh * 0.34, hh * 0.05, -hh * 0.54);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 250, 230, 0.75)';
    ctx.lineWidth = hh * 0.03;
    ctx.beginPath();
    ctx.moveTo(-hh * 0.165, -hh * 0.2);
    ctx.quadraticCurveTo(0, -hh * 0.155, hh * 0.165, -hh * 0.2);
    ctx.stroke();
    ctx.restore();
    cloth();
    ctx.stroke();
    // 顔
    ctx.fillStyle = '#f2c39b';
    ctx.beginPath();
    ctx.arc(0, -hh * 0.74, hh * 0.21, 0, TAU);
    ctx.fill();
    ctx.stroke();
    oval(-0.125, -0.675, 0.036, 0.024, 'rgba(240, 105, 90, 0.42)');
    oval(0.125, -0.675, 0.036, 0.024, 'rgba(240, 105, 90, 0.42)');
    // かみ
    ctx.fillStyle = '#4a2f1b';
    ctx.beginPath();
    ctx.arc(0, -hh * 0.775, hh * 0.222, Math.PI * 1.0, 0);
    ctx.quadraticCurveTo(hh * 0.19, -hh * 0.83, hh * 0.09, -hh * 0.855);
    ctx.quadraticCurveTo(-hh * 0.02, -hh * 0.8, -hh * 0.13, -hh * 0.835);
    ctx.quadraticCurveTo(-hh * 0.19, -hh * 0.82, -hh * 0.222, -hh * 0.775);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 220, 170, 0.35)';
    ctx.lineWidth = hh * 0.022;
    ctx.beginPath();
    ctx.arc(0, -hh * 0.775, hh * 0.165, Math.PI * 1.2, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#2b1c10';
    ctx.beginPath();
    ctx.arc(-hh * 0.075, -hh * 0.72, hh * 0.026, 0, TAU);
    ctx.arc(hh * 0.075, -hh * 0.72, hh * 0.026, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    if (hold && hold.blow) ctx.arc(0, -hh * 0.645, hh * 0.02, 0, TAU);
    else ctx.arc(0, -hh * 0.69, hh * 0.06, 0.3, Math.PI - 0.3);
    ctx.stroke();
    if (hold) {
      if (hold.draw) hold.draw();
      // 持つ手は、道具の上に描く（にぎっているのが見える）
      [[hold.left, hold.leftElbow, -1], [hold.right, hold.rightElbow, 1]].forEach(function (h) {
        if (!h[0]) return;
        ctx.strokeStyle = ctx.fillStyle = '#e9b48a';
        ctx.lineWidth = hh * 0.09;
        ctx.beginPath();
        if (h[1]) {
          ctx.moveTo(h[2] * hh * 0.12, -hh * 0.46);
          ctx.lineTo(h[1].x * hh, h[1].y * hh);
          ctx.lineTo(h[0].x * hh, h[0].y * hh);
          ctx.stroke();
        } else {
          ctx.arc(h[0].x * hh, h[0].y * hh, hh * 0.05, 0, TAU);
          ctx.fill();
        }
      });
    }
    ctx.restore();
  }

  // 扉から出てくる、まつりの仲間（足もとが原点。高さは u）。i: 友だちの番号（FRIENDS の順）。
  // 道具は、体の傾きの中で、手の先に合わせて描く（人と道具が、ばらばらに動かない）。たいこだけは、ゆらさずに置いて、体と手が動く
  function drawFriend(ctx, u, i, dance) {
    const fillStroke = function (color) {
      ctx.fillStyle = color;
      ctx.fill();
      ctx.stroke();
    };
    const pen = function () {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.5, u * 0.03);
      ctx.strokeStyle = '#4a2716';
    };
    const hold = {};
    if (i === 1) {
      // おめん: 両手で ふちを持って、顔の前で 上下する
      const y = -0.5 - 0.035 * (1 + Math.sin(dance * 2));
      const hw = 0.62 * levels.HALF;
      hold.left = { x: -hw, y: y - 0.14 };
      hold.right = { x: hw, y: y - 0.14 };
      hold.leftElbow = { x: -hw - 0.04, y: -0.46 };
      hold.rightElbow = { x: hw + 0.04, y: -0.46 };
      hold.draw = function () {
        ctx.save();
        ctx.translate(0, y * u);
        drawBlock(ctx, u * 0.62, 1, true);
        ctx.restore();
      };
    } else if (i === 2) {
      // ちょうちん: さおを手で持つ。ちょうちんは、さおの先から ぶらさがって、少しおくれて ゆれる
      const up = 0.04 * Math.sin(dance * 2);
      hold.right = { x: 0.28, y: -0.65 - up };
      hold.draw = function () {
        pen();
        const tip = { x: 0.5 * u, y: (-0.85 - up) * u };
        ctx.beginPath();
        ctx.moveTo(0.2 * u, (-0.577 - up) * u);
        ctx.lineTo(tip.x, tip.y);
        ctx.stroke();
        ctx.save();
        ctx.translate(tip.x, tip.y);
        ctx.rotate(-leanOf(dance) - 0.16 * Math.sin(dance - 0.9));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, u * 0.1);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, u * 0.28, u * 0.12, u * 0.16, 0, 0, TAU);
        fillStroke('#ff8a3d');
        ctx.fillStyle = '#4a2716';
        ctx.fillRect(-u * 0.07, u * 0.1, u * 0.14, u * 0.04);
        ctx.fillRect(-u * 0.07, u * 0.42, u * 0.14, u * 0.04);
        ctx.restore();
      };
    } else if (i === 3) {
      // ふえ: 口に当てて、両手で持つ。ふえの先が上下すると、手も いっしょに動く
      const a = 0.1 + 0.09 * Math.sin(dance * 2);
      const at = function (d) { return { x: d * Math.cos(a), y: -0.645 + d * Math.sin(a) }; };
      hold.blow = true;
      hold.left = at(0.17);
      hold.right = at(0.35);
      hold.leftElbow = { x: 0, y: -0.37 };
      hold.rightElbow = { x: 0.31, y: -0.42 };
      hold.draw = function () {
        pen();
        ctx.save();
        ctx.translate(0, -0.645 * u);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.rect(-u * 0.05, -u * 0.035, u * 0.54, u * 0.07);
        fillStroke('#d8b25a');
        ctx.restore();
      };
    } else if (i === 4) {
      // はた: 手で ぼうを にぎって、左右に ふる。布は、少しおくれて なびく
      const beat = Math.sin(dance);
      hold.right = { x: 0.28 + 0.04 * beat, y: -0.66 };
      hold.draw = function () {
        pen();
        ctx.save();
        ctx.translate(hold.right.x * u, hold.right.y * u);
        ctx.rotate(0.2 * beat);
        ctx.beginPath();
        ctx.moveTo(0, u * 0.14);
        ctx.lineTo(0, -u * 0.54);
        ctx.stroke();
        const w = 0.06 * Math.sin(dance - 1);
        ctx.beginPath();
        ctx.moveTo(0, -u * 0.54);
        ctx.quadraticCurveTo(u * 0.15, -u * (0.52 + w), u * 0.3, -u * (0.41 - w));
        ctx.quadraticCurveTo(u * 0.15, -u * (0.34 + w), 0, -u * 0.28);
        ctx.closePath();
        fillStroke('#ffd43b');
        ctx.restore();
      };
    } else if (i === 5) {
      // はなかざり: 首にかけているので、体と いっしょに ゆれる
      hold.draw = function () {
        pen();
        for (let k = 0; k < 7; k++) {
          const a = Math.PI * (0.06 + (k / 6) * 0.88);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * u * 0.2, -u * 0.55 + Math.sin(a) * u * 0.2, u * 0.055, 0, TAU);
          fillStroke(k % 2 ? '#fff3d6' : '#ff5d8f');
        }
      };
    }
    ctx.save();
    drawKid(ctx, u, KID_COLORS[i], dance, hold);
    if (i === 0) {
      pen();
      ctx.beginPath();
      ctx.rect(-u * 0.25, -u * 0.36, u * 0.5, u * 0.24);
      fillStroke('#b5402c');
      ctx.beginPath();
      ctx.ellipse(0, -u * 0.36, u * 0.25, u * 0.075, 0, 0, TAU);
      fillStroke('#fff3d6');
    }
    ctx.restore();
  }

  // ---- 夕方の浜 ----

  // 日の沈みぐあい k（0: 昼、1: 夕やけ）ごとの色。まんなかで、うすい金色を通る（青とだいだいを、そのまままぜると灰色になる）
  const DUSK = {
    top: ['#4fb0ec', '#7cc3e6', '#a9c8dc', '#c58fae', '#7a5596'],
    mid: ['#a3dcf6', '#c9e9ec', '#fbe3b0', '#ffb87e', '#ee7f78'],
    low: ['#e4f7fb', '#fbf6dc', '#ffeeb8', '#ffdc92', '#ffc873'],
    sea: ['#2c9ccb', '#3fa0c6', '#6fa3b8', '#a77f9e', '#74548c'],
    shoal: ['#7fd6dc', '#94d8d4', '#c4d8bd', '#eab99a', '#d58a86'],
    sand: ['#f7e6b6', '#f5e0a9', '#f3d499', '#f1c48c', '#eab588'],
    deep: ['#e6cb8c', '#e4c481', '#e0b474', '#dca06c', '#cd8c69'],
    isle: ['#7fbfb8', '#8fc0b0', '#b3b79c', '#b98a94', '#7d5a88'],
  };
  function dusk(name, k) {
    const list = DUSK[name], x = clamp(k, 0, 1) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x));
    return mix(list[i], list[i + 1], x - i);
  }

  // 雲を、夕方の色にそめて描く
  function tintedCloud(c, x, y, r, k, alpha) {
    const img = art.sheet(r * 5.2, r * 2.8, 2, function (g) {
      art.cloud(g, r * 2.6, r * 2.6, r, 1);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = clamp(k * 1.05, 0, 0.92);
      g.fillStyle = art.lin(g, 0, r * 0.3, 0, r * 2.6, [mix('#fff6dc', '#ffd9b0', k), mix('#ffe3b8', '#f79a86', k), mix('#e6cfc0', '#9a6a9c', k)]);
      g.fillRect(0, 0, r * 5.2, r * 2.8);
    });
    c.save();
    c.globalAlpha = alpha;
    c.drawImage(img, x - r * 2.6, y - r * 2.6, r * 5.2, r * 2.8);
    c.restore();
  }

  // 遠くの島（左の下のはしが x, y）。山の形は、段にも三角にも見えない、なだらかな線
  function farIsle(c, x, y, w, h, color, light, night) {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(w * 0.1, -h * 0.3, w * 0.16, -h * 0.55, w * 0.3, -h * 0.62);
    c.bezierCurveTo(w * 0.4, -h * 0.7, w * 0.44, -h * 1.05, w * 0.56, -h);
    c.bezierCurveTo(w * 0.7, -h * 0.94, w * 0.72, -h * 0.45, w * 0.82, -h * 0.36);
    c.bezierCurveTo(w * 0.92, -h * 0.28, w * 0.95, -h * 0.12, w, 0);
    c.closePath();
    c.fillStyle = art.lin(c, 0, -h, 0, 0, [color, mix(color, night ? '#4a3f78' : '#ffffff', 0.28)]);
    c.fill();
    c.clip();
    c.fillStyle = art.lin(c, light < 0 ? 0 : w, 0, light < 0 ? w : 0, 0, night ? ['rgba(255, 190, 140, 0.12)', 'rgba(0, 0, 0, 0)'] : ['rgba(255, 240, 200, 0.35)', 'rgba(255, 240, 200, 0)', 'rgba(60, 30, 80, 0.12)']);
    c.fillRect(0, -h * 1.2, w, h * 1.3);
    c.restore();
  }

  // 砂にねている小さな飾り（貝・ひとで・小石・草）を、画面の下のすみに置く。o: { x0, x1, y0, y1 }
  function strew(c, o, size, seed) {
    const q = art.rng(seed);
    for (let i = 0; i < 26; i++) { // 小石
      const x = o.x0 + q() * (o.x1 - o.x0), y = o.y0 + q() * (o.y1 - o.y0), r = size * (0.03 + q() * 0.05);
      art.oval(c, x + r * 0.3, y + r * 0.35, r * 1.2, r * 0.6, 'rgba(110, 66, 50, 0.22)');
      art.oval(c, x, y, r, r * 0.62, q() < 0.5 ? 'rgba(255, 246, 220, 0.75)' : 'rgba(176, 132, 104, 0.7)');
    }
  }

  // 手前のしげみ（下のはしが原点、右下のすみに置く向き。左は呼ぶ側で反転する）
  function bush(c, s, k) {
    const deep = mix('#1f6e46', '#3f3a52', k * 0.72), midC = mix('#2f8f55', '#6a4f58', k * 0.7), lightC = mix('#54b45f', '#b0745a', k * 0.66);
    [[-2.75, 0.9, deep, 0.1], [-2.35, 1.12, midC, 0.06], [-1.95, 1.18, deep, 0], [-1.6, 1.05, midC, 0], [-2.55, 0.86, lightC, 0.16], [-2.1, 0.92, lightC, 0.05]].forEach(function (f) {
      art.frond(c, s * 0.05, s * 0.1, f[0], s * f[1], s * 0.16, f[3], f[2], 'rgba(240, 240, 180, 0.28)', 13);
    });
    [[-0.52, -0.34, 0.2, '#ff8a86', '#cf2c54'], [-0.2, -0.62, 0.15, '#ffd27a', '#ee7a2c']].forEach(function (f, i) {
      c.save(); c.translate(f[0] * s, f[1] * s); art.hibiscus(c, s * f[2], i * 0.8 - 0.3, mix(f[3], '#d9607a', k * 0.35), f[4]); c.restore();
    });
  }

  // 夕方の浜。V: { w, h, s, gy, light: 光の来るほう（-1: 左、1: 右）, title }。k: 日の沈みぐあい
  function beach(c, V, k) {
    const w = V.w, h = V.h, s = V.s, L = V.light, back = V.gy - s * 0.42, sea = back - s * 0.5, q = art.rng(V.title ? 31 : 12);
    const lit = L < 0 ? 0 : w; // 光の来るほうの、画面のはし
    // 空
    c.fillStyle = art.lin(c, 0, Math.min(0, sea - s * 9), 0, sea, [[0, dusk('top', k)], [0.55, dusk('mid', k)], [1, dusk('low', k)]]);
    c.fillRect(0, 0, w, sea + 1);
    c.fillStyle = art.rad(c, lit, sea, 0, Math.max(w * 0.75, s * 7), ['rgba(255, 246, 205, ' + (0.35 + 0.45 * k).toFixed(3) + ')', 'rgba(255, 226, 150, ' + (0.1 + 0.18 * k).toFixed(3) + ')', 'rgba(255, 200, 120, 0)']);
    c.fillRect(0, 0, w, sea + 1);
    // 雲。高い雲は大きく、水平線の近くは、うすく のびている
    const R = clamp(Math.min(w, h) * 0.05, 20, 52), high = V.title ? 0.44 : 0.3;
    [[0.13, 0.62, 1.15], [0.86, 0.36, 1.3], [0.62, 0.95, 0.85], [0.36, 0.42, 0.7]].forEach(function (p) { tintedCloud(c, (L < 0 ? p[0] : 1 - p[0]) * w, Math.max(R * 2.6, sea * high * p[1] + 60), R * p[2], k, 0.9); });
    c.save();
    for (let i = 0; i < 9; i++) {
      const x = q() * w, y = sea - s * (0.5 + q() * 2.6), rx = R * (1.6 + q() * 3.4);
      c.globalAlpha = 0.25 + 0.3 * k * q();
      art.oval(c, x, y, rx, R * (0.07 + q() * 0.1), k > 0.5 && i % 3 ? mix('#ffd9a8', '#f58f7c', k) : '#fff8e4');
    }
    c.restore();
    // 遠くの島
    const far = dusk('isle', k), U = clamp(s, 30, 90);
    farIsle(c, L < 0 ? w - U * 4.3 : -U * 0.9, sea + 1, U * 5.2, U * 0.95, far, L);
    farIsle(c, L < 0 ? -U * 1.4 : w - U * 2.3, sea + 1, U * 3.6, U * 0.55, mix(far, dusk('low', k), 0.35), L);
    // 海
    c.fillStyle = art.lin(c, 0, sea, 0, back, [[0, mix(dusk('sea', k), dusk('low', k), 0.18)], [0.3, dusk('sea', k)], [1, dusk('shoal', k)]]);
    c.fillRect(0, sea, w, back - sea + 1);
    c.fillStyle = art.lin(c, lit, 0, w - lit, 0, ['rgba(255, 232, 170, ' + (0.25 + 0.4 * k).toFixed(3) + ')', 'rgba(255, 220, 150, 0.08)', 'rgba(255, 220, 150, 0)']);
    c.fillRect(0, sea, w, back - sea + 1);
    c.fillStyle = 'rgba(255, 250, 225, 0.55)';
    c.fillRect(0, sea, w, Math.max(1, s * 0.02));
    // 砂浜
    c.fillStyle = art.lin(c, 0, back, 0, h, [[0, dusk('sand', k)], [0.35, mix(dusk('sand', k), dusk('deep', k), 0.45)], [1, dusk('deep', k)]]);
    c.fillRect(0, back, w, h - back);
    // ぬれた砂と、波打ちぎわのあわ
    const shore = function (dy) {
      const p = art.rng(5);
      c.beginPath(); c.moveTo(0, back + dy);
      for (let x = 0; x < w;) { const n = x + s * (0.9 + p() * 1.3); c.quadraticCurveTo((x + n) / 2, back + dy + s * (0.02 + p() * 0.07), n, back + dy); x = n; }
    };
    c.fillStyle = art.lin(c, 0, back, 0, back + s * 0.17, ['rgba(140, 86, 70, 0.3)', 'rgba(140, 86, 70, 0)']);
    c.fillRect(0, back, w, s * 0.17);
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255, 255, 255, 0.85)'; c.lineWidth = Math.max(1.5, s * 0.045); shore(-s * 0.02); c.stroke();
    c.strokeStyle = 'rgba(255, 255, 255, 0.35)'; c.lineWidth = Math.max(1, s * 0.025); shore(s * 0.06); c.stroke();
    // 砂のうねりと、つぶ
    const low = V.gy + s * 0.62;
    c.save();
    for (let i = 0; i < 9; i++) {
      const x = q() * w, y = low + q() * Math.max(4, h - low), len = s * (1.4 + q() * 2.4), up = s * (0.05 + q() * 0.08);
      c.strokeStyle = i % 2 ? 'rgba(255, 246, 214, 0.32)' : 'rgba(140, 84, 60, 0.13)';
      c.lineWidth = s * (0.03 + q() * 0.05);
      c.beginPath(); c.moveTo(x - len / 2, y); c.quadraticCurveTo(x, y - up, x + len / 2, y + up * 0.4); c.stroke();
    }
    for (let i = 0; i < 150; i++) {
      const x = q() * w, y = back + s * 0.2 + q() * (h - back - s * 0.2);
      art.disc(c, x, y, 0.5 + q() * 1.1, i % 2 ? 'rgba(255, 250, 228, 0.5)' : 'rgba(150, 92, 62, 0.28)');
    }
    c.restore();
    c.fillStyle = art.lin(c, lit, 0, w - lit, 0, ['rgba(255, 226, 150, ' + (0.1 + 0.2 * k).toFixed(3) + ')', 'rgba(255, 226, 150, 0)', 'rgba(70, 30, 70, ' + (0.1 * k).toFixed(3) + ')']);
    c.fillRect(0, back, w, h - back);
    // 手前の飾り。まきを置く列（足もとから 1.12 段下）より、下だけ
    const y0 = V.gy + s * (V.title ? 1.0 : 1.5), roomy = h - y0;
    if (roomy > 14) strew(c, { x0: 0, x1: w, y0: y0, y1: h }, s, V.title ? 8 : 21);
    if (roomy > s * 0.9) {
      const b = Math.min(roomy * 0.5, s * 0.3, 26);
      [[0.2, 0.32, 0], [0.8, 0.52, 1], [0.31, 0.78, 2], [0.7, 0.86, 0]].forEach(function (p) {
        c.save(); c.translate(p[0] * w, y0 + p[1] * roomy); if (p[2] === 1) art.starfish(c, b, 0.4); else art.shell(c, b * 0.8, p[2] ? '#ffd9c2' : '#fff0dc'); c.restore();
      });
    }
    const g = Math.min(Math.max(0, h - V.gy - s * (V.title ? 0.75 : 0.4)), V.title ? s * 1.9 : s * 1.5, w * 0.2);
    if (g > 24) [-1, 1].forEach(function (d) { c.save(); c.translate(d < 0 ? 0 : w, h + g * 0.12); c.scale(d, 1); bush(c, g, k); c.restore(); });
    if (V.title) [-1, 1].forEach(function (d) { // 画面の上のすみの葉（夕日で、かげになっている）
      c.save(); c.translate(d < 0 ? 0 : w, 0); c.scale(-d, 1);
      const m = Math.min(w, h) * 0.24, leaf = art.sheet(m * 1.6, m * 1.5, 2, function (f) { art.cornerFronds(f, m, 0); f.globalCompositeOperation = 'source-atop'; f.globalAlpha = 0.45; f.fillStyle = '#5a2c50'; f.fillRect(0, 0, m * 1.6, m * 1.5); });
      c.drawImage(leaf, 0, 0, m * 1.6, m * 1.5); c.restore();
    });
  }

  // 海の、動くきらめき。night: 夜
  function shimmer(ctx, V, now, night) {
    const s = V.s, back = V.gy - s * 0.42, sea = back - s * 0.5;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = night ? 'rgba(255, 190, 120, 0.3)' : 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = Math.max(1, s * 0.028);
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const x = ((i * 0.173 + 0.04) % 1) * V.w + Math.sin(now * 0.7 + i) * s * 0.15, y = sea + s * (0.1 + 0.09 * ((i * 3) % 4)), l = s * (0.25 + 0.1 * (i % 4));
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + l / 2, y - s * 0.02, x + l, y);
    }
    ctx.stroke();
    ctx.restore();
    if (!night) art.glints(ctx, [0, sea + s * 0.05, V.w, back - s * 0.08], 22, now, 9, Math.max(3, s * 0.09));
  }

  // まつりの夜。火の光だけなので、月は描かない
  function festival(c, V, fire) {
    const w = V.w, h = V.h, s = V.s, back = V.gy - s * 0.42, sea = back - s * 0.5, q = art.rng(77);
    c.fillStyle = art.lin(c, 0, 0, 0, sea, ['#0a0f33', '#1a1c52', '#41325f']);
    c.fillRect(0, 0, w, sea + 1);
    c.save(); // 天の川
    c.translate(w * 0.5, sea * 0.36); c.rotate(-0.32);
    for (let i = 0; i < 16; i++) { const x = (q() - 0.5) * w * 1.3, r = Math.min(w, h) * (0.09 + q() * 0.12); art.disc(c, x, (q() - 0.5) * r, r, art.rad(c, x, 0, 0, r, ['rgba(170, 170, 255, 0.075)', 'rgba(150, 150, 255, 0)'])); }
    c.restore();
    for (let i = 0; i < 190; i++) {
      const y = Math.pow(q(), 1.25) * (sea - s * 0.4), r = 0.4 + Math.pow(q(), 4) * 1.6;
      c.globalAlpha = 0.35 + q() * 0.6;
      art.disc(c, q() * w, y, r, i % 7 ? '#ffffff' : '#ffe3b0');
    }
    c.globalAlpha = 1;
    const U = clamp(s, 30, 90);
    farIsle(c, w - U * 4.3, sea + 1, U * 5.2, U * 0.95, '#2a2550', -1, true);
    farIsle(c, -U * 1.4, sea + 1, U * 3.6, U * 0.55, '#332c5a', 1, true);
    c.fillStyle = art.lin(c, 0, sea, 0, back, ['#1b2558', '#2c3468']);
    c.fillRect(0, sea, w, back - sea + 1);
    c.fillStyle = art.lin(c, 0, back, 0, h, ['#5c4a66', '#3a3154', '#2a2546']);
    c.fillRect(0, back, w, h - back);
    for (let i = 0; i < 130; i++) art.disc(c, q() * w, back + s * 0.1 + q() * (h - back), 0.5 + q() * 1.1, i % 2 ? 'rgba(255, 214, 160, 0.3)' : 'rgba(20, 10, 40, 0.35)');
    // 火の明かり
    c.fillStyle = art.rad(c, fire.x, fire.y, 0, s * 7.5, [[0, 'rgba(255, 190, 80, 0.55)'], [0.45, 'rgba(255, 150, 60, 0.26)'], [1, 'rgba(255, 140, 60, 0)']]);
    c.fillRect(0, 0, w, h);
    c.save(); // 砂の上の明かり
    c.beginPath(); c.rect(0, back, w, h - back); c.clip();
    c.translate(fire.x, V.gy); c.scale(1, 0.42);
    art.disc(c, 0, 0, s * 6, art.rad(c, 0, 0, 0, s * 6, ['rgba(255, 196, 110, 0.6)', 'rgba(255, 160, 80, 0.25)', 'rgba(255, 150, 70, 0)']));
    c.restore();
    c.strokeStyle = 'rgba(255, 224, 180, 0.35)'; c.lineWidth = Math.max(1.5, s * 0.035);
    c.beginPath(); c.moveTo(0, back); c.lineTo(w, back); c.stroke();
    const y0 = V.gy + s, g = Math.min(h - V.gy - s * 0.6, s * 1.9, w * 0.2);
    strew(c, { x0: 0, x1: w, y0: y0, y1: h }, s * 0.8, 8);
    [-1, 1].forEach(function (d) {
      const leaf = art.sheet(g * 1.6, g * 1.5, 2, function (f) { f.translate(g * 1.5, g * 1.4); bush(f, g, 0.9); f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = 'source-atop'; f.fillStyle = 'rgba(24, 18, 58, 0.62)'; f.fillRect(0, 0, 9999, 9999); });
      c.save(); c.translate(d < 0 ? 0 : w, h + g * 0.12); c.scale(d, 1); c.drawImage(leaf, -g * 1.5, -g * 1.4, g * 1.6, g * 1.5); c.restore();
      const m = Math.min(w, h) * 0.22;
      const top = art.sheet(m * 1.6, m * 1.5, 2, function (f) { art.cornerFronds(f, m, 0); f.globalCompositeOperation = 'source-atop'; f.fillStyle = 'rgba(18, 16, 56, 0.72)'; f.fillRect(0, 0, m * 1.6, m * 1.5); });
      c.save(); c.translate(d < 0 ? 0 : w, 0); c.scale(-d, 1); c.drawImage(top, 0, 0, m * 1.6, m * 1.5); c.restore();
    });
  }

  // 石のふた（左上が x, y）。notch(): くぼみの形をなぞる。lit: はまったあとか
  function lid(ctx, x, y, w, h, s, notch, lit) {
    const r = s * 0.14;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(70, 40, 50, 0.25)';
    ctx.beginPath(); ctx.roundRect(x - s * 0.03, y + s * 0.12, w + s * 0.06, h + s * 0.02, r); ctx.fill();
    ctx.fillStyle = '#5d6070';
    ctx.beginPath(); ctx.roundRect(x, y + s * 0.07, w, h, r); ctx.fill();
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = art.lin(ctx, 0, y, 0, y + h, ['#c3c8d2', '#a3a8b6', '#8b90a1']);
    ctx.fill();
    ctx.strokeStyle = '#4d5262';
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'; // けずったふち
    ctx.lineWidth = Math.max(1, s * 0.025);
    ctx.beginPath(); ctx.roundRect(x + s * 0.045, y + s * 0.045, w - s * 0.09, h - s * 0.09, r * 0.7); ctx.stroke();
    // くぼみ: 下のほうに明るいふちが見えて、へこんで見える
    ctx.save(); ctx.translate(0, s * 0.025); notch(); ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'; ctx.lineWidth = Math.max(1.5, s * 0.04); ctx.stroke(); ctx.restore();
    notch();
    ctx.fillStyle = lit ? '#ffd43b' : '#fffbe8';
    ctx.fill();
    ctx.strokeStyle = '#4d5262';
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.stroke();
    ctx.restore();
  }

  // ---- 夜の岩かべ ----

  // でこぼこの岩のかたまり（まんなかが x, y）
  function lump(c, q, x, y, rx, ry, top, under) {
    const n = 9, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU + q() * 0.4, k = 0.78 + q() * 0.34; pts.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); }
    c.beginPath();
    pts.forEach(function (p, i) { const z = pts[(i + 1) % n], m = [(p[0] + z[0]) / 2, (p[1] + z[1]) / 2]; if (i) c.quadraticCurveTo(p[0], p[1], m[0], m[1]); else { const o = pts[n - 1]; c.moveTo((o[0] + p[0]) / 2, (o[1] + p[1]) / 2); c.quadraticCurveTo(p[0], p[1], m[0], m[1]); } });
    c.closePath();
    c.fillStyle = art.lin(c, x, y - ry, x, y + ry, [top, 'rgba(0, 0, 0, 0)', under]);
    c.fill();
  }

  // かべからたれる つる（上のはしが x, y）
  function vine(c, q, x, y, len, s, lit) {
    const dark = mix('#1f4a44', '#4f6b34', lit), pale = mix('#2f6a58', '#86a04a', lit);
    const bend = (q() - 0.5) * s * 7;
    c.strokeStyle = dark; c.lineWidth = Math.max(1, s * 0.35); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + bend, y + len * 0.5, x + bend * 0.3, y + len); c.stroke();
    for (let d = 0; d < 1; d += 0.05 + q() * 0.05) {
      const u = 1 - d, px = u * u * x + 2 * u * d * (x + bend) + d * d * (x + bend * 0.3), py = y + len * d;
      c.save(); c.translate(px, py); c.rotate((q() < 0.5 ? -1 : 1) * (0.5 + q() * 0.6)); c.fillStyle = q() < 0.45 ? pale : dark;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * 1.1, s * 0.9, 0, s * (2 + q())); c.quadraticCurveTo(-s * 1.1, s * 0.9, 0, 0); c.fill(); c.restore();
    }
  }

  // 夜の岩かべと砂。V: { w, h, s, cx, wy, wide, fire（火の場所）, far（道の先の、かべからの長さ） }
  function rockWall(c, V) {
    const w = V.w, h = V.h, s = V.s, wy = V.wy, cx = V.cx, q = art.rng(53), glow = wy - 14 * s;
    const edge = V.wide ? cx + 47 * s : w + 40 * s; // 岩かべの右のはし。その先は、夜の海
    if (edge < w) {
      const sea = wy - 9 * s;
      c.fillStyle = art.lin(c, 0, 0, 0, sea, ['#0d1239', '#1f2159', '#4a3a72']);
      c.fillRect(0, 0, w, sea + 1);
      for (let i = 0; i < 120; i++) { c.globalAlpha = 0.35 + q() * 0.6; art.disc(c, edge + q() * (w - edge), Math.pow(q(), 1.2) * (sea - 3 * s), 0.4 + Math.pow(q(), 4) * 1.6, i % 6 ? '#ffffff' : '#ffe3b0'); }
      c.globalAlpha = 1;
      farIsle(c, Math.max(edge + 24 * s, w - 34 * s), sea + 1, 44 * s, 8 * s, '#2b2754', -1, true);
      c.fillStyle = art.lin(c, 0, sea, 0, wy, ['#26306a', '#3d4279']);
      c.fillRect(0, sea, w, wy - sea + 1);
      c.strokeStyle = 'rgba(200, 210, 255, 0.28)'; c.lineWidth = Math.max(1, s * 0.22); c.lineCap = 'round';
      for (let i = 0; i < 16; i++) { const x = edge + q() * (w - edge), y = sea + (1 + q() * 7) * s, l = s * (2 + q() * 4); c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.stroke(); }
    }
    // 岩かべ
    c.save();
    c.beginPath();
    c.moveTo(-9, -9);
    if (edge < w) [[5.5, 0], [3, 0.1], [6.5, 0.2], [2.5, 0.32], [5, 0.45], [9, 0.56], [8, 0.68], [13, 0.8], [14, 0.9], [19, 1.02]].forEach(function (p) { c.lineTo(edge + p[0] * s, p[1] ? p[1] * wy : -9); });
    else c.lineTo(w + 9, -9);
    if (edge >= w) c.lineTo(w + 9, wy + 2);
    c.lineTo(-9, wy + 2);
    c.closePath();
    c.fillStyle = art.rad(c, cx, glow, s * 8, s * 82, [[0, '#e2a772'], [0.34, '#b5794f'], [0.64, '#734a48'], [1, '#2e2442']]);
    c.fill();
    c.clip();
    const n = Math.min(150, Math.round(w * wy / Math.pow(Math.max(s, 3) * 13, 2) * 1.9));
    for (let i = 0; i < n; i++) lump(c, q, q() * w, q() * wy, s * (8 + q() * 15), s * (5 + q() * 9), 'rgba(255, 224, 176, 0.13)', 'rgba(38, 14, 40, 0.17)');
    c.strokeStyle = 'rgba(50, 22, 30, 0.35)'; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < 13; i++) { // ひび
      let x = q() * w, y = q() * wy * 0.92;
      c.lineWidth = Math.max(1, s * (0.18 + q() * 0.22));
      c.beginPath(); c.moveTo(x, y);
      for (let j = 0; j < 4; j++) { x += s * (1 + q() * 3.4); y += s * (q() * 4 - 1.6); c.lineTo(x, y); }
      c.stroke();
    }
    for (let i = 0; i < 220; i++) art.disc(c, q() * w, q() * wy, s * (0.08 + q() * 0.2), i % 2 ? 'rgba(255, 226, 180, 0.22)' : 'rgba(40, 16, 36, 0.26)');
    c.fillStyle = art.lin(c, 0, wy - 6 * s, 0, wy, ['rgba(40, 16, 30, 0)', 'rgba(40, 16, 30, 0.34)']);
    c.fillRect(0, wy - 6 * s, w, 6 * s);
    c.fillStyle = art.lin(c, 0, 0, 0, Math.min(wy * 0.5, 150), ['rgba(24, 14, 44, 0.55)', 'rgba(24, 14, 44, 0)']);
    c.fillRect(0, 0, w, wy);
    // つる。扉のまわり（まんなかから 30 まで）には、たらさない
    [-1, 1].forEach(function (d) {
      const from = cx + d * 33 * s, to = d < 0 ? 0 : Math.min(w, edge), room = Math.abs(to - from);
      if ((to - from) * d <= 0) return;
      for (let i = 0; i < Math.min(9, room / (s * 3.4)); i++) vine(c, q, from + d * q() * room, -4, wy * (0.16 + q() * 0.4), s, clamp(1 - Math.abs(from - cx) / (60 * s), 0.1, 0.6));
    });
    c.restore();
    // 砂
    const f = V.fire;
    c.fillStyle = art.rad(c, f.x, f.y, s * 4, s * 84, [[0, '#ffd08a'], [0.22, '#dfa268'], [0.5, '#93685c'], [1, '#392e50']]);
    c.fillRect(0, wy, w, h - wy);
    for (let i = 0; i < 16; i++) { // 砂のうねり
      const x = q() * w, y = wy + (0.08 + q() * 0.9) * (h - wy), l = s * (9 + q() * 16);
      c.strokeStyle = i % 2 ? 'rgba(255, 232, 190, 0.12)' : 'rgba(60, 24, 50, 0.13)'; c.lineWidth = s * (0.3 + q() * 0.6); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - l / 2, y); c.quadraticCurveTo(x, y - s * 1.2, x + l / 2, y + s * 0.4); c.stroke();
    }
    for (let i = 0; i < 240; i++) art.disc(c, q() * w, wy + q() * (h - wy), 0.5 + q() * 1.2, i % 2 ? 'rgba(255, 236, 200, 0.26)' : 'rgba(60, 26, 40, 0.24)');
    const foot = Math.min(w, edge + 19 * s); // かべのきわ
    const base = art.sheet(foot, 3 * s, 1, function (g) {
      g.fillStyle = art.lin(g, 0, 0, 0, 3 * s, ['rgba(40, 16, 36, 0.5)', 'rgba(40, 16, 36, 0)']);
      g.fillRect(0, 0, foot, 3 * s);
      if (edge >= w) return;
      g.globalCompositeOperation = 'destination-in'; // 岩かべの右のはしで、とけこむ
      g.fillStyle = art.lin(g, foot - 30 * s, 0, foot, 0, ['#000000', 'rgba(0, 0, 0, 0)']);
      g.fillRect(0, 0, foot, 3 * s);
    });
    c.drawImage(base, 0, wy, foot, 3 * s);
    // かべのきわの小石と草（扉の前には置かない）
    for (let i = 0; i < 40; i++) {
      const x = q() * Math.min(w, edge + 14 * s), far = Math.abs(x - cx) / s;
      const size = s * (0.5 + q() * 1.2);
      if (far < 28) continue;
      if (i % 3) { art.oval(c, x, wy + size * 0.5, size, size * 0.62, '#5b4350'); art.oval(c, x - size * 0.1, wy + size * 0.3, size * 0.8, size * 0.42, mix('#a9826c', '#6c5668', clamp((far - 28) / 50, 0, 1))); }
      else { c.save(); c.translate(x, wy + s * 0.8); art.tuft(c, s * 2.6, mix('#7f8f48', '#3b5a56', clamp((far - 28) / 40, 0, 1))); c.restore(); }
    }
    // 火の前の、ふみならした道
    const half = 2.2 * s, y1 = wy + V.far * s;
    const path = art.sheet(half * 4, y1 - wy, 2, function (g) { // かべのきわと火のそばで、砂にとけこむ
      g.fillStyle = art.lin(g, 0, 0, half * 4, 0, ['rgba(80, 40, 40, 0)', 'rgba(80, 40, 40, 0.42)', 'rgba(110, 62, 46, 0.24)', 'rgba(80, 40, 40, 0.42)', 'rgba(80, 40, 40, 0)']);
      g.fillRect(0, 0, half * 4, y1 - wy);
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = art.lin(g, 0, 0, 0, y1 - wy, [[0, 'rgba(0, 0, 0, 0.5)'], [0.2, '#000000'], [0.72, '#000000'], [1, 'rgba(0, 0, 0, 0)']]);
      g.fillRect(0, 0, half * 4, y1 - wy);
    });
    c.drawImage(path, cx - half * 2, wy, half * 4, y1 - wy);
  }

  // 石のわく と 2まいの戸。sheet は、わく（frame）と、戸（leaf: ふだん、lit: 光った白い石）。
  // box: { x, y, w, h } 戸の場所。hole(c): 白い石の形をなぞる。seams(c): 段のさかい目
  function frame(c, box, s) {
    const x = box.x, y = box.y, w = box.w, h = box.h, t = 2 * s;
    c.fillStyle = 'rgba(30, 12, 26, 0.35)';
    c.beginPath(); c.roundRect(x - t - s * 0.8, y - t - s * 0.5, w + t * 2 + s * 1.6, h + t + s * 0.5, [s * 2, s * 2, 0, 0]); c.fill();
    c.beginPath(); c.roundRect(x - t, y - t, w + t * 2, h + t, [s * 1.4, s * 1.4, 0, 0]);
    c.fillStyle = art.lin(c, 0, y - t, 0, y + h, ['#c79a78', '#96694f', '#6f4a40']);
    c.fill();
    c.strokeStyle = '#43281f'; c.lineWidth = Math.max(1.5, s * 0.35); c.stroke();
    c.strokeStyle = 'rgba(255, 226, 178, 0.5)'; c.lineWidth = Math.max(1, s * 0.28);
    c.beginPath(); c.moveTo(x - t * 0.62, y + h); c.lineTo(x - t * 0.62, y - t * 0.62); c.lineTo(x + w + t * 0.62, y - t * 0.62); c.lineTo(x + w + t * 0.62, y + h); c.stroke();
    c.fillStyle = '#3a211c';
    c.fillRect(x - s * 0.35, y - s * 0.35, w + s * 0.7, h + s * 0.35);
  }
  function leaf(c, box, s, hole, seams, lit) {
    const x = box.x, y = box.y, w = box.w, h = box.h, q = art.rng(19);
    c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.fillStyle = art.lin(c, 0, y, 0, y + h, ['#a87a5c', '#8f6249', '#7a5040']);
    c.fillRect(x, y, w, h);
    for (let i = 0; i < 26; i++) lump(c, q, x + q() * w, y + q() * h, s * (3 + q() * 5), s * (2 + q() * 3.5), 'rgba(255, 224, 178, 0.1)', 'rgba(44, 16, 30, 0.13)');
    for (let i = 0; i < 90; i++) art.disc(c, x + q() * w, y + q() * h, s * (0.08 + q() * 0.16), i % 2 ? 'rgba(255, 228, 184, 0.28)' : 'rgba(44, 18, 28, 0.28)');
    c.strokeStyle = 'rgba(255, 226, 180, 0.35)'; c.lineWidth = Math.max(1, s * 0.3); c.strokeRect(x + s * 0.9, y + s * 0.9, w - s * 1.8, h);
    c.fillStyle = 'rgba(44, 18, 22, 0.8)'; c.fillRect(x + w / 2 - s * 0.16, y, s * 0.32, h); // 2まいの戸の合わせ目
    // 白い石。ふちに、ほりこんだ かげをつける
    c.lineJoin = 'round';
    hole(c); c.strokeStyle = 'rgba(44, 18, 22, 0.55)'; c.lineWidth = Math.max(3, s * 1.1); c.stroke();
    hole(c); c.fillStyle = lit ? art.lin(c, 0, y, 0, y + h, ['#ffe27a', '#ffc928']) : art.lin(c, 0, y, 0, y + h, ['#fffdf3', '#fdf0d2']); c.fill();
    c.strokeStyle = '#4a2c22'; c.lineWidth = Math.max(1.5, s * 0.35); c.stroke();
    seams(c);
    c.restore();
  }
  // 扉の中の、明るいへや
  function room(ctx, box) {
    const cx = box.x + box.w / 2, cy = box.y + box.h * 0.6;
    ctx.fillStyle = art.rad(ctx, cx, cy, 0, box.h * 0.8, ['#ffedb8', '#f6bd6c', '#cc7a3a']);
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }
  // 月明かりの白い石
  function moonlit(c, s, hole, seams) {
    hole(c);
    c.shadowColor = 'rgba(190, 210, 255, 0.9)';
    c.shadowBlur = s * 3 * c.getTransform().a;
    c.fillStyle = '#eef1ff';
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = '#3a3350'; c.lineJoin = 'round'; c.lineWidth = Math.max(1.5, s * 0.35); c.stroke();
    seams(c);
  }

  // トーテムを積む、平たい石の台（まんなかが原点）
  function stand(ctx, s) {
    art.oval(ctx, 0, s * 1.9, s * 12.6, s * 2.9, 'rgba(40, 16, 36, 0.35)');
    art.oval(ctx, 0, s * 1.5, s * 12, s * 2.6, '#4f4759');
    art.oval(ctx, 0, s * 0.4, s * 12, s * 2.6, art.lin(ctx, 0, -s * 2.2, 0, s * 3, ['#b9aeb8', '#8d8494']));
    ctx.strokeStyle = '#4b4556';
    ctx.lineWidth = Math.max(1.5, s * 0.3);
    ctx.stroke();
  }

  // 板を置いておく、ござ。c4: 四すみ（左上から時計まわり）
  function mat(c, p, s) {
    const q = art.rng(41), left = p[3][0], right = p[2][0], top = p[0][1], low = p[2][1];
    c.save(); c.translate(s * 0.3, s * 1); poly(c, p); c.fillStyle = 'rgba(34, 14, 36, 0.35)'; c.fill(); c.restore();
    c.strokeStyle = '#d9cf96'; c.lineCap = 'round'; // ふさ
    [[p[0], p[3], -1], [p[1], p[2], 1]].forEach(function (e) {
      for (let t = 0.02; t < 1; t += 0.018 + q() * 0.03) {
        const x = lerp(e[0][0], e[1][0], t), y = lerp(e[0][1], e[1][1], t);
        c.lineWidth = Math.max(0.8, s * 0.22); c.beginPath(); c.moveTo(x, y); c.lineTo(x + e[2] * s * (0.9 + q() * 0.7), y + s * (0.2 + q() * 0.5)); c.stroke();
      }
    });
    poly(c, p);
    c.fillStyle = art.lin(c, 0, top, 0, low, ['#7f9a58', '#97b067']);
    c.fill();
    c.save();
    c.clip();
    for (let i = 0; i < (right - left) * (low - top) / (s * s * 2.6); i++) { // あみ目。長さも場所も、ばらばら
      const x = left + q() * (right - left), y = top + q() * (low - top);
      c.strokeStyle = i % 2 ? 'rgba(236, 240, 180, 0.2)' : 'rgba(50, 72, 34, 0.18)';
      c.lineWidth = Math.max(0.7, s * 0.2);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * (0.9 + q() * 2.2), y); c.stroke();
    }
    c.lineJoin = 'round';
    poly(c, p); c.strokeStyle = '#c96a48'; c.lineWidth = s * 2.2; c.stroke();
    poly(c, p); c.strokeStyle = '#f0d890'; c.lineWidth = s * 1.1; c.stroke();
    c.restore();
    poly(c, p);
    c.strokeStyle = '#4c5a30'; c.lineWidth = Math.max(1.5, s * 0.3); c.stroke();
  }

  // 板（焼き物）。shape(): 形をなぞる。top・low: 上と下のはしの y
  function tile(ctx, s, shape, top, low, lift) {
    if (lift) {
      ctx.shadowColor = 'rgba(20, 10, 30, 0.5)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 8;
    }
    shape();
    ctx.fillStyle = art.lin(ctx, 0, top, 0, low, ['#f0a06a', '#dd7a4c', '#c9643c']);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    // ふちの内がわに、同じはばのみぞ
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 226, 180, 0.6)';
    ctx.lineWidth = Math.max(4, s * 1.1);
    shape();
    ctx.stroke();
    ctx.restore();
    shape();
    ctx.strokeStyle = '#5a2716';
    ctx.lineWidth = Math.max(2, s * 0.35);
    ctx.stroke();
  }

  // ---- ふだ・しるし・ボタン ----

  // 画面の上の説明（木のふだ）
  function hint(ctx, w, h, text) {
    if (!text) return;
    const lines = Euclid.lang.say(text).split('\n');
    let fs = clamp(Math.min(w, h) * 0.03, 14, 21);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const measure = function () {
      ctx.font = '800 ' + fs + 'px ' + FONT;
      return Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
    };
    let tw = measure();
    if (tw > w - 40) {
      fs *= (w - 40) / tw;
      tw = measure();
    }
    const lh = fs * 1.35, y0 = 56, boxH = fs * 1.7 + lh * (lines.length - 1);
    art.wood(ctx, w / 2, y0 - fs * 0.85 + boxH / 2, tw + fs * 1.6, boxH, { lineWidth: 3 });
    ctx.fillStyle = '#5a3d1c';
    lines.forEach(function (l, i) { ctx.fillText(l, w / 2, y0 + fs * 0.05 + i * lh); });
    ctx.restore();
  }

  function star(ctx, r, line) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const k = i % 2 ? r * 0.45 : r, a = -Math.PI / 2 + i * TAU / 10; ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = art.lin(ctx, 0, -r, 0, r, ['#ffe27a', '#ffb81c']);
    ctx.fill();
    ctx.strokeStyle = '#b07800';
    ctx.lineWidth = line;
    ctx.stroke();
  }

  // 問題のしるし（まんなか）と、いま何面か（右）。marks: null / 'hit' / 'star'、at: いまの問題、face: いまの面（1 から）、faces: 面の数
  function marks(ctx, w, list, at, face, faces) {
    const n = list.length, gap = 30, x0 = w / 2 - ((n - 1) * gap) / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(48, 22, 48, 0.36)'; // 明るい空でも見えるように
    ctx.beginPath(); ctx.roundRect(x0 - 19, 9, (n - 1) * gap + 38, 30, 15); ctx.fill();
    ctx.beginPath(); ctx.roundRect(w - 31 - (faces - 1) * 18, 14, 22 + (faces - 1) * 18, 20, 10); ctx.fill();
    list.forEach(function (m, i) {
      const x = x0 + i * gap;
      if (m === 'star') { ctx.save(); ctx.translate(x, 24); star(ctx, 12, 1.5); ctx.restore(); return; }
      art.disc(ctx, x, 24, m === 'hit' ? 7.5 : i === at ? 7 : 5.5, m === 'hit' ? '#ff7a3d' : i === at ? '#ffffff' : 'rgba(255, 255, 255, 0.5)');
      ctx.strokeStyle = m === 'hit' ? '#ffffff' : 'rgba(90, 55, 25, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
    for (let i = 1; i <= faces; i++) art.disc(ctx, w - 20 - (faces - i) * 18, 24, 5, i === face ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.35)');
    ctx.restore();
  }

  // 小さい木の名札（まんなかが x, y。画面のはしからは、はみ出さない）
  function tag(ctx, w, x, y, text, size) {
    text = Euclid.lang.say(text);
    ctx.save();
    ctx.font = '800 ' + size + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const tw = ctx.measureText(text).width + size, cx = clamp(x, tw / 2 + 6, w - tw / 2 - 6);
    art.wood(ctx, cx, y, tw, size * 1.6, { dark: true, line: '#6d3f18', lineWidth: 2 });
    ctx.strokeStyle = '#6d3f18'; ctx.lineWidth = size * 0.22; ctx.strokeText(text, cx, y + size * 0.06);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, cx, y + size * 0.06);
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

  Euclid.shadowArt = {
    BLOCKS: BLOCKS, UNDO: UNDO, drawBlock: drawBlock, stick: stick, drawFlame: drawFlame, drawWood: drawWood, campfire: campfire, sparks: sparks, drawKid: drawKid, drawFriend: drawFriend,
    tintedCloud: tintedCloud, farIsle: farIsle, beach: beach, shimmer: shimmer, festival: festival, lid: lid, rockWall: rockWall, frame: frame, leaf: leaf, room: room, moonlit: moonlit, stand: stand, mat: mat, tile: tile,
    hint: hint, star: star, marks: marks, tag: tag, playButton: playButton,
  };
})(typeof self !== 'undefined' ? self : this);
