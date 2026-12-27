// タブレットへの配信（serve.py）の、攻略ずみで配る指定（--cleared）
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const map = require('../js/island-map-data.js');
const progress = require('../js/progress.js');

const ROOT = path.resolve(__dirname, '..');
const py = (code) => spawnSync('python3', ['-B', '-c', 'import serve, sys\n' + code], { cwd: ROOT, encoding: 'utf8' });
const BOSSES = ['shoot', 'rail', 'pythagoras'];

// 配るページの、js/ より前に足した <script> を動かして、残る記録を読む
function record(argument) {
  const r = py(`sys.stdout.buffer.write(serve.page(serve.arguments(${JSON.stringify(argument)}).cleared))`);
  assert.strictEqual(r.status, 0, r.stderr);
  const first = r.stdout.slice(0, r.stdout.indexOf('<script src="js/')).match(/<script>([\s\S]*?)<\/script>/);
  if (!first) return null;
  const kept = new Map();
  const localStorage = { setItem: (k, v) => kept.set(k, v), getItem: (k) => (kept.has(k) ? kept.get(k) : null) };
  vm.runInNewContext(first[1], { localStorage });
  return progress.create(() => localStorage);
}

test('--cleared は、11本とも攻略ずみにして、船だけがこれから来る', () => {
  const p = record(['--cleared']);
  assert.deepStrictEqual(p.list().sort(), map.builtKeys().slice().sort());
  assert.deepStrictEqual(p.doorsSeen().sort(), BOSSES.slice().sort());
  assert.deepStrictEqual(p.endingSeen(), []);
});

test('--cleared=名前 は、その分だけ攻略ずみにして、とびらが開く動きを残す', () => {
  const p = record(['--cleared=fold,shadow,tile']);
  assert.deepStrictEqual(p.list(), ['fold', 'shadow', 'tile']);
  assert.deepStrictEqual(map.openBosses(p.list()), ['pythagoras']);
  assert.deepStrictEqual(p.doorsSeen(), []);
});

test('付けなければ何も足さず、いつもの記録と混ざらないようにポートを分け、無い名前は断る', () => {
  assert.strictEqual(record([]), null);
  assert.strictEqual(py("print(serve.arguments([]).port, serve.arguments(['--cleared']).port, serve.arguments(['8100', '--cleared']).port)").stdout.trim(), '8000 8001 8100');
  const wrong = py("serve.arguments(['--cleared=fold,nothing'])");
  assert.notStrictEqual(wrong.status, 0);
  assert.match(wrong.stderr, /nothing/);
});
