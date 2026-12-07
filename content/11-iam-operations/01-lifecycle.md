---
id: lifecycle
title: 1. 入社・異動・退職とプロビジョニング
---

## まとめ

Q: 従業員 ID のライフサイクル管理で、何を起点にアカウントを増減させ、SCIM で何を自動化するかを説明すると？
- 従業員向けは人事の事象 (入社・異動・退職) を起点に事前にアカウントを用意する
- 異動で古い権限が残ると、職務分掌に反する組み合わせができる
- SCIM は ID 情報のプロビジョニングを HTTP で行うプロトコルで、id はサービス側、externalId はクライアント側が決める
- 退職時は削除か active=false による無効化で、連携先にも反映する

## lifecycle-1

status: draft

従業員向けの IAM では、アカウントは人事の事象 (入社・異動・退職。Joiner / Mover / Leaver、JML) を起点に、利用者が現れる前に用意するのが基本です。

顧客向けの CIAM は逆で、本人が登録した時点でアカウントを作ります。起点の違いが、その後の設計の違いになります。

### スレッド

- IDPro は、従業員向けは人事の契機であらかじめアカウントを用意するのが典型で、CIAM は登録時の JIT 作成が多いと説明している
- 人事システムが正の情報源になれるのは、従業員の所属や在職は組織が決める事実だから。CIAM では本人が情報の正の源になる
- 入社の自動化が進んでも、退職と異動の反映が漏れると権限が残り続ける。ライフサイクル管理の価値は、増やすことより減らすことにある

### 出典

- [IDPro BoK: Introduction to Customer Identity and Access Management](https://bok.idpro.org/article/id/98/) — 従業員 IAM は人事の契機で事前作成、CIAM は登録時の JIT 作成という対比
- [IDPro BoK: Techniques To Approach Least Privilege](https://bok.idpro.org/article/id/88/) — 異動時の権限残りのリスク

### 問題

Q: 従業員向け IAM のアカウント作成の起点として、典型的なのはどれか。
- [x] 人事システムの入社などの事象
- [ ] 本人がサイトで行うサインアップ操作
- [ ] 最初にログインに成功した時点
- [ ] 上長が毎回メールで出す依頼
A: 従業員向けは人事の事象を契機に事前にアカウントを用意するのが典型。本人のサインアップを起点にするのは CIAM の考え方で、従業員の在職は本人でなく組織が決める事実である。

## lifecycle-2

status: draft

異動 (Mover) で一番危険なのは、新しい権限を足すだけで古い権限を外し忘れることです。

移行期間の権限が残ると、前の職務と今の職務を組み合わせた、本来持たせない権限の組み合わせ (toxic combination) ができます。

### スレッド

- IDPro は、異動時に古い権限が残ると職務分掌 (separation of duties) に反するリスクがあると述べている
- 例えば経理で請求を承認していた人が購買に異動し、承認権限が残ったまま発注もできる状態になる
- 対策は、異動を人事の事象として受け取り、旧権限の失効と新権限の付与をセットで処理すること。異動時にアクセスレビューを走らせる運用も有効 (次章)

### 出典

- [IDPro BoK: Techniques To Approach Least Privilege](https://bok.idpro.org/article/id/88/) — 異動時の権限残りが職務分掌違反の組み合わせを作るという記述

### 問題

Q: 異動した従業員に古い権限が残っていると、特にどんな問題が起きやすいか。
- [x] 前職と現職の権限が合わさり職務分掌に反する状態になる
- [ ] 古い権限のせいで新しい権限が付与できなくなる
- [ ] 古い権限は異動と同時に必ず自動失効する
- [ ] パスワードの強度が自動的に下がる
A: 古い権限が残ると、前職と現職の組み合わせで職務分掌に反する権限になりうる。権限は自動では消えないので、異動を契機に外す処理が必要になる。

## lifecycle-3

status: draft

**SCIM** (System for Cross-domain Identity Management) は、ID 情報のプロビジョニングと管理を行う HTTP ベースのプロトコルです。

IdP (ID の正の情報源側) から各 SaaS へ、ユーザーとグループの作成・更新・削除を同じ API の形で送れるようにするのが狙いです。

### スレッド

- データモデルは RFC 7643、プロトコルは RFC 7644。Users と Groups が中心のリソース
- `id` は SCIM サービス側が割り当て、クライアントは指定できない (MUST NOT)。`externalId` はクライアント (プロビジョニングする側) が発行する識別子
- そのため連携元は、自分の ID を `externalId` に入れ、相手が返した `id` を覚えておく形で対応づける
- `userName` はサービスプロバイダー全体で一意で、大文字小文字を区別しない
- 企業向けの属性 (部署、コストセンターなど) は EnterpriseUser 拡張で表す

### 出典

- [RFC 7644 Section 1](https://www.rfc-editor.org/rfc/rfc7644#section-1) — SCIM が ID データのプロビジョニングと管理のための HTTP ベースのプロトコルであること
- [RFC 7643 Section 3.1](https://www.rfc-editor.org/rfc/rfc7643#section-3.1) — id はサービス側が割り当て、externalId はクライアントが発行
- [RFC 7643 Section 4.3](https://www.rfc-editor.org/rfc/rfc7643#section-4.3) — EnterpriseUser 拡張

### 問題

Q: SCIM の `id` と `externalId` の割り当て元の組み合わせとして正しいのは。
- [x] id はサービス側、externalId はプロビジョニング側
- [ ] id はクライアント、externalId はサービス側
- [ ] どちらもサービス側が割り当てる
- [ ] どちらもクライアントが任意に割り当てる
A: id はサービスプロバイダーが割り当て、クライアントは指定できない。externalId はプロビジョニングするクライアントが発行する識別子で、両者の対応づけに使う。

## lifecycle-4

status: draft

退職 (Leaver) の SCIM 連携では、「削除」と「無効化」を使い分けます。

DELETE を受けたサービスは実際には消さなくてもよいが、以後は 404 を返さなければなりません。無効化は `active` 属性で表します。

### スレッド

- RFC 7644 は、DELETE 後にリソースを永久削除しなくてもよい (MAY) が、以後の操作には 404 を返す (MUST) と定めている
- `active` はユーザーの管理上の状態で、意味の最終的な定義はサービス側。典型的には true がログイン可、false が停止
- 部分更新は PATCH で行う。`replace` は対象がなければ add として扱われ、1 つの PATCH はいくつ操作があってもアトミックに扱われる
- 実務では、退職直後はまず無効化して監査や引き継ぎに備え、一定期間後に削除する運用が選べる。これは仕様が指定するものではなく運用の判断

### 出典

- [RFC 7644 Section 3.6](https://www.rfc-editor.org/rfc/rfc7644#section-3.6) — DELETE の挙動と 404
- [RFC 7644 Section 3.5.2](https://www.rfc-editor.org/rfc/rfc7644#section-3.5.2) — PATCH の add / remove / replace とアトミック性
- [RFC 7643 Section 4.1.1](https://www.rfc-editor.org/rfc/rfc7643#section-4.1.1) — active の意味

### 問題

Q: SCIM サービスが DELETE を受けたリソースについて、仕様上正しいのは。
- [x] 永久削除しなくてもよいが、以後は 404 を返す
- [ ] 必ず物理削除しなければならない
- [ ] active を false にして 200 で応答し続ける
- [ ] 削除後も GET には従来どおり内容を返す
A: サービスは永久削除しないことを選べるが、以後の操作には 404 を返す必要がある。無効化したいときは DELETE でなく active を使う。
