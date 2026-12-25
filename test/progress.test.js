// 攻略の記録（js/progress.js）を確かめる。
// 実行: node --test test/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../js/progress.js');

function fakeStorage(init) {
  const m = new Map(Object.entries(init || {}));
  return {
    m, full: false,
    getItem(k) { return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { if (this.full) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
    removeItem(k) { m.delete(k); },
  };
}

test('攻略を足すとすぐに書かれ、開き直しても残る。同じゲームは1つだけ', () => {
  const s = fakeStorage();
  const a = P.create(() => s);
  assert.deepEqual(a.list(), []);
  a.add('treasure'); a.add('fold'); a.add('treasure');
  assert.deepEqual(P.create(() => s).list(), ['treasure', 'fold']);
});

test('消すと、開き直しても空。ほかのページの保存には触らない', () => {
  const s = fakeStorage({ other: 'x' });
  const a = P.create(() => s);
  a.add('tile');
  a.clear();
  assert.deepEqual(a.list(), []);
  assert.deepEqual(P.create(() => s).list(), []);
  assert.equal(s.getItem('other'), 'x');
});

test('保存が禁止されていても（取り出すだけで例外）、止まらず、閉じるまでは覚えている', () => {
  const a = P.create(() => { throw new Error('SecurityError'); });
  assert.deepEqual(a.list(), []);
  a.add('water'); a.add('laser');
  assert.deepEqual(a.list(), ['water', 'laser']);
  a.clear();
  assert.deepEqual(a.list(), []);
});

test('localStorage が無くても止まらない', () => {
  const a = P.create(() => undefined);
  a.add('water');
  assert.deepEqual(a.list(), ['water']);
});

test('書けなかった攻略は、次に書けたときにいっしょに残る', () => {
  const s = fakeStorage();
  const a = P.create(() => s);
  a.add('tile');
  s.full = true;
  a.add('fold');
  assert.deepEqual(a.list(), ['tile', 'fold']);
  s.full = false;
  a.add('shadow');
  assert.deepEqual(P.create(() => s).list(), ['tile', 'fold', 'shadow']);
});

test('別のタブで攻略した分を、上書きして消さない', () => {
  const s = fakeStorage();
  const a = P.create(() => s), b = P.create(() => s);
  a.add('tile'); b.add('fold'); a.add('pizza');
  assert.deepEqual(b.list(), ['tile', 'fold', 'pizza']);
});

test('中身がこわれていても止まらず、また書ける', () => {
  for (const bad of ['{', 'null', '3', '{"a":1}', '[1,null,"tile"]']) {
    const s = fakeStorage({ [P.KEY]: bad });
    const a = P.create(() => s);
    assert.deepEqual(a.list(), bad.includes('tile') ? ['tile'] : [], bad);
    a.add('fold');
    assert.ok(P.create(() => s).list().includes('fold'), bad);
  }
});

test('開く動きを見せたとびらは、開き直しても残る。記録を消すと、いっしょに消える', () => {
  const s = fakeStorage();
  const a = P.create(() => s);
  assert.deepEqual(a.doorsSeen(), []);
  a.seeDoor('pythagoras'); a.seeDoor('pythagoras');
  assert.deepEqual(P.create(() => s).doorsSeen(), ['pythagoras']);
  a.add('tile');
  assert.deepEqual(a.list(), ['tile'], '攻略の記録とは別に残す');
  a.clear();
  assert.deepEqual(P.create(() => s).doorsSeen(), []);
});

test('完璧の記録は、攻略とは別に残る。記録を消すと、いっしょに消える。書けなくても、閉じるまでは覚えている', () => {
  const s = fakeStorage();
  const a = P.create(() => s);
  assert.deepEqual(a.perfects(), []);
  a.add('tile'); a.add('fold'); a.addPerfect('fold'); a.addPerfect('fold');
  assert.deepEqual(P.create(() => s).perfects(), ['fold']);
  a.add('fold');
  assert.deepEqual(a.perfects(), ['fold'], 'あとで星を落として攻略しても、完璧は消えない');
  s.full = true;
  a.addPerfect('tile');
  assert.deepEqual(a.perfects(), ['fold', 'tile']);
  s.full = false;
  a.clear();
  assert.deepEqual(a.perfects(), []);
  assert.deepEqual(P.create(() => s).perfects(), []);
});

test('とびらを書けなくても止まらず、閉じるまでは覚えている', () => {
  const s = fakeStorage();
  const a = P.create(() => s);
  s.full = true;
  a.seeDoor('pythagoras');
  assert.deepEqual(a.doorsSeen(), ['pythagoras']);
  const b = P.create(() => { throw new Error('SecurityError'); });
  b.seeDoor('pythagoras');
  assert.deepEqual(b.doorsSeen(), ['pythagoras']);
});

test('エンディングの、見せた所も残る。とびらの記録とは別で、記録を消すと、いっしょに消える', () => {
  const s = fakeStorage();
  const a = P.create(() => s);
  assert.deepEqual(a.endingSeen(), []);
  a.seeEnding('ship'); a.seeEnding('ship'); a.seeDoor('rail');
  assert.deepEqual(P.create(() => s).endingSeen(), ['ship']);
  s.full = true;
  a.seeEnding('sail');
  assert.deepEqual(a.endingSeen(), ['ship', 'sail'], '書けなくても、閉じるまでは覚えている');
  s.full = false;
  assert.deepEqual(a.doorsSeen(), ['rail']);
  a.clear();
  assert.deepEqual(a.endingSeen(), []);
  assert.deepEqual(P.create(() => s).endingSeen(), []);
});

test('選んだことばは、開き直しても、記録を消しても残る。使えないブラウザでも止まらない', () => {
  const s = fakeStorage();
  const a = P.create(() => s);
  assert.equal(a.lang(), null);
  a.setLang('en');
  a.clear();
  assert.equal(P.create(() => s).lang(), 'en');
  const b = P.create(() => { throw new Error('SecurityError'); });
  b.setLang('en');
  assert.equal(b.lang(), null);
});

test('音を消した設定は、開き直しても、記録を消しても残る。書けなくても止まらない', () => {
  const s = fakeStorage();
  const a = P.create(() => s);
  assert.equal(a.muted(), false);
  a.setMuted(true);
  a.clear();
  assert.equal(P.create(() => s).muted(), true);
  s.full = true;
  a.setMuted(false);
  assert.equal(a.muted(), false);
  const b = P.create(() => { throw new Error('SecurityError'); });
  b.setMuted(true);
  assert.equal(b.muted(), true);
});
