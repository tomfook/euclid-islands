// 遊ばれた回数を、匿名で数える（GoatCounter へ、出来事の名前だけを送る）。送るきっかけは、どれも js/main.js にある。
//
// 送る名前:
//   opening           サイトを開いて、タイトル画面が出た（ことばを切りかえて出し直した分は数えない）
//   go/ja・go/en       はじめるボタンを押した。そのときのことば（ことばのボタンを押した数ではない。前に選んだ人や ?lang=en で来た人は、押さないので）
//   start/<ゲーム>    まだ攻略していないゲームを、地図から開いた
//   clear/<ゲーム>    そのゲームを、はじめて攻略した（clear ÷ start が、攻略率の目安）
//   replay/<ゲーム>   もう攻略したゲームを、また開いた（start と混ぜると、攻略率が下がって見える）
//   perfect/<ゲーム>  はじめて、通しで全部の星を取った
//   ending/ship・ending/start・ending/sail  船が来た・エンディングを見始めた・夜明けまで見た（見おわる前の分だけ）
//   ending/gold       金の船出（11本とも特別なはた）を、はじめて見始めた。前にふつうの船出を見おわっていても数える
//   wipe              攻略の記録を消した（確かめる画面で「消す」を押したとき）。このあとは、start・clear などを、またはじめてとして数える
//
// 決まり:
//   - 送るのは名前だけ。画面の大きさ・来た元・攻略の記録・端末の番号は送らない。端末に何も保存しない
//     （通信なので、IPアドレスとブラウザの種類は相手に届く。GoatCounter は、同じ人の8時間以内の同じ名前を1回と数えるために使い、保存しない）
//   - 送るのは公開したサイト（HOST）だけ。手元・serve.py・動作確認（?game=）・自動操作のブラウザからは送らない
//   - 送れなくても、ゲームを止めない。待たず、送り直しもしない
//   - よそのスクリプト（count.js）は読みこまない。子どもの画面で、よその都合で変わるコードを動かさない
//   - 送るものを増やすときは、README.md の説明と、タイトル画面の「おうちの方へ」（index.html の #parents）も直す
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Euclid = root.Euclid || {};
    root.Euclid.tally = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CODE = 'euclid-islands'; // GoatCounter のサイトのコード（<コード>.goatcounter.com）。空なら、何も送らない
  const HOST = 'tomfook.github.io';

  function create(o) {
    const on = !!o.code && o.host === HOST && !o.robot && !new URLSearchParams(o.search).has('game');
    function count(name) {
      if (!on) return;
      try {
        const sent = o.send('https://' + o.code + '.goatcounter.com/count?p=' + encodeURIComponent(name) + '&e=true&rnd=' + Math.random().toString(36).slice(2, 7));
        if (sent && sent.catch) sent.catch(function () { /* 通信できない。数えないだけ */ });
      } catch (e) { /* 送れないブラウザ。数えないだけ */ }
    }
    return { count: count };
  }

  // ブラウザの窓から作る（main.js が、起動のときに1回呼ぶ）
  function open(win) {
    return create({
      code: CODE, host: win.location.hostname, search: win.location.search, robot: !!win.navigator.webdriver,
      send: function (url) { return win.fetch(url, { mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', keepalive: true }); },
    });
  }

  return { CODE: CODE, HOST: HOST, create: create, open: open };
});
