// 公開するサイトの組み立て（scripts/build-site.js）
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build } = require('../scripts/build-site.js');

const ROOT = path.resolve(__dirname, '..');

test('公開するのは index.html と js/ だけで、js/ は1つも欠けず、どれにも印が付く', (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  build(out);
  assert.deepStrictEqual(fs.readdirSync(out).sort(), ['index.html', 'js']);
  assert.deepStrictEqual(fs.readdirSync(path.join(out, 'js')).sort(), fs.readdirSync(path.join(ROOT, 'js')).sort());
  const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  const all = html.match(/<script src=/g).length;
  assert.strictEqual(html.match(/<script src="js\/[\w-]+\.js\?v=[0-9a-f]{12}"/g).length, all);
  assert.throws(() => build(out), /空ではない/);
});
