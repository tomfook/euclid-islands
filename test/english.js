// 読みこむと、ことばが英語になる。日本語用に書いたテストを、英語でも流すとき用（node -r ./test/english.js test/….test.js。lang.test.js が使う）
'use strict';
require('../js/lang.js').set('en');
