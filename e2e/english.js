// 通しプレイを、英語の画面で流す。使い方: node -r ./e2e/english.js e2e/fold.play.js mouse
//
// 遊び方の検査はそのまま使い（中の文は、英語でも日本語のまま持っている。js/lang.js）、描いた字だけを、このファイルが見る。
//   - 日本語の字が残っていないか（辞書のぬけ）
//   - 画面の左右からはみ出していないか
// 見つけたら、さいごに書き出して、失敗にする。いちばん小さい字も書き出す（目安。失敗にはしない）
'use strict';
const puppeteer = require('puppeteer-core');
require('../js/lang.js').set('en'); // 画面に描いた字を見る検査が、英語で引くように
const launch = puppeteer.launch.bind(puppeteer);

// ページの中で動く
function watch() {
  // まだ選んでいなければ、保存に「en」と書いてあるように見せる。ここで保存を読み書きしてはいけない:
  // ページが開いた瞬間に localStorage を読むと、前のページが書いたばかりの攻略の記録が見えず、地図の通しがときどき落ちる（2026-12-25、日本語でも再現）
  const get = Storage.prototype.getItem;
  Storage.prototype.getItem = function (key) { const v = get.call(this, key); return v === null && key === 'euclid-islands:lang' ? 'en' : v; };
  const seen = window.__english = { japanese: {}, outside: {}, small: {} };
  const P = CanvasRenderingContext2D.prototype, fill = P.fillText;
  P.fillText = function (text, x, y, max) {
    const s = String(text);
    if (Euclid.lang.now() !== 'en') return fill.apply(this, arguments); // 地図の通しでは、途中で日本語にもどす
    if (/[\u3001-\u30ff\u4e00-\u9fff]/.test(s)) seen.japanese[s] = true;
    if (s.length > 1 && this.canvas.isConnected && this.globalAlpha > 0.5) {
      const m = this.getTransform(), k = this.canvas.width / this.canvas.getBoundingClientRect().width;
      const w = Math.min(this.measureText(s).width, max || Infinity), left = this.textAlign === 'center' ? x - w / 2 : this.textAlign === 'right' ? x - w : x;
      const a = (m.a * left + m.c * y + m.e) / k, b = (m.a * (left + w) + m.c * y + m.e) / k;
      if (m.b === 0 && (a < -1 || b > this.canvas.width / k + 1)) seen.outside[s] = [Math.round(a), Math.round(b)];
      const size = parseFloat(/([\d.]+)px/.exec(this.font)[1]) * Math.hypot(m.a, m.b) / k;
      if (/[a-z]{3}/i.test(s)) seen.small[s] = Math.max(seen.small[s] || 0, size);
    }
    return fill.apply(this, arguments);
  };
}

puppeteer.launch = async function (options) {
  const browser = await launch(options);
  const newPage = browser.newPage.bind(browser), close = browser.close.bind(browser);
  const pages = [], found = { japanese: {}, outside: {}, small: {} };
  const gather = async (page) => {
    const s = await page.evaluate(() => window.__english).catch(() => null);
    if (s) for (const k of Object.keys(found)) for (const t of Object.keys(s[k])) found[k][t] = k === 'small' ? Math.max(found[k][t] || 0, s[k][t]) : s[k][t];
  };
  browser.newPage = async () => {
    const page = await newPage();
    await page.evaluateOnNewDocument(watch);
    for (const name of ['goto', 'reload']) { // 移ると消えるので、その前に集める
      const go = page[name].bind(page);
      page[name] = async (...args) => { await gather(page); return go(...args); };
    }
    pages.push(page);
    return page;
  };
  browser.close = async () => {
    for (const p of pages) await gather(p);
    const small = Object.entries(found.small).sort((a, b) => a[1] - b[1]).slice(0, 4).map(([t, v]) => `${v.toFixed(1)}px「${t}」`);
    console.log('[english] いちばん小さい字: ' + small.join(' '));
    for (const [k, name] of [['japanese', '日本語が残っている'], ['outside', '画面からはみ出す']]) {
      const list = Object.keys(found[k]).map((t) => t + (k === 'outside' ? ' ' + found[k][t] : ''));
      if (list.length) { console.error(`[english] ${name}: ` + list.join(' / ')); process.exitCode = 1; }
    }
    return close();
  };
  return browser;
};
