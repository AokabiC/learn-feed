# AGENTS.md

このリポジトリで作業する AI エージェント向けの案内。

- 応答と原稿は日本語。全角文字と半角文字のあいだには半角スペースを入れる
- 学習コンテンツの原稿は `content/` の Markdown。書き方は [content/README.md](content/README.md)
- 全体の構成は [docs/curriculum.md](docs/curriculum.md)
- 校正・添削を頼まれたら [REVIEW.md](REVIEW.md) の手順に従う
- `topics/*.json` は生成物。直接編集せず、`node tools/build.mjs` で作り直す
- アプリ本体 (`index.html` `app.js` `style.css` `sw.js`) を変えたら、`sw.js` の `VERSION` を上げる
