---
id: mfa
title: 2. 多要素認証と認証器の種類
---

## まとめ

Q: 多要素認証の要素と、認証器の種類ごとの位置づけを説明すると？
- 要素は知識・所持・生体の 3 種類で、同じ種類を 2 つ重ねても多要素ではない
- NIST は認証器をパスワード、ルックアップシークレット、OOB、OTP、暗号認証器などに分ける
- OTP は HOTP と TOTP があり、一度きりしか受け付けない
- SMS などの PSTN は制限付き、メールは OOB に使えない、承認だけのプッシュは不可

## mfa-1

status: draft

認証の要素は 3 種類で、**知っているもの**、**持っているもの**、**本人の特徴**。多要素認証 (MFA) は、異なる種類を 2 つ以上使う。パスワードと PIN のように同じ種類を 2 つ重ねても MFA ではない。

### スレッド

- 位置情報などのリスク信号は判断材料になるが、要素ではない
- NIST では、生体情報は単独では使えず、物理的な認証器と組み合わせる多要素認証の一部としてだけ使える。非生体の代替手段も常に用意する
- 生体は、暗号認証器を有効にする「アクティベーション要素」として使える

### 出典

- [OWASP Multifactor Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html#introduction) — 3 種類の要素と、同種の重ねは MFA でないこと
- [NIST SP 800-63B-4 生体情報の利用](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#biometric_use) — 生体は多要素の一部としてのみ

### 問題

Q: 多要素認証と言えるのは。
- [x] パスワードと、スマホのアプリの OTP
- [ ] パスワードと、母親の旧姓の答え
- [ ] パスワードと、4 桁の PIN
- [ ] 2 つの別のパスワード

A: 知識と所持という種類の違う 2 つの要素。残りは、どれも知識どうしで、同じ種類の重ねなので MFA にならない。

## mfa-2

status: draft

NIST SP 800-63B-4 は、認証器を 7 種類に分ける。パスワード、ルックアップシークレット、OOB (帯域外) 認証器、単要素 OTP、多要素 OTP、単要素暗号認証器、多要素暗号認証器。

### スレッド

- ルックアップシークレットは、事前に配る使い捨ての秘密 (リカバリーコードなど)。6 桁以上で、一度だけ使える
- OOB は、別の経路 (端末など) で受け取った秘密や承認で認証する
- 暗号認証器は、公開鍵暗号を使う。多要素の暗号認証器は、第 2 の要素で有効化する
- どの種類も、フィッシング耐性があるのは暗号認証による認証だけ (次の章)

### 出典

- [NIST SP 800-63B-4 Section 3.1](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#reqauthtype) — 認証器の種類
- [NIST SP 800-63B-4 Section 3.1.2](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#lookupsecrets) — ルックアップシークレット

### 問題

Q: ルックアップシークレットの性質として正しいのは。
- [x] 6 桁以上で、各秘密は一度だけ使える
- [ ] 何度でも使い回せる
- [ ] フィッシング耐性がある
- [ ] 公開鍵暗号で署名する

A: 6 進数字以上で、一度だけ成功できる。フィッシング耐性はない。公開鍵暗号を使うのは暗号認証器。

## mfa-3

status: draft

**HOTP** (RFC 4226) は、秘密鍵とカウンターから HMAC-SHA-1 で使い捨てコードを作る。**TOTP** (RFC 6238) は、そのカウンターを時間 (既定 30 秒) に置き換えたもの。

### スレッド

- HOTP は最低 6 桁、共有秘密は 128 ビット以上 (推奨 160 ビット)
- TOTP は HOTP(K, T)。T は T0 (既定は Unix エポック) からの時間刻みの数
- 検証側は、同じ OTP の 2 回目を受け付けてはいけない (MUST NOT)。許容する時間ずれは、最大で 1 刻みまでを推奨
- 総当たり対策として、失敗回数の制限 (スロットリング) を推奨

### 出典

- [RFC 4226 Section 4・5.3・7.3](https://www.rfc-editor.org/rfc/rfc4226#section-5.3) — HOTP の定義、桁数、スロットリング
- [RFC 6238 Section 4・5.2](https://www.rfc-editor.org/rfc/rfc6238#section-5.2) — TOTP の定義、一度きり、許容幅

### 問題

Q: TOTP で、ある OTP を一度検証できたあとの扱いは。
- [x] 同じ OTP の 2 回目は受け付けない
- [ ] 時間枠内なら何度でも受け付ける
- [ ] 次の時間枠まで認証を止める
- [ ] 検証後にその OTP を公開する

A: RFC 6238 は、検証済みの OTP の 2 回目を受け付けないこと (MUST NOT) を求める。

## mfa-4

status: draft

SMS や音声などの**電話網 (PSTN) を使う OOB 認証は「制限付き (restricted)」**で、NIST は代替手段の提供を求める。メールは OOB 認証に使ってはいけない (SHALL NOT)。

### スレッド

- 制限付きの理由として OWASP は、SS7 の傍受、SIM スワップ、番号ポートアウトを挙げる
- OOB で、秘密を比べて承認を押すだけの方式は、もう受け入れられない。NIST はこの方式を認めていない
- 疲労攻撃への対策として OWASP は、番号の照合を求める方式、プッシュ回数の制限、短時間に集中する通知の監視を挙げる
- OOB の秘密は 6 桁以上、10 分以内に使い切る必要がある

### 出典

- [NIST SP 800-63B-4 Section 3.1.3](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#out-of-band) — メール不可、承認のみ不可
- [NIST SP 800-63B-4 Section 3.2.9](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#restricted) — PSTN は制限付き
- [OWASP MFA Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html#mfa-fatigue-push-notification-bombing) — プッシュ疲労への対策

### 問題

Q: NIST SP 800-63B-4 で、OOB 認証にしてはいけないものは。
- [x] メールで送った秘密による OOB 認証
- [ ] 6 桁の秘密を使うこと
- [ ] 10 分以内に使い切ること
- [ ] 一度だけ使えること

A: メールは OOB 認証に使えない (SHALL NOT)。残りは OOB の秘密に求められる条件。
