## Instructions for Claude Code

- Respond in the user's language.
- When the user omits the year from a date (e.g., "March 5"), interpret it as the current year. Determine the year dynamically at runtime and always verify when writing dates.
- `knowledge/` is a symlink. The Glob tool cannot follow symlinks, so use Read or Grep (not Glob) to access files under `knowledge/`.
- 文書とコードのコメントでは、このゲームを作って決めている人（Claude Code に指示を出すユーザー）を「作者」と書く。「ユーザー」は遊ぶ人と読みちがえられるので使わない。遊ぶ人は「子ども」か「遊ぶ人」と書く。
- どのゲームも、遊んだ体験で誤った数学的理解を植え付けない。偶然を必然に見せず、うまくいかない場面（反例）を遊びの道筋に入れる（詳細は `docs/PROJECT_SUMMARY.md` の設計原則6）。
- ゲームの見せ方（しるし・絵・演出）を変えるときは、描画だけの仮の形で静止画を作り、先に見せて決めてもらう。操作の前と後の両方の画面を撮る。問題の表・テスト・通しプレイを直すのは、決まってから（夕日のトーテムの面2は、5つの形を、毎回テストまで直してから見せていた）。
- 案のちがいが動き（回る・重なる・消えるなど）にあるときは、静止画に加えて、案を切りかえて触れる仮のページも渡し、触って決めてもらう。仮のページはリポジトリの外に作る（水かがみの入り江の面1は、静止画だけで選んだ案を本番に入れたあと、別の案に作り直した）。
- 仮のページを見せる前と、本番に入れてよいかを聞く前にも、`docs/guides/eight-checks.md`（8つの点検）を開いて、8つとも当てる（とくに「答えがはじめから見えていないか」）。
- 仮のページの改善は、1回に1点ずつ直して見せる。
- `docs/` には、いまの状態と、いまも使う理由だけを置く。終わったことの経過（前の形・実装済みの企画・訂正の履歴）は消し、Git の履歴で追う。試してやめた案とその理由は、同じ案をまた出さないために残す。
- 作者が決めたことのうち、理由と範囲を書けるものは、番号を付けて `docs/decisions/D<番号>.md` に書く（1件1ファイル。日付・理由・範囲・比べた案）。ほかの文書の決まりには、日付と決めた人を書かず、`D13` のように番号で指す。理由か範囲を書けないものには、番号を付けない。一度コミットした原本は書き換えず、決め直したら新しい番号で書く。確かめた日・計測した日・教訓の日付は、書いてよい。
- 作業のしくじりの観測は、公開しない `docs/NOTES_LOCAL.md`（Git に入れない）に書き、公開される `docs/NEXT_STEPS.md` には書かない。

## Project Overview

小学生向けにユークリッド幾何を遊びで体験させるミニゲーム11本のオムニバス『ユークリー島』

**Current Status**: 11本とも、島の地図から遊べる。ボス3本は閉じた石のとびらで、その島のほかのゲームを全部攻略すると開く。攻略したゲームは記録に残り、地図にはたが立つ（通しで全部の星を取ると、赤い特別なはた）。11本を全部攻略すると、地図に船が来て、エンディング「はたの船出」が見られる（11本とも赤い特別なはたなら、金の船出になる）。タブレット実機での確認は途中。面の数は `docs/PROJECT_SUMMARY.md`、ゲームごとの決めたことは `docs/games/`

## Next Steps

1. タブレット実機で11本と、地図のとびらが開くところ、エンディングを確かめる（見ることと結果は `docs/TABLET_CHECK.md`、残件は `docs/NEXT_STEPS.md`）
2. When you reach a stopping point, record learnings with `/kaizen-reflect-learning`

## Run and Test

- 遊ぶ: `index.html` をブラウザで直接開く（サーバー不要）。何も付けなければタイトル画面が出て、はじめるボタンで島の地図へ、場所をタップするとゲームが始まる（左上の「ちず」ボタンで地図へ戻る）。`?game=` を付けると、地図を通らずにそのゲームだけを開く（動作確認用。「ちず」ボタンは出ない。例: `?game=treasure` で「宝の地図」）。`&face=2` でその面から始まり、`&seed=数字` で配置や順番が毎回同じになる。`&lang=en` で英語になる。名前の一覧は `js/main.js` の冒頭、`face` の数字の意味は同じファイルの `face` のコメント
- タブレットで遊ぶ: 同じ Wi-Fi で `python3 serve.py` を実行し、出てきたアドレスを開く。`python3 -m http.server` は使わない（古い `js/` が混ざって止まる。わけは `serve.py` の冒頭）。`python3 serve.py --cleared` なら、11本とも攻略ずみで配る（船・とびらの確認用。`serve.py` の冒頭）
- 単体テスト: `node --test test/*.test.js`（`npm test` でも同じ。引用符で囲むと Node 20 で落ちる）
- 通しプレイ: `npm install` のあと `npm run test:e2e`（全部で約40分。3本ずつ並行に流すと約23分。1本だけなら `node e2e/<file>.play.js <mouse|touch>`。島の地図は、うしろに `places`（出入り）か `record`（攻略の記録）を付けると半分ずつ流せる）。並行は3本ずつまでにし（CPU が先に詰まる）、エンディングの2本は最後に単独で流す。先に `/tmp` とメモリの空き（`free -m`）を見て、空きが少なければ2本ずつにする。流している間は、撮影用などのブラウザを足して動かさない（時間をねらう検査が落ちる）。`E2E_SHOTS=<dir>` で画像を保存する。英語の画面で流すには `node -r ./e2e/english.js e2e/<file>.play.js <mouse|touch>`。時間・並行の記録と、何を確かめるかは `docs/guides/testing.md`
- 公開: main に push すると、単体テストが通りしだい https://tomfook.github.io/euclid-islands/ に出る（通しプレイは自動では流れない。文書だけの push では、テストも公開も流れない）。ゲームの中身や見た目を変えるときは、ブランチを切り、通しプレイと見た目を確かめてから main にマージする。文書や小さな直しは、main に直接コミットしてよい。常設の `dev` ブランチは作らない
- ファイルごとの役割は `docs/CODE_MAP.md`。`js/` のファイルを足す・消す・分けるときは、そこも直す

## Code Rules

- どのゲームの説明の文（各ゲームの `*-levels.js` の `hintText` など）にも、答えは絶対に書かない
- 絵を描き直す・足すときは、共通の画材 `js/scenery.js` を使い、その絵のファイルの冒頭にある決まりを先に読む。飾りは、答え・目印・輪・道に見えない物だけを、遊ぶ所の外に置く
- 画面いっぱいの動かない絵は1まいに描きため、画面の点と同じ細かさで写す（`js/scenery.js` の `sheet`・`stamp`）。ちがう細かさの絵を引きのばすと、とても重い
- `Euclid.…` に出している絵や関数を消す前に、`js/` 全体を検索して、使う側を数える
- 画面に出す文は日本語で書き、描く所で `Euclid.lang.say()` に通す。文を足す・変えるときは、英語の辞書 `js/lang-en.js` も直す（英語にも答えを書かない。わけは `docs/games/common.md` の「英語モード」）
- 遊ばれた回数を、公開したサイトだけで数えている（`js/tally.js`）。送るものを変えるときは、`README.md` の「数えていること」と、タイトル画面の「おうちの方へ」（`index.html` の `#parents`）も直す
- 作品名は `js/work-name.js` から読み、直書きしない。改名のときに直すのは、ここと `index.html` の `<title>`・`og:title`。題名やタイトル画面の絵を変えたら、共有用の画像も `node scripts/share-image.js` で作り直す
- 紹介記事（https://note.com/wakarumade_asobu/n/n2f0a7794f9d9 ）に書いてあることを変えたら、作者に伝える（記事は、作者が note で直す。ゲームだけを変えると、記事が古いまま残るため。記事を公開している間）。書いてあること: ゲームの数と名前、中心になる考え方、「宝の地図」の最初の地図、「カニのなわばり」の面2の話、ボスの開き方、数えているもの
- ゲームは、さいごの面のさいごの問題が解けた瞬間に `options.onClear(run.perfect())` を呼ぶ（保存は `js/main.js`）。ごほうびのしるしは、どのゲームも星（`js/star-run.js`。問題の数を変えたら `COUNTS` も直す）
- ゲームを直す前に、`docs/games/<名前>.md`（名前は `?game=` と同じ。エンディングは `ending.md`、共通の画面は `common.md`）を読む。そこから `D13` のような番号で指している決定は、`docs/decisions/` の原本も読む。`docs/games/` の決まりは、日付や名前が無くても作者が決めたものなので、変える前に作者に聞く。ゲームごとの決まり・短い理由・番号の無いやめた案もそこに書き、`docs/PROJECT_SUMMARY.md` には全体に効く要点だけを、手順・実測の記録・点検の例は `docs/guides/` に書く（まとめて書くと、読み切れない長さになるため）
- ゲームを足すときの手順は `docs/guides/adding-a-game.md`
- 「合わせ鏡と 三つ子の竜」では、投げる前に3切れをつないで見せない
- エンディング: じいさん（石像）の名前や説明は、画面に出さない。金の船出（11本とも特別なはた）でも、帆のもようは金にせず、花火は11発のまま。`js/ending-data.js` の `FIRE` を変えるときは `BEAT` も見る（花火は曲の拍に合わせてある）。石像の顔と、「ちず」・音のボタンに飾りをかけない。さわった所の返事（`js/ending-tap.js`）は、数・高さ・光に上限をつける（子どもは連打する）

## Reference Documentation

### Project Information
- **[docs/PROJECT_SUMMARY.md](./docs/PROJECT_SUMMARY.md)** — Project overview, purpose, and tech stack
- **[docs/games/](./docs/games/)** — ゲームごとのいまの決まり・短い理由・試してやめた案・原則6の点検
- **[docs/guides/](./docs/guides/)** — 作業のときに開く手引き（8つの点検・テストと通しプレイ・ゲームを足す手順）
- **[docs/decisions/](./docs/decisions/)** — 決定の原本（`D<番号>.md`、1件1ファイル。日付・理由・範囲・比べた案）
- **[docs/CODE_MAP.md](./docs/CODE_MAP.md)** — `js/` のファイルごとの役割
- **[docs/LEARNINGS.md](./docs/LEARNINGS.md)** — Project-specific lessons (failures, constraints, pitfalls)
- **[docs/NEXT_STEPS.md](./docs/NEXT_STEPS.md)** — 次にやること、先送りしたこと
- **[docs/TABLET_CHECK.md](./docs/TABLET_CHECK.md)** — 実機での確認表（見ること・結果・日付）

### Knowledge Base
- **[knowledge/meta/INDEX.md](./knowledge/meta/INDEX.md)** — Find documents by what you want to do

### Kaizen-CLI Workflow
- `/kaizen-suggest-next` — Get suggestions for next steps
- `/kaizen-reflect-learning` — Record learnings to knowledge files
- `/kaizen-update-docs` — Update project documents (including PROJECT_SUMMARY sync)
