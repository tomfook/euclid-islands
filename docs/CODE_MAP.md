# コードの地図

`js/` のファイルごとの役割。ゲームごとに、`*-levels.js`（問題と判定。DOM に触れない）、本体、`*-art.js`（絵）に分かれている。

- 絵のファイルの多くは、冒頭のコメントに「誤った理解を招かないための決まり」がある。絵を直す前に読む
- ほかの画面でも使う絵があるので、消す前に `js/` 全体を検索する
- 毎回守る規則は `CLAUDE.md`、決めたことと理由は `PROJECT_SUMMARY.md`（全体）と `docs/games/`（ゲームごと）にある

## 共通

- `js/main.js` — 起動と、タイトル画面・地図・ゲーム・エンディングの切りかえ（ゲームは `Euclid.games.<名前>.create(canvas, options)` で作る。冒頭のコメントに、切りかえの決まりがある）
- `js/work-name.js` — 作品名（`Euclid.workName`。ふりがなつきの列は `Euclid.workNameChars`）。画面に出すときはここから読み、直書きしない。改名のときに直すのは、ここと `index.html` の `<title>`・`og:title`（`test/work-name.test.js` が確かめる）と、共有用の画像 `share.jpg`（`scripts/share-image.js` で作り直す）
- `js/lang.js` / `js/lang-en.js` — 画面に出すことば（日本語・英語）の切りかえと、英語の辞書。文はどのゲームでも日本語で書き、字を描く所で `Euclid.lang.say(文)` に通す。辞書の見出しは、日本語の文そのもの（そろっているかは `test/lang.test.js` が確かめる）。題字の行は `js/scenery.js` の `titleRows` で並べる
- `js/progress.js` — 攻略の記録（攻略したゲームと、完璧に攻略したゲームの名前を `localStorage` に残す。開く動きを見せたボスのとびらと、エンディングをどこまで見せたかも、別の名前で残す）。ゲームは、さいごの面のさいごの問題が解けた瞬間に `options.onClear` を呼ぶ（ゲームを足すときも同じ）。保存するのは `js/main.js` で、地図から入ったときだけ
- `js/tally.js` — 遊ばれた回数を、匿名で数える（GoatCounter へ出来事の名前だけを送る。公開したサイトだけ）。送るきっかけは `js/main.js`。送るものを増やすときは `README.md` の「数えていること」と、タイトル画面の「おうちの方へ」（`index.html` の `#parents`）も直す
- `js/geometry.js` — 共通の幾何計算（単位は「歩」。DOM に触れない）
- `js/star-run.js` — 星の数え方（ゲームごとの星の数と、通しで全部取ったか。DOM に触れない）。星の絵は `js/scenery.js`
- `js/scenery.js` — 景色の画材（雲・木・ヤシ・草花・貝・木の札・ボタン・題字・星と、描きための `sheet`・`stamp`）。どの画面の絵も、これを使って同じ光と質感にする
- `js/face-banner.js` — 面の始まりに「いま何面か」を出すふだ。どのゲームも同じ絵を使う
- `js/hint-plate.js` — 画面の上に出す説明の文字のふだ（「流木の三角」「ひかりの洞窟」「大きな帆」「ふたつの灯台」「合わせ鏡と 三つ子の竜」）。文は各ゲームの `*-levels.js` の `hintText`。どのゲームの説明にも、答えは絶対に書かない

## 入口とエンディング

- `js/title-screen-data.js` / `js/title-screen.js` — 「タイトル画面」（3つの島と船）の置き場所・時間と本体。ページを開いたときだけ出る
- `js/title-screen-art.js` — タイトル画面の島と船の絵。島はエンディングでも、船は「宝の地図」と「カニのなわばり」でも使う
- `js/island-map-data.js` / `js/island-map.js` — 「島の地図」の並び・置き場所と本体。ゲームを足すときは、並びの `built` を true にして、`js/main.js` の `GAMES` に足し、`js/island-map.js` の `drawIcon` に絵を足す（ボスは `drawBossScene` に、開いたとびらの中の景色を足す。足し忘れは `test/island-map-icons.test.js` が落ちて知らせる）。とびらの決まりは `docs/games/common.md` の「島の地図」。ほかに、`index.html` の `<script>` と `package.json` の `test:e2e` にも足す
- `js/island-land-data.js` / `js/island-land.js` — 「島の地図」の島の形・木や山の置き場所と、海と島の絵
- `js/ending-data.js` / `js/ending.js` — エンディング「はたの船出」の置き場所・時間・花火の形と、本体
- `js/ending-art.js` / `js/ending-scene.js` — エンディングの絵。前が船・灯台・石像のじいさん（船は島の地図でも使う）、後が空・海・陸・見送る島の景色と、その描きため
- `js/ending-fx.js` / `js/ending-score.js` / `js/ending-sound.js` — エンディングの飾り（紙ふぶき・風船・イルカ・火の粉）、楽譜（DOM に触れない）、音（ブラウザの中で作る。音のファイルは無い）。花火の時刻は曲の拍に合わせてあるので、`js/ending-data.js` の `FIRE` を変えるときは `BEAT` も見る。音のボタンは `index.html` の `#mute`
- `js/ending-gold.js` — 11本とも特別なはたのときの「金の船出」だけの飾り（星・きらめき・航跡・金の雨）。金の船と石像の色は `js/ending-art.js`、足す音は `js/ending-score.js` の `gild`、金になるかの判定は `js/ending-data.js` の `golden`
- `js/ending-tap.js` — エンディングの見送り・花火・夜明けで、さわった所の返事（動き・飾り・音）。役の場所は、`js/ending.js` が描くときに `spot` で覚える

## 円の島

- `js/treasure-map-levels.js` — 「宝の地図」の面1（地図2まい）と面2（地図3まい）のデータと、島の上に出す問題文（DOM に触れない）
- `js/treasure-map.js` — 「宝の地図」の本体（題名・面1・面2。面3は `js/treasure-dig.js` を呼び出す）。冒頭のコメントに、遊びの流れと「誤った理解を招かないための決まり」がある。`art` で出している絵は、面3・タイトル画面・カニのなわばりも使う（消す前に `js/` 全体を検索する）
- `js/treasure-dig-levels.js` / `js/treasure-dig.js` — 「宝の地図」の面3「海ぞくと きょうそう」の決まり（海ぞくの掘り方と強さ `SKILL`）と本体
- `js/isle.js` — 「宝の地図」の、砂の島と海の絵
- `js/pizza-levels.js` / `js/pizza.js` — 「カニのなわばり」の決まり（指の読み取り・置けない場所・問題づくり・じんとりの判定・おまけのカニと子ガニ・星）と本体（はじめの名前は「われた大皿」。ファイル名と `?game=pizza` は、引き継ぎ書の「ピザのまんなか」のまま。じんとりの判定は整数で行う）
- `js/triangle-levels.js` / `js/triangle.js` — 「流木の三角」の判定・面データと本体（組めるかは棒の長さの整数で決める）
- `js/triangle-beach.js` — 「流木の三角」の、砂浜の絵
- `js/shoot-levels.js` / `js/shoot.js` — 「ふたつの灯台」（円の島のボス）の判定・問題づくりと本体（題名・れんしゅう）。面1・面2「まいごの こぶね」の本体は `js/shoot-rescue.js`、面3「いわの あいだを とおれ」は `js/shoot-voyage-levels.js` / `js/shoot-voyage.js`（どちらも `js/shoot.js` が呼び出す）。ファイル名と `?game=shoot` は、引き継ぎ書の「シュート角度」から
- `js/shoot-art.js` — 「ふたつの灯台」の絵。灯台と小船はエンディングでも使う

## 鏡の島

- `js/laser-levels.js` / `js/laser.js` — 「ひかりの洞窟」の光の道すじ・面データと本体（はじめの名前は「レーザー」。ファイル名と `?game=laser` はそのまま）
- `js/laser-targets.js` — 「ひかりの洞窟」の的の絵（面1は水晶の石、面2は光の花、面3は竜のたまご）
- `js/laser-cave.js` — 「ひかりの洞窟」の背景の岩壁と飾りの絵（面ごとに変わる。床の上には何も置かない）
- `js/laser-art.js` — 「ひかりの洞窟」の道具（ランタン・鏡・つまみ）と、題名の洞窟の絵
- `js/water-levels.js` / `js/water.js` — 「水かがみの入り江」の問題・道の計算と本体（当たりは整数で決める）
- `js/water-art.js` — 「水かがみの入り江」の絵（カモメ・がけ・空など。カモメはエンディングと地図でも使う）
- `js/rail-levels.js` / `js/rail-art.js` / `js/rail.js` — 「合わせ鏡と 三つ子の竜」（鏡の島のボス）の問題づくり・置き場所・判定、絵（竜・スイカ・鏡の洞窟）、本体（題名・面1〜3）。投げる前に3切れをつないで見せない（冒頭のコメントの決まり）。ファイル名と `?game=rail` は、引き継ぎ書の「線路つなぎ」から

## 形の島

- `js/shadow-levels.js` / `js/shadow.js` — 「夕日のトーテム」の題名・面1（夕方）・さいごのまつりと、その問題・影の計算（当たりは段の数の整数で決める）
- `js/shadow-night-levels.js` / `js/shadow-night.js` — 「夕日のトーテム」の夜の面（面2・3）。`js/shadow.js` が面1のあとに呼び出す（合うかは板の長さの整数のかけ算で決める）
- `js/shadow-art.js` — 「夕日のトーテム」の絵。トーテム・子ども・まつりの友だち・浜は、ほかの画面でも使う（まつりの切り紙・タイトル画面・地図・エンディング）
- `js/tile-levels.js` / `js/tile.js` — 「宝石の神殿」の問題づくり・床の並びの判定と本体（うまるかは角の整数の和で決める。はじめの名前は「石だたみの広場」。ファイル名と `?game=tile` はそのまま）
- `js/tile-floor-levels.js` / `js/tile-floor.js` — 「宝石の神殿」の面2のつづき「ゆかを つくろう」の計算（置ける所・かさなり・うまったかど。整数で決める）と場面。`js/tile.js` が面2のあとに呼び出す
- `js/tile-art.js` — 「宝石の神殿」の絵（宝石と、神殿の広間）
- `js/fold-levels.js` / `js/fold.js` — 「まつりの切り紙」の紙の計算（折る・切る・開く・見本との判定）と問題づくり、本体（判定は整数だけで行う）
- `js/fold-art.js` — 「まつりの切り紙」の絵（浜・屋台・紙・ハサミなど）
- `js/pythagoras-levels.js` / `js/pythagoras.js` — 「大きな帆」（形の島のボス）の切り方・問題づくり・判定（判定は整数で行う）と本体（題名・面1〜3）。ファイル名と `?game=pythagoras` は、引き継ぎ書の「切って貼ってピタゴラス」から
- `js/pythagoras-art.js` — 「大きな帆」の絵（浜・布・船など）。布と木の棒は、エンディングの船でも使う
