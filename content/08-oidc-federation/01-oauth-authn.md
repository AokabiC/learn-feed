---
id: oauth-authn
title: "1. 「OAuth 認証」の何が問題か"
---

## まとめ

Q: OAuth をそのままログインに使うと何が問題で、OIDC は何を足したかを説明すると？
- アクセストークンは「誰がログインしたか」を示さず、持っているだけでは本人の証明にならない
- 独自のユーザー情報 API はサービスごとに違い、トークンの発行先も確かめられない
- OIDC は ID トークンと標準の取り決めを足して、認証の結果を伝える

## oauth-authn-1

status: draft

アクセストークンは、**誰かがログインした証拠にはなりません**。持っていれば API を呼べるだけで、トークンが誰のために、どのクライアントに向けて発行されたかは、クライアントからは分からないからです。

### スレッド

- RFC 6749 の 10.16 は、公開クライアントがトークンの発行先を判定する方法がない点を問題にしています。攻撃者は、自分が得たトークンを、正規のクライアントに渡して成りすませます。
- 認証にインプリシットを使うなら、トークンが自分向けに発行されたと判定する手段 (オーディエンス制限など) が必要です (MUST)。

### 出典

- [RFC 6749 Section 10.16](https://www.rfc-editor.org/rfc/rfc6749#section-10.16) — トークンの流用による成りすまし

### 問題

Q: アクセストークンだけでログイン判定をすると危険なのはなぜか？
- [x] トークンの発行先が自分のクライアントか確かめられないから
- [ ] アクセストークンは常に期限切れになるから
- [ ] アクセストークンは必ず暗号化されているから
- [ ] 認可サーバーが認証を行わないから
A: アクセストークンには「誰向けか」を示す標準の確認手段がありません。攻撃者は、別のアプリ向けに得たトークンを渡して、他人に成りすませます。

## oauth-authn-2

status: draft

OAuth 単体では、ログインした人の情報を得る**標準の方法がありません**。サービスごとに独自のユーザー情報 API を作ると、仕様がばらつき、実装も検証もサービスごとに必要になります。

### スレッド

- OAuth 2.1 ドラフトは、独自のユーザー ID の API を認証の代わりに使うことは OAuth の範囲外だと断っています。
- OpenID Connect Core の序文も、OAuth 2.0 は profile (追加の取り決め) なしには認証に関する情報を提供できない、と書いています。

### 出典

- [draft-ietf-oauth-v2-1-17 Section 1](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-17#section-1) — 独自 API を認証の代用にするのは OAuth の範囲外 (ドラフト)
- [OpenID Connect Core 1.0 Introduction](https://openid.net/specs/openid-connect-core-1_0.html#Introduction) — OAuth の限界と OIDC の位置づけ

### 問題

Q: OpenID Connect の位置づけとして、Core の序文に合うのはどれか？
- [x] OAuth 2.0 の上に認証を載せる拡張である
- [ ] OAuth 2.0 を置き換える別のプロトコルである
- [ ] SAML の次期バージョンである
- [ ] パスワード管理の仕様である
A: OIDC は OAuth 2.0 の認可の仕組みの上に認証を拡張として実装します。OAuth の置き換えではありません。

## oauth-authn-3

status: draft

OIDC が足したのは 4 つです。**ID トークン**、`openid` スコープ、標準のクレーム (claim) と UserInfo エンドポイント、そして Discovery です。ID トークンは、**クライアントに向けた**認証結果です。

### スレッド

- ID トークンの aud は、クライアントの client_id を含みます。アクセストークンの宛先 (リソースサーバー) とは別です。
- `openid` スコープは必須で、これが付いた認可リクエストが OIDC のリクエストになります。
- この対比が、07 章の「アクセストークンはリソースサーバー向け」と地続きです。

### 出典

- [OpenID Connect Core 1.0 Section 2](https://openid.net/specs/openid-connect-core-1_0.html#IDToken) — ID トークンの aud
- [OpenID Connect Core 1.0 Section 3.1.2.1](https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest) — openid スコープが必須

### 問題

Q: OIDC の ID トークンは、誰に向けたものか？
- [x] クライアント (RP) に向けた認証結果
- [ ] リソースサーバーに向けた通行証
- [ ] 認可サーバーに向けた設定ファイル
- [ ] 利用者に向けた領収書
A: ID トークンの aud は client_id を含み、クライアントが認証結果を受け取るためのものです。API を呼ぶ通行証はアクセストークンです。
