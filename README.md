# Learn Feed

SNS のタイムラインのように流し読みしながら、トピックを体系的に学ぶための静的 PWA。

- ログイン不要。GitHub Pages に置くだけで動く
- 進捗 (既読・保存) は端末の localStorage にだけ保存する。端末を移るときは設定画面から JSON を書き出して読み込む
- 一度開けばオフラインでも読める。スマホではホーム画面に追加するとアプリのように使える

## ローカルで動かす

```sh
python3 -m http.server 8000
# http://localhost:8000 を開く
```

## トピックを追加する

### 全端末で使う (リポジトリに置く)

1. `topics/<id>.json` を作る (形式は下記)
2. `topics/index.json` の `topics` にファイル名を足す
3. push する

### 1 台の端末だけで使う

アプリの「トピック」タブ下部から、JSON の URL かファイルを読み込む。

### トピック JSON の形式

```json
{
  "id": "webauthn",
  "title": "WebAuthn / パスキー",
  "icon": "🔑",
  "color": "#00ba7c",
  "description": "一覧に出る説明",
  "chapters": [
    { "id": "basics", "title": "1. 基本の考え方" }
  ],
  "posts": [
    {
      "id": "basics-1",
      "chapter": "basics",
      "text": "タイムラインに出る本文。**太字** と `コード` が使える",
      "thread": ["スレッドを開くと出る続き", "1 要素が 1 返信"],
      "sources": [{ "title": "出典名", "url": "https://..." }]
    }
  ]
}
```

- `id` は英小文字・数字・ハイフン。進捗は `トピック id / 投稿 id` で記録するので、公開後に id を変えると既読が外れる
- `posts` の並び順がカリキュラム順になる
- 必須は `id` `title` `posts[].id` `posts[].text`。ほかは省略できる

Claude などに「このリポジトリの README の形式で、<テーマ> のトピック JSON を作って」と頼むと作りやすい。

## 更新したのに反映されないとき

アプリ本体 (`index.html` など) を変えたら、`sw.js` の `VERSION` を上げる。トピックの JSON は毎回新しいものを取りにいくので不要。
