// 公開するサイトの組み立て（scripts/build-site.js）
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build } = require('../scripts/build-site.js');

const ROOT = path.resolve(__dirname, '..');

test('公開するのは index.html と js/ と共有用の画像だけで、js/ は1つも欠けず、どれにも印が付く', (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  build(out);
  assert.deepStrictEqual(fs.readdirSync(out).sort(), ['index.html', 'js', 'share.jpg']);
  assert.deepStrictEqual(fs.readdirSync(path.join(out, 'js')).sort(), fs.readdirSync(path.join(ROOT, 'js')).sort());
  const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  const all = html.match(/<script src=/g).length;
  assert.strictEqual(html.match(/<script src="js\/[\w-]+\.js\?v=[0-9a-f]{12}"/g).length, all);
  assert.throws(() => build(out), /空ではない/);
});

test('リンクを貼ったときに出る絵が、公開するファイルを指し、書いてある大きさと同じ', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const meta = (name) => html.match(new RegExp('<meta (?:name|property)="' + name + '" content="([^"]+)">'))[1];
  const site = html.match(/<link rel="canonical" href="([^"]+)">/)[1];
  assert.strictEqual(meta('og:url'), site);
  assert.strictEqual(meta('og:image'), site + 'share.jpg');
  assert.strictEqual(meta('og:description'), meta('description'));
  // JPEG の大きさは、SOF0（FFC0）か SOF2（FFC2）の印のうしろに、高さ・はばの順で入っている
  const jpg = fs.readFileSync(path.join(ROOT, 'share.jpg'));
  let at = 2;
  while (jpg[at + 1] !== 0xc0 && jpg[at + 1] !== 0xc2) {
    assert.ok(jpg[at] === 0xff && at < jpg.length, 'JPEG として読める');
    at += 2 + jpg.readUInt16BE(at + 2);
  }
  assert.deepStrictEqual([jpg.readUInt16BE(at + 7), jpg.readUInt16BE(at + 5)], [Number(meta('og:image:width')), Number(meta('og:image:height'))]);
});
