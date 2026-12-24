// 作品名。画面に出すときは、どこでもここから読む（改名のときに直すのは、ここと index.html の <title>）。
// index.html の <title> は、スクリプトが動く前に出る文字なので、同じ名前を直に書く（そろっているかは test/work-name.test.js が確かめる）。
(function (root) {
  'use strict';
  const Euclid = (root.Euclid = root.Euclid || {});
  // [文字, ふりがな] の列。ふりがなを出すのは、タイトル画面（js/title-screen.js）だけ
  Euclid.workNameChars = [['ユ', ''], ['ー', ''], ['ク', ''], ['リ', ''], ['ー', ''], ['島', 'とう']];
  Euclid.workName = Euclid.workNameChars.map(function (c) { return c[0]; }).join('');
})(typeof self !== 'undefined' ? self : this);
