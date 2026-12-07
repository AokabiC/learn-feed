---
id: phishing-resistance
title: 3. フィッシング耐性
---

## まとめ

Q: フィッシング耐性とは何で、AAL とどう関係するかを説明すると？
- 偽の verifier に秘密や有効な出力を渡してしまわない性質で、利用者の注意に頼らない
- 手入力する OTP や OOB は、出力が結びつかないので耐性がない
- 耐性は暗号認証が前提で、AAL2 では提供が必須、AAL3 では要件
- 複製可能な認証器は AAL3 では禁止

## phishing-resistance-1

status: draft

**フィッシング耐性 (phishing resistance)** は、認証プロトコルが、認証の秘密や有効な認証器の出力を、偽の verifier に渡してしまわない性質。利用者が気をつけることに頼らない。

### スレッド

- NIST は、フィッシング耐性には、単要素または多要素の暗号認証が必要としている
- 方法は 2 つ。チャネルバインディング (クライアント認証付き TLS など) と、verifier の名前に結びつける方式 (WebAuthn など)
- チャネルバインディングのほうが、名前への結びつけより安全だとしている

### 出典

- [NIST SP 800-63B-4 Section 3.2.5](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#verifimpers) — 定義と方式

### 問題

Q: NIST がフィッシング耐性の前提とするのは。
- [x] 暗号認証
- [ ] 長いパスワード
- [ ] 6 桁の OTP
- [ ] 利用者の注意

A: 耐性には暗号認証が必要で、利用者の注意には頼らない。

## phishing-resistance-2

status: draft

OTP や OOB の認証器は、**フィッシング耐性があるとはみなせない**。コードの手入力では、出力がどの verifier に向けたものか結びつかないから。

### スレッド

- NIST は「手入力する認証器の出力 (OOB・OTP) は耐性とみなさない」(SHALL NOT) と定める
- ルックアップシークレットにも耐性はない
- RFC 6238 は、OTP が第三者に渡れば、その時間枠の間は使えると述べている。検証側が一度きりにしても、偽サイトが即座に中継すれば成り立つ
- 対して WebAuthn は、verifier の名前に結びつくため、偽サイトでは使えない

### 出典

- [NIST SP 800-63B-4 Section 3.2.5](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#verifimpers) — 手入力の出力は耐性でない
- [RFC 6238 Section 5.2](https://www.rfc-editor.org/rfc/rfc6238#section-5.2) — OTP の露出と時間枠

### 問題

Q: 6 桁の TOTP をフィッシング耐性があるとみなせないのはなぜか。
- [x] 手入力する出力が、verifier に結びつかないから
- [ ] 30 秒で変わるのが長すぎるから
- [ ] HMAC が破られているから
- [ ] 6 桁だと総当たりされるから

A: 手入力される出力は、どの verifier 向けかが結びつかないので、偽サイトに入力されても有効になり得る。

## phishing-resistance-3

status: draft

NIST の AAL では、AAL1 は耐性不要、AAL2 は**耐性のある選択肢を少なくとも 1 つ提供** (SHALL)、AAL3 は耐性のある暗号認証が要件。

### スレッド

- AAL3 は、非エクスポート可能な秘密鍵を持つ暗号認証器で、複製可能な (syncable) 認証器は禁止
- 複製可能な認証器は、秘密を他の端末へコピーできるもので、鍵が本質的にエクスポート可能とされる
- パスキーという語は NIST SP 800-63B-4 本文にはない。同期パスキーの扱いは WebAuthn のトピックで扱う
- 認証器の弱い方へ下げる (ダウングレード) 道があると耐性が意味を失う。OWASP は、文書化した方針がない限りフォールバックを許さないとしている

### 出典

- [NIST SP 800-63B-4 Section 2](https://pages.nist.gov/800-63-4/sp800-63b/aal/#authentication-assurance-level-2) — AAL2 の要件
- [NIST SP 800-63B-4 AAL3](https://pages.nist.gov/800-63-4/sp800-63b/aal/#aal3) — AAL3 の要件
- [OWASP MFA Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html#mfa-downgrade-attacks) — ダウングレード

### 問題

Q: NIST で、AAL2 のフィッシング耐性の扱いは。
- [x] 耐性のある選択肢を少なくとも 1 つ提供する
- [ ] 全認証器で耐性が必須
- [ ] 耐性は不要
- [ ] AAL3 でだけ提供する

A: AAL2 は提供の義務 (SHALL)。AAL1 は不要、AAL3 は耐性のある暗号認証が要件。
