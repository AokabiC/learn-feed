---
id: landscape
title: 4. 分野の地図
---

## まとめ

Q: 認証・認可の分野で、どの組織がどんな仕様や指針を出しているかを説明すると？
- IETF は OAuth 2.0 などの RFC、OpenID Foundation は OpenID Connect、W3C は WebAuthn、FIDO Alliance はパスキー
- NIST SP 800-63 は、人のデジタル ID の指針で、保証レベルの基準
- IDPro は IAM の専門家の組織で、知識体系を公開している

## landscape-1

status: draft

仕様は組織ごとに出所が違う。OAuth 2.0 は IETF の RFC 6749、OpenID Connect は OpenID Foundation、WebAuthn は W3C が仕様を出している。

### スレッド

- IETF の RFC 6749 (2012 年 10 月) は Proposed Standard。OAuth 2.0 の枠組みを定める
- OpenID Foundation は 2007 年設立の非営利の標準化団体で、ID とセキュリティの仕様を作る。OpenID Connect Core 1.0 は errata set 2 を含む版が 2023 年 12 月 15 日付
- W3C の WebAuthn Level 3 は 2026 年 8 月 25 日付の W3C Recommendation

### 出典

- [RFC 6749](https://www.rfc-editor.org/rfc/rfc6749) — IETF の Proposed Standard
- [OpenID Foundation](https://openid.net/foundation/) — 非営利の標準化団体
- [Web Authentication Level 3](https://www.w3.org/TR/webauthn-3/) — W3C Recommendation

### 問題

Q: WebAuthn を仕様として公開している組織は。
- [x] W3C
- [ ] IETF
- [ ] OpenID Foundation
- [ ] NIST

A: WebAuthn は W3C の Web Authentication Working Group が出し、Level 3 は W3C Recommendation。

## landscape-2

status: draft

FIDO Alliance はパスキーなど FIDO 標準の仕様を作る業界団体。パスキーは「FIDO 標準に基づくフィッシング耐性のある認証情報」で、Web での API 部分は W3C の WebAuthn が担う。

### スレッド

- FIDO Alliance は、会員の協力でパスキーなどの公開仕様を開発する
- WebAuthn は、公開鍵ベースの資格情報を Web アプリが作り使うための API。資格情報は RP ごとに限定される
- パスキーの詳細は WebAuthn のトピックで扱う

### 出典

- [FIDO Alliance](https://fidoalliance.org/about/) — パスキーの位置づけ
- [Web Authentication Level 3](https://www.w3.org/TR/webauthn-3/) — WebAuthn の概要

### 問題

Q: WebAuthn の資格情報の特徴は。
- [x] 公開鍵ベースで、RP ごとに限定される
- [ ] 全サービスで共通の共有鍵を使う
- [ ] パスワードを平文で送る
- [ ] ブラウザは関与しない

A: WebAuthn の資格情報は公開鍵ベースで、各 RP にスコープされる。ユーザーエージェントが認証器へのアクセスを仲介する。

## landscape-3

status: draft

NIST SP 800-63 は、人のデジタル ID のための指針で、IAL・AAL・FAL の基準の出所。IDPro は IAM 専門家の組織で、知識体系 (Body of Knowledge) を公開している。

### スレッド

- NIST のモデルでは主体 (subject) は人。サービスやワークロードの ID (非人間 ID) は別トピックで扱う
- IDPro は「IAM 実務者の専門組織」を名乗り、知識体系を articles として公開する
- 仕様、指針、知識体系を見分けて読むと、何が規範で何が解説か判断しやすい

### 出典

- [NIST SP 800-63-4](https://pages.nist.gov/800-63-4/sp800-63.html#s-4-1) — 主体は人
- [IDPro Body of Knowledge](https://bok.idpro.org/) — IDPro の紹介

### 問題

Q: NIST SP 800-63 のモデルで、主体 (subject) は何か。
- [x] 人
- [ ] サービスアカウント
- [ ] 端末
- [ ] RP

A: NIST のモデルで subject は人。申請者・加入者・請求者はその段階ごとの呼び名。
