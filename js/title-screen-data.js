// 「タイトル画面」の置き場所と時間。DOM に触れないので Node でも検証できる。
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.titleScreenData = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CHARS = 6; // 題名の文字の数
  const PITCH = 1.04; // 題名の文字の間（文字の大きさを1として）
  const RUBY = { up: 0.66, size: 0.2 }; // ふりがなの高さと大きさ（同じ）
  const BOB = 0.03; // 題名の文字が上下にゆれる幅（同じ）
  const DRIFT = 0.02; // 船が左右にゆれる幅（画面のはばを1として）

  const BUTTON_AT = 1.0; // はじめるボタンが出るまで（秒）
  // はじめるボタンを押してから（秒）
  const SAIL = 1.3; // 船が島に着くまで
  const ZOOM = 1.5; // 島が大きくなりきるまで
  const ARRIVE = 1.0; // 地図が下から見えはじめる
  const FADE = 0.6; // そこから、タイトル画面が消えきるまで

  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  // 画面の大きさから、題名・島・船・ボタンの置き方を決める
  function layout(w, h) {
    const wide = w >= h;
    const horizon = h * (wide ? 0.6 : 0.52);
    const r = clamp(Math.min(w, h) * 0.07, 34, 56);
    return {
      wide: wide,
      horizon: horizon,
      title: { x: w / 2, y: h * (wide ? 0.19 : 0.2), F: Math.min(w / 7.2, h * 0.19) },
      // 左から、円・鏡・形の島（島の地図と同じ順）。s: 島のはばの約半分
      islands: [0.2, 0.5, 0.8].map(function (x, i) {
        return { x: x * w, y: horizon + (i === 1 ? 0 : h * 0.012), s: Math.min(w * 0.135, h * 0.2) };
      }),
      boat: { x: w * (wide ? 0.3 : 0.36), y: h * (wide ? 0.8 : 0.74), u: Math.min(w, h) * 0.085 },
      dock: { x: w / 2, y: horizon + h * 0.05 }, // 船が着く所
      gull: { x: w * (wide ? 0.74 : 0.72), y: h * (wide ? 0.4 : 0.36) },
      button: { x: w / 2, y: h - r - clamp(h * 0.05, 18, 60), r: r },
    };
  }

  function onButton(lay, p) {
    return Math.hypot(p.x - lay.button.x, p.y - lay.button.y) <= lay.button.r + 10;
  }

  return {
    CHARS: CHARS, PITCH: PITCH, RUBY: RUBY, BOB: BOB, DRIFT: DRIFT,
    BUTTON_AT: BUTTON_AT, SAIL: SAIL, ZOOM: ZOOM, ARRIVE: ARRIVE, FADE: FADE,
    layout: layout, onButton: onButton,
  };
});
