---
id: flows
title: "3. OIDC のフローと Discovery"
---

## まとめ

Q: OIDC のフローの選び方と、UserInfo・Discovery の役割を説明すると？
- 基本はコードフロー。トークンはバックチャネルで受け取り、ブラウザには出さない
- UserInfo は ID トークンの sub と一致を確認してから使う
- Discovery は、発行者 URL から設定を取得して手動設定を減らす

## flows-1

status: draft

OIDC には 3 つのフロー (コード、インプリシット、ハイブリッド) がありますが、基本は**コードフロー**です。トークンが利用者のブラウザ (ユーザーエージェント) を経由せず、バックチャネルで渡るからです。

### スレッド

- Core のフロー比較表では、コードフローはトークンをユーザーエージェントに渡さず、インプリシットは認可エンドポイントからトークンを返します。ハイブリッドは、その中間です。
- インプリシットを避ける流れは OAuth と同じです。RFC 9700 は、認可レスポンスでアクセストークンを返す方式を SHOULD NOT としています。

### 出典

- [OpenID Connect Core 1.0 Section 3](https://openid.net/specs/openid-connect-core-1_0.html#Authentication) — フローの比較
- [RFC 9700 Section 2.1.2](https://www.rfc-editor.org/rfc/rfc9700#section-2.1.2) — インプリシットを使わない

### 問題

Q: OIDC のコードフローが推奨される主な理由は？
- [x] トークンがブラウザを経由せずに渡る
- [ ] 認可サーバーが不要になる
- [ ] ID トークンが暗号化されなくなる
- [ ] ログアウトが不要になる
A: コードフローでは、ID トークンとアクセストークンはクライアントがトークンエンドポイントから直接受け取ります。

## flows-2

status: draft

認証リクエストは OAuth の認可リクエストに**`openid` スコープを必須で足したもの**です。`state` は推奨、`prompt` と `max_age` で再認証の挙動を制御できます。

### スレッド

- `prompt` の値は none、login、consent、select_account です。`max_age=0` は `prompt=login` と同じ意味です。
- id_token_hint は、以前に発行した ID トークンを、利用者の識別のヒントとして渡すために使います。
- `nonce` は、コードフローでは任意で、インプリシットでは必須です。

### 出典

- [OpenID Connect Core 1.0 Section 3.1.2.1](https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest) — 認証リクエストのパラメーター

### 問題

Q: `max_age=0` は、どの指定と同じ意味か？
- [x] prompt=login
- [ ] prompt=none
- [ ] prompt=consent
- [ ] prompt=select_account
A: max_age=0 は、前回の認証を再利用せず再認証させるという意味で、prompt=login と同じです。

## flows-3

status: draft

**UserInfo エンドポイント**は、アクセストークンで利用者のクレームを返す OAuth 2.0 の保護リソースです。応答の `sub` は、ID トークンの sub と**一致しなければなりません (MUST)**。違えば使ってはなりません。

### スレッド

- profile、email、address、phone といったスコープに対応するクレームは、アクセストークンが発行される場合は UserInfo から返ります。response_type=id_token のときは ID トークンに入ります。
- sub を照合するのは、別の利用者の応答が混ざって取り違える事態を防ぐためです。

### 出典

- [OpenID Connect Core 1.0 Section 5.3](https://openid.net/specs/openid-connect-core-1_0.html#UserInfo) — UserInfo と sub の一致
- [OpenID Connect Core 1.0 Section 5.4](https://openid.net/specs/openid-connect-core-1_0.html#ScopeClaims) — スコープとクレームの対応

### 問題

Q: UserInfo の応答を受け取ったクライアントが必ず行うことは？
- [x] sub が ID トークンの sub と一致するか確認する
- [ ] 応答の署名を client_secret で検証する
- [ ] email が一意であることを確認する
- [ ] リフレッシュトークンを再発行する
A: UserInfo の sub が ID トークンの sub と一致しない応答は使ってはなりません (MUST NOT)。

## flows-4

status: draft

**Discovery** は、発行者 (issuer) の URL に `/.well-known/openid-configuration` を付けた場所から、OP の設定 (メタデータ) を JSON で取得する仕組みです。エンドポイントや鍵の場所を手で設定せずに済みます。

### スレッド

- メタデータの必須項目は issuer、authorization_endpoint、token_endpoint、jwks_uri、response_types_supported などです。サーバーは openid スコープに対応しなければなりません (MUST)。
- 返った issuer は、取得に使った URL と**完全に一致**し、ID トークンの iss とも同じでなければなりません (MUST)。
- 発行者にパスがある場合は、末尾の / を取り除いた文字列にパスを付け足します。

### 出典

- [OpenID Connect Discovery 1.0 Section 4](https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderConfig) — 取得 URL と応答の形式
- [OpenID Connect Discovery 1.0 Section 3](https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata) — メタデータの項目

### 問題

Q: Discovery の応答の issuer について、正しいのはどれか？
- [x] 取得に使った発行者 URL と完全に一致しなければならない
- [ ] 任意のドメインでもよい
- [ ] 末尾の / は常に必須である
- [ ] 取得後にクライアントが書き換える
A: 取得元の発行者 URL と応答の issuer が違えば、なりすましを疑って受け入れません。ID トークンの iss も同じ値になります。
