// 「島の地図」の遊べる場所に、絵が描かれているかを確かめる（絵を足し忘れると、丸が空のまま出る）。
// ブラウザの代わりに、描いた回数だけを数える canvas を渡して、地図を1コマ描かせる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const PAINTS = ['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage', 'putImageData'];

// 描く命令はすべて受け取り、色や線が出る命令（PAINTS）の回数だけを数える
function countingContext(counter) {
  return new Proxy({}, {
    get(target, name) {
      if (name in target) return target[name]; // 代入された fillStyle など
      if (/^create.*Gradient$/.test(name)) return () => ({ addColorStop() {} });
      if (name === 'measureText') return (s) => ({ width: String(s).length * 10 });
      return () => { if (PAINTS.includes(name)) counter.n++; };
    },
  });
}

// index.html と同じ順にスクリプトを読む（絵の一部は、ゲームの側の関数で描く）。起動する main.js は読まない
function loadGames() {
  const root = { console, devicePixelRatio: 1, addEventListener() {}, removeEventListener() {}, cancelAnimationFrame() {} };
  root.self = root.window = root;
  root.requestAnimationFrame = (f) => { root.frame = f; return 1; };
  // 描きためる絵（海と島）の canvas。ここに描いた回数は数えない
  root.document = { createElement: () => ({ getContext: () => countingContext({ n: 0 }) }) };
  vm.createContext(root);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((f) => !f.endsWith('main.js'));
  assert.ok(files.some((f) => f.endsWith('island-map.js')), 'index.html から island-map.js を読めた');
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), root, { filename: f });
  return root;
}

// 地図を1コマ描いたときの、描いた回数
// 全部攻略したことにして描く（ボスは、開いたとびらの中に景色を描く）
function paintsOfMap(root) {
  const counter = { n: 0 };
  const ctx = countingContext(counter);
  const canvas = {
    getContext: () => ctx, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
    addEventListener() {}, removeEventListener() {},
  };
  const map = root.Euclid.games.islandMap.create(canvas, { cleared: root.Euclid.islandMapData.builtKeys() });
  root.frame(1000);
  map.destroy();
  return counter.n;
}

test('遊べる場所には、どれも絵がある', () => {
  const root = loadGames();
  const built = root.Euclid.islandMapData.ISLANDS.flatMap((i) => i.slots).filter((s) => s.built);
  assert.ok(built.length >= 7);
  const all = paintsOfMap(root);
  assert.equal(paintsOfMap(root), all, '同じ地図なら、描く回数は毎回同じ');
  const missing = built.map((slot) => slot.key).filter((key) => {
    // その場所だけ、絵の無い名前に差しかえて描く。回数が減らなければ、もとから絵が無い
    const slot = built.find((s) => s.key === key);
    slot.key = '(絵の無い名前)';
    const without = paintsOfMap(root);
    slot.key = key;
    return all <= without;
  });
  assert.equal(missing.length, 0, 'js/island-map.js の drawIcon（ボスは drawBossScene）に絵が無い: ' + missing.join(', '));
});
