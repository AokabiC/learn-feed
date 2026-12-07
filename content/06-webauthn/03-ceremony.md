---
id: ceremony
title: 3. 登録と認証の儀式
---

## まとめ

Q: ブラウザ側の登録 (create) と認証 (get) はどう進むか？
- create で鍵を作り、get で署名を得る。どちらもサーバーのチャレンジを使う
- 発見可能な資格情報はユーザーハンドルで識別し、allowCredentials を空にできる
- UP は存在、UV は本人確認で、別物

## ceremony-1

status: draft

登録は navigator.credentials.create、認証は navigator.credentials.get。どちらもサーバーが作ったチャレンジを渡し、認証器が署名や鍵ペアを返す。サーバーは結果を検証して保存または認証する。

### スレッド

- 登録では pubKeyCredParams で対応するアルゴリズムを示す
- 認証では allowCredentials で候補の資格情報 ID を絞れる
- 結果の clientDataJSON と authenticatorData をサーバーで検証する

### 出典

- [W3C WebAuthn L3 7.1 Registering a New Credential](https://www.w3.org/TR/webauthn-3/#sctn-registering-a-new-credential) — 登録の検証手順
- [W3C WebAuthn L3 7.2 Verifying an Authentication Assertion](https://www.w3.org/TR/webauthn-3/#sctn-verifying-assertion) — 認証の検証手順

### 問題

Q: 認証 (サインイン) で使う API は？
- [x] navigator.credentials.get
- [ ] navigator.credentials.create
- [ ] navigator.credentials.store
- [ ] navigator.credentials.delete
A: create は登録、get は認証。

## ceremony-2

status: draft

発見可能な資格情報では、allowCredentials を空にして認証できる。認証器が RP ID に紐づく資格情報から選び、ユーザーハンドルを返す。ユーザーハンドルは 64 バイト以内で、個人情報を含めてはならない。

### スレッド

- (RP ID、ユーザーハンドル) の組につき、発見可能な資格情報は 1 つまで
- 資格情報 ID は 1023 バイト以内
- ユーザーハンドルにはメールアドレスではなく、ランダムな内部 ID を使う

### 出典

- [W3C WebAuthn L3 Discoverable Credential](https://www.w3.org/TR/webauthn-3/#discoverable-credential) — 発見可能な資格情報
- [W3C WebAuthn L3 6.1 Authenticator Data](https://www.w3.org/TR/webauthn-3/#sctn-authenticator-data) — データ構造

### 問題

Q: ユーザーハンドルに入れてよいのは？
- [x] 個人情報を含まないランダムな ID
- [ ] メールアドレス
- [ ] 氏名
- [ ] パスワード
A: 認証器内に保存され、個人情報を含めないことが求められる。

## ceremony-3

status: draft

認証データのフラグには UP (ユーザーの存在、ビット 0) と UV (ユーザー検証、ビット 2) がある。UP はボタンを押すなどの存在確認、UV は PIN や生体による本人確認。サーバーは UP を要求し、UV はリクエストで required にした場合だけ必須とする。

### スレッド

- userVerification の既定値は preferred。UV を要求したければ required を指定する
- 検証で UV を無条件に要求すると、未対応の認証器が使えなくなる
- 条件付き仲介 (conditional mediation) では UP が不要な場合がある

### 出典

- [W3C WebAuthn L3 6.1 Authenticator Data](https://www.w3.org/TR/webauthn-3/#sctn-authenticator-data) — フラグ
- [W3C WebAuthn L3 7.2 Verifying an Authentication Assertion](https://www.w3.org/TR/webauthn-3/#sctn-verifying-assertion) — UP と UV の検証
- [A Tour of WebAuthn: User Presence](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#user-presence) — UP

### 問題

Q: UV を必須として検証するのはどのとき？
- [x] リクエストで userVerification を required にしたとき
- [ ] 常に
- [ ] 使わない
- [ ] 初回登録のときだけ
A: 要求していないのに必須にすると、利用できない認証器が出る。

## ceremony-4

status: draft

条件付き UI (conditional mediation) は、ユーザー名の入力欄の自動補完にパスキーを出す仕組み。`mediation: "conditional"` と `autocomplete="username webauthn"` を使い、isConditionalMediationAvailable で対応を確認する。

### スレッド

- チャレンジは新鮮でなければならないが、ページ表示時に先に取得しておく必要がある
- 同時に有効な WebAuthn リクエストは 1 つだけ。モーダルな要求の前に条件付きの要求を中止する
- 対応していなければ、通常のボタンにフォールバックする

### 出典

- [A Tour of WebAuthn: Conditional UI](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#conditional-ui) — 仕組み
- [A Tour of WebAuthn: The challenge of challenges](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#the-challenge-of-challenges) — チャレンジの扱い
- [passkeys.dev Terms](https://passkeys.dev/docs/reference/terms/) — 条件付き仲介

### 問題

Q: 条件付き UI で注意するのは？
- [x] 同時に有効なリクエストは 1 つで、モーダルの前に中止する
- [ ] 複数のリクエストを並列に出せる
- [ ] チャレンジは使い回してよい
- [ ] ユーザー名の入力は禁止
A: 先に出した条件付きの要求を AbortController で中止する。

## ceremony-5

status: draft

登録時の excludeCredentials に既存の資格情報 ID を渡すと、同じ認証器への二重登録を防げる。すでに登録済みの認証器では InvalidStateError になる。ユーザーが取り消した場合は NotAllowedError で、区別して扱う。

### スレッド

- InvalidStateError は「すでにある」ことをユーザーに伝える機会
- NotAllowedError は取消や時間切れを含み、原因を断定するメッセージは避ける
- 1 アカウントに複数のパスキーを登録できるようにする

### 出典

- [A Tour of WebAuthn: The server side](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#the-server-side) — excludeCredentials とエラー
- [W3C WebAuthn L3 7.1 Registering a New Credential](https://www.w3.org/TR/webauthn-3/#sctn-registering-a-new-credential) — 登録時の検証

### 問題

Q: 同じ認証器の二重登録を防ぐために登録時に渡すのは？
- [x] excludeCredentials
- [ ] allowCredentials
- [ ] rpId
- [ ] attestation
A: 既存の資格情報 ID を列挙する。
