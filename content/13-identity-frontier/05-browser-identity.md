---
id: browser-identity
title: 5. ブラウザと ID 連携の変化
---

## まとめ

Q: FedCM と Digital Credentials API が、それぞれ何を解決するために出てきたかを説明すると？
- フェデレーションはサードパーティ Cookie を前提にしてきたが、ブラウザがそれを使わなくなる方向にある
- FedCM はブラウザが仲介し、利用者の許可を得てから、RP と IdP がつながりを知る
- Digital Credentials API は、デジタル資格情報の提示・発行を、形式に依存せずブラウザが仲介する

## browser-identity-1

status: draft

従来のフェデレーションの一部は、**サードパーティ Cookie に依存**していた。ブラウザがそれを使わない方向に進むと、その仕組みが動かなくなる。FedCM は、その代わりのブラウザ API。

### スレッド

- FedCM の仕様は、サードパーティ Cookie の廃止が一部のフェデレーション設計の土台を取り除く、と導入に書いている。
- ブラウザが仲介し、利用者が許可するまで、RP も IdP も接続を知らない。RP は取得結果を直接見られない。
- 状態: W3C の /TR/ ページは First Public Working Draft (2024-08-20 と表示)。Editor's Draft は 2026-10-21。まだ勧告ではない。

### 出典

- [FedCM (W3C)](https://www.w3.org/TR/fedcm/#introduction) — 目的と状態
- [FedCM Editor's Draft](https://w3c-fedid.github.io/FedCM/) — 版と Cookie の扱い

### 問題

Q: FedCM が出てきた背景として正しいものはどれか。
- [x] サードパーティ Cookie に頼るフェデレーションの設計が成り立たなくなる
- [ ] OAuth 2.0 のアクセストークンが廃止された
- [ ] パスワードの使い回しを禁止する法律ができた
- [ ] TLS 1.3 でリダイレクトが禁止された
A: FedCM の導入は、サードパーティ Cookie の廃止を動機に挙げる。ほかは仕様が挙げていない。

## browser-identity-2

status: draft

FedCM では、RP が `navigator.credentials.get()` に `identity` を渡し、**ブラウザがアカウント選択を出す**。利用者が許可すると、ブラウザが IdP のアサーションエンドポイントへ POST して、トークンを RP に返す。

### スレッド

- RP は IdP の `configURL`、`clientId`、`nonce` を渡す。ブラウザは IdP の設定ファイルを取り、Cookie 付きでアカウント一覧を取る。
- IdP のログイン状態は、ブラウザが IdP ごとに `logged-in` などの値で持つ (`Set-Login` ヘッダーや `navigator.login.setStatus()` で更新)。
- RP は後から `disconnect()` で接続を取り消せる。
- 取得時に送る Cookie は、パーティションされていない `SameSite=None` のものだけ。

### 出典

- [FedCM Section 2.3](https://www.w3.org/TR/fedcm/#browser-api-identity-credential-interface) — 資格情報フロー
- [FedCM Section 2.1](https://www.w3.org/TR/fedcm/#browser-api-login-status) — ログイン状態 API

### 問題

Q: FedCM のフローで、アカウントを選ぶ画面を出すのは誰か。
- [x] ブラウザ (ユーザーエージェント)
- [ ] RP のサーバー
- [ ] IdP のサーバー
- [ ] 認可サーバーの管理者
A: ブラウザが仲介し、利用者の許可を得る。RP や IdP が画面を出すと、許可前に利用者を特定できてしまう。

## browser-identity-3

status: draft

Digital Credentials API は、**ウェブサイトが運転免許証などの資格情報を、ブラウザ経由で要求・受け取る**ための API。形式に依存しない。

### スレッド

- サイトは `navigator.credentials.get()` で提示を要求し、`create()` で発行を受ける。ブラウザが選択画面を出し、利用者を操作の主体にする。
- 設計上、要求は検査できるよう暗号化せず、応答はブラウザには不透明で、ユーザー操作が必要。
- OpenID4VP はこの API 経由の呼び出しを付録 A で扱う。
- 状態: W3C の Working Draft (2026-12-04 版)。

### 出典

- [Digital Credentials (W3C)](https://www.w3.org/TR/digital-credentials/) — 目的・設計・状態
- [OpenID4VP 1.0](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html) — Appendix A で DC API を扱うこと

### 問題

Q: Digital Credentials API の説明として正しいものはどれか。
- [x] 資格情報の提示や発行を、ブラウザが仲介する API
- [ ] サードパーティ Cookie を復活させる API
- [ ] OAuth のアクセストークンを暗号化する API
- [ ] パスキーの登録を禁止する API
A: ブラウザが選択画面を出して仲介する。形式に依存せず、API は `credentials.get()` と `create()` を使う。
