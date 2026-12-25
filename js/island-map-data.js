// 「島の地図」の並びと置き場所。DOM に触れないので Node でも検証できる。
//
// 3つの島に、ゲームの場所が11ある。遊べるゲームは built: true（js/main.js の GAMES と同じ key）。
// 各島のさいごの場所はボス（boss: true）。その島のほかのゲームを全部攻略すると開く（open）。閉じているあいだは、名前を出さず、
// 閉じた石のとびらで描く（本体の役目）。まだ作っていないボス（built: false）は、くぼみが全部光っても開かない。
// ゲームを足すときは、ここの built を true にして、main.js の GAMES に足し、island-map.js の drawIcon に絵を足す。
// 並びは docs/PROJECT_SUMMARY.md の表の順（鏡の島では、ひかりの洞窟（laser）を水くみ（water）より前に置く）。
// 遊ぶ順番はしばらない（どの場所からでも選べる）。
// 題名と島の名前は [文字, ふりがな] の列で持つ。layout が返すときに、いまのことばに直す（英語では、名前ぜんぶで1つのかたまり。lang.js の name）。
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./lang.js') : root.Euclid.lang);
  if (node) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.islandMapData = api;
  }
})(typeof self !== 'undefined' ? self : this, function (lang) {
  'use strict';

  const ISLANDS = [
    {
      key: 'circle',
      name: [['円', 'えん'], ['の', ''], ['島', 'しま']],
      slots: [
        { key: 'treasure', built: true, title: [['宝', 'たから'], ['の', ''], ['地', 'ち'], ['図', 'ず']] },
        { key: 'pizza', built: true, title: [['カ', ''], ['ニ', ''], ['の', ''], ['な', ''], ['わ', ''], ['ば', ''], ['り', '']] },
        { key: 'triangle', built: true, title: [['流', 'りゅう'], ['木', 'ぼく'], ['の', ''], ['三', 'さん'], ['角', 'かく']] },
        { key: 'shoot', built: true, boss: true, title: [['ふ', ''], ['た', ''], ['つ', ''], ['の', ''], ['灯', 'とう'], ['台', 'だい']] },
      ],
    },
    {
      key: 'mirror',
      name: [['鏡', 'かがみ'], ['の', ''], ['島', 'しま']],
      slots: [
        { key: 'laser', built: true, title: [['ひ', ''], ['か', ''], ['り', ''], ['の', ''], ['洞', 'どう'], ['窟', 'くつ']] },
        { key: 'water', built: true, title: [['水', 'みず'], ['か', ''], ['が', ''], ['み', ''], ['の', ''], ['入', 'い'], ['り', ''], ['江', 'え']] },
        { key: 'rail', built: true, boss: true, title: [['合', 'あ'], ['わ', ''], ['せ', ''], ['鏡', 'かがみ'], ['と', ''], ['三', 'み'], ['つ', ''], ['子', 'ご'], ['の', ''], ['竜', 'りゅう']] },
      ],
    },
    {
      key: 'shape',
      name: [['形', 'かたち'], ['の', ''], ['島', 'しま']],
      slots: [
        { key: 'shadow', built: true, title: [['夕', 'ゆう'], ['日', 'ひ'], ['の', ''], ['ト', ''], ['ー', ''], ['テ', ''], ['ム', '']] },
        { key: 'tile', built: true, title: [['宝', 'ほう'], ['石', 'せき'], ['の', ''], ['神', 'しん'], ['殿', 'でん']] },
        { key: 'fold', built: true, title: [['ま', ''], ['つ', ''], ['り', ''], ['の', ''], ['切', 'き'], ['り', ''], ['紙', 'がみ']] },
        { key: 'pythagoras', built: true, boss: true, title: [['大', 'おお'], ['き', ''], ['な', ''], ['帆', 'ほ']] },
      ],
    },
  ];

  const MIN_SPOT_R = 26; // 指で押せる大きさ（これより小さくしない）

  const LONG = 7; // 英語の題名が、これより長ければ（日本語の文字いくつぶんか）、字を小さくする

  // 名前のはば（文字いくつぶんか）
  // 英語は、字の間をあけず、少し小さく描く（island-map.js の ruby）
  function units(chars) { return lang.now() === 'ja' ? chars.length : lang.wide(lang.join(chars)) * 0.87; }

  // 題名の文字の大きさと、札のはば。島のはばでも抑える（長い題名が、となりの場所の丸にかくれない）
  function labelSize(title, r, islandW) {
    const n = units(title);
    let F = Math.max(11, Math.min(r * 0.42, 20, islandW * 0.05));
    if (lang.now() !== 'ja') F *= Math.min(1, LONG / n);
    return { F: F, w: F * 1.04 * n + F * 0.7 };
  }

  // 1つの島の場所を、左から順に、上下にずらして並べる。
  // 上の列の題名の札が、下の列の丸やはたにかかるときは、下の列を、かからない所まで下げる。bottom: いちばん下の札の下のはし
  function place(isl, wide, islandW, cy, ry, r, x0, step) {
    const up = cy - ry * 0.38;
    let down = cy + ry * 0.22;
    isl.slots.forEach(function (s, k) {
      if (!wide || k % 2 || !s.title) return; // 縦長なら横に広いので、かからない
      const F = labelSize(lang.name(s.title), r, islandW).F;
      down = Math.max(down, up + r + F * 2.5 + r * 1.22 + 4); // 札の下のはしと、はたの上のはしの間を、4あける
    });
    const spots = isl.slots.map(function (s, k) {
      return { key: s.key, built: s.built, boss: !!s.boss, title: s.title ? lang.name(s.title) : null, island: isl.key, index: k, x: x0 + step * k, y: k % 2 ? down : up, r: r };
    });
    return { spots: spots, bottom: Math.max.apply(null, spots.map(function (s) { return s.y + r + (s.title ? labelSize(s.title, r, islandW).F * 2.5 : 0); })) };
  }

  // 画面の大きさから、島と場所の置き方を決める。横長なら島を横に3つ、縦長なら縦に3つ並べる。
  // 返す値: header（題名の帯の高さ）、islands（島ごとの枠と島の形）、spots（場所ごとの中心・半径）
  function layout(w, h) {
    const header = Math.max(48, Math.min(h * 0.14, 96));
    const wide = w >= h;
    const cellW = wide ? w / 3 : w;
    const cellH = wide ? h - header : (h - header) / 3;
    const islands = [];
    const spots = [];
    ISLANDS.forEach(function (isl, i) {
      const x0 = wide ? cellW * i : 0;
      const y0 = header + (wide ? 0 : cellH * i);
      const nameH = Math.max(30, Math.min(cellH * 0.2, 64)); // 島の名前の帯
      const cx = x0 + cellW / 2;
      const cy = y0 + nameH + (cellH - nameH) / 2;
      const rx = cellW * 0.48;
      const ry = (cellH - nameH) * 0.44;
      const n = isl.slots.length;
      const span = cellW * 0.7;
      const step = span / Math.max(1, n - 1);
      const put = function (r) { return place(isl, wide, cellW, cy, ry, r, cx - span / 2, step); };
      let r = Math.max(MIN_SPOT_R, Math.min(step * 0.43, ry * 0.36, 52));
      let mine = put(r);
      // 下の列を下げても島からはみ出すなら、入るまで札を小さくする（スマホの横長の画面）
      while (wide && r > MIN_SPOT_R && mine.bottom > cy + ry * 0.9) { r = Math.max(MIN_SPOT_R, r - 1); mine = put(r); }
      islands.push({ key: isl.key, name: lang.name(isl.name), x0: x0, y0: y0, w: cellW, h: cellH, nameH: nameH, cx: cx, cy: cy, rx: rx, ry: ry });
      mine.spots.forEach(function (s) { spots.push(s); });
    });
    return { wide: wide, header: header, islands: islands, spots: spots };
  }

  // 題名の札の置き場所（まんなか cx、文字の高さのまんなか y、文字の大きさ F、札の四角 box）。題名の無い場所では null
  function label(lay, s) {
    if (!s.title) return null;
    const isl = lay.islands.find(function (i) { return i.key === s.island; });
    const size = labelSize(s.title, s.r, isl.w), F = size.F, w = size.w;
    const y = s.y + s.r + F * 1.75;
    // 島の枠から出さない（となりの島の題名と重ならない）
    const cx = Math.max(isl.x0 + 4 + w / 2, Math.min(isl.x0 + isl.w - 4 - w / 2, s.x));
    return { cx: cx, y: y, F: F, box: { x: cx - w / 2, y: y - F * 1.25, w: w, h: F * 2.0 } };
  }

  // 攻略のはたの、布の四角（棒は、丸い札の右上のふちに立つ）。
  // スマホの横長の画面では、となりの題名にかかるので、その題名のすぐ下まで下げる
  // perfect: 完璧に攻略したゲームの、特別なはたか（ひとまわり大きい。画面の右のはしから出るときは、ちぢめて、左へ寄せる）
  function flagBox(lay, s, perfect) {
    const u = s.r * 0.57;
    const f = { x: s.x + s.r * 0.8, y: s.y - s.r * 1.22, w: u, h: u };
    if (perfect) {
      const right = Math.max.apply(null, lay.islands.map(function (i) { return i.x0 + i.w; }));
      f.h = u * 1.28;
      f.y -= f.h - u;
      f.w = Math.max(u * 1.15, Math.min(u * 1.43, right - 4 - f.x));
      f.x = Math.min(f.x, right - 4 - f.w);
    }
    lay.spots.forEach(function (o) {
      const b = o.key !== s.key && label(lay, o);
      if (!b) return;
      const t = b.box;
      if (f.x < t.x + t.w && f.x + f.w > t.x && f.y < t.y + t.h && f.y + f.h > t.y) f.y = t.y + t.h + 1;
    });
    return f;
  }

  // ボスのとびらのくぼみ。need: 攻略しておくゲームの数、lit: そのうち攻略したゲームの数
  function door(bossKey, cleared) {
    const isl = ISLANDS.find(function (i) { return i.slots.some(function (s) { return s.boss && s.key === bossKey; }); });
    const others = isl.slots.filter(function (s) { return !s.boss; });
    return { need: others.length, lit: others.filter(function (s) { return cleared.indexOf(s.key) >= 0; }).length };
  }

  // ボスのとびらが開いているか（作ってあって、その島のほかのゲームを全部攻略した）
  function open(bossKey, cleared) {
    const slot = ISLANDS.flatMap(function (i) { return i.slots; }).find(function (s) { return s.boss && s.key === bossKey; });
    const d = door(bossKey, cleared);
    return !!slot && slot.built && d.lit >= d.need;
  }

  // 開いているボスの key の列
  function openBosses(cleared) {
    const out = [];
    ISLANDS.forEach(function (isl) {
      isl.slots.forEach(function (s) { if (s.boss && open(s.key, cleared)) out.push(s.key); });
    });
    return out;
  }

  // 点 p が乗っている場所（無ければ null）
  function spotAt(lay, p) {
    for (let i = 0; i < lay.spots.length; i++) {
      const s = lay.spots[i];
      if (Math.hypot(p.x - s.x, p.y - s.y) <= s.r + 6) return s;
    }
    return null;
  }

  // エンディングの船（左上の海。縦長・横長・スマホのどれでも、ここだけは空いている）。s: 船の半分のはば。本体は ending.js
  function ship(w, h) {
    const s = Math.max(24, Math.min(w, h) * 0.05);
    return { x: s * 1.9, y: s * 2.75, s: s };
  }

  function onShip(w, h, p) {
    const b = ship(w, h);
    return Math.hypot(p.x - b.x, p.y - (b.y - b.s * 0.7)) <= Math.max(44, b.s * 1.7);
  }

  function builtKeys() {
    const out = [];
    ISLANDS.forEach(function (isl) {
      isl.slots.forEach(function (s) { if (s.built) out.push(s.key); });
    });
    return out;
  }

  return { ISLANDS: ISLANDS, MIN_SPOT_R: MIN_SPOT_R, units: units, layout: layout, label: label, flagBox: flagBox, door: door, open: open, openBosses: openBosses, spotAt: spotAt, ship: ship, onShip: onShip, builtKeys: builtKeys };
});
