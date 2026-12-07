---
id: resource-server
title: "6. リソースサーバーでの検証と失効"
---

## まとめ

Q: リソースサーバーがアクセストークンを検証する方法と、失効の扱いを説明すると？
- 不透明トークンは introspection で、JWT は署名・iss・aud・exp などを自分で検証する
- aud (宛先) の確認が、別のリソース向けトークンの流用を防ぐ
- 失効 (revocation) は 200 を返し、トークンの存否を教えない

## resource-server-1

status: draft

不透明なトークンは、リソースサーバーが認可サーバーの **introspection エンドポイント**へ問い合わせて検証します。応答の `active` が true なら有効で、期限やスコープなどの情報も得られます。

### スレッド

- RFC 7662 では、リクエストは token (と任意の token_type_hint) を POST します。応答は active が必須で、scope、client_id、exp、sub、aud などは任意です。
- このエンドポイントはトークンの総当たり探索から守らなければならず (MUST)、クライアント認証かベアラートークンで保護します。
- 応答はキャッシュできますが、失効の反映が遅れます。鮮度とのトレードオフです。

### 出典

- [RFC 7662 Section 2](https://www.rfc-editor.org/rfc/rfc7662#section-2) — リクエスト、応答、保護要件
- [RFC 7662 Section 4](https://www.rfc-editor.org/rfc/rfc7662#section-4) — キャッシュとセキュリティ上の考慮

### 問題

Q: introspection の応答で必須とされているのはどれか？
- [x] active
- [ ] scope
- [ ] sub
- [ ] exp
A: RFC 7662 の応答で必須なのは active だけです。scope、sub、exp、aud などは任意です。

## resource-server-2

status: draft

アクセストークンを JWT にする場合は、RFC 9068 の形式にそろえます。リソースサーバーは問い合わせなしで検証できますが、**検証項目は自分で守る**必要があります。

### スレッド

- JWT のヘッダーの typ は `at+jwt` です。署名は非対称が推奨で、alg none は禁止です。必須の claim は iss、exp、aud、sub、client_id、iat、jti です。
- リソースサーバーは typ、iss、aud、署名と alg、exp を確認し、失敗したら invalid_token を返します。
- typ を明示するのは、ID トークンをアクセストークンとして受理する取り違えを防ぐためです (08 章で ID トークンを扱います)。
- 引き換えに、発行後の失効が即座には反映されません。

### 出典

- [RFC 9068 Section 2](https://www.rfc-editor.org/rfc/rfc9068#section-2) — typ、署名、必須 claim
- [RFC 9068 Section 4](https://www.rfc-editor.org/rfc/rfc9068#section-4) — リソースサーバーの検証項目
- [RFC 9068 Section 5](https://www.rfc-editor.org/rfc/rfc9068#section-5) — typ で ID トークンとの取り違えを防ぐ

### 問題

Q: RFC 9068 が JWT アクセストークンの typ を `at+jwt` とする主な目的は？
- [x] ID トークンなど別の JWT との取り違えを防ぐ
- [ ] 署名アルゴリズムを選択する
- [ ] トークンを暗号化して秘匿する
- [ ] 有効期限を短く固定する
A: typ で用途を明示し、別用途の JWT を受理してしまう混同を防ぎます。

## resource-server-3

status: draft

リソースサーバーは、トークンの**宛先 (aud)** が自分であることを確認しなければなりません (MUST)。そうしないと、別のリソースサーバー向けに発行されたトークンで、自分の API が使えてしまうからです。

### スレッド

- RFC 9700 は、アクセストークンを特定のリソースサーバーに限定すべき (SHOULD) とし、各リソースサーバーが自分宛てかを検証して、違えば拒否しなければならない (MUST) としています。
- 宛先の指定には、RFC 8707 の `resource` パラメーターが使えます。絶対 URI で、フラグメントは含みません。認可サーバーは、これで宛先を絞るべき (SHOULD) とされています。
- 解決できないリソースには、invalid_target エラーが返されます。

### 出典

- [RFC 9700 Section 2.3](https://www.rfc-editor.org/rfc/rfc9700#section-2.3) — オーディエンス制限と検証義務
- [RFC 8707 Section 2](https://www.rfc-editor.org/rfc/rfc8707#section-2) — resource パラメーターと invalid_target

### 問題

Q: リソースサーバーがトークンの aud を確認するのはなぜか？
- [x] 他のリソース向けのトークンの流用を拒否するため
- [ ] トークンの署名を検証するため
- [ ] 利用者のパスワードを確認するため
- [ ] トークンの有効期限を延ばすため
A: aud は発行先の宛先を示します。自分宛てでないトークンを拒否することで、別の API 向けのトークンの使い回しを防ぎます。

## resource-server-4

status: draft

**失効** (revocation) は、クライアントが不要になったトークンを認可サーバーに無効にさせる仕組みです。リフレッシュトークンの失効は対応が必須 (MUST)、アクセストークンは推奨 (SHOULD) です。

### スレッド

- リフレッシュトークンを失効させると、同じグラントのアクセストークンも無効にすべき (SHOULD) です。
- 応答は、無効なトークンを送っても 200 です。トークンが有効かどうかを探れないようにするためです。503 は「まだ有効かもしれない」を意味します。
- 未対応の種類のトークンには unsupported_token_type が返ります。

### 出典

- [RFC 7009 Section 2](https://www.rfc-editor.org/rfc/rfc7009#section-2) — 失効リクエストと応答の扱い

### 問題

Q: 無効なトークンの失効を依頼されたとき、RFC 7009 では何を返すか？
- [x] 200 を返す
- [ ] 401 を返す
- [ ] 404 を返す
- [ ] 400 の invalid_token を返す
A: 無効なトークンでも 200 を返します。有効性を外部から探れないようにする意図です。

## resource-server-5

status: draft

保護リソースがトークンを拒否するときは、`WWW-Authenticate` ヘッダーで理由を伝えます。**invalid_token は 401、insufficient_scope は 403、invalid_request は 400** です。

### スレッド

- invalid_token は期限切れや失効などで、クライアントは新しいトークンを取りに行けます。
- insufficient_scope はスコープ不足で、トークンの再取得だけでは直りません。必要なスコープで認可し直す必要があります。

### 出典

- [RFC 6750 Section 3](https://www.rfc-editor.org/rfc/rfc6750#section-3) — WWW-Authenticate と HTTP ステータス

### 問題

Q: スコープが足りないトークンで API を呼んだとき、返るのはどれか？
- [x] 403 と insufficient_scope
- [ ] 401 と invalid_token
- [ ] 400 と invalid_request
- [ ] 404 と not_found
A: スコープ不足は insufficient_scope で、HTTP ステータスは 403 です。無効なトークンは 401 の invalid_token です。
