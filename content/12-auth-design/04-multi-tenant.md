---
id: multi-tenant
title: 4. マルチテナントと B2B の SSO
---

## まとめ

Q: マルチテナントの認証基盤で、テナントの境界と外部 IdP の識別子をどう扱うか説明すると？
- テナントはサーバーが検証したクレームから決め、クライアントの値は選択子にとどめる
- 他テナントのオブジェクトには 404 を返し、存在を悟らせない
- 外部 IdP のユーザーは issuer と sub の組で識別し、メールを鍵にしない
- ID トークンは issuer と audience を検証する

## multi-tenant-1

status: draft

テナントは、リクエストに書かれた値でなく、**サーバーが検証した情報**から決めます。

### スレッド

- OWASP: テナントの文脈は検証済みのクレームから導き、その主体が今もそのテナントに属するか確認する
- `X-Tenant-ID` のようなヘッダーやパラメーターは信頼できない値で、選択子にすぎない
- 検証済みの文脈がないか、所属がないときは、拒否側に倒す (fail closed)
- 下流のコンポーネントが、検証済みの文脈を未検証の入力で上書きできてはいけない

### 出典

- [OWASP Multi-Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html#1-tenant-identification-context-management) — テナントの識別と文脈管理

### 問題

Q: リクエストの `X-Tenant-ID` ヘッダーの扱いとして正しいのは。
- [x] 選択子にすぎず、検証済みの文脈と所属で確認する
- [ ] 信頼してそのまま使う
- [ ] 存在すれば認証を省略する
- [ ] ログに出さず無視して常に既定テナントにする
A: クライアントが送る値は信頼できず、サーバーが検証した文脈と所属で確認する。確認できないときは拒否する。

## multi-tenant-2

status: draft

他テナントのデータには、**403 でなく 404** を返します。存在すること自体を知らせないためです。

### スレッド

- OWASP: 所有がテナント固有のときは、テナント ID とリソース ID の両方で検索する
- テナントの文脈はトランザクションごとに設定する (例: `SET LOCAL`)。接続プールで前のテナントの設定が残ってはいけない
- ORM のフィルターは多層防御の一つ。生の SQL や一括処理には、明示的なテナント条件が要る
- テストは、他テナントへの操作が拒否され、同一テナントは成功する表で確認する。接続の再利用下で、二つのテナントを走らせる

### 出典

- [OWASP Multi-Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html#3-preventing-cross-tenant-data-access-idor-prevention) — クロステナントのアクセス防止

### 問題

Q: 他テナントのオブジェクトにアクセスされたとき、返すべきは。
- [x] 404。存在を知らせない
- [ ] 403。権限がないと明示する
- [ ] 200 で空の内容
- [ ] 他テナントの名前を含むエラー
A: 404 を返せば、そのオブジェクトが他のテナントに存在することを悟らせない。

## multi-tenant-3

status: draft

B2B の SSO では、外部 IdP のユーザーを **iss と sub の組**で識別します。メールアドレスは鍵にしません。

### スレッド

- OIDC Core: `sub` は Issuer 内で局所的に一意で再割り当てされない。RP が安定した識別子として頼れるのは、`iss` と `sub` の組だけ
- `email`、`phone_number`、`preferred_username`、`name` は、一意の識別子に使ってはならない (MUST NOT)。Issuer は同じメールを別の人に再利用でき、メールは変わりうる
- メールで突き合わせると、別の IdP や別テナントの同じメールの持ち主が、既存アカウントを引き継げてしまう
- 800-63C-4 も、federated identifier は subject identifier と issuer identifier の組で、一人に固有でなければならない (SHALL) とする。アカウントに複数の federated identifier を結びつけてもよい (MAY)

### 出典

- [OIDC Core Section 5.7](https://openid.net/specs/openid-connect-core-1_0.html#ClaimStability) — iss と sub の組だけが安定した識別子
- [NIST SP 800-63C-4](https://pages.nist.gov/800-63-4/sp800-63c.html#federated-identifier) — federated identifier
- [NIST SP 800-63C-4 (アカウントのリンク)](https://pages.nist.gov/800-63-4/sp800-63c.html#account-linking) — 複数の識別子

### 問題

Q: 外部 IdP のユーザーを識別する鍵として適切なのは。
- [x] iss と sub の組
- [ ] email クレーム
- [ ] preferred_username
- [ ] name クレーム
A: 安定して一意に頼れるのは iss と sub の組だけ。メールなどは変わったり再利用されたりするため、識別子に使ってはならない。

## multi-tenant-4

status: draft

ID トークンを受け取る側 (RP) は、**issuer と audience を必ず検証**します。テナントごとに IdP が違うなら、期待する issuer もテナントごとに決まります。

### スレッド

- OIDC Core 3.1.3.7: Issuer の識別子は、ID トークンの `iss` に完全一致しなければならない (MUST)
- `aud` に自分の `client_id` が含まれなければならず、含まれなければ拒否する (MUST)

### 出典

- [OIDC Core Section 3.1.3.7](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation) — iss と aud の検証

### 問題

Q: ID トークンの `aud` の検証として正しいのは。
- [x] 自分の client_id が含まれなければ拒否する
- [ ] どの aud でも受け入れる
- [ ] aud は iss より先に無視してよい
- [ ] aud が複数あれば常に許可する
A: aud に自分の client_id が含まれないトークンは拒否しなければならない。

## multi-tenant-5

status: draft

テナントの分離は、データだけでなく**資源とログ**にも及びます。

### スレッド

- 一つのテナントが共有資源を使い尽くす問題 (noisy neighbor) には、レート制限にテナントの次元を加える
- テナント向けの監査イベントには、検証済みのテナントと実行者を含める。テナントの監査者と、基盤全体の監査者は分ける
- 他テナントへの拒否されたアクセスは監視し、繰り返しは警告する。監査ログは追記のみにする
- 分離の強さの選択肢は、データベースを分ける、スキーマを分ける、共有テーブルで行レベルのセキュリティ、またはそれらの組み合わせ。セキュリティ、規制、運用の要件で決める

### 出典

- [OWASP Multi-Tenant Security Cheat Sheet (データベース分離)](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html#2-database-isolation-strategies) — 分離の選択肢
- [OWASP Multi-Tenant Security Cheat Sheet (API・資源)](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html#5-api-asynchronous-work-resource-controls) — noisy neighbor
- [OWASP Multi-Tenant Security Cheat Sheet (ログ)](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html#8-logging-monitoring-audit) — テナント別の監査

### 問題

Q: 一つのテナントの負荷が他に影響する問題への対策は。
- [x] レート制限にテナントの次元を加える
- [ ] 全テナントを一つの上限にまとめる
- [ ] ログを止める
- [ ] 負荷の高いテナントの権限を共有する
A: テナントごとの制限を加えて、実際のボトルネック (キュー、接続など) に適用する。グローバルな安全上限も併用する。
