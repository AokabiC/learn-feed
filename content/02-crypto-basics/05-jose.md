---
id: jose
title: 5. JOSE (JWS・JWE・JWK・JWT の構造)
---

## まとめ

Q: JWT・JWS・JWK・JWE の関係と、検証で確かめることを説明すると？
- JWT は「クレームの表現」で、署名なら JWS、暗号化なら JWE のペイロードとして運ぶ
- JWS は `ヘッダー.ペイロード.署名` の 3 部分、JWE は 5 部分
- JWK は鍵の JSON 表現で、kid は鍵を選ぶためのヒント
- alg は検証側が決め、`none` は既定で受け付けない
- iss・aud・exp などを確かめ、JWT の種類ごとに検証ルールを分ける

## jose-1

status: draft

**JWS** (JSON Web Signature) の Compact 形式は、保護ヘッダー・ペイロード・署名をそれぞれ Base64url にして `.` でつないだ文字列。3 つの部分から成り、署名または MAC の対象は最初の 2 つ。

### スレッド

- 署名の入力は `ASCII(BASE64URL(UTF8(ヘッダー)) || '.' || BASE64URL(ペイロード))`。
- ヘッダーの `alg` は必須で、署名や MAC に使うアルゴリズムを示す。
- Compact 形式で保護できる署名は 1 つだけ。
- 「JOSE」は JWS・JWE・JWK・JWA などをまとめた呼び名。署名は RFC 7515、暗号化は RFC 7516、鍵は RFC 7517、アルゴリズムは RFC 7518、JWT は RFC 7519。

### 出典

- [RFC 7515 Section 3.1](https://www.rfc-editor.org/rfc/rfc7515#section-3.1) — Compact 形式の構成
- [RFC 7515 Section 4.1.1](https://www.rfc-editor.org/rfc/rfc7515#section-4.1.1) — alg は必須
- [RFC 7515 Section 7.1](https://www.rfc-editor.org/rfc/rfc7515#section-7.1) — Compact 形式では署名は 1 つだけ

### 問題

Q: JWS の Compact 形式の構成は？
- [x] ヘッダー・ペイロード・署名を Base64url にして `.` でつなぐ
- [ ] ヘッダー・暗号化鍵・IV・暗号文・タグの 5 部分
- [ ] ペイロードだけを暗号化して Base64 にする
- [ ] 署名の後ろにペイロードを付ける
A: JWS は 3 部分。5 部分 (暗号化鍵・IV・暗号文・認証タグを含む) は JWE の構成。

## jose-2

status: draft

**JWT** (JSON Web Token) は、クレーム (主張) の集合を JSON で表した形式で、JWS のペイロードか JWE の平文として運ぶ。署名や暗号化は JWT 自身ではなく、JWS・JWE が担う。

### スレッド

- 登録済みクレームは `iss` (発行者)・`sub` (主体)・`aud` (想定受信者)・`exp` (有効期限)・`nbf` (有効開始)・`iat` (発行時刻)・`jti` (トークン ID)。どれも仕様上は必須ではない。
- `exp` は、現在時刻がその値より前でなければならない。多少の時計のずれは許容してよい。
- 知らないクレームは無視される。重複するクレーム名は、拒否するか最後の値を使う。
- JWT は SAML の置き換えではなく、あくまでクレームの表現形式。

### 出典

- [RFC 7519 Section 3](https://www.rfc-editor.org/rfc/rfc7519#section-3) — JWT は JWS か JWE として運ぶ
- [RFC 7519 Section 4.1](https://www.rfc-editor.org/rfc/rfc7519#section-4.1) — 登録済みクレームの意味

### 問題

Q: JWT について正しいのは？
- [x] クレームを表す形式で、署名は JWS が担う
- [ ] JWT 自体が必ず暗号化されている
- [ ] 登録済みクレームはすべて必須
- [ ] 署名の形式は JWT が独自に定めている
A: JWT はクレームの表現で、署名・暗号化は JWS・JWE が担う。登録済みクレームは必須ではなく、使うものを選ぶ。

## jose-3

status: draft

JWT の検証で最も重要なのは、**署名アルゴリズムを検証側が決める**こと。トークンのヘッダーの `alg` を信じて検証方式を選んではいけない。ライブラリは、呼び出し側が指定したアルゴリズムだけを受け付け、各鍵は 1 つのアルゴリズムに結び付ける (RFC 8725)。

### スレッド

- `alg: none` は署名なしの JWS。RFC 7518 は、これを既定で受け付けてはならず (MUST NOT)、グローバルに許可せず、対象を個別に限るべきとしている。
- OIDC Core も、ID トークンで `none` を使えるのは、認可エンドポイントから ID トークンが返らない場合だけとしている。
- 鍵の取り違え (公開鍵を HMAC の鍵として使わせる) などの攻撃は、別のトピック (認証への攻撃) で扱う。
- 検証に失敗したら JWT 全体を拒否する。入れ子の JWT は、外側も内側も検証する。

### 出典

- [RFC 7518 Section 3.6](https://www.rfc-editor.org/rfc/rfc7518#section-3.6) — none は既定で受け付けない
- [RFC 8725 Section 3.1](https://www.rfc-editor.org/rfc/rfc8725#section-3.1) — アルゴリズムの検証と鍵の結び付け
- [RFC 8725 Section 3.3](https://www.rfc-editor.org/rfc/rfc8725#section-3.3) — すべての暗号操作を検証する
- [OpenID Connect Core 1.0 Section 2](https://openid.net/specs/openid-connect-core-1_0.html#IDToken) — ID トークンでの none の扱い

### 問題

Q: JWT を検証するライブラリの正しい使い方は？
- [x] 受け付ける alg を呼び出し側が指定する
- [ ] トークンの alg を信じて検証方式を選ぶ
- [ ] alg が none なら署名の検証を省略する
- [ ] 鍵の種類を見て alg を自動で変える
A: alg をトークン自身に決めさせると、攻撃者が弱い方式や none を選べる。各鍵は 1 つの alg に結び付け、許可する alg を検証側が固定する。

## jose-4

status: draft

**JWK** (JSON Web Key) は、暗号鍵を JSON で表した形式。複数の鍵を `keys` 配列にまとめたものが **JWK Set**。署名の検証鍵を公開するときに使う。

### スレッド

- `kty` (鍵の種類、RSA や EC など) は必須。`use` は公開鍵の用途 (`sig` か `enc`)、`alg` は想定するアルゴリズムで、どちらも任意。
- `kid` は、JWK Set の中から特定の鍵を選ぶためのヒント。鍵のローテーション (入れ替え) のときに、新旧の鍵を区別する。JWS・JWE で使うときは、JWK の `kid` とヘッダーの `kid` を一致させる。
- JWS の `kid` は「どの鍵で保護したかのヒント」にすぎず、構造は仕様で決まっていない。ヒントを信じるのではなく、信頼できる鍵の集合の中から選ぶ。
- 秘密鍵や共有鍵のメンバーは、権限のない者に見せてはならない。

### 出典

- [RFC 7517 Section 4](https://www.rfc-editor.org/rfc/rfc7517#section-4) — JWK のメンバー (kty, use, alg, kid)
- [RFC 7517 Section 5](https://www.rfc-editor.org/rfc/rfc7517#section-5) — JWK Set の keys 配列
- [RFC 7515 Section 4.1.4](https://www.rfc-editor.org/rfc/rfc7515#section-4.1.4) — kid はヒントである

### 問題

Q: JWK Set の `kid` の役割は？
- [x] 複数の鍵から検証に使う鍵を選ぶヒント
- [ ] 鍵そのものを暗号化する値
- [ ] トークンの有効期限を示す値
- [ ] 署名アルゴリズムを強制する値
A: kid は鍵の識別のヒントで、鍵のローテーション時に新旧を見分けるのに使う。アルゴリズムを強制するのは検証側の設定。

## jose-5

status: draft

**JWE** (JSON Web Encryption) は、中身を隠す。Compact 形式は 5 部分 (保護ヘッダー・暗号化された鍵・IV・暗号文・認証タグ) で、`enc` は AEAD (認証付き暗号) でなければならない。

### スレッド

- `enc` はコンテンツの暗号化方式。`alg` は、コンテンツ暗号化鍵 (CEK) をどう保護・決定するか。
- 公開鍵暗号は遅いので、本文は共通鍵で暗号化し、その共通鍵 (CEK) だけを受信者の鍵で保護する。TLS の「公開鍵で共通鍵を合意し、本文は共通鍵で暗号化」と同じ発想。
- JWE は機密性と完全性を両方提供する。JWS は署名か MAC で、機密性は提供しない。
- 署名してから暗号化する入れ子の形が推奨される (RFC 7519 Section 11.2)。

### 出典

- [RFC 7516 Section 7.1](https://www.rfc-editor.org/rfc/rfc7516#section-7.1) — Compact 形式の 5 部分
- [RFC 7516 Section 4.1](https://www.rfc-editor.org/rfc/rfc7516#section-4.1) — alg と enc の役割 (enc は AEAD)
- [RFC 7519 Section 11.2](https://www.rfc-editor.org/rfc/rfc7519#section-11.2) — 署名してから暗号化する入れ子

### 問題

Q: JWE の `alg` が表すのは？
- [x] コンテンツ暗号化鍵 (CEK) の保護や決定の方式
- [ ] 本文を暗号化する AEAD の方式
- [ ] 署名の検証に使うハッシュ関数
- [ ] トークンの有効期限の形式
A: alg は CEK を暗号化する、または導出する方式。本文の暗号化方式は enc で、AEAD でなければならない。

## jose-6

status: draft

署名が正しくても、JWT を受け入れてよいとは限らない。**発行者 (iss)・想定受信者 (aud)・有効期限 (exp)** を確かめる。aud が合わない JWT は、別のサービス向けのものなので拒否する。

### スレッド

- RFC 7519 は、`aud` が存在し、受信者がそこに含まれないなら拒否しなければならない (MUST) としている。RFC 8725 は、発行者が複数の RP に発行する場合は `aud` を使い、検証することを求める。
- RFC 8725 は、署名鍵が発行者のものか、`sub` がアプリにとって妥当かを確かめるよう求めている。
- JWT の種類 (アクセストークン、ID トークンなど) を `typ` ヘッダーで区別する。種類ごとの検証ルールは、互いのトークンを拒否できるよう排他的にする。
- `typ` の値は、新しい JWT の使い方では明示的に付けることが推奨される。

### 出典

- [RFC 7519 Section 4.1.3](https://www.rfc-editor.org/rfc/rfc7519#section-4.1.3) — aud が合わなければ拒否
- [RFC 8725 Section 3.8](https://www.rfc-editor.org/rfc/rfc8725#section-3.8) — 発行者と主体の検証
- [RFC 8725 Section 3.9](https://www.rfc-editor.org/rfc/rfc8725#section-3.9) — 受信者 (aud) の検証
- [RFC 8725 Section 3.11](https://www.rfc-editor.org/rfc/rfc8725#section-3.11) — typ による明示的な型付け
- [RFC 8725 Section 3.12](https://www.rfc-editor.org/rfc/rfc8725#section-3.12) — 排他的な検証ルール

### 問題

Q: 署名が正しい JWT でも、拒否すべきなのは？
- [x] aud に自分のサービスが含まれていない JWT
- [ ] 有効期限まで 1 時間残っている JWT
- [ ] kid を持つ JWT
- [ ] ペイロードが Base64url で符号化された JWT
A: aud は想定受信者を示す。自分が含まれない JWT は別のサービス向けなので、署名が有効でも受け付けない。
