// 画面に出すことば。日本語（ja）と英語（en）を、ここで切りかえる。
//
// しくみ:
//   - 文は、どのゲームでも日本語で書く。字を描く所（ふだ・ボタンなど）で say() に通すと、英語のときだけ英語になる
//   - 英語は js/lang-en.js の辞書にまとめる。見出しは、日本語の文そのもの。日本語の文を足す・変えるときは、辞書もそろえる
//     （そろっているかは test/lang.test.js が確かめる）
//   - 数やことばが入る文は、見出しに {n}（数）・{s}（歩数。「ぽ」か「ほ」まで含む）・{w}（ことば）と書く。
//     英語には、出てきた順に {1} {2} … で入る。{w} に入ったことばも、辞書にあれば英語にする
//   - 2行の文（\n）は、まとめた見出しが無ければ、1行ずつ引く
//   - 辞書に無い文は、日本語のまま出し、missing に残す（動作確認用）
//   - 選んだことばの保存は progress.js、切りかえるボタンは main.js
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./lang-en.js') : root.Euclid.langEn);
  if (node) {
    module.exports = api;
  } else {
    root.Euclid.lang = api;
  }
})(typeof self !== 'undefined' ? self : this, function (EN) {
  'use strict';

  const JAPANESE = /[\u3001-\u30ff\u4e00-\u9fff\uff01-\uff60]/;
  const SLOT = { n: '(\\d+(?:\\.\\d+)?)', s: '(\\d+)[ぽほ]', w: '([^、。 ]+)' };
  const has = function (key) { return Object.prototype.hasOwnProperty.call(EN, key); };

  // 数やことばが入る見出し
  const patterns = Object.keys(EN).filter(function (k) { return /\{[nsw]\}/.test(k); }).map(function (k) {
    const re = k.split(/\{([nsw])\}/).map(function (part, i) { return i % 2 ? SLOT[part] : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('');
    return { re: new RegExp('^' + re + '$'), en: EN[k] };
  });

  let current = 'ja';
  let memo = {}; // もう訳した文（同じ文を毎コマ描くので、覚えておく）
  const missing = [];

  function now() { return current; }
  function set(lang) { current = lang === 'en' ? 'en' : 'ja'; }

  function translate(text) {
    if (has(text)) return EN[text];
    for (let i = 0; i < patterns.length; i++) {
      const m = patterns[i].re.exec(text);
      if (m) return patterns[i].en.replace(/\{(\d)\}/g, function (_, k) { return JAPANESE.test(m[k]) ? translate(m[k]) : m[k]; });
    }
    if (text.indexOf('\n') >= 0) return text.split('\n').map(function (l) { return JAPANESE.test(l) ? translate(l) : l; }).join('\n');
    if (missing.indexOf(text) < 0) missing.push(text);
    return text;
  }

  // 画面に出す文。日本語のときは、そのまま返す
  function say(text) {
    if (current === 'ja' || !JAPANESE.test(text)) return text;
    if (!Object.prototype.hasOwnProperty.call(memo, text)) memo[text] = translate(text);
    return memo[text];
  }

  // 題名など、[文字, ふりがな] の列（null は あき）を、1つの文にする
  function join(chars) { return chars.map(function (c) { return c ? c[0] : ' '; }).join(''); }
  // その列を、いまのことばの列にする。英語では、全部で1つのかたまり（ふりがなは無い）
  function name(chars) { return current === 'ja' ? chars : [[say(join(chars)), '']]; }

  // 文のはばの見つもり（文字の大きさを1として、少し多め）。canvas で測れない所（*-data.js や、ボタンの字の大きさ）で使う
  function wide(text) {
    return Array.from(text).reduce(function (sum, c) {
      if (c > '\u00ff') return sum + 1;
      return sum + (/[ .,:;'!|()ijlt]/.test(c) ? 0.36 : /[mwMW&]/.test(c) ? 0.94 : /[A-Z]/.test(c) ? 0.76 : 0.62);
    }, 0);
  }

  return { now: now, set: set, say: say, name: name, join: join, wide: wide, missing: missing, JAPANESE: JAPANESE };
});
