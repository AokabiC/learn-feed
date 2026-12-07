---
id: phishing
title: 3. フィッシングと MFA の突破
---

## まとめ

Q: フィッシングや MFA の突破が成立する仕組みと、耐性のある対策を説明すると？
- 手入力するワンタイムコードは、偽サイトにも入力できてしまう (セッションに結びつかない)
- 正規サイトとの結びつき (チャネルバインディング、検証者名のバインディング) があると耐性が出る
- 承認だけの通知は認証疲労を招くため、番号の照合など方式を選ぶ

## phishing-1

status: draft

手入力するワンタイムコード (OTP) は、フィッシング耐性がない。NIST SP 800-63B-4 は、OTP や帯域外 (OOB) コードの手入力は、出力が認証のセッションに結びつかないため、耐性があるとは認めない。

### スレッド

- 偽サイトに入れたコードは、攻撃者が本物のサイトへ中継できる。コード自体に「どのサイト向けか」の情報が無いため
- 耐性を作る方法は 2 つ。チャネルバインディングと、検証者名のバインディング。後者の例が WebAuthn
- チャネルバインディングのほうが、より安全と位置づけられている
- 詳しい WebAuthn の仕組みは別トピックで扱う

### 出典

- [NIST SP 800-63B-4 Verifier Name Binding](https://pages.nist.gov/800-63-4/sp800-63b.html#verifier-name-binding) — 検証者名のバインディングと手入力 OTP の扱い
- [NIST SP 800-63B-4 Channel Binding](https://pages.nist.gov/800-63-4/sp800-63b.html#channel-binding) — チャネルバインディング

### 問題

Q: 手入力の OTP がフィッシング耐性を持たない理由は？
- [x] 出力が認証のセッションに結びつかず、中継されうるため
- [ ] OTP は、6 桁では短すぎて推測されるため
- [ ] OTP は、1 度しか使えないため
- [ ] OTP の生成に、暗号が使われていないため
A: 偽サイトに入れたコードを本物へ中継できる。使い捨てや桁数の問題ではない。

## phishing-2

status: draft

AiTM (adversary-in-the-middle) は、リバースプロキシで本物のサイトを中継し、パスワードと MFA の入力を通過させてセッションを得る。OWASP の MFA チートシートも、リバースプロキシ型のフィッシングを攻撃パターンとして挙げる。

### スレッド

- 防ぐ側の鍵は、認証の応答が「どのサイト向けか」に結びつくこと。WebAuthn は生成時にオリジンへ結びつく
- CISA は、FIDO / WebAuthn と PKI ベースを最も強い方式とし、アプリの OTP とプッシュ (番号照合) は、フィッシングに弱いと整理する
- SMS と音声は、最も弱い方式とされる

### 出典

- [OWASP Multifactor Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html) — MFA への攻撃パターン (リバースプロキシ型フィッシング)
- [CISA Implementing Phishing-Resistant MFA](https://www.cisa.gov/sites/default/files/publications/fact-sheet-implementing-phishing-resistant-mfa-508c.pdf) — MFA 方式の強度の順位

### 問題

Q: CISA の整理で、フィッシングに最も強いとされる MFA は？
- [x] FIDO / WebAuthn と PKI ベースの方式
- [ ] SMS で届くワンタイムコード
- [ ] 認証アプリが表示する OTP
- [ ] 承認ボタンだけのプッシュ通知
A: FIDO / WebAuthn と PKI ベースが最も強い。アプリの OTP や番号照合のプッシュはフィッシングに弱く、SMS・音声は最も弱い。

## phishing-3

status: draft

MFA 疲労 (プッシュ爆撃) は、承認通知を何度も送り、利用者が誤って承認するのを待つ。NIST SP 800-63B-4 は、承認だけの OOB は認証疲労のため認めない。OWASP は、番号照合 (number matching) や通知の回数制限を挙げる。

### スレッド

- 承認ボタンだけでは、「本当にそのログインか」を確認させられない。番号を入力させると、画面を見ていない承認が通らない
- 照合する秘密の一覧から選ばせる方式だけでは、NIST は十分としない
- メールを OOB に使ってはならない、とも書かれている
- CISA によると、番号照合付きプッシュはプッシュ爆撃には強いが、フィッシングには弱い

### 出典

- [NIST SP 800-63B-4 Out-of-Band Authenticators](https://pages.nist.gov/800-63-4/sp800-63b.html#oob) — 承認型 OOB の扱い、メールの禁止
- [OWASP Multifactor Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html) — 番号照合と通知の回数制限

### 問題

Q: 番号照合 (number matching) が MFA 疲労に効く理由は？
- [x] 画面を見ない承認では通らず、利用者の関与が必要になるため
- [ ] 通知の送信回数が、自動的に 0 回になるため
- [ ] 番号が、攻撃者の端末に表示されるため
- [ ] 番号を入力すれば、フィッシングにも耐性ができるため
A: 画面の番号が必要になり、漫然とした承認が通らない。ただし番号照合のプッシュは、フィッシング耐性までは持たない。
