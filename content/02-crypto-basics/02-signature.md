---
id: signature
title: 2. 公開鍵暗号と署名
---

## まとめ

Q: 署名と MAC の違い、そして署名が認証のどこで使われるかを説明すると？
- MAC は検証者も同じ鍵を持つが、署名は秘密鍵で作り公開鍵で検証するので検証者は偽造できない
- 署名は改ざんと作成者を確かめるもので、内容を隠す暗号化ではない
- ID トークンの署名、WebAuthn の認証、TLS の CertificateVerify で使われる
- アルゴリズムは検証側が決め、トークンの申告に任せない

## signature-1

status: draft

**署名**は、秘密鍵で作り、公開鍵で検証する。公開鍵は誰に渡してもよいので、検証する側は偽造できない。MAC との違いはここ。MAC は検証者も同じ鍵を持つため、検証者も偽造できてしまう。

### スレッド

- 公開鍵暗号は、公開鍵と秘密鍵の対 (鍵ペア) を使う。秘密鍵は持ち主だけが持つ。
- そのため、署名は「発行者だけが作れる」ものを多数の検証者に配る場面に向く。ID トークンを発行する IdP (ID プロバイダー) と、検証する多数の RP (サービス側) の関係がその例。
- 共有鍵の HMAC では、検証できる全員が偽造もできる。RFC 7518 の JWS アルゴリズム一覧にも、HMAC 系 (HS256) と署名系 (RS256・ES256 など) が並んでいる。

### 出典

- [RFC 7518 Section 3.1](https://www.rfc-editor.org/rfc/rfc7518#section-3.1) — JWS の alg に HMAC 系と署名系が並ぶ
- [RFC 7515 Section 1](https://www.rfc-editor.org/rfc/rfc7515#section-1) — JWS はデジタル署名または MAC で保護されたコンテンツを表す

### 問題

Q: 多数のサービスにトークンを検証させたい。発行者の偽造を防ぎやすいのは？
- [x] 発行者が秘密鍵で署名し、公開鍵を配る
- [ ] 全サービスに同じ HMAC 鍵を配る
- [ ] ハッシュ値だけをトークンに付ける
- [ ] トークンを Base64 で変換する
A: 共有鍵の HMAC では、検証できる全員がトークンを偽造できる。署名なら検証側が持つのは公開鍵だけで、偽造できない。ハッシュのみや Base64 は誰でも作れる。

## signature-2

status: draft

署名は**内容を隠さない**。JWS (JSON Web Signature) のペイロードは Base64url で符号化されているだけで、誰でも読める。署名が保証するのは、改ざんされていないことと、署名鍵の持ち主が作ったこと。

### スレッド

- JWS の署名の入力は `ASCII(BASE64URL(UTF8(ヘッダー)) || '.' || BASE64URL(ペイロード))`。ペイロードは符号化されているだけ。
- 中身を隠したいときは JWE (JSON Web Encryption) を使う。JWE は暗号化と改ざん検知の両方を提供する。
- JWT のペイロードに、パスワードなど秘密にしたい値を入れてはいけない。

### 出典

- [RFC 7515 Section 2](https://www.rfc-editor.org/rfc/rfc7515#section-2) — JWS Signing Input の定義
- [RFC 7516 Section 3](https://www.rfc-editor.org/rfc/rfc7516#section-3) — JWE は認証付き暗号で平文を保護する

### 問題

Q: 署名付きの JWT について正しいのは？
- [x] ペイロードは署名されるだけで、誰でも読める
- [ ] 署名により、ペイロードは暗号化される
- [ ] 署名鍵がなければペイロードは読めない
- [ ] 署名は有効期限の判定を代わりに行う
A: JWS のペイロードは Base64url で符号化されているだけ。署名は改ざん検知と作成者の確認のためのもの。機密を守るには JWE のような暗号化が必要。

## signature-3

status: draft

JWT で使う署名アルゴリズムの代表が **RS256** と **ES256**。RS256 は RSASSA-PKCS1-v1_5 と SHA-256、ES256 は ECDSA (P-256 曲線) と SHA-256。RS256 は 2048 ビット以上の鍵が必須。

### スレッド

- RFC 7518 の一覧では、HS256 が実装必須 (Required)、RS256 が推奨 (Recommended)、ES256 が推奨+ (Recommended+)、`none` は任意 (Optional)。
- 署名アルゴリズムの標準は FIPS 186-5 (NIST、2023 年 2 月 3 日) などが定める。このカリキュラムでは数式には踏み込まず、「どの用途でどの alg が使われるか」を押さえる。
- ES256 の署名は R と S を各 32 バイトで連結した 64 バイト。

### 出典

- [RFC 7518 Section 3.1](https://www.rfc-editor.org/rfc/rfc7518#section-3.1) — alg 値と実装要件の表
- [RFC 7518 Section 3.3](https://www.rfc-editor.org/rfc/rfc7518#section-3.3) — RS256 と 2048 ビット以上の鍵
- [RFC 7518 Section 3.4](https://www.rfc-editor.org/rfc/rfc7518#section-3.4) — ES256 は ECDSA P-256 と SHA-256
- [NIST FIPS 186-5](https://csrc.nist.gov/pubs/fips/186-5/final) — デジタル署名アルゴリズムの標準 (2023 年 2 月 3 日)

### 問題

Q: ES256 が使うのは？
- [x] P-256 曲線の ECDSA と SHA-256
- [ ] RSA と SHA-256 の組み合わせ
- [ ] 共有鍵の HMAC と SHA-256
- [ ] 署名を付けずに SHA-256 だけを使う
A: ES256 は ECDSA に P-256 曲線と SHA-256 を組み合わせる。RSA を使うのは RS256、共有鍵の HMAC は HS256。

## signature-4

status: draft

署名は認証の複数の場面で使われる。**ID トークン**は JWS で署名しなければならない (MUST)。**WebAuthn** では認証器が資格情報の秘密鍵で署名し、サービス側 (RP) が保存した公開鍵で検証する。

### スレッド

- OIDC Core は、ID トークンの検証で RP が発行者 (Issuer) の提供する鍵を使って署名を検証することを求めている (MUST)。
- WebAuthn の資格情報の秘密鍵は認証器に紐づき、他者には公開されない。サービス側が持つのは公開鍵だけなので、サーバーから秘密が漏れても認証器の秘密鍵は漏れない。
- TLS 1.3 でも、サーバーは CertificateVerify でハンドシェイク全体に署名して秘密鍵の保有を示す (次章)。
- 詳細は各トピックで扱う。ここでは「署名は検証者が偽造できない」性質が使われていることを押さえる。

### 出典

- [OpenID Connect Core 1.0 Section 2](https://openid.net/specs/openid-connect-core-1_0.html#IDToken) — ID トークンは JWS で署名する
- [OpenID Connect Core 1.0 Section 3.1.3.7](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation) — 署名検証には Issuer の提供する鍵を使う
- [Web Authentication Level 3 Section 4](https://www.w3.org/TR/webauthn-3/#sctn-terminology) — Credential Private Key と Credential Public Key の定義

### 問題

Q: WebAuthn で、サービス側 (RP) が保存しておくのは？
- [x] 資格情報の公開鍵
- [ ] 資格情報の秘密鍵
- [ ] 認証器と共有した HMAC 鍵
- [ ] パスワードのハッシュ値
A: 認証器が秘密鍵で署名し、RP は保存した公開鍵で検証する。秘密鍵は認証器に紐づき他者には公開されない。
