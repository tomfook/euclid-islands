// 「夕日のトーテム」の、扉から出てくる友だちの絵（drawFriend）で、人と道具が いっしょに動くかを確かめる。
// ブラウザの代わりに、描いた線の場所と色を控える canvas を渡す。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = { console };
root.self = root.window = root;
vm.createContext(root);
for (const f of ['geometry', 'scenery', 'shadow-levels', 'shadow-art', 'shadow']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'), root, { filename: f });
}
const { drawFriend } = root.Euclid.games.shadow;

const U = 100; // 子どもの高さ
const SKIN = '#e9b48a'; // 手足の色
const TOOL = { 1: '#3d8f8a', 2: '#4a2716', 3: '#d8b25a', 4: '#4a2716' }; // 手がふれる所の色（おめん・さお・ふえ・ぼう）
const DANCES = Array.from({ length: 24 }, (_, k) => (k / 24) * Math.PI * 2);

// 塗り・線ごとに { color, lines: [[点, …], …] } を控える（点は、傾きや移動を済ませたあとの場所）。円は、中心の1点にする
function record(i, dance) {
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [];
  const paints = [];
  let lines = [];
  const at = (x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
  const times = (n) => {
    m = [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
      m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  };
  const ctx = {
    save() { stack.push(m); }, restore() { m = stack.pop(); },
    translate(x, y) { times([1, 0, 0, 1, x, y]); },
    rotate(a) { times([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); },
    beginPath() { lines = []; },
    moveTo(x, y) { lines.push([at(x, y)]); },
    lineTo(x, y) { lines[lines.length - 1].push(at(x, y)); },
    quadraticCurveTo(a, b, x, y) { if (lines.length) lines[lines.length - 1].push(at(x, y)); },
    closePath() { const l = lines[lines.length - 1]; l.push(l[0]); },
    rect(x, y, w, h) { lines.push([at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h), at(x, y)]); },
    arc(x, y) { lines.push([at(x, y)]); }, ellipse(x, y) { lines.push([at(x, y)]); },
    fill() { paints.push({ color: ctx.fillStyle, lines }); }, stroke() { paints.push({ color: ctx.strokeStyle, lines }); },
    fillRect() {},
  };
  drawFriend(ctx, U, i, dance);
  assert.equal(stack.length, 0, 'save と restore の数が合う');
  return paints;
}

// 手の先（肌の色の線の、いちばん先。足は低いので入らない）
function hands(paints) {
  return paints.filter((p) => p.color === SKIN).flatMap((p) => p.lines).map((l) => l[l.length - 1]).filter((p) => p.y < -U * 0.5);
}

function gap(p, a, b) {
  const len = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len)) : 0;
  return Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y));
}

// 手の先から、道具の線までの近さ（子どもの高さを1とする）
function reach(i, dance, hand) {
  const segs = record(i, dance).filter((p) => p.color === TOOL[i]).flatMap((p) => p.lines).filter((l) => l.length > 1);
  return Math.min(...segs.flatMap((l) => l.slice(1).map((b, k) => gap(hand, l[k], b)))) / U;
}

[[1, 2, 'おめん'], [2, 1, 'ちょうちん'], [3, 2, 'ふえ'], [4, 1, 'はた']].forEach(([i, need, name]) => test(`${name}: どの瞬間も、手が道具にふれている`, () => {
  DANCES.forEach((dance) => {
    const near = hands(record(i, dance)).filter((h) => reach(i, dance, h) < 0.045); // 手の太さの半分
    const places = new Set(near.map((h) => `${h.x.toFixed(1)},${h.y.toFixed(1)}`)); // 片手で持つ手は、腕と手の2回描かれる
    assert.ok(places.size >= need, `${name}・${dance.toFixed(2)}: 道具にふれている手が ${places.size}つ（要るのは ${need}つ）`);
  });
}));

test('はなかざりは、体と同じだけ傾く', () => {
  const beads = (dance) => record(5, dance).filter((p) => p.color === '#ff5d8f' || p.color === '#fff3d6').map((p) => p.lines[0][0]);
  const rest = beads(0);
  assert.equal(rest.length, 7);
  DANCES.forEach((dance) => {
    const a = 0.1 * Math.sin(dance);
    beads(dance).forEach((p, k) => {
      const q = { x: rest[k].x * Math.cos(a) - rest[k].y * Math.sin(a), y: rest[k].x * Math.sin(a) + rest[k].y * Math.cos(a) };
      assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 1e-6, `${dance.toFixed(2)}: ${k}こめの花が、体からずれている`);
    });
  });
});

test('たいこは、ゆれない（置いた たいこを、体と手を動かして たたく）', () => {
  const drum = (dance) => record(0, dance).filter((p) => p.color === '#b5402c').map((p) => p.lines);
  assert.equal(drum(0).length, 1);
  DANCES.forEach((dance) => assert.deepEqual(drum(dance), drum(0)));
});
