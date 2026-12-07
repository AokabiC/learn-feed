---
id: recovery
title: 5. アカウント復旧と認証器のライフサイクル
---

## まとめ

Q: アカウント復旧と認証器のライフサイクルの設計を説明すると？
- 認証器は複数持て、追加の binding は独立した経路で通知する
- 復旧には、保存した回復コード・発行する回復コード・回復の連絡先・再度の身元確認がある
- 秘密の質問 (KBA) は使わず、リセットの仕組みでは存在確認を漏らさず、トークンは一度きり
- 復旧や紛失の際は通知し、失った認証器は無効にする

## recovery-1

status: draft

NIST は、CSP が 1 つのアカウントに**複数の認証器**を持てるようにすることを求める。追加の binding は、通知を独立した経路で送る。

### スレッド

- 追加するときは、アカウントの現在の最大 AAL と新しい認証器の AAL の低いほうで認証する
- 別の端末に binding するコードは、1 回限りで 10 分以内に失効する。メールで送ってはいけない
- 認証器を更新するときは、期限が切れる前に置き換えを binding し、使えたら古いものを無効にするのが望ましい

### 出典

- [NIST SP 800-63B-4 Section 4.1](https://pages.nist.gov/800-63-4/sp800-63b/events/#binding) — binding
- [NIST SP 800-63B-4 Section 4.2](https://pages.nist.gov/800-63-4/sp800-63b/events/#renewal) — 更新

### 問題

Q: 別の端末への binding コードの扱いは。
- [x] 1 回限りで、10 分以内に失効する
- [ ] 24 時間有効で、何度でも使える
- [ ] メールで送るのが標準
- [ ] 失効させない

A: コードは 1 回限りで、10 分以内に失効し、メールのような安全でない経路では送らない。

## recovery-2

status: draft

認証器を失った人の**復旧 (recovery)** の方法として、NIST は 4 種類を挙げる。保存した回復コード、発行する回復コード、回復の連絡先、再度の身元確認。

### スレッド

- 保存した回復コードは 64 ビット以上のランダムさで、ハッシュで保存し、使うたびに無効にして新しいものに置き換える
- 発行する回復コードは 6 桁以上で、有効期間は届け方で違う。テキストや音声は 10 分、メールは 24 時間
- AAL2 の復旧には、別の方法の回復コード 2 つ、回復コード 1 つと単要素の認証器、または再度の身元確認のいずれかが必要

### 出典

- [NIST SP 800-63B-4 Section 4.3](https://pages.nist.gov/800-63-4/sp800-63b/events/#account-recovery-methods) — 4 種類
- [NIST SP 800-63B-4 Section 4.3.6](https://pages.nist.gov/800-63-4/sp800-63b/events/#recovery-requirements-by-ialaal) — AAL ごとの要件

### 問題

Q: 保存した回復コードの扱いとして正しいのは。
- [x] 使ったら無効にし、新しいものに置き換える
- [ ] 平文で保存して再利用する
- [ ] 何度でも使えるようにする
- [ ] 8 ビット以上のランダムさで足りる

A: 保存した回復コードは 64 ビット以上のランダムさで、ハッシュで保存し、使ったら無効にして置き換える。

## recovery-3

status: draft

**秘密の質問は使わない**。NIST は、パスワード設定で知識ベース認証 (KBA) を促すことと、ヒントの保存を禁止し、OWASP は秘密の質問を、リセットの唯一の手段にしてはいけないとする。

### スレッド

- パスワードリセットでは、存在するアカウントにもしないアカウントにも、同じメッセージと同じ応答時間で返す
- トークンは、総当たりに耐える長さで、暗号論的な乱数から作り、一度だけ使え、有効期限を持つ
- 再設定後は、自動ログインさせず、通常のログインをさせる。既存のセッションの終了も確認する
- アカウント単位のレート制限で、受信箱への大量送信を防ぐ

### 出典

- [NIST SP 800-63B-4 Section 3.1.1](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#password) — KBA とヒントの禁止
- [OWASP Forgot Password Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html#security-questions) — 秘密の質問
- [OWASP Forgot Password Cheat Sheet: 再設定の要求](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html#forgot-password-request) — 同一の応答とレート制限

### 問題

Q: パスワードリセットの要求への応答として適切なのは。
- [x] アカウントの有無に関わらず同じメッセージを返す
- [ ] 存在しないときだけ「未登録」と返す
- [ ] 存在するときだけ即座に返す
- [ ] 応答時間を揃えない

A: 存在しても存在しなくても同じメッセージと応答時間にして、アカウントの有無を知られないようにする。

## recovery-4

status: draft

復旧が起きたら、必ず**加入者に通知**する。失った・盗まれた・複製・破損した認証器は、侵害されたとみなし、CSP が停止・無効化・破棄する。

### スレッド

- 通知を受けるアドレスは少なくとも 2 つ持てる。申し立てへの対処方法も通知に書く
- 認証器の失効は、アカウントの終了、利用者の求め、侵害、資格の喪失の場合に速やかに行う
- OWASP も、MFA の復旧は、慎重な手順で扱うよう求める。強い認証器から弱い方法へのフォールバックは許さない

### 出典

- [NIST SP 800-63B-4 Section 4.3.7](https://pages.nist.gov/800-63-4/sp800-63b/events/#recoverynotification) — 復旧の通知
- [NIST SP 800-63B-4 Section 4.4・4.6](https://pages.nist.gov/800-63-4/sp800-63b/events/#invalidation) — 紛失・無効化
- [OWASP MFA Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html#resetting-mfa) — MFA の復旧

### 問題

Q: アカウントの復旧が起きたとき、NIST が求めるのは。
- [x] 加入者または指定先への通知
- [ ] 通知は任意で、省略してよい
- [ ] 古い認証器は無条件で残す
- [ ] 通知は郵送のみ

A: 復旧のたびに、加入者か指定先へ通知する。

