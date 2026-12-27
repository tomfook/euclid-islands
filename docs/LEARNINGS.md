# ユークリー島 - Lessons Learned

Project-specific lessons. Record failures, constraints, and pitfalls discovered during development.

> **Distribution criteria**: If a lesson is a general pattern applicable across projects, promote it to `knowledge/` using `/kaizen-reflect-learning`. Keep only project-specific lessons here.

## Inventory Log

Written by `/kaizen-update-docs`: one line per day an inventory was made, newest first, three days at most. A promotion candidate that has no entry (one that comes from auto memory, for example) is also placed here. The format is under "Markers" below.

- **Inventory**: 2026-12-27 (knowledge@d21b64e) — 絞り込み（1回目: 差分4件に関係するエントリは無し。ほかに反映済みの11件を照合。2回目: 差分3件に関係する1件を照合。3回目: 差分5件に関係する1件を照合。4回目: 差分7件に関係するエントリは無し。日付が範囲に入る1件を照合）。卒業 11（10 + 1 + 0 + 0） / 候補 0 / 先送り 0。1回目に、決まりやテストになった6件も消した
- **Inventory**: 2026-12-26 — 卒業 0 / 候補 0 / 先送り 0
- **Inventory**: 2026-12-25 — 卒業 0 / 候補 0 / 先送り 0

## Entry Format

```markdown
### [Short title] (YYYY-MM-DD)

- **Situation**: What you were trying to do
- **Problem**: What went wrong or what constraint was discovered
- **Lesson**: What to do differently next time
- **Promotion candidate**: One line on why it belongs in knowledge/  <!-- optional: it should be in knowledge/ and is not yet -->
- **Promoted**: → knowledge/path.md § Section  <!-- optional: once promoted, the candidate line becomes this -->
```

## Markers

Read by the label at the start of the line (`kaizen-learnings-inventory.sh`). Do not change the labels.

| Line | Meaning |
|---|---|
| `- **Promotion candidate**: <why>` | It should be in `knowledge/` and is not yet. The next `/kaizen-reflect-learning` receives it |
| `- **Promotion candidate**: <why> (deferred until: <condition>)` | Not handed over now. Reviewed again when the condition occurs |
| `- **Promoted**: → knowledge/<path>.md § <section>` | Promoted. The cross-project audit of `/kaizen-audit-knowledge` skips the entry |
| `- **Inventory**: YYYY-MM-DD (knowledge@<commit>) — <result>` | The record of an inventory (written in the section above). `knowledge@<commit>` is what the next inventory narrows its scope from |

## Lessons

### 問題づくりのくじに条件を足し、引き直しの上限に近づいていた (2026-12-27)

- **Situation**: 「カニのなわばり」の面2の問題は、3びきの場所をくじで引き、決まりに合うまで引き直して作る。3問目に「答えの向きを、2問目から60度以上変える」という条件を足した
- **Problem**: 400種のテストは全部通ったが、別に3000組を数えると、引き直しが最大で約9.8万回あり、上限の20万回の半分近かった。上限をこえると例外でゲームが止まる。1回のくじで作れる割合は、いちばん作りにくい向きで約1万7千回に1回だった。止まる確率は、計算で、平均で約300万回に1回、いちばん作りにくい向きで約15万回に1回。上限を100万回に上げた（`js/pizza-levels.js` の `face2Crabs`）
- **Lesson**: くじに条件を足したら、テストの合格だけで済ませない。いちばん作りにくい場合に、1回のくじで作れる割合を出し、上限まで外れる確率を計算する
- **Promoted**: → knowledge/meta/GETTING_STARTED.md § 作業開始時

### 学びの芯を使わずに解ける面を、点検で見落とした (2026-12-17)

- **Situation**: 「8つの点検」に「子どもが手で決める量が、学びの芯そのものか」を足した（2026-12-14）あとで、2本のゲームの面を作った
- **Problem**: 夕日のトーテムの面2は、タイルを数えて割り算をすれば必ず当たる形で、数字の処理になった。芯を「対応する辺の比は等しい」と書いていたので、割り算で解けることが、芯を使っているように見えた。カニのなわばりの面3は、7つの巣あなから選ぶ形で、1回あたりの勝率（でたらめで約17%）は低くても、順に試せば3〜4回で勝てた（2026-12-18、作者の指摘）
- **Lesson**: 芯は、計算で言いかえられない言葉（何が変わらないか）で書き、子どもが実際に使うことを面ごとに並べてくらべる。選べるものの数が限られる形では、1回あたりの勝率だけでなく、順に試して勝つまでの回数も数える

### 盆に出る石のうち、正八角形が一度も正解にならない問題を作っていた (2026-12-15)

- **Situation**: 「宝石の神殿」の面1で、問題を、決まりに合う組から遊ぶたびに作る形にした
- **Problem**: 正八角形は126組のうち45組の盆に出るのに、はまる組は0だった。遊ぶうちに「正八角形はいつも外れ」という偽の法則ができる。五角形は同じ理由で外していたのに、八角形は見ていなかった。問題の決まりとテストが、三角・四角・六角だけを確かめていたため、全部通っていた。アドバイザーの指摘で気づいた
- **Lesson**: 問題を自動で作るときは、子どもが選べるものを全部並べ、それぞれが正解になる割合を数える（`test/tile-levels.test.js` の「盆に出る石は、どれも」）。決まった問題を手で並べるときより、偽の法則が見えにくい
- **同じ型の2件め (2026-12-17)**: 夕日のトーテムの面2の長四角で、合う板はいつも「ましかく」がちょうど入り、外れの板はいつも半端だった。石を見なくても「ちょうど入る板」を選べば当たる。テストも「合う板は整数、外れは整数でない」と、この形を正しいとしていた。選べるものごとの割合だけでなく、問題を見ずに、選べるものの特徴だけで当てられないかも確かめる

### 断られたタップを模擬で数えず、答えのあたりに置けないことを見落とした (2026-12-18)

- **Situation**: 「カニのなわばり」の面2のテストは、考えて置く子の模擬で、必ず終えられることと、えさの数を確かめていた
- **Problem**: 置けなかったタップは数えずに飛ばしていたので、交わる所をねらったタップの多くが「はなれた ところに おこう」と断られていても、テストは通った（指のずれ0.35歩で45%）。PROJECT_SUMMARY.md にも「貝がらがそばにできて、ふさがれることがある」と書いてあったが、割合は測っていなかった。作者が遊んで気づいた
- **Lesson**: 模擬では、断られた操作の割合も数える。断る文が、正解のそばで出ないかも確かめる（「離れて」と言われた場所の中に、答えがあった）

### 計算で「選び方が効く」と出た面が、おもしろくなかった (2026-12-20)

- **Situation**: 「宝の地図」の面3の案「どの目印に聞く？」を、作る前の点検（答えが見えていないか、選び方で結果が変わるか、考える子が勝てるか）に通し、触れる仮のページにした
- **Problem**: 計算では、2つ聞いただけで見つけられる割合が、でたらめで63%、岸ぞいの2つを選ぶと96%で、選び方は効いていた。作者は触って「あまりおもしろくない」と却下した
- **Lesson**: 計算で分かるのは、ゲームとして成り立つかどうかまで。おもしろいかは触らないと分からない。点検に通っても、本番・テスト・通しプレイに入れる前に、仮のページを触ってもらう（今回は本番を作る前に止められた）

### 見せ方を直すとき、意味を運ぶ形まで変えて2回やり直した (2026-12-21)

- **Situation**: 「大きな帆」の面3（上から見た浜。2本の棒の外がわに正方形の布がくっつき、ロープの外がわに帆のわく）に、「何をするのかがぱっと分からない。見ばえもほかの面とちがう。海や船がほしい」と言われ、見せ方を直した
- **Problem**: 背景を横から見た浜に変えるのといっしょに、布を棒からはなして浜に並べ、棒の色で対応を見せた。「くっついていなければダメ」と言われ、船台で布を棒にくっつけ直すと「最初のほうが良かった」。結局、最初の形に海と船を足しただけで決まった。指摘は景色と分かりやすさについてで、布が棒にくっついている形（三平方の図そのもの）はよいと言われていた
- **Lesson**: 見せ方を直すときは、学びの芯を運んでいる形（何と何がくっついているか、何が何の大きさか）と、景色を分けて考える。言われたのが景色なら、芯を運ぶ形はそのままにして景色だけを変えた案を先に出す。芯を運ぶ形も変える案は、変える理由を添えて別の案として出す

### 子どもが作った三角を、演出の都合で動かした (2026-12-23)

- **Situation**: 「合わせ鏡と 三つ子の竜」の仮のページで、食べたあとに3つの角をまっすぐに並べて見せる演出を作った。見やすい位置と大きさにそろえるため、子どもが作った三角を回し、大きさも変えた（角は変えていない）
- **Problem**: 作者が「スイカを食べさせたときの三角形の形から動いちゃうので、なんかインチキ感がある。納得できない」と指摘した。角が同じでも、別の三角にすりかえたように見える
- **Lesson**: 子どもが作った図は、説明の演出でも動かさない・回さない・大きさを変えない。合わせるのは、あとから出す補助の図（ここでは2枚の鏡）のほうにする。動かないことは、通しプレイで毎コマ確かめる（`e2e/rail.play.js` の `fire`）

### 取りやめた面を復活したとき、そのあとにできた決まりに合わせ直していなかった (2026-12-23)

- **Situation**: 2026-12-20 に取りやめた「宝の地図」の面3を、子どもの声で、git の履歴から前の形のまま復活した（PR #2）
- **Problem**: きょうそう中の文「わは たからの とおさで とまる」が、「画面の説明に、答えは絶対に書かない」（2026-12-21）より前に書かれたもので、そのまま戻っていた。テストも通しプレイも通り、レビューで気づいた
- **Lesson**: 前のコードを復活するときは、取りやめた日より後にできた決まり（docs/PROJECT_SUMMARY.md の「設計原則」と CLAUDE.md）を、新しく作る面と同じように当て直す
