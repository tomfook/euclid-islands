// 英語モードのことば（js/lang.js と js/lang-en.js）が、日本語の文とそろっているかを確かめる。
// 組み合わせて作る文（夕日のトーテムの面3 など）が全部訳されるかは、英語での通しプレイ（e2e/english.js）で見る。
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const lang = require('../js/lang.js');
const EN = require('../js/lang-en.js');

const ROOT = path.join(__dirname, '..');
const KEYS = Object.keys(EN);

// 英語で f を行い、日本語にもどす
function inEnglish(f) {
  lang.set('en');
  try { return f(); } finally { lang.set('ja'); }
}
const say = (text) => inEnglish(() => lang.say(text));

// コメントを飛ばして、日本語の入った文字列を集める
function literals(src) {
  const out = [];
  for (let i = 0; i < src.length; i++) {
    const two = src.slice(i, i + 2);
    if (two === '//') i = src.indexOf('\n', i);
    else if (two === '/*') i = src.indexOf('*/', i) + 1;
    else if (src[i] === "'" || src[i] === '"' || src[i] === '`') {
      let j = i + 1;
      while (src[j] !== src[i]) j += src[j] === '\\' ? 2 : 1;
      const text = src.slice(i + 1, j).replace(/\\n/g, '\n');
      if (lang.JAPANESE.test(text)) out.push(text);
      i = j;
    }
    if (i < 0) break;
  }
  return out;
}

// 画面に出ないので、訳さない文字列（エラーの文など）
const HIDDEN = ['面1のカニが置けない', '面2のカニが置けない', '面3の浜が作れない', ': 星の席が無い ', 'この石はない: ', '面1の問題を作れない'];
// 辞書の見出しを組み立てる部品（助詞や、数のうしろの字）と、しるしの字
const PARTS = ['と ', 'から ', 'ぽ', 'ほ', '、', '！', '？', '。面', ' おしまい　', 'ためした かず ', 'までなら ほし', 'こ　　', 'どちらも', '3つとも', ' ちょうどの ', 'だん', 'ばい\n', 'の ところに かいがらが あるよ'];

test('js/ に書いた日本語の文は、英語の辞書にある', () => {
  const shown = KEYS.join('\n');
  for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter((n) => !['lang.js', 'lang-en.js', 'work-name.js'].includes(n))) {
    const src = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').replace(/\['.', '[^']*'\]/g, ''); // [文字, ふりがな] の列は、つないだ名前を下のテストで見る
    for (const text of literals(src)) {
      if (HIDDEN.includes(text) || PARTS.includes(text)) continue;
      const lines = text.split('\n').filter((l) => lang.JAPANESE.test(l));
      assert.ok(EN[text] || lines.every((l) => shown.includes(l.trim()) || l.split('。').every((q) => shown.includes(q.trim()))), `${f}: 「${text}」が js/lang-en.js に無い`);
    }
  }
});

test('index.html の data-say は、辞書にあり、元の日本語とも同じ', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const found = [...html.matchAll(/data-say="([^"]+)"[^>]*>([\s\S]*?)<\/(?:button|h2|p)>/g)];
  assert.ok(found.length >= 6);
  for (const [, key, inner] of found) {
    const text = key.replace(/&#10;/g, '\n');
    assert.ok(EN[text], text);
    assert.equal(inner.replace(/<rt>.*?<\/rt>/g, '').replace(/<br>/g, '\n').replace(/<[^>]+>/g, ''), text);
  }
});

test('英語には日本語の字が残らず、入れる数やことばの番号が見出しとそろう', () => {
  for (const k of KEYS) {
    assert.doesNotMatch(EN[k], lang.JAPANESE, k);
    const slots = (k.match(/\{[nsw]\}/g) || []).length;
    for (const [, i] of EN[k].matchAll(/\{(\d)\}/g)) assert.ok(Number(i) >= 1 && Number(i) <= slots, `${k}: {${i}}`);
    for (let i = 1; i <= slots; i++) assert.ok(EN[k].includes(`{${i}}`), `${k}: {${i}} が英語に出ない`);
    assert.equal(EN[k].split('\n').length, k.split('\n').length, `${k}: 行の数`);
  }
});

test('日本語のときは、文も名前もそのまま', () => {
  assert.equal(lang.now(), 'ja');
  for (const k of KEYS) assert.equal(lang.say(k), k);
  const name = [['宝', 'たから'], ['の', '']];
  assert.equal(lang.name(name), name);
});

test('数やことばの入る文は、英語の順にならべかえる。知らない文は、日本語のまま出して missing に残す', () => {
  assert.equal(say('ヤシの木から 3ぽ、いわから 4ほ。'), '3 steps from the palm tree, 4 steps from the rock.');
  assert.match(say('ヤシの木から 3ぽ、いわから 4ほ、はたから 2ほ。'), /^3 .*palm tree.* 4 .*rock.* 2 .*flag/);
  assert.equal(say('オレンジと あおで はんぶんこ'), 'Orange and Blue share');
  assert.equal(say('ぴったり！ よこも たても 1.5ばい\nおおきく なっても、ほそながさは おなじ！').split('\n').length, 2);
  assert.equal(say('3 / 4'), '3 / 4');
  assert.equal(say('辞書に無い文'), '辞書に無い文');
  assert.deepEqual(lang.missing.splice(0), ['辞書に無い文']);
});

// 場面の組み合わせを全部作る
function* states(fields) {
  const [first, ...rest] = Object.keys(fields);
  if (!first) { yield {}; return; }
  for (const v of fields[first]) for (const s of states(Object.fromEntries(rest.map((k) => [k, fields[k]])))) yield { [first]: v, ...s };
}
const BOTH = [false, true];
const HINTS = {
  triangle: { say: require('../js/triangle-levels.js').hintText, fields: { phase: ['predict', 'build'], result: [null, 'tri', 'flat', 'short', 'long'], comparing: BOTH, rearrange: BOTH } },
  laser: { say: require('../js/laser-levels.js').hintText, fields: { face: [0, 1, 2], hit: BOTH, missed: BOTH, done: [false] } },
  pythagoras: { say: require('../js/pythagoras-levels.js').hintText, fields: { face: [0, 1, 2], phase: ['pick', 'move', 'result'], fit: [-1, 0, 1], first: BOTH } },
  rail: { say: require('../js/rail-levels.js').hintText, fields: { kind: ['one', 'given', 'third', 'choose', 'all'], clear: BOTH, over: BOTH, good: BOTH, flying: BOTH, stuck: BOTH, msg: [null, 'more', 'out'] } },
  shoot: { say: require('../js/shoot-levels.js').hintText, fields: { done: BOTH, near: BOTH, floats: [0, 1, 2] } },
  voyage: { say: require('../js/shoot-voyage-levels.js').hintText, fields: { q: [0, 1, 2], clear: BOTH, kids: BOTH, note: [null, 'hit', 'lost', 'moor'], sailing: BOTH, launched: BOTH, lit: BOTH } },
};

test('どのゲームの説明も、どの場面でも英語になり、行の数は変わらず、長すぎない', () => {
  for (const [name, h] of Object.entries(HINTS)) {
    for (const s of states(h.fields)) {
      for (const line of h.say(s)) {
        const en = say(line);
        assert.doesNotMatch(en, lang.JAPANESE, `${name}: ${line}`);
        assert.ok(en.length <= 72, `${name}: 長い（${en.length}字）「${en}」`);
      }
    }
  }
  assert.deepEqual(lang.missing, []);
});

test('英語の説明にも、答えを書かない', () => {
  const all = (name) => [...states(HINTS[name].fields)].flatMap((s) => HINTS[name].say(s)).map(say).join('\n');
  assert.doesNotMatch(all('triangle'), /\bthan\b|same|equal|exactly|shorter|too (long|short)|\badd|enough/i);
  assert.doesNotMatch(all('laser'), /same|equal|angle|\bfan\b|opposite/i);
});

test('島とゲームの名前が英語になる。題名の画面と、地図の札で、同じ名前', () => {
  const map = require('../js/island-map-data.js');
  const main = fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8');
  for (const isl of map.ISLANDS) {
    assert.match(say(lang.join(isl.name)), / Island$/);
    for (const s of isl.slots) {
      const en = say(lang.join(s.title));
      assert.doesNotMatch(en, lang.JAPANESE);
      assert.equal(say(main.match(new RegExp(`${s.key}: \\{ mod: .*title: '([^']+)'`))[1]), en, s.key);
    }
  }
});

test('エンディングの字は、英語でも音の数と同じ字の数（金の船出も）で、画面の中に重ならず並ぶ', () => {
  const D = require('../js/ending-data.js'), S = require('../js/ending-score.js');
  for (const [w, h, gold] of [[1280, 800], [820, 1180], [390, 844], [844, 390]].flatMap((q) => [[...q, false], [...q, true]])) {
    const [L, tones, intro] = inEnglish(() => [D.letters(w, h, gold), S.tones(gold), S.build(w, h, gold).dawn.filter((e) => e.v === 'bell').map((e) => e.n)]);
    assert.equal(L.map((q) => q.c).join(''), gold ? 'Thanks' : 'SeeYou');
    assert.equal(L.length, tones.length);
    assert.deepEqual(intro, tones);
    L.forEach((c, i) => {
      assert.ok(c.x - c.half >= 0 && c.x + c.half <= w);
      if (i) assert.ok(L[i - 1].x + L[i - 1].half <= c.x - c.half + 1e-6);
    });
  }
});

for (const file of ['island-map-data', 'island-land-data', 'title-screen-data']) {
  test(`${file} の置き場所のテストが、英語でも通る（名前の長さで、札や木の場所が変わる）`, () => {
    const r = spawnSync(process.execPath, ['-r', path.join(__dirname, 'english.js'), path.join(__dirname, file + '.test.js')], { encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: '' } });
    assert.match(r.stdout, /# pass [1-9]/);
    assert.equal(r.status, 0, r.stdout.split('\n').filter((l) => /^not ok|error:/.test(l)).join('\n') + r.stderr);
  });
}
