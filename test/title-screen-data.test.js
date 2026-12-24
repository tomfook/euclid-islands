// 「タイトル画面」の置き場所を数値で確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const T = require('../js/title-screen-data.js');

// 横長・縦長のタブレット、PC、スマホ（縦・横）、ほぼ正方形
const SIZES = [[1280, 800], [1180, 820], [820, 1180], [1024, 768], [768, 1024], [1366, 1024], [390, 844], [844, 390], [1920, 1080], [801, 800], [800, 801]];

test('題名の文字の数が、作品名と同じで、漢字にはふりがながある', () => {
  const root = {};
  root.self = root;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/work-name.js'), 'utf8'), root);
  const chars = root.Euclid.workNameChars;
  assert.equal(chars.length, T.CHARS);
  for (const [c, ruby] of chars) assert.equal(/\p{Script=Han}/u.test(c), ruby !== '', c);
});

for (const [w, h] of SIZES) {
  test(`${w}x${h}: 題名・島・船・ボタンが画面の中にあり、重ならない`, () => {
    const lay = T.layout(w, h);
    const { title: t, button: b, boat } = lay;
    // 題名（ふちどりは文字の外へ 0.065）
    const half = ((T.CHARS - 1) / 2 * T.PITCH + 0.5 + 0.065) * t.F;
    assert.ok(t.x - half >= 0 && t.x + half <= w, '題名が横にはみ出す');
    const ruby = Math.max(11, t.F * T.RUBY.size);
    assert.ok(t.y - t.F * (T.RUBY.up + T.BOB) - ruby / 2 >= 0, 'ふりがなが上にはみ出す');
    const nameBottom = t.y + t.F * (0.5 + 0.1 + T.BOB);
    for (const isl of lay.islands) {
      assert.ok(isl.y - isl.s * 0.98 > nameBottom, '島の山が題名に重なる');
      assert.ok(isl.x - isl.s * 1.15 >= 0 && isl.x + isl.s * 1.15 <= w, '島が横にはみ出す');
    }
    // ボタンは指で押せる大きさで、画面の中
    assert.ok(b.r >= 30 && b.y + b.r <= h && b.x - b.r >= 0);
    assert.ok(T.onButton(lay, b) && !T.onButton(lay, { x: b.x + b.r + 12, y: b.y }));
    // 船が右へいちばんゆれても、ボタンに重ならない
    const bx = boat.x + T.DRIFT * w;
    for (const [dx, dy] of [[1.2, -0.18], [1.0, 0.2], [0.6, 0.42], [0, 0.42]]) {
      const d = Math.hypot(bx + dx * boat.u - b.x, boat.y + dy * boat.u - b.y);
      assert.ok(d > b.r, `船がボタンに重なる（${d.toFixed(0)} と ${b.r.toFixed(0)}）`);
    }
    assert.ok(boat.x - T.DRIFT * w - boat.u * 1.5 >= 0 && boat.y - boat.u * 1.75 > lay.horizon - h * 0.05);
  });
}

test('船が着いてから地図が見えはじめ、2秒以内に切りかわる', () => {
  assert.ok(T.ARRIVE + T.FADE >= T.SAIL && T.ARRIVE + T.FADE <= 2);
});
