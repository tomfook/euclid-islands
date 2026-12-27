// 作品名。画面に出すときは、どこでもここから読む（改名のときに直すのは、ここと index.html の <title>・og:title。共有用の画像も scripts/share-image.js で作り直す）。
// index.html の <title> と og:title は、スクリプトが動く前に読まれる文字なので、同じ名前を直に書く（そろっているかは test/work-name.test.js が確かめる）。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  // [文字, ふりがな] の列。ふりがなを出すのは、タイトル画面（js/title-screen.js）だけ
  Euclid.workNameChars = [['ユ', ''], ['ー', ''], ['ク', ''], ['リ', ''], ['ー', ''], ['島', 'とう']];
  const JA = Euclid.workNameChars.map(function (c) { return c[0]; }).join('');
  const EN = 'Euclid Islands';
  // いまのことば（js/lang.js）の作品名
  Object.defineProperty(Euclid, 'workName', { enumerable: true, get: function () { return Euclid.lang && Euclid.lang.now() === 'en' ? EN : JA; } });
})(typeof self !== 'undefined' ? self : this);
