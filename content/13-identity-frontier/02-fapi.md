---
id: fapi
title: 2. 高セキュリティ向けプロファイル
---

## まとめ

Q: FAPI 2.0 が必須にしている仕組みを挙げ、PAR と RAR が解決する問題を説明すると？
- FAPI 2.0 は PAR、PKCE (S256)、送信者制約付きトークン (DPoP か mTLS) などを必須にする、金融など高価値データ向けのプロファイル
- PAR は認可リクエストをクライアントから直接送り、改ざん・漏えい・長大な URL の問題を避ける
- RAR (authorization_details) は scope で表せない細かい権限 (金額や宛先など) を JSON で表す

## fapi-1

status: draft

FAPI 2.0 Security Profile は、**金融など高価値のデータを扱う API 向けの OAuth プロファイル**。OpenID Foundation で Final (2025-02-22)。選択肢が多い OAuth の設定を、安全な組み合わせに絞る。

### スレッド

- 必須にするのは PAR (RFC 9126)、S256 の PKCE、送信者制約付きアクセストークン (mTLS か DPoP)、クライアント認証 (mTLS か `private_key_jwt`)、応答の `iss` の検証。
- 署名アルゴリズムは PS256・ES256・EdDSA (Ed25519) に限り、`none` は禁止。
- FAPI 1.0 から、JARM などを外し、PAR と PKCE を軸にした。

### 出典

- [FAPI 2.0 Security Profile (Final)](https://openid.net/specs/fapi-security-profile-2_0-final.html) — 状態・必須要件・FAPI 1.0 からの変更点 (5.3、5.4.1、5.5)

### 問題

Q: FAPI 2.0 Security Profile が要求していないのはどれか。
- [x] ID トークンを認可応答のフロントチャネルで返すこと
- [ ] 送信者制約付きのアクセストークンを使うこと
- [ ] PKCE を S256 で使うこと
- [ ] PAR で認可リクエストを送ること
A: FAPI 2.0 は応答を認可コードのみにし、フロントチャネルで ID トークンを返さない。残る 3 つは必須要件。

## fapi-2

status: draft

PAR (RFC 9126) は、認可リクエストをブラウザ経由の URL ではなく、**クライアントから認可サーバーへ直接 POST する**。返ってくる `request_uri` を認可エンドポイントに渡す。

### スレッド

- 動機は 3 つ。ブラウザ経由のパラメーターは暗号で守られず改ざんできる (完全性)、ログや Referer に漏れる (機密性)、細かい権限で URL が長くなり処理できない (サイズ)。
- 直接送るので、認可サーバーは画面を出す前にクライアントを認証し、不正な要求を早く拒否できる。
- `request_uri` は 1 回限りの参照で、推測できない乱数を含み、要求したクライアントに結び付く。`expires_in` は短い。

### 出典

- [RFC 9126 Section 1](https://www.rfc-editor.org/rfc/rfc9126#section-1) — PAR の動機と利点
- [RFC 9126 Section 2.2](https://www.rfc-editor.org/rfc/rfc9126#section-2.2) — request_uri と expires_in

### 問題

Q: PAR が避けようとしている問題はどれか。
- [x] 認可リクエストのパラメーターをブラウザ経由で運ぶことによる改ざんや漏えい
- [ ] アクセストークンが有効期限なしで使われ続けること
- [ ] リソースサーバーがトークンを Bearer として受け取ること
- [ ] リフレッシュトークンが複数のクライアントで共有されること
A: PAR は認可リクエストの経路の問題を解決する。トークンの結び付けは DPoP や mTLS の役割。

## fapi-3

status: draft

RAR (RFC 9396) は、scope では書けない**細かい権限**を `authorization_details` に JSON で書けるようにする。「特定の金額を特定の加盟店へ支払う」のような要求を表せる。

### スレッド

- `authorization_details` は JSON 配列で、各要素は必須の `type` を持つ。`type` が、その要素に入れられる他のフィールドを決める。
- 同じ `type` を複数回入れてよい。ユーザーには要求の一部だけを許可することもできる。
- `type` の意味は API の設計者と認可サーバーが決める。認可サーバーは未知の `type` を `invalid_authorization_details` で拒否する。
- 長い JSON は URL に入りにくいので、PAR と組み合わせることが多い。

### 出典

- [RFC 9396 Section 1](https://www.rfc-editor.org/rfc/rfc9396#section-1) — scope の限界と authorization_details
- [RFC 9396 Section 2](https://www.rfc-editor.org/rfc/rfc9396#section-2) — 配列・type・例
- [RFC 9126 Section 1](https://www.rfc-editor.org/rfc/rfc9126#section-1) — 細かい権限で URL が長くなる問題

### 問題

Q: RAR の `authorization_details` の各要素で必須のフィールドはどれか。
- [x] `type`
- [ ] `scope`
- [ ] `amount`
- [ ] `locations`
A: `type` が必須で、他のフィールドはその型の定義に従う。`amount` のような金額の項目は例の中の一部で、必須ではない。

## fapi-4

status: draft

FAPI 2.0 は **PAR を前提に、認可リクエストを署名付きで運ぶ仕組み (JAR) と応答の署名 (JARM) を外した**。リダイレクト URI も PAR の中で送る。必須要件を減らして、実装を単純にした。

### スレッド

- FAPI 1.0 では、リクエストオブジェクトの `nbf`・`exp` を使っていたが、2.0 では `request_uri` の有効期間を短くする方式に置き換えた。
- `s_hash` は PKCE に置き換わった。
- 送信者制約は、mTLS のみから mTLS か DPoP のどちらかに広げた。

### 出典

- [FAPI 2.0 Security Profile (Final)](https://openid.net/specs/fapi-security-profile-2_0-final.html) — 5.5 の FAPI 1.0 Part 2 との差分表

### 問題

Q: FAPI 1.0 から 2.0 への変更として正しいものはどれか。
- [x] 送信者制約が mTLS のみから、mTLS か DPoP に広がった
- [ ] PKCE が不要になり、`s_hash` が必須になった
- [ ] PAR が廃止され、JAR に一本化された
- [ ] DPoP が廃止され、mTLS のみになった
A: 2.0 では DPoP も選べる。PKCE が `s_hash` の代わりになり、JAR は PAR に置き換わった。
