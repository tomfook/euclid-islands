# ユークリー島

小学生が、ユークリッド幾何を遊びながら体験できるミニゲーム集です。3つの島に、11本のゲームがあります。

**遊ぶ: https://tomfook.github.io/euclid-islands/**

- タブレット（指）でも、PC（マウス）でも遊べます。インストールは要りません
- 日本語と英語で遊べます。タイトル画面の右下のボタンで切りかえます（You can play in English: https://tomfook.github.io/euclid-islands/?lang=en ）
- 攻略の記録は、遊んだ端末のブラウザの中にだけ残ります。どこにも送りません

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
- 決めたことと、その理由: [docs/PROJECT_SUMMARY.md](docs/PROJECT_SUMMARY.md)（全体）、[docs/games/](docs/games/)（ゲームごと）

`CLAUDE.md` と `docs/` には、作者の開発用のメモも入っています。`knowledge/` と `kaizen-` で始まるものは作者の手元にだけあり、このリポジトリには入っていません。

## ライセンス

[MIT License](LICENSE)
