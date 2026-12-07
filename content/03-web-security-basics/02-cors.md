---
id: cors
title: 2. CORS
---

## まとめ

Q: CORS が何を許可する仕組みで、何を守らないかを説明すると？
- CORS は同一オリジンポリシーを緩め、別オリジンのスクリプトに応答の読み取りを許す仕組み
- 単純リクエストは事前確認なしで送られ、それ以外は preflight (OPTIONS) で確認される
- 資格情報付きでは、Access-Control-Allow-Origin に `*` を使えない
- CORS はブラウザが応答の共有を制御するだけで、サーバーへのリクエスト送信は防がない

## cors-1

status: draft

**CORS** (Cross-Origin Resource Sharing) は、別オリジンのサーバーが「このオリジンのスクリプトに応答を読ませてよい」とブラウザに伝える仕組み。許可は `Access-Control-Allow-Origin` 応答ヘッダーで示す。

### スレッド

- 同一オリジンポリシーでは、別オリジンへの読み取りは原則禁止。CORS はその例外を作る。
- 失敗したとき、JavaScript にはエラーの詳細は渡されない。
- CORS は「サーバーがオプトインして応答を共有する」仕組み。ブラウザが強制するもので、curl など別のクライアントには効かない。

### 出典

- [MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) — ブラウザが制限し、サーバーが Access-Control-Allow-Origin で共有を許す

### 問題

Q: `Access-Control-Allow-Origin` が決めるのは？
- [x] 別オリジンのスクリプトが応答を読んでよいか
- [ ] サーバーがリクエストを受信してよいか
- [ ] ユーザーが認証済みかどうか
- [ ] 通信が暗号化されるかどうか
A: ブラウザが、別オリジンのスクリプトに応答を渡すかどうかを決める。サーバーの受信や認証・暗号化の判断ではない。

## cors-2

status: draft

**単純リクエスト**は事前確認なしでそのまま送られる。`GET`・`HEAD`・`POST` のいずれかで、手動で付けるヘッダーが CORS 安全リスト (safelisted) のものに限られ、`Content-Type` が `application/x-www-form-urlencoded`・`multipart/form-data`・`text/plain` のとき。

### スレッド

- これ以外 (`PUT`・`DELETE`、`Authorization` や `Content-Type: application/json` など) は、先に `OPTIONS` で **preflight** を送り、サーバーが許可するか確かめる。
- preflight は `Access-Control-Request-Method` と `Access-Control-Request-Headers` を送り、サーバーは `Access-Control-Allow-Methods` と `Access-Control-Allow-Headers` で答える。
- `Access-Control-Max-Age` で preflight の結果をキャッシュできる。
- 単純リクエストが事前確認なしなのは、フォームで以前から送れたため。サーバーはもともと CSRF 対策が必要。

### 出典

- [MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) — 単純リクエストの条件と preflight

### 問題

Q: preflight (`OPTIONS`) が送られるのは？
- [x] Content-Type: application/json の POST
- [ ] form 形式 (urlencoded) の POST
- [ ] ヘッダーを付けない GET
- [ ] text/plain の POST
A: application/json は単純リクエストの Content-Type 条件を満たさないので、preflight が送られる。他の 3 つは単純リクエスト。

## cors-3

status: draft

**資格情報付き** (Cookie など) のクロスオリジンリクエストでは、`Access-Control-Allow-Origin: *` は使えない。サーバーは明示的にオリジンを指定し、`Access-Control-Allow-Credentials: true` も返す必要がある。

### スレッド

- 既定では、クロスオリジンの `fetch()` は資格情報を送らない。送るには `credentials: "include"` を指定する。
- 資格情報付きで `*` が返ると、ブラウザは応答へのアクセスをブロックする。`Allow-Headers`・`Allow-Methods` などでも同様。
- preflight には資格情報を含めてはならない。
- なぜ制限するか: 誰からでも読める応答を、ログイン済みの本人の資格情報付きで返すと、他サイトが本人の情報を読めてしまうため。

### 出典

- [MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) — 資格情報付きリクエストとワイルドカードの制限

### 問題

Q: Cookie 付きの `fetch()` を許可するサーバーの応答として正しいのは？
- [x] 明示的なオリジンと Allow-Credentials: true を返す
- [ ] Access-Control-Allow-Origin: * だけを返す
- [ ] Allow-Origin を付けず、Cookie だけ返す
- [ ] Allow-Credentials: true だけを返す
A: 資格情報付きでは * は使えず、明示的なオリジンが必要。Allow-Credentials: true も必要。

## cors-4

status: draft

**CORS はサーバーを守る仕組みではない**。リクエストは多くの場合サーバーに届き、CORS が止めるのは、別オリジンのスクリプトが応答を読むこと。状態を変える API の防御は、CORS ではなく CSRF 対策や認可で行う。

### スレッド

- 単純リクエストは preflight なしで送られるので、サーバーは受信して処理してしまう。
- 動的に許可オリジンを返すなら、`Vary: Origin` も付ける。キャッシュが別オリジンへ誤った応答を返さないようにするため。
- OWASP は、`Origin` の許可判定は前方一致ではなく完全なオリジンで行うよう勧める。許可が広すぎると、カスタムヘッダーによる CSRF 対策も弱まる。

### 出典

- [MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) — サーバーは CSRF を前提に守る、Vary: Origin
- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — カスタムヘッダーは厳格な CORS が前提、Origin は完全一致

### 問題

Q: CORS を厳しく設定しても防げないのは？
- [x] 別サイトのフォームから状態変更の POST が送られること
- [ ] 別オリジンのスクリプトが応答本文を読むこと
- [ ] 許可しないヘッダーを付けた fetch が通ること
- [ ] 許可しないオリジンから資格情報付きで読まれること
A: form 送信は単純リクエストで、CORS の判断なしにサーバーへ届く。CORS が防ぐのは応答の読み取り。状態変更は CSRF 対策で防ぐ。
