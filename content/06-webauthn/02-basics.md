---
id: basics
title: 2. 公開鍵認証と RP ID
---

## まとめ

Q: WebAuthn はなぜフィッシングに強いのか？
- サイトごとに別の鍵ペアを作り、秘密鍵は認証器から出ない
- 署名は RP ID のハッシュとオリジンを含むデータにかかるため、偽サイトでは通らない
- RP ID は後から変えにくいので、最初に慎重に決める

## basics-1

status: draft

登録時に認証器が鍵ペアを作り、公開鍵だけをサーバーに渡す。ログイン時はサーバーのチャレンジに秘密鍵で署名する。サーバーは保存済みの公開鍵で検証する。パスワードのように共有秘密がサーバーに残らない。

### スレッド

- サーバーが漏えいしても、公開鍵からは認証できない
- 鍵ペアは RP (サイト) ごとに別。サイト間でユーザーを追跡できない
- 署名の対象は authenticatorData と clientDataJSON のハッシュ

### 出典

- [W3C WebAuthn L3 7.2 Verifying an Authentication Assertion](https://www.w3.org/TR/webauthn-3/#sctn-verifying-assertion) — 署名の対象と検証

### 問題

Q: サーバーが保存する認証用のデータは？
- [x] 公開鍵 (と資格情報 ID など)
- [ ] 秘密鍵
- [ ] ユーザーの生体情報
- [ ] パスワードのハッシュ
A: 秘密鍵は認証器から出ない。

## basics-2

status: draft

RP ID はサイトの識別子で、既定ではオリジンの有効ドメイン。そのドメイン自身か、登録可能なドメインのサフィックスに設定できる。認証データの先頭 32 バイトは RP ID の SHA-256 ハッシュ (rpIdHash) で、サーバーが一致を確認する。

### スレッド

- 認証器は、呼び出し元のオリジンが RP ID の範囲内でなければ操作を拒否する
- U2F ではセキュリティキーが RP ID を確認していた
- 偽サイトは別のドメインなので、本物の RP ID を主張できない

### 出典

- [W3C WebAuthn L3 6.1 Authenticator Data](https://www.w3.org/TR/webauthn-3/#sctn-authenticator-data) — rpIdHash
- [A Tour of WebAuthn: Relying Party IDs](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#relying-party-ids) — RP ID の説明

### 問題

Q: 認証データの rpIdHash は何のハッシュ？
- [x] RP ID の SHA-256
- [ ] オリジン全体の MD5
- [ ] ユーザー名の SHA-1
- [ ] チャレンジの SHA-256
A: サーバーが自分の RP ID と一致するかを確認する。

## basics-3

status: draft

サーバーは clientDataJSON の origin も検証する。W3C は、RP がオリジンを検証しなければならない (MUST) とし、これは追加の防御層だと位置づける。

### スレッド

- RP ID の確認は認証器、オリジンの確認はサーバーが行う。二重の確認になる
- 検証が漏れると、正規の RP ID の範囲内の別オリジンから署名を使われる余地が残る
- 値は許可リストで固定し、リクエストの Host ヘッダーなどから組み立てない

### 出典

- [W3C WebAuthn L3 13.4.9 Validating the origin of a credential](https://www.w3.org/TR/webauthn-3/#sctn-validating-origin) — オリジン検証

### 問題

Q: W3C が RP に求めているオリジンの扱いは？
- [x] 期待するオリジンを検証する (MUST)
- [ ] 検証は任意
- [ ] 認証器が検証するので不要
- [ ] リクエストの値をそのまま信頼する
A: 追加の防御層として必須とされる。

## basics-4

status: draft

RP ID は後から変えにくい。A Tour of WebAuthn は、RP ID に後からラベルを足せない点と、広い RP ID (親ドメイン) にすると兄弟サブドメイン (usercontent など) の影響を受ける点を指摘する。

### スレッド

- 複数のドメインで使う場合は、Related Origin Requests を使う。`/.well-known/webauthn` に origins の配列を置く
- クライアントは、登録可能なドメインのラベルで少なくとも 5 つに対応する
- 最初に使う範囲を決めておく

### 出典

- [A Tour of WebAuthn: Relying Party IDs](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#relying-party-ids) — RP ID の選び方
- [W3C WebAuthn L3 5.11 Related Origin Requests](https://www.w3.org/TR/webauthn-3/#sctn-related-origins) — 関連オリジン

### 問題

Q: 複数ドメインで同じ資格情報を使いたいときの仕組みは？
- [x] `/.well-known/webauthn` による関連オリジン
- [ ] RP ID に任意のドメインを書く
- [ ] Cookie の共有
- [ ] CORS の許可
A: JSON の origins 配列でドメインを列挙する。
