// 共有用の画像 share.jpg を、いまのタイトル画面から作る。使い方: node scripts/share-image.js [出力先。付けなければ share.jpg]
// リンクを note や SNS に貼ったときに出る絵（index.html の og:image）。題名やタイトル画面の絵を変えたら、作り直す。
// 「npm install」と Chrome が要る（通しプレイと同じ）。
'use strict';
const path = require('node:path');
const run = require('../e2e/run.js');

const ROOT = path.resolve(__dirname, '..');
const SIZE = { width: 1200, height: 630 }; // index.html の og:image:width / height と同じ

run(async (browser) => {
  const out = path.resolve(process.argv[2] || path.join(ROOT, 'share.jpg'));
  const page = await browser.newPage();
  await page.setViewport(SIZE);
  await page.goto('file://' + path.join(ROOT, 'index.html') + '?lang=ja&seed=7');
  await page.waitForFunction(() => Euclid.screen === 'title' && Euclid.current.debug.buttonShown(), { timeout: 8000 });
  // 絵だけを写す。canvas の上に重ねたボタンは、かくす
  await page.addStyleTag({ content: 'body > :not(canvas) { display: none !important; }' });
  await new Promise((r) => setTimeout(r, 600));
  await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
  console.log(out + ' を作った');
});
