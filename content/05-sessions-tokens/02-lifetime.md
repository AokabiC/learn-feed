---
id: lifetime
title: 2. 有効期限と再認証
---

## まとめ

Q: セッションの有効期限と再認証は、どう設計する？
- 無操作 (idle) と絶対 (absolute) の 2 種類の期限をサーバー側で強制する
- 期限の長さは保護レベルで変える。NIST は AAL ごとに上限を示す
- 重要な操作の前や危険な兆候があるときは、期限内でも再認証を求める

## lifetime-1

status: draft

セッションの期限は 2 種類ある。無操作が続いたときに切れる無操作タイムアウトと、操作の有無にかかわらず切れる全体 (絶対) タイムアウト。操作で更新されるのは前者だけで、後者は再認証でのみ延びる。

### スレッド

- NIST は、活動があると無操作タイムアウトがリセットされ、再認証で両方がリセットされると説明する
- 無操作タイムアウトだけでは、攻撃者がセッションを使い続ける間は切れない (OWASP)。絶対タイムアウトが乗っ取りの寿命を区切る
- OWASP は、有効期限をクライアントの Cookie 属性に頼らず、サーバー側で強制するよう求める

### 出典

- [NIST SP 800-63B-4 Reauthentication](https://pages.nist.gov/800-63-4/sp800-63b/session/#sessionreauthn) — 2 種類のタイムアウトとリセット条件
- [OWASP Session Management Cheat Sheet: Idle Timeout](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#idle-timeout) — 無操作タイムアウトの限界
- [OWASP Session Management Cheat Sheet: Absolute Timeout](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#absolute-timeout) — 絶対タイムアウトの役割

### 問題

Q: 攻撃者が 1 分おきにリクエストしてセッションを使い続けるとき、最終的に切れるのは？
- [x] 絶対タイムアウトに達したとき
- [ ] 無操作タイムアウトに達したとき
- [ ] Cookie のブラウザ側の期限に達したとき
- [ ] 切れることはない
A: 操作のたびに無操作タイムアウトは更新されるため、切れるのは絶対タイムアウトのときだけ。

## lifetime-2

status: draft

NIST SP 800-63B-4 は保証レベル (AAL) ごとに再認証の上限を示す。AAL2 は全体 24 時間以内、無操作 1 時間以内 (どちらも SHOULD)。AAL3 は全体 12 時間以内 (SHALL)、無操作 15 分以内 (SHOULD)。

### スレッド

- AAL1 は全体 30 日以内が SHOULD で、無操作タイムアウトは任意
- 同じ「期限」でも SHALL と SHOULD が混在する。AAL3 の全体期限だけが必須
- 数値は上限であり、リスクが高いアプリはより短くしてよい

### 出典

- [NIST SP 800-63B-4 AAL1 Reauthentication](https://pages.nist.gov/800-63-4/sp800-63b/aal/#aal1reauth) — AAL1 の上限
- [NIST SP 800-63B-4 AAL2 Reauthentication](https://pages.nist.gov/800-63-4/sp800-63b/aal/#aal2reauth) — AAL2 の上限
- [NIST SP 800-63B-4 AAL3 Reauthentication](https://pages.nist.gov/800-63-4/sp800-63b/aal/#aal3reauth) — AAL3 の上限

### 問題

Q: NIST SP 800-63B-4 で、全体の期限が必須 (SHALL) とされているのは？
- [x] AAL3 の 12 時間以内
- [ ] AAL1 の 30 日以内
- [ ] AAL2 の 24 時間以内
- [ ] AAL2 の無操作 1 時間以内
A: 必須は AAL3 の全体期限だけ。ほかは SHOULD。

## lifetime-3

status: draft

OWASP は、期限の目安をアプリの価値で分ける。無操作は高価値のアプリで 2〜5 分、低リスクなら 15〜30 分。絶対タイムアウトは、1 営業日を想定して 4〜8 時間が例として挙げられる。

### スレッド

- OWASP の数値は目安で、NIST の AAL のような規範ではない
- 更新用の期限 (renewal timeout) を設け、ID を定期的に作り直す方法もある。盗まれた ID の価値を下げられる
- ASVS 5.0 は 7.3.1 で無操作、7.3.2 で絶対タイムアウトを求め、7.1.1 でその値を文書化するよう定める

### 出典

- [OWASP Session Management Cheat Sheet: Idle Timeout](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#idle-timeout) — 2〜5 分と 15〜30 分
- [OWASP Session Management Cheat Sheet: Absolute Timeout](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#absolute-timeout) — 4〜8 時間
- [OWASP Session Management Cheat Sheet: Renewal Timeout](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#renewal-timeout) — 更新タイムアウト

### 問題

Q: OWASP が無操作タイムアウトの目安を短くすべきとするのは？
- [x] 高価値のアプリ (2〜5 分)
- [ ] 低リスクのアプリ
- [ ] 利用者が少ないアプリ
- [ ] モバイルアプリ全般
A: 価値が高いほど短くする。低リスクなら 15〜30 分とされる。

## lifetime-4

status: draft

期限内でも再認証を求める場面がある。ASVS 7.5.1 は、メールアドレス、電話番号、MFA の変更の前に完全な再認証を求める。OWASP も、危険な兆候 (IP の変化、重要な操作など) があるときの再認証を勧める。

### スレッド

- 7.5.3 (L3) は、極めて機密性の高い操作に追加の認証を求める
- 再認証したら、ID も作り直す (7.2.4)
- 同時セッション数の扱いはアプリの方針として決め、文書化する (7.1.2)

### 出典

- [OWASP ASVS 5.0 V7.5](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x16-V7-Session-Management.md) — 7.5.1 から 7.5.3
- [OWASP Session Management Cheat Sheet: Reauthentication After Risk Events](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#reauthentication-after-risk-events_1) — 危険な兆候での再認証
- [OWASP Session Management Cheat Sheet: Simultaneous Session Logons](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#simultaneous-session-logons) — 同時ログイン

### 問題

Q: ASVS 5.0 7.5.1 で完全な再認証が求められる操作は？
- [x] メール、電話番号、MFA の変更
- [ ] 記事の閲覧
- [ ] 表示言語の変更
- [ ] 通知音の切り替え
A: アカウントの回復や乗っ取りに直結する情報の変更が対象。

## lifetime-5

status: draft

外部の IdP でログインしている場合、アプリと IdP のセッションは別物。NIST は両者が独立していて、再認証については RP (アプリ) 側が決定権を持つとする。

### スレッド

- IdP でログアウトしても、アプリのセッションは自動では切れない
- アプリは IdP の期限を当てにせず、自分の期限を決めて強制する
- 連携時の期限の整合は ASVS 7.1.3 が文書化を求める。連携ログアウトは 08 で扱う

### 出典

- [NIST SP 800-63B-4 Reauthentication](https://pages.nist.gov/800-63-4/sp800-63b/session/#sessionreauthn) — RP と IdP のセッションの独立
- [OWASP ASVS 5.0 V7.1](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x16-V7-Session-Management.md) — 7.1.3 の連携セッションの調整

### 問題

Q: RP と IdP のセッションの関係として正しいものは？
- [x] 独立していて、RP が再認証の決定権を持つ
- [ ] IdP が切れると RP も必ず切れる
- [ ] RP は IdP の期限をそのまま使う
- [ ] 同じ Cookie を共有する
A: 別々に期限を持つ。アプリは自分の期限を決めて強制する。
