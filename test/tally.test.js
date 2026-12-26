// 遊ばれた回数を数える js/tally.js を確かめる。
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../js/tally.js');

function make(over) {
  const urls = [];
  const t = T.create(Object.assign({ code: 'demo', host: T.HOST, search: '', robot: false, send: (u) => { urls.push(u); return Promise.resolve(); } }, over));
  return { t, urls };
}

test('公開したサイトでは、出来事の名前だけを送る', () => {
  const { t, urls } = make({ search: '?lang=en' });
  t.count('start/fold');
  assert.equal(urls.length, 1);
  const u = new URL(urls[0]);
  assert.equal(u.origin + u.pathname, 'https://demo.goatcounter.com/count');
  assert.equal(u.searchParams.get('p'), 'start/fold');
  assert.deepEqual([...u.searchParams.keys()].sort(), ['e', 'p', 'rnd']);
});

test('手元・動作確認・自動操作・コードが空のときは、送らない', () => {
  [{ host: '' }, { host: 'localhost' }, { host: '192.168.0.5' }, { search: '?game=fold' }, { robot: true }, { code: '' }].forEach((over) => {
    const { t, urls } = make(over);
    t.count('start/fold');
    assert.deepEqual(urls, [], JSON.stringify(over));
  });
});

test('送るのに失敗しても、例外を外へ出さない', async () => {
  make({ send: () => { throw new Error('no fetch'); } }).t.count('start/fold');
  make({ send: () => Promise.reject(new Error('offline')) }).t.count('start/fold');
  await new Promise((r) => setImmediate(r)); // 受けていない失敗があれば、ここで落ちる
});
