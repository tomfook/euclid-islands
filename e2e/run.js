// 通しプレイの起動と後始末。play(browser) が途中で失敗しても、ブラウザを必ず閉じる。
//
// 閉じずに終わると、Chrome の一時ファイル（1回で約100MB）が /tmp に残り、たまると /tmp がいっぱいになって落ちる。
// process.exit() は finally を飛ばすので、play の中では使わない。失敗は例外か process.exitCode = 1 で伝える。
//
// 通しプレイを書く・直す前に読む: knowledge/debugging/HEADLESS_BROWSER_VERIFICATION.md の「起動と、毎回確かめる項目」（シードと画面の大きさを変えて流す、など）と「Canvas の色をピクセルで読むテスト」。
'use strict';
const puppeteer = require('puppeteer-core');

const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';

module.exports = async function run(play) {
  try {
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
    try {
      await play(browser);
    } finally {
      await browser.close();
    }
  } catch (e) {
    console.error(e.stack || e);
    process.exitCode = 1;
  }
};
