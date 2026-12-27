// 作品名が1か所にまとまっているかを確かめる（直書きが残ると、改名のときに古い名前の画面ができる）。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const html = read('index.html');
const root = {};
root.self = root;
vm.runInNewContext(read('js/work-name.js'), root);
const NAME = root.Euclid.workName;

test('index.html の <title> と og:title が、作品名と同じ', () => {
  assert.ok(NAME);
  assert.equal(html.match(/<title>([^<]*)<\/title>/)[1], NAME);
  assert.equal(html.match(/<meta property="og:title" content="([^"]*)">/)[1], NAME);
});

test('作品名を、js/work-name.js のほかに直書きしていない', () => {
  const direct = fs.readdirSync(path.join(ROOT, 'js')).filter((f) => f !== 'work-name.js' && read('js/' + f).includes(NAME));
  assert.deepEqual(direct, []);
});

test('英語のときは英語の作品名になり、js/work-name.js のほかに直書きしていない', () => {
  vm.runInNewContext(read('js/lang-en.js') + read('js/lang.js'), root);
  root.Euclid.lang.set('en');
  const en = root.Euclid.workName;
  root.Euclid.lang.set('ja');
  assert.match(en, /^[A-Z][A-Za-z ]+$/);
  assert.equal(root.Euclid.workName, NAME);
  assert.deepEqual(fs.readdirSync(path.join(ROOT, 'js')).filter((f) => f !== 'work-name.js' && read('js/' + f).includes(en)), []);
});

test('作品名を使うどのファイルよりも先に読み込む', () => {
  const files = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(files.slice(0, 3), ['js/work-name.js', 'js/lang-en.js', 'js/lang.js'], 'ことばの切りかえも、使うファイルより先');
});
