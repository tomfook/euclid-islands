// エンディングの楽譜と、効果音の時刻。DOM にも音の部品にも触れないので、Node で確かめられる。鳴らすのは ending-sound.js。
// 曲は、この作品のために作ったもの（歌いだしは ソ・ド・レ・ミ）。見送りは行進曲、夜は花火に合わせてゆっくり、夜明けはオルゴール。
//
// できごと: { t: 場面が始まってからの秒, v: 音色, n: 音の高さ（MIDI の番号。無いものもある）, d: 長さ, g: 強さ（0〜1） }
(function (root, factory) {
  'use strict';
  const data = typeof module === 'object' && module.exports ? require('./ending-data.js') : root.Euclid.endingData;
  const api = factory(data);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.Euclid = root.Euclid || {}; root.Euclid.endingScore = api; }
})(typeof self !== 'undefined' ? self : this, function (data) {
  'use strict';

  const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  // 'C5' → 72
  function midi(name) { return NAMES[name[0]] + (name[1] === '#' ? 1 : 0) + 12 * (Number(name[name.length - 1]) + 1); }

  const CHORDS = { C: ['C', 'E', 'G'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], Am: ['A', 'C', 'E'] };
  // 和音の音を、下の音 low（MIDI）から上へ n こ
  function chord(name, low, n) {
    const set = CHORDS[name].map(function (c) { return NAMES[c]; }), out = [];
    for (let m = low; out.length < n; m++) if (set.indexOf(m % 12) >= 0) out.push(m);
    return out;
  }
  function root0(name, low) { let m = low; while (m % 12 !== NAMES[CHORDS[name][0]]) m++; return m; }

  // 'G4/.5 C5/1 -/1' → 拍と音の列。- は休み
  function line(text, beat0) {
    let b = beat0 || 0;
    return text.trim().split(/\s+/).map(function (w) {
      const q = w.split('/'), out = { b: b, d: Number(q[1]), n: q[0] === '-' ? null : midi(q[0]) };
      b += out.d;
      return out;
    }).filter(function (e) { return e.n !== null; });
  }

  // 歌（見送り。6小節・24拍）と、その和音 [拍, 名前]
  const MARCH = 'G4/.5 G4/.5 C5/1 D5/.5 C5/.5 E5/1  F5/.5 E5/.5 D5/1 B4/.5 C5/.5 D5/1  G4/.5 G4/.5 C5/1 D5/.5 C5/.5 E5/1  F5/.5 G5/.5 A5/1 G5/.5 F5/.5 D5/1  E5/.5 C5/.5 A4/.5 C5/.5 F5/.5 E5/.5 C5/1  D5/.5 E5/.5 D5/.5 B4/.5 C5/2';
  const MARCH_CHORDS = [[0, 'C'], [4, 'F'], [6, 'G'], [8, 'C'], [12, 'F'], [14, 'G'], [16, 'Am'], [18, 'F'], [20, 'G'], [22, 'C']];
  // 花火の夜。0拍めが、1発めの開く時刻。はじめの8つの音が、はじめの8発、つぎの3つがボス。16拍めで、11発がいっせいに光る
  const NIGHT = 'G4/1 C5/1 D5/1 E5/1  F5/1 E5/1 D5/1 G5/1  C6/2 A5/2  B5/2 G5/.5 A5/.5 B5/.5 D6/.5  G5/1 C6/1 D6/1 E6/1  F6/1 E6/1 D6/1 B5/1  C6/4';
  const NIGHT_CHORDS = [[0, 'C', 4], [4, 'F', 2], [6, 'G', 2], [8, 'Am', 2], [10, 'F', 2], [12, 'G', 4], [16, 'C', 4], [20, 'F', 2], [22, 'G', 2], [24, 'C', 4]];
  // 夜明けのオルゴール（16拍のくり返し）
  const DAWN = 'G5/1 C6/1 D6/1 E6/1  F6/1.5 E6/.5 D6/2  E6/1 C6/1 A5/1 C6/1  D6/1 B5/1 C6/2';
  const DAWN_CHORDS = [[0, 'C', 4], [4, 'F', 2], [6, 'G', 2], [8, 'Am', 2], [10, 'F', 2], [12, 'G', 2], [14, 'C', 2]];

  // 帆の高さ（0〜1）が、そのまま音の高さになる。3回で、2オクターブとちょっと上がる
  const LADDER = 'C4 D4 E4 G4 A4 C5 D5 E5 G5 A5 C6 D6 E6 G6'.split(' ').map(midi);

  // 夜明けの字の音（1文字に1つ）。さわったときも、同じ音で鳴る（ending-tap.js）
  const LETTERS = ['G5', 'C6', 'D6', 'E6', 'G6', 'C7'].map(midi);
  const GOLD_LETTERS = ['G5', 'C6', 'E6', 'G6', 'C7'].map(midi); // 金の船出の字
  // さいごの字の音の列。英語では字の数が変わるので、字の数に合うほうを使う
  function tones(gold) { return data.letters(1, 1, gold).length === GOLD_LETTERS.length ? GOLD_LETTERS : LETTERS; }

  function add(out, t, v, n, d, g) { out.push({ t: t, v: v, n: n, d: d, g: g }); }
  function strum(out, t, v, ns, d, g, gap) { ns.forEach(function (n, i) { add(out, t + i * (gap || 0), v, n, d, g); }); }

  // はたの光が、船に1つずつ着く。着くたびに、1つ高い音
  function lift() {
    const out = [], L = data.LIFT;
    data.KEYS.forEach(function (_, i) {
      const go = L.FIRST + i * L.STEP;
      add(out, go, 'air', 84 + i, 0.5, 0.12);
      add(out, go + L.FLY, 'bell', LADDER[i + 2], 1, 0.5);
    });
    strum(out, 0.1, 'pad', [48, 55, 60, 64], 2.6, 0.22);
    strum(out, L.FIRST + 10 * L.STEP + L.FLY + 0.1, 'harp', [72, 76, 79, 84, 88, 91], 1, 0.3, 0.05);
    return out;
  }

  // 港。つなを引くまで、小さくくり返す（bars 小節ぶん作る）
  function port(bars) {
    const out = [], B = data.BEAT.SHORE;
    for (let k = 0; k < bars; k++) {
      const t = k * 4 * B, c = ['C', 'F', 'C', 'G'][k % 4], ns = chord(c, 60, 4);
      add(out, t, 'bass', root0(c, 36), B * 1.6, 0.3);
      add(out, t + 2 * B, 'bass', root0(c, 36), B * 1.6, 0.22);
      [0, 2, 1, 2, 3, 2, 1, 2].forEach(function (j, i) { add(out, t + (i * B) / 2, 'marimba', ns[j], 0.3, i % 4 === 0 ? 0.24 : 0.15); });
      if (k % 4 === 1) add(out, t + B, 'gull', null, 0.6, 0.2);
    }
    return out;
  }

  // 帆が上がりきった。ダン! パパパ パーン
  function up() {
    const out = [], B = data.BEAT.SHORE, GO = data.PORT.GO, third = B / 3;
    add(out, 0, 'crash', null, 1.8, 0.7); add(out, 0, 'taiko', null, 0.5, 0.9); add(out, 0, 'pop', null, 0.2, 0.9); add(out, 0.05, 'pop', null, 0.2, 0.7);
    strum(out, 0, 'brass', [55, 60, 64, 67, 72], B * 0.8, 0.5);
    strum(out, 0, 'harp', [60, 64, 67, 72, 76, 79, 84, 88, 91, 96], 1, 0.35, 0.03);
    [0, 1, 2].forEach(function (i) { strum(out, GO - B + i * third, 'brass', [67, 72], third * 0.8, 0.45); add(out, GO - B + i * third, 'snare', null, 0.1, 0.35 + i * 0.12); });
    add(out, GO, 'crash', null, 2.2, 0.8); add(out, GO, 'taiko', null, 0.5, 1); add(out, GO, 'pop', null, 0.2, 0.9); add(out, GO + 0.06, 'pop', null, 0.2, 0.7);
    strum(out, GO, 'brass', [60, 64, 67, 72, 76], B * 1.9, 0.6);
    strum(out, GO + 2 * B, 'brass', [59, 62, 65, 67, 74], B * 1.4, 0.5);
    strum(out, GO + 3.5 * B, 'brass', [59, 62, 67, 74, 79], B * 1.3, 0.55);
    strum(out, 0, 'pad', [48, 55, 60, 64], GO + 2 * B, 0.3);
    strum(out, GO + 2 * B, 'pad', [43, 55, 59, 65], 3 * B, 0.3);
    add(out, GO, 'bass', 36, B * 1.8, 0.5); add(out, GO + 2 * B, 'bass', 43, B * 2.6, 0.5);
    for (let i = 0; i < 8; i++) add(out, GO + 3 * B + (i * B) / 4, 'snare', null, 0.1, 0.12 + i * 0.045);
    add(out, 0.25, 'gull', null, 0.6, 0.4); add(out, 0.6, 'gull', null, 0.6, 0.3); add(out, GO + 0.1, 'splash', null, 0.9, 0.35);
    return out;
  }

  // 見送り。島を1つ通るたびに、楽器がふえる（カニ: 木の音、竜とカモメ: ふえ、まつり: たいことラッパ）
  function shore(w, h) {
    const out = [], B = data.BEAT.SHORE;
    line(MARCH).forEach(function (e) {
      const t = e.b * B, d = e.d * B, part = Math.floor(e.b / 8);
      add(out, t, 'marimba', e.n + 12, d, part === 0 ? 0.42 : 0.24);
      add(out, t, 'marimba', e.n, d, part === 0 ? 0.36 : 0.2);
      if (part >= 1) add(out, t, 'flute', e.n + 12, d * 0.95, part === 1 ? 0.3 : 0.22);
      if (part === 2) { add(out, t, 'brass', e.n, d * 0.85, 0.42); add(out, t, 'bell', e.n + 24, d, 0.14); }
    });
    MARCH_CHORDS.forEach(function (c, i) {
      const end = i + 1 < MARCH_CHORDS.length ? MARCH_CHORDS[i + 1][0] : 24, t = c[0] * B, d = (end - c[0]) * B;
      strum(out, t, 'pad', chord(c[1], 55, 3), d, c[0] < 8 ? 0.14 : c[0] < 16 ? 0.22 : 0.3);
      for (let b = c[0]; b < end; b++) {
        add(out, b * B, 'bass', b % 2 ? root0(c[1], 36) + 7 : root0(c[1], 36), B * 0.8, 0.42);
        strum(out, (b + 0.5) * B, 'marimba', chord(c[1], 60, 3), B * 0.3, 0.12);
      }
    });
    for (let b = 0; b < 24; b++) {
      const part = Math.floor(b / 8);
      [0, 0.5, 0.75].forEach(function (q) { if (q === 0 || b % 2) add(out, (b + q) * B, 'wood', q ? 88 : 84, 0.05, 0.26); }); // カニのはさみ
      if (part >= 1) [0, 0.5].forEach(function (q) { add(out, (b + q) * B, 'shaker', null, 0.05, q ? 0.2 : 0.11); });
      add(out, b * B, b % 2 ? 'snare' : 'kick', null, 0.12, b % 2 ? 0.1 + part * 0.07 : 0.4);
      if (part === 2) { add(out, b * B, 'taiko', null, 0.4, b % 2 ? 0.45 : 0.75); if (b % 2) { add(out, (b + 0.5) * B, 'taiko', null, 0.3, 0.4); } }
    }
    add(out, 16 * B, 'crash', null, 1.6, 0.45);
    add(out, 22 * B, 'crash', null, 2.2, 0.6);
    [0, 1, 2].forEach(function (i) { const t = data.passAt(w, h, i) - 0.6; add(out, t, 'pop', null, 0.2, 0.6); add(out, t + 0.08, 'pop', null, 0.2, 0.45); });
    [4.6, 6.2].forEach(function (t) { add(out, t, 'gull', null, 0.6, 0.22); });
    for (let b = 2; b < 23; b += 3) add(out, b * B, 'splash', null, 0.5, 0.13);
    add(out, data.winkAt(w, h), 'bell', 96, 0.4, 0.3); // 石像の片目
    return out;
  }

  // 花火の夜
  function night() {
    const out = [], F = data.FIRE, B = data.BEAT.NIGHT, T0 = data.BEAT.FIRST_OPEN, at = function (b) { return T0 + b * B; };
    strum(out, 0, 'pad', [48, 55, 62, 64], T0, 0.2);
    data.ORDER.forEach(function (_, i) {
      const boss = i >= data.SMALL, go = data.fireAt(i);
      add(out, go, 'whistle', null, F.RISE, boss ? 0.3 : 0.2);
      add(out, go + F.RISE, boss ? 'boomBig' : 'boom', null, boss ? 1.8 : 1, boss ? 0.95 : 0.7);
    });
    line(NIGHT).forEach(function (e) {
      const t = at(e.b), d = e.d * B, full = e.b >= 16;
      if (e.b < 24) strum(out, t, 'bell', [e.n, e.n + 12], d + 0.6, full ? 0.34 : 0.3);
      strum(out, t, 'violin', full ? [e.n - 12, e.n] : [e.n], d, full ? 0.55 : e.b < 8 ? 0.15 : 0.24);
      if (full && e.b < 24) strum(out, t, 'brass', [e.n - 12, e.n - 24], d * 0.95, 0.7);
      if (e.b >= 8 && e.b < 14) add(out, t, 'brass', e.n - 12, d * 0.8, 0.4);
    });
    NIGHT_CHORDS.forEach(function (c) {
      const t = at(c[0]), d = c[2] * B, full = c[0] >= 16 && c[0] < 24;
      strum(out, t, 'pad', chord(c[1], 52, 4), d, full ? 0.5 : c[0] < 8 ? 0.15 : 0.22);
      add(out, t, 'bass', root0(c[1], 31), d * 0.95, full ? 0.75 : c[0] < 8 ? 0.2 : 0.3);
      for (let i = 0; i < c[2] * 2 && c[0] < 24; i++) add(out, t + (i * B) / 2, 'harp', chord(c[1], 60, 6)[[0, 1, 2, 3, 4, 3, 2, 1][i % 8]], 0.6, full ? 0.3 : 0.13);
      if (full) for (let i = 0; i < c[2]; i++) add(out, t + i * B, i % 2 ? 'snare' : 'taiko', null, 0.4, i % 2 ? 0.32 : 0.95);
    });
    for (let i = 0; i < 24; i++) add(out, at(13) + (i * 3 * B) / 24, 'snare', null, 0.09, 0.03 + 0.3 * Math.pow(i / 23, 1.7)); // 小だいこが、だんだん大きく
    add(out, F.ALL, 'crash', null, 3, 0.95); add(out, F.ALL, 'boomBig', null, 2, 1); add(out, F.ALL + 0.12, 'boom', null, 1.2, 0.6); add(out, F.ALL + 0.26, 'boom', null, 1.2, 0.5);
    add(out, F.ALL + 0.2, 'crackle', null, 2.6, 0.5); // しだれ柳
    add(out, at(24), 'crash', null, 2.6, 0.35);
    strum(out, at(24), 'harp', [72, 76, 79, 84, 88, 91, 96], 1, 0.22, 0.09);
    return out;
  }

  // 夜明け。さいごの字は、1文字に1つの音。ボタンを押すまで、オルゴールがくり返す（loops 回ぶん作る）
  function dawn(loops, gold) {
    const out = [], B = data.BEAT.NIGHT, T0 = data.DAWN.TEXT;
    strum(out, 0, 'pad', [48, 55, 60, 64], T0, 0.2);
    tones(gold).forEach(function (n, i) { add(out, T0 + i * data.DAWN.LETTER, 'bell', n, 1.2, 0.5); add(out, T0 + i * data.DAWN.LETTER, 'marimba', n, 0.4, 0.3); });
    for (let k = 0; k < loops; k++) {
      const t0 = T0 + (2 + k * 18) * B; // くり返しのあいだに、2拍あける
      line(DAWN).forEach(function (e) { add(out, t0 + e.b * B, 'box', e.n, e.d * B + 0.5, 0.4); });
      DAWN_CHORDS.forEach(function (c) {
        const t = t0 + c[0] * B, d = c[2] * B;
        strum(out, t, 'pad', chord(c[1], 52, 4), d, 0.17);
        add(out, t, 'bass', root0(c[1], 36), d * 0.9, 0.22);
        for (let i = 0; i < c[2] * 2; i++) add(out, t + (i * B) / 2, 'box', chord(c[1], 72, 4)[[0, 1, 2, 1][i % 4]] - 12, 0.5, 0.13);
      });
      add(out, t0 + 3 * B, 'gull', null, 0.6, 0.16);
      add(out, t0 + 10 * B, 'gull', null, 0.6, 0.12);
    }
    return out;
  }

  // くり返す場面。start: くり返しの頭の時刻、len: 1回の長さ（秒）。1回ぶんだけ作り、あとは event が時刻をずらして返す（待っていても、曲が終わらない）
  const LOOP = {
    port: { start: 0, len: 16 * data.BEAT.SHORE },
    dawn: { start: data.DAWN.TEXT + 2 * data.BEAT.NIGHT, len: 18 * data.BEAT.NIGHT }, // さいごの字の音は、くり返さない
  };

  // sheet（build の返り値）の、場面 name の i 番めの音。くり返さない場面では、終わると null
  function event(sheet, name, i) {
    const list = sheet[name], loop = LOOP[name];
    if (!list) return null;
    if (i < list.length) return list[i];
    if (!loop) return null;
    const from = list.findIndex(function (e) { return e.t >= loop.start - 1e-6; }), n = list.length - from;
    const e = list[from + ((i - from) % n)];
    return Object.assign({}, e, { t: e.t + Math.floor((i - from) / n) * loop.len });
  }

  // 金の船出で、上に重ねる音（曲と長さは変えない。夜明けは、くり返しの頭より前にだけ足す）
  function gild(all, w, h) {
    const L = data.LIFT, F = data.FIRE, B = data.BEAT.SHORE, N = data.BEAT.NIGHT, T0 = data.BEAT.FIRST_OPEN, D0 = data.DAWN.TEXT;
    const run = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
    // 11この星がそろって、船が金になる
    const t0 = L.FIRST + 10 * L.STEP + L.FLY - 0.1;
    strum(all.lift, t0, 'harp', run, 1.2, 0.45, 0.045); strum(all.lift, t0 + 0.45, 'bell', [84, 88, 91, 96], 1.6, 0.4, 0.03); strum(all.lift, t0 + 0.45, 'brass', [60, 64, 67, 72], 0.35, 0.4); add(all.lift, t0 + 0.45, 'crash', null, 1.8, 0.4);
    // 帆が上がる
    [0, data.PORT.GO].forEach(function (t) { strum(all.up, t, 'bell', [84, 88, 91, 96], 1.6, 0.32, 0.04); strum(all.up, t + 0.1, 'harp', run, 1, 0.3, 0.04); });
    // 見送り。はじめから、すずとラッパが歌う
    line(MARCH).forEach(function (e) { add(all.shore, e.b * B, 'bell', e.n + 12, e.d * B, 0.24); if (e.b < 16) add(all.shore, e.b * B, 'brass', e.n, e.d * B * 0.85, 0.26); });
    const s0 = data.passAt(w, h, 0) - 0.1; // 石像が金になる
    strum(all.shore, s0, 'harp', [79, 84, 88, 91, 96], 1, 0.4, 0.06); add(all.shore, s0 + 0.3, 'bell', 100, 1, 0.3);
    // 花火。1発ごとに、すず。さいごは、ラッパがもう1段高く歌い、金の雨のあいだ、すずが降る
    data.ORDER.forEach(function (_, i) { const t = data.fireAt(i) + F.RISE; strum(all.night, t + 0.12, 'bell', [84 + [0, 4, 7][i % 3], 96], 0.9, 0.2, 0.09); add(all.night, t + 0.3, 'crackle', null, 0.9, 0.35); });
    line(NIGHT).forEach(function (e) { if (e.b >= 16 && e.b < 24) { add(all.night, T0 + e.b * N, 'brass', e.n, e.d * N * 0.95, 0.55); add(all.night, T0 + e.b * N, 'flute', e.n + 12, e.d * N * 0.95, 0.3); } });
    for (let i = 0; i < 17; i++) add(all.night, F.ALL + 0.5 + i * N / 2, 'box', [96, 91, 88, 93, 84][i % 5], 0.8, 0.26 * (1 - i / 26));
    // 夜明け。さいごの字で、ラッパがひびく
    const d0 = D0 + (tones(true).length - 1) * data.DAWN.LETTER;
    strum(all.dawn, d0, 'brass', [60, 64, 67, 72, 76], N * 1.1, 0.5); strum(all.dawn, d0, 'harp', run, 1.2, 0.35, 0.04); add(all.dawn, d0, 'crash', null, 2.2, 0.45); add(all.dawn, d0, 'taiko', null, 0.5, 0.7);
  }

  // w, h: 画面の大きさ、gold: 金の船出か
  function build(w, h, gold) {
    const all = { lift: lift(), port: port(4), up: up(), shore: shore(w, h), night: night(), dawn: dawn(1, gold) };
    if (gold) gild(all, w, h);
    Object.keys(all).forEach(function (k) { all[k].sort(function (a, b) { return a.t - b.t; }); });
    return all;
  }

  // 帆が hoist まで上がったときの、音の高さ（はしごの何段めか）
  function rung(hoist) { return Math.min(LADDER.length - 1, Math.floor(hoist * LADDER.length)); }

  return { build: build, event: event, LOOP: LOOP, port: port, dawn: dawn, midi: midi, chord: chord, line: line, LADDER: LADDER, LETTERS: LETTERS, GOLD_LETTERS: GOLD_LETTERS, tones: tones, rung: rung, MARCH: MARCH, MARCH_CHORDS: MARCH_CHORDS, NIGHT: NIGHT, NIGHT_CHORDS: NIGHT_CHORDS, DAWN: DAWN, DAWN_CHORDS: DAWN_CHORDS };
});
