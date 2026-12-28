// 攻略の記録。攻略したゲームの名前（js/main.js の GAMES の key）を、ブラウザの localStorage に残す。
// 通しで全部の星を取った（完璧。star-run.js）ゲームの名前も、別の名前で残す（PERFECT。地図に特別なはたが立つ）。星の数は残さない。
// ほかに、開く動きをもう見せたボスのとびら（地図で1回だけ見せる。DOORS）と、エンディングをどこまで見せたか（ENDING）を、別の名前で残す。
//
// 決まり:
//   - 保存できないブラウザでも、ゲームを止めない（localStorage は、禁止されていると読むだけで例外になる）。書けなかった攻略は、ページを閉じるまで覚えておく
//   - 毎回 localStorage から読み直す（別のタブで攻略した分を、古い控えで上書きしない）
//   - 保存の名前（KEY）は、作品名を変えても変えない（変えると、それまでの記録が見えなくなる）
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.progress = api.create(function () { return root.localStorage; });
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KEY = 'euclid-islands:cleared';
  const PERFECT = 'euclid-islands:perfect'; // 通しで全部の星を取ったゲーム（key の列）
  const DOORS = 'euclid-islands:doors-seen'; // 開く動きを見せた、ボスのとびら（key の列）
  const ENDING = 'euclid-islands:ending-seen'; // エンディングの、見せた所（'ship': 地図に船が来た、'sail': 夜明けまで見た、'gold': 金の船出を見始めた）

  const MUTE = 'euclid-islands:muted'; // エンディングの音を消しているか（'1' なら消す）。設定なので、記録を消しても残す

  const LANG = 'euclid-islands:lang'; // 画面のことば（'ja' か 'en'。lang.js）。設定なので、記録を消しても残す

  // getStorage: localStorage を返す関数（取り出すだけで例外になることがあるので、使うたびに呼ぶ）
  function create(getStorage) {
    function read(key) {
      try {
        const list = JSON.parse(getStorage().getItem(key));
        return Array.isArray(list) ? list.filter(function (k) { return typeof k === 'string'; }) : [];
      } catch (e) {
        return []; // 使えないか、中身がこわれている
      }
    }

    // 名前の列を1つ、key の名前で残す
    function record(key) {
      let unsaved = []; // 書けなかった分

      function list() {
        const out = read(key);
        unsaved.forEach(function (k) { if (out.indexOf(k) < 0) out.push(k); });
        return out;
      }

      function add(name) {
        const all = list();
        if (all.indexOf(name) < 0) all.push(name);
        try {
          getStorage().setItem(key, JSON.stringify(all));
          unsaved = [];
        } catch (e) {
          unsaved = all;
        }
      }

      function clear() {
        unsaved = [];
        try { getStorage().removeItem(key); } catch (e) { /* 使えないなら、残っている記録も無い */ }
      }

      return { list: list, add: add, clear: clear };
    }

    const cleared = record(KEY), perfect = record(PERFECT), doors = record(DOORS), ending = record(ENDING);

    let hush = null; // 書けなかった、音の設定
    function muted() {
      if (hush !== null) return hush;
      try { return getStorage().getItem(MUTE) === '1'; } catch (e) { return false; }
    }

    function setMuted(on) {
      try {
        getStorage().setItem(MUTE, on ? '1' : '0');
        hush = null;
      } catch (e) {
        hush = on;
      }
    }

    // 選んだことば。まだ選んでいなければ null
    function lang() {
      try { return getStorage().getItem(LANG); } catch (e) { return null; }
    }
    // 書けなくても、いま開いているページのことばは main.js が覚えている
    function setLang(to) {
      try { getStorage().setItem(LANG, to); } catch (e) { /* 次に開くと、日本語にもどる */ }
    }

    // 記録を消すと、音とことばの設定のほかは全部消える（ボスのとびらが開く動きや、船が来る動きも、また見せる）
    function clear() { [cleared, perfect, doors, ending].forEach(function (r) { r.clear(); }); }

    return {
      list: cleared.list, add: cleared.add, perfects: perfect.list, addPerfect: perfect.add,
      doorsSeen: doors.list, seeDoor: doors.add, endingSeen: ending.list, seeEnding: ending.add,
      clear: clear, muted: muted, setMuted: setMuted, lang: lang, setLang: setLang,
    };
  }

  return { KEY: KEY, create: create };
});
