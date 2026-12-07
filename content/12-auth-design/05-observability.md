---
id: observability
title: 5. ログ・監査・検知・インシデント対応
---

## まとめ

Q: 認証基盤のログ設計と、インシデント時の対応を説明すると？
- 認証の成否、認可の失敗、権限の変更を記録し、いつ・どこで・誰が・何をを残す
- パスワードやトークン、セッション ID は記録しない
- ログを改ざんと削除から守り、ログが止まったことを検知する
- 資格情報が漏れたら、準備、検知、封じ込め、根絶、復旧、振り返りで対応する

## observability-1

status: draft

認証基盤で記録すべきイベントは、**認証の成功と失敗、認可の失敗、セッション管理の失敗、権限の変更**です。

### スレッド

- OWASP Logging: 失敗した認証は、資格情報ベースの攻撃の早期の兆候になる。連続や集中は、アカウントの乗っ取りの兆候
- ユーザーの追加と削除、権限の変更も記録する
- 各イベントには「いつ、どこで、誰が、何を」を残す。時刻は国際形式で、関連するイベントをつなぐ識別子を付ける
- ASVS 5.0 も、認証の成功と失敗の記録 (16.3.1)、失敗した認可の記録 (16.3.2) を求める (L2)

### 出典

- [OWASP Logging Cheat Sheet: Which events to log](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#which-events-to-log) — 記録すべきイベント
- [OWASP Logging Cheat Sheet: Event attributes](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#event-attributes) — when / where / who / what
- [OWASP ASVS 5.0 V16](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x25-V16-Security-Logging-and-Error-Handling.md) — 16.3.1, 16.3.2

### 問題

Q: ログに残す基本の属性として、OWASP が挙げるのは。
- [x] いつ、どこで、誰が、何を
- [ ] 利用者のパスワード
- [ ] 利用者の全入力内容
- [ ] 画面の見た目
A: 各イベントについて when, where, who, what を記録する。パスワードは記録してはならない。

## observability-2

status: draft

ログには、**パスワード、アクセストークン、セッション ID を直接残してはいけません**。ログの閲覧者が、そのまま他人になりすませてしまうからです。

### スレッド

- OWASP: これらは除去、マスク、ハッシュ、暗号化のいずれかにする。セッション ID は、追跡が必要なら、ハッシュ値に置き換えられる
- 暗号鍵、主要な秘密、データベースの接続文字列、カード番号や口座情報も同様
- 非構造のテキストのログは、改行を使った注入 (CR/LF) に弱い。JSON のような構造化形式を使い、イベントのデータを無害化し、利用者の値の長さを制限する
- ASVS 16.4.1 は、ログに注入されないよう、データを適切にエンコードすることを求める

### 出典

- [OWASP Logging Cheat Sheet: Data to exclude](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#data-to-exclude) — 除外するデータ
- [OWASP Logging Cheat Sheet: Log injection](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#log-injection) — ログ注入

### 問題

Q: アクセストークンをログに出すと、何が問題か。
- [x] ログを読める人がそのトークンで他人になりすませる
- [ ] ログのサイズが必ず半分になる
- [ ] 時刻が同期できなくなる
- [ ] 認可の失敗が記録できなくなる
A: トークンはそれ自体が資格情報なので、ログの閲覧者に悪用される。除去、マスク、ハッシュなどで直接残さない。

## observability-3

status: draft

ログは**守る対象**でもあります。改ざんや削除ができると、侵害の痕跡が消えます。

### スレッド

- OWASP: ログを転送中も保存中も改ざん、無権限のアクセス、削除から守る。改ざんの検知を組み込み、できるだけ早く読み取り専用の媒体へコピーする
- ログへのアクセスを記録して監視し、読み取り権限を定期的に見直す
- 時刻はサーバー間で同期する
- ログが止まったことを検知する仕組みと、重大なイベントの即時のアラートを用意する
- ASVS 16.4.2 は、ログが無権限のアクセスから保護され、変更できないことを求める

### 出典

- [OWASP Logging Cheat Sheet: Protection](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#protection) — ログの保護
- [OWASP Logging Cheat Sheet: Monitoring of events](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#monitoring-of-events) — 監視とアラート

### 問題

Q: ログの保護として、OWASP が勧めるのは。
- [x] 改ざん検知を組み込み、早く読み取り専用の媒体にコピーする
- [ ] ログは本番サーバーだけに置く
- [ ] 全員が読み書きできるようにする
- [ ] 時刻の同期は不要
A: 改ざんや削除から守るため、検知の仕組みを持ち、早めに読み取り専用の媒体へ複製する。

## observability-4

status: draft

利用者の認証器の追加や復旧は、**本人に通知**します。乗っ取りの痕跡に本人が気づけるようにするためです。

### スレッド

- NIST SP 800-63B-4: アカウント復旧は、必ず利用者または指定された人への通知を発生させる (SHALL)。認証器の結びつけ (binding) も、通知が必要な事象の例として挙げられている
- 通知先は、アカウントごとに少なくとも二つ対応しなければならない (SHALL)。通知には、本人が覚えがないときの連絡先を含める
- 検知の側では、乗っ取りの兆候としての失敗の連続を見る (OWASP)

### 出典

- [NIST SP 800-63B-4 Section 4.6](https://pages.nist.gov/800-63-4/sp800-63b.html#notification) — アカウント通知
- [NIST SP 800-63B-4 (復旧の通知)](https://pages.nist.gov/800-63-4/sp800-63b.html#recoverynotification) — 復旧時の通知

### 問題

Q: アカウントの復旧が行われたとき、NIST の要求は。
- [x] 利用者または指定者に必ず通知する
- [ ] 通知は任意
- [ ] 管理者にだけ通知する
- [ ] 復旧後 30 日経ってから通知する
A: 復旧は必ず通知を発生させなければならず、利用者が不正な復旧に気づけるようにする。

## observability-5

status: draft

資格情報の漏えいに対しては、**準備、検知、封じ込め、根絶、復旧、振り返り**の順で対応します。

### スレッド

- IDPro は、資格情報の漏えいを例に六つの段階を示す。準備は、役割、資格情報の漏えい用の手順書、集中したログ、訓練
- 検知は、ログやアラートで、見慣れない IP からの正当な社員のログインなど、不審な利用を確認する
- 封じ込めは、影響を受けた ID と、同じパスワードを使い回す ID を無効にし、資格情報を再設定する
- 復旧では、MFA を必須にし、振り返りでパスワードレスの検討など再発防止を行う
- セッションやトークンの失効については、この記事では扱われていない。基盤ごとの手順で確認する

### 出典

- [IDPro BoK: What Happens After the Breach? Inside a Solid Incident Response Framework](https://bok.idpro.org/article/id/128/) — インシデント対応の段階

### 問題

Q: 資格情報の漏えいの対応で、最初の段階は。
- [x] 準備 (役割・手順書・ログ・訓練)
- [ ] 復旧
- [ ] 振り返り
- [ ] 根絶
A: 準備が土台になる。事前に手順書とログ、訓練を整えておかないと、検知以降が遅れる。
