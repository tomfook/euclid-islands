// 公開するサイトを組み立てる。使い方: node scripts/build-site.js [出力先。付けなければ _site]
// 出すのは index.html と、そこから読む js/ と、共有用の画像 share.jpg だけ（docs/ やテストは出さない）。
// js/ の名前のうしろに中身から作った印を付ける。古い js/ と新しい js/ が、ブラウザの中で混ざると止まるため（serve.py と同じ理由）。
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function build(out) {
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error('出力先が空ではない: ' + out);
  fs.mkdirSync(path.join(out, 'js'), { recursive: true });
  const files = [];
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/src="(js\/[\w-]+\.js)"/g, function (_, file) {
    const body = fs.readFileSync(path.join(ROOT, file));
    fs.writeFileSync(path.join(out, file), body);
    files.push(file);
    return 'src="' + file + '?v=' + crypto.createHash('sha256').update(body).digest('hex').slice(0, 12) + '"';
  });
  fs.writeFileSync(path.join(out, 'index.html'), html);
  fs.copyFileSync(path.join(ROOT, 'share.jpg'), path.join(out, 'share.jpg'));
  return files;
}

module.exports = { build };

if (require.main === module) {
  const out = path.resolve(process.argv[2] || path.join(ROOT, '_site'));
  console.log(out + ' に、index.html と share.jpg と js/ の ' + build(out).length + ' ファイルを出した');
}
