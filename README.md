# ユークリー島

小学生が、ユークリッド幾何を遊びながら体験できるミニゲーム集です。3つの島に、11本のゲームがあります。

**遊ぶ: https://tomfook.github.io/euclid-islands/**

どんなゲームかの説明（親や先生向け）: [ユークリー島の紹介記事（note）](https://note.com/wakarumade_asobu/n/n2f0a7794f9d9)

- タブレット（指）でも、PC（マウス）でも遊べます。インストールは要りません
- 日本語と英語で遊べます。タイトル画面の右下のボタンで切りかえます（You can play in English: https://tomfook.github.io/euclid-islands/?lang=en ）
- 攻略の記録は、遊んだ端末のブラウザの中にだけ残ります
- どのゲームが遊ばれたかを知るために、匿名の回数だけを数えます（下の「数えていること」）

## 数えていること

公開しているサイトでは、[GoatCounter](https://www.goatcounter.com/) を使って、次の回数を数えます。

- サイトを開いた（タイトル画面が出た）
- はじめるボタンを押した（日本語か英語か）
- ゲームを開いた・攻略した・全部の星を取った（ゲームごと）
- エンディングの船が来た・見始めた・さいごまで見た
- 攻略の記録を消した

名前や、端末を見分ける番号は送りません。Cookie も使いません。通信のしくみ上、IPアドレスとブラウザの種類は GoatCounter に届きます。同じ人を二重に数えないために最長8時間だけメモリの中で使われ、IPアドレスは保存されません。国やブラウザの種類ごとの回数は、集計に残ることがあります（[GoatCounter の説明](https://www.goatcounter.com/help/privacy)）。

手元で動かしたときは、何も送りません。送るしくみは [js/tally.js](js/tally.js) にあります。

## 手元で動かす

`index.html` をブラウザで開くと動きます。サーバーもビルドも要りません。

同じ Wi-Fi のタブレットで試すときは、`python3 serve.py` を実行して、出てきたアドレスを開きます。

## テスト

```sh
npm test            # 単体テスト（Node 20 以上。インストール不要）
npm install         # 通しプレイの準備
npm run test:e2e    # 通しプレイ（Chrome が要る。全部で約40分）
```

1本だけ流すなら、`node e2e/fold.play.js mouse` のようにします（`touch` で指の操作）。

## 改善の提案

Issue も Pull Request も歓迎です。大きな変更や見た目の変更は、作る前に Issue で相談してください。

このゲームで大事にしていること:

- **誤った数学的理解を植え付けない。** 偶然を必然に見せず、うまくいかない場面も遊びの中に入れます
- **説明の文に、答えを書かない**
- **説明を読まなくても、遊び始められる。** 定理の名前や用語は、画面に出しません
- **指でもマウスでも、同じように遊べる。** 操作はタップとドラッグだけです

PR を出す前に `npm test` を流し、変えたゲームの通しプレイも確かめてください。main に入った変更は、単体テストが通ると自動で公開されます。

- ファイルごとの役割: [docs/CODE_MAP.md](docs/CODE_MAP.md)
- ゲームを足す手順、テストの流し方のわけ、面を作るときの点検: [docs/guides/](docs/guides/)
- 決めたことと、その理由: [docs/PROJECT_SUMMARY.md](docs/PROJECT_SUMMARY.md)（全体）、[docs/games/](docs/games/)（ゲームごと）、[docs/decisions/](docs/decisions/)（番号を付けた決定の原本）

`CLAUDE.md` と `docs/` には、作者の開発用のメモも入っています。`knowledge/` と `kaizen-` で始まるものは作者の手元にだけあり、このリポジトリには入っていません。

## ライセンス

[MIT License](LICENSE)
