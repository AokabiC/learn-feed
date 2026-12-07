---
id: background
title: 1. パスワードの限界とパスキーまで
---

## まとめ

Q: パスキーはどんな経緯で生まれ、何を解決するのか？
- パスワードは漏えい、使い回し、フィッシングで破られる
- U2F は第二要素として公開鍵認証を導入し、FIDO2 (CTAP2 と WebAuthn) が単独認証と発見可能な資格情報に広げた
- 「パスキー」は文脈で狭くも広くも使われるため、定義を確認する

## background-1

status: draft

パスワードの弱点は 3 つ。サービス側からの漏えい、使い回しによる連鎖、偽サイトへの入力 (フィッシング)。人間が覚えられる秘密を、人間が見分けられない偽サイトに渡してしまう構造が根本にある。

### スレッド

- A Tour of WebAuthn は、パスワードの問題を漏えい、使い回し、フィッシングとして整理する
- ワンタイムコードもフィッシングには弱い。偽サイトが入力されたコードを即座に本物へ転送できる
- 解決の方向は、秘密をサイトに渡さず、サイトごとに別の鍵で署名を返すこと

### 出典

- [A Tour of WebAuthn: Introduction](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html) — パスワードの失敗の整理

### 問題

Q: パスワード認証のフィッシングに弱い根本的な理由は？
- [x] 秘密そのものを相手に渡し、相手の正当性を確かめられない
- [ ] 文字数が少ないから
- [ ] ハッシュ化できないから
- [ ] 暗号化が禁止されているから
A: 偽サイトに入力した時点で秘密が渡る。公開鍵方式はサイトを検証した上で署名する。

## background-2

status: draft

U2F は第二要素として登場した。セキュリティキーはサイトごとに鍵ペアを作り、資格情報 ID と公開鍵を返す。ログイン時はその ID を受け取って署名する。保存場所を持たない非発見可能な資格情報で、CTAP1 の命令は登録と署名の 2 つだけ。

### スレッド

- セキュリティキーが RP ID を確認するため、別のサイトには署名しない
- ボタンを押す動作でユーザーの存在 (UP) を確認する
- パスワードの後の第二要素としての利用が前提で、ユーザー名を覚えている必要があった

### 出典

- [A Tour of WebAuthn: Universal Second Factor](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#universal-second-factor) — U2F の仕組み
- [A Tour of WebAuthn: CTAP1](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#ctap1) — 2 つの命令

### 問題

Q: U2F の資格情報の特徴は？
- [x] 非発見可能で、サイトが ID を渡して署名させる
- [ ] 端末内にユーザー名の一覧がある
- [ ] パスワードなしで単独認証できる
- [ ] クラウドに同期される
A: 発見可能な資格情報は、後の FIDO2 で加わった。

## background-3

status: draft

FIDO2 は、CTAP2 (認証器とクライアントの通信) と WebAuthn (ブラウザの API) の組み合わせ。発見可能な資格情報 (discoverable credential) により、認証器が RP ID とユーザー ID の組を保存し、ユーザー名の入力なしでログインできる。

### スレッド

- ユーザー検証 (UV) で、PIN や生体で本人を確認する。これで単独で多要素になれる
- 発見可能な資格情報は、認証器の中の「RP ID とユーザー ID の表」と考えられる
- プラットフォーム認証器 (端末内蔵) とローミング認証器 (セキュリティキー) の両方がある

### 出典

- [A Tour of WebAuthn: FIDO2 and Passkeys](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#fido2-and-passkeys) — FIDO2 の構成
- [A Tour of WebAuthn: The model of discoverable credentials](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#the-model-of-discoverable-credentials) — 発見可能な資格情報
- [A Tour of WebAuthn: User Verification](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#user-verification) — UV

### 問題

Q: 発見可能な資格情報で可能になることは？
- [x] ユーザー名なしで認証器からアカウントを選べる
- [ ] サーバーが秘密鍵を保管する
- [ ] ネットワークなしの署名の偽造
- [ ] パスワードの自動入力
A: 認証器が RP ID とユーザー ID を保存するため。

## background-4

status: draft

WebAuthn は、Level 1 が 2019-03-04、Level 2 が 2021-04-08 に W3C 勧告になった。Level 3 は 2026-08-25 に勧告になっている。

### スレッド

- 「パスキー」の定義が資料で異なる。A Tour of WebAuthn は「同期される発見可能な WebAuthn 資格情報」とし、Apple が広めた語だと説明する
- passkeys.dev と W3C は、より広く発見可能な資格情報を指す。同期型とデバイス固定型の 2 種類がある
- 実装では、どの意味で使っているかをそろえる

### 出典

- [W3C Web Authentication Level 3](https://www.w3.org/TR/webauthn-3/) — 勧告の履歴
- [passkeys.dev Terms](https://passkeys.dev/docs/reference/terms/) — パスキーの定義
- [A Tour of WebAuthn: Passkeys](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#passkeys) — 狭い定義

### 問題

Q: passkeys.dev でのパスキーの意味は？
- [x] 発見可能な資格情報で、同期型とデバイス固定型がある
- [ ] 同期される資格情報だけ
- [ ] 第二要素のセキュリティキーだけ
- [ ] パスワードマネージャーの別名
A: A Tour of WebAuthn はより狭く定義する。資料ごとの違いに注意する。
