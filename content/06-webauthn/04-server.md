---
id: server
title: 4. サーバーでの検証
---

## まとめ

Q: サーバーは何を検証し、何を保存するか？
- チャレンジは RP が作るランダム値で、検証後に破棄する
- clientDataJSON と authenticatorData の各項目を W3C の手順どおりに確認する
- signCount は警告であり、複製の証明ではない

## server-1

status: draft

チャレンジは RP が信頼できる環境で作るランダム値で、16 バイト以上が推奨 (SHOULD)。リプレイを防ぐため、1 回限りにして検証後に破棄する。

### スレッド

- セッションに紐づけて保存し、期限を付ける
- 条件付き UI では、ページ表示時に先に発行する必要がある
- 固定値や予測可能な値は使わない

### 出典

- [W3C WebAuthn L3 13.4.3 Cryptographic Challenges](https://www.w3.org/TR/webauthn-3/#sctn-cryptographic-challenges) — 要件

### 問題

Q: チャレンジの要件として正しいものは？
- [x] RP が作るランダム値で、16 バイト以上が推奨
- [ ] クライアントが決めてよい
- [ ] 固定値でよい
- [ ] 8 バイト以上が必須
A: 1 回限りにしてリプレイを防ぐ。

## server-2

status: draft

認証の検証では、clientDataJSON の type が webauthn.get、challenge と origin が期待値と一致、authenticatorData の rpIdHash が RP ID の SHA-256 と一致することを確認する。登録の場合の type は webauthn.create。

### スレッド

- UP は必須。UV は required にした場合に必須
- バックアップ適格性 (BE) は登録時から変わってはならない
- 検証を満たさなければ失敗として扱い、詳細な理由は返さない

### 出典

- [W3C WebAuthn L3 7.2 Verifying an Authentication Assertion](https://www.w3.org/TR/webauthn-3/#sctn-verifying-assertion) — 認証の検証手順
- [W3C WebAuthn L3 7.1 Registering a New Credential](https://www.w3.org/TR/webauthn-3/#sctn-registering-a-new-credential) — 登録の検証手順

### 問題

Q: 認証の clientDataJSON で確認する type は？
- [x] webauthn.get
- [ ] webauthn.create
- [ ] webauthn.sign
- [ ] 確認しない
A: 登録は webauthn.create。

## server-3

status: draft

署名は authenticatorData と clientDataJSON の SHA-256 を連結したデータにかかる。サーバーは保存済みの公開鍵で検証する。資格情報 ID から資格情報を引き、ユーザーハンドルが一致するかも確認する。

### スレッド

- 資格情報はユーザーのものか (allowCredentials を使った場合)
- 発見可能な資格情報では、userHandle から対応するユーザーを探す
- 見つからない資格情報には signalUnknownCredential でクライアントに通知できる

### 出典

- [W3C WebAuthn L3 7.2 Verifying an Authentication Assertion](https://www.w3.org/TR/webauthn-3/#sctn-verifying-assertion) — 署名の検証
- [W3C WebAuthn L3 Signal Unknown Credential](https://www.w3.org/TR/webauthn-3/#sctn-signalUnknownCredential) — 不明な資格情報の通知

### 問題

Q: 署名の対象は？
- [x] authData と clientDataJSON のハッシュの連結
- [ ] チャレンジのみ
- [ ] ユーザー名
- [ ] 公開鍵
A: どちらの要素も改ざんすると署名が通らない。

## server-4

status: draft

signCount は認証のたびに増える値。W3C は、保存値と新しい値のどちらかが 0 以外で、新しい値が保存値以下なら、複製の可能性を示すシグナルとして扱う。ただし証明ではない。

### スレッド

- 同期型パスキーは signCount が常に 0 のことが多い
- 検知したら、拒否するか、追加確認や警告にするかを RP が決める
- 検証後は signCount と BS (バックアップ状態) を更新する

### 出典

- [W3C WebAuthn L3 6.1.1 Signature Counter](https://www.w3.org/TR/webauthn-3/#sctn-sign-counter) — 扱い方
- [W3C WebAuthn L3 7.2 Verifying an Authentication Assertion](https://www.w3.org/TR/webauthn-3/#sctn-verifying-assertion) — 更新手順

### 問題

Q: signCount が増えなかったときの扱いは？
- [x] 複製の可能性を示すシグナルとして扱う
- [ ] 必ず攻撃と断定する
- [ ] 常に無視する
- [ ] 公開鍵を破棄する
A: どちらかが 0 以外の場合のみ判断材料になる。

## server-5

status: draft

保存する資格情報レコードは、type、id、公開鍵、signCount、uvInitialized、transports、backupEligible、backupState。1 ユーザーに複数の行を持てる設計にする。

### スレッド

- 登録時は ID が 1023 バイト以内で、まだ登録されていないことを確認する
- BE が 0 のとき BS は 1 にならない
- transports を保存しておくと、認証時のヒントに使える

### 出典

- [W3C WebAuthn L3 7.1 Registering a New Credential](https://www.w3.org/TR/webauthn-3/#sctn-registering-a-new-credential) — 保存項目
- [A Tour of WebAuthn: The server side](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#the-server-side) — テーブル設計

### 問題

Q: 資格情報のテーブル設計として適切なのは？
- [x] 1 パスキー 1 行で、1 アカウントに複数
- [ ] 1 アカウント 1 行
- [ ] 秘密鍵を保存する
- [ ] ユーザー名だけ保存する
A: 複数のパスキーを管理できるようにする。
