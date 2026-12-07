---
id: logout
title: 5. ログアウトと失効
---

## まとめ

Q: 本当に「ログアウトした」状態にするには？
- サーバー側でセッションを無効にする。クライアントで削除するだけでは足りない
- 同じ論理セッションのすべての ID を同時に失効させる
- アカウント無効化や認証情報の変更では、他のセッションも終了させる
- アクセストークンはセッションより長く生きうる

## logout-1

status: draft

ログアウトの本体はサーバー側のセッション無効化。Cookie を消すだけでは、盗まれた ID がそのまま使える。ASVS 7.4.1 は、終了後にそのセッションのトークンでの操作を拒否するよう求める。

### スレッド

- OWASP は、同じ論理セッションに属するすべての ID を、ログアウト時にまとめて失効させるよう求める
- ログアウトの導線は分かりやすく置く (7.4.4)
- ブラウザを閉じたときのログアウトは確実ではないため、期限で補う

### 出典

- [OWASP Session Management Cheat Sheet: Logout Button](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#logout-button) — ログアウトの要件
- [OWASP ASVS 5.0 V7.4](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x16-V7-Session-Management.md) — 7.4.1 と 7.4.4

### 問題

Q: ログアウト処理として最低限必要なのは？
- [x] サーバー側でセッションを無効にする
- [ ] クライアントの Cookie だけを削除する
- [ ] 画面をトップに戻す
- [ ] 有効期限が来るのを待つ
A: サーバーが ID を受け付け続けると、盗まれた ID は使える。

## logout-2

status: draft

クライアント側の片付けも併用する。OWASP は Clear-Site-Data ヘッダーと Cache-Control: no-store を勧める。ログアウト後に戻るボタンで機密画面が見えるのを防ぐ。

### スレッド

- Clear-Site-Data は Cookie、ストレージ、キャッシュの削除をブラウザに指示する
- あくまで補助で、有効性の根拠はサーバー側の無効化
- 認証が必要なページは no-store でキャッシュさせない

### 出典

- [OWASP Session Management Cheat Sheet: Web Content Caching and Clear-Site-Data](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#web-content-caching-and-clear-site-data) — クライアント側の消去

### 問題

Q: Clear-Site-Data の位置づけは？
- [x] クライアント側を片付ける補助で、サーバー側の無効化が前提
- [ ] サーバー側の無効化の代わり
- [ ] セッション ID を再生成する
- [ ] 攻撃者の Cookie を消す
A: ブラウザへの指示でしかなく、盗まれた ID の無効化はできない。

## logout-3

status: draft

アカウントが無効になったときは、そのユーザーのセッションをすべて終了する (ASVS 7.4.2)。パスワードなど認証情報を変えたときは、他のセッションを終了する選択肢を示す (7.4.3)。

### スレッド

- 7.5.2: 利用者が自分のセッションの一覧を見て、終了できるようにする
- 7.4.5: 管理者が個別のセッションやユーザー全体のセッションを終了できる
- 「全端末からログアウト」は、ユーザーごとの not-before 時刻で実装できる (JWT の場合)

### 出典

- [OWASP ASVS 5.0 V7.4](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x16-V7-Session-Management.md) — 7.4.2 から 7.4.5
- [OWASP ASVS 5.0 V7.5](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x16-V7-Session-Management.md) — 7.5.2

### 問題

Q: パスワード変更後に ASVS 7.4.3 が求めるのは？
- [x] 他のセッションを終了する選択肢を示す
- [ ] 全セッションを必ず残す
- [ ] 古いパスワードを保存する
- [ ] ログイン画面を非表示にする
A: 盗まれたセッションが残らないようにする。

## logout-4

status: draft

セッションを終了しても、発行済みのアクセストークンは残りうる。NIST は、アクセストークンが存在しても本人がそこにいる証拠にはならず、セッションより長く生きうると注意する。

### スレッド

- 自前のセッションと API 用トークンを分けているなら、トークンの寿命を短くし、セッション終了で失効させる設計にする
- OAuth のトークン失効は 07 で扱う

### 出典

- [NIST SP 800-63B-4 Access Tokens](https://pages.nist.gov/800-63-4/sp800-63b/session/#access-tokens) — アクセストークンとセッションの関係

### 問題

Q: アクセストークンについて NIST が注意していることは？
- [x] セッションより長く生きうる
- [ ] セッション終了と同時に必ず無効になる
- [ ] 本人がそこにいる証明になる
- [ ] 暗号化されている
A: トークンがあるだけでは、本人の存在は示せない。
