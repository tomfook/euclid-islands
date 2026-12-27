# ゲームを足す手順

- ゲームを増やすときも同じ形にする: DOM に触れない `js/<game>-levels.js`（面データと判定。テストは `test/`）と、`Euclid.games.<名前> = { create }` を出す `js/<game>.js`（`destroy` と動作確認用の `debug` を返す）。絵は `js/<game>-art.js` に分ける。地図に出すには、`js/island-map-data.js` の並びの `built` を true にして、`js/main.js` の `GAMES` に足し、`js/island-map.js` の `drawIcon` に絵を足す（ボスは `drawBossScene` に、とびらの中の景色を足す）。`index.html` の `<script>` と、`package.json` の `test:e2e` にも足す。星は `js/star-run.js` の `COUNTS` に足して、`run.begin`・`run.set`・`run.perfect` を使う（`docs/games/common.md` の「星と特別なはた」）。面の始まりには、共通のふだ（`js/face-banner.js`）を出す。ファイルごとの役割は `docs/CODE_MAP.md`
