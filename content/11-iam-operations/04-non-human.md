---
id: non-human
title: 4. 非人間 ID とワークロード ID
---

## まとめ

Q: 非人間 ID (サービスアカウントやワークロード) の管理が人の ID と違う点と、長期シークレットを減らす仕組みを説明すると？
- 非人間 ID は人事でなくシステムの事象で作られ、所有者が不明になりやすい
- 長期の秘密 (API キーなど) は持続するリスクなので、短期の資格情報へ置き換える
- SPIFFE はワークロードに SPIFFE ID と、それを運ぶ SVID を与える
- CI の OIDC 連携では、クラウドの信頼条件で sub などを必ず絞る

## non-human-1

status: draft

**非人間 ID (NHI)** は、人ではなく、ワークロードやサービス、エージェント、デバイスなどの主体のことです。

数は人より多くなりがちで、作る人が責任を持つ (所有者が必要) という前提を置かないと、誰のものか分からない ID が残ります。

### スレッド

- IDPro は NHI を、システムと対話する人以外のデジタルな主体として定義している。基盤、サービス・連携アカウント、ワークロード、AI エージェント、IoT の五つの類型を挙げる
- NHI は人事ではなくシステムの事象で作られるため、入社・異動・退職のモデルは当てはまらない。作成、利用、無効化、そして実態とのずれ (ドリフト) の流れで管理する
- 「ID を作れる者が、そのリスクを持つ」という原則で、所有者のメタデータがない ID は作れないようにする方法が挙げられている
- 長期のサービスアカウントは、知らないうちに権限が積み上がる

### 出典

- [IDPro BoK: Non-Human Identity Management](https://bok.idpro.org/article/id/133/) — 定義、類型、所有、ライフサイクル

### 問題

Q: 非人間 ID に人向けの JML モデルが当てはまりにくいのはなぜか。
- [x] 人事でなくシステムの事象で作られ、所有者が不明になりやすい
- [ ] 非人間 ID は権限を持てないから
- [ ] 非人間 ID は監査の対象外だから
- [ ] 非人間 ID は必ず短命だから
A: 作成の契機が人事でなくシステムなので、退職のような自然な失効点がなく、所有者不明の ID が残りやすい。短命のものもあるが、長期のサービスアカウントも多い。

## non-human-2

status: draft

**SPIFFE** は、ワークロードに名前 (SPIFFE ID) と、その名前を証明する文書 (SVID) を与える仕様です。ネットワークの場所でなく、ワークロード自体を識別して認証するための土台になります。

### スレッド

- SPIFFE ID は URI で、`spiffe://trust-domain-name/path` の形。trust domain はそのシステムの信頼の根に対応し、中央機関による割り当てはない
- スキームは `spiffe` で、query や fragment は付けられない。スキームと trust domain は大文字小文字を区別せず、パスは区別する
- SVID は SPIFFE ID を運ぶ文書で、仕様は X.509 証明書、JWT、WIT の三つの形式を挙げている
- ワークロードは Workload API で自分の SVID を受け取る。この API は通常ローカルに公開される (例: Unix ドメインソケット)

### 出典

- [SPIFFE (標準の概要)](https://github.com/spiffe/spiffe/blob/main/standards/SPIFFE.md#3-the-spiffe-verifiable-identity-document) — SPIFFE ID と SVID の定義、対応形式、Workload API
- [SPIFFE ID](https://github.com/spiffe/spiffe/blob/main/standards/SPIFFE-ID.md#2-spiffe-identity) — ID の形式と trust domain

### 問題

Q: SPIFFE の SVID とは何か。
- [x] SPIFFE ID を運ぶ検証可能な文書
- [ ] ワークロードのパスワード
- [ ] trust domain を管理する中央の登録機関
- [ ] ネットワークの IP アドレスの別名
A: SVID は SPIFFE ID を運ぶ文書で、X.509 証明書や JWT などの形式がある。trust domain の名前に中央の登録機関はなく、IP アドレスとも無関係である。

## non-human-3

status: draft

X.509 形式の SVID (X.509-SVID) では、SPIFFE ID は証明書の Subject Alternative Name の URI として入り、**ちょうど一つ**でなければなりません。

複数入ると、どの名前で相手を認可するかが曖昧になるためです。

### スレッド

- 仕様は、URI SAN をちょうど一つ持つことを MUST とし、複数ある SVID は検証側が拒否しなければならない (MUST) としている
- 葉の証明書の SPIFFE ID には、ルート以外のパスが必要
- DNS SAN など他の種類の SAN は併用できる
- X.509-SVID は TLS による認証に使える。サービス同士が相互に証明書を提示する形 (mTLS) で、ワークロード間の通信を認証できる

### 出典

- [X509-SVID](https://github.com/spiffe/spiffe/blob/main/standards/X509-SVID.md) — URI SAN の扱い、検証時の拒否、TLS での利用

### 問題

Q: X.509-SVID の URI SAN について正しいのは。
- [x] ちょうど一つで、複数あれば検証側は拒否する
- [ ] 複数入れて複数の名前で認可できる
- [ ] URI SAN でなく Subject の CN に入れる
- [ ] 入れても入れなくてもよい
A: URI SAN はちょうど一つで、複数ある SVID は拒否される。名前が複数あると認可の主体が曖昧になるためである。

## non-human-4

status: draft

GitHub Actions は **OIDC** で、ワークフローが長期のクラウド資格情報を持たずに済むようにしています。

ジョブごとに GitHub が ID トークンを発行し、クラウド側がその内容を確認して、短期のアクセストークンを返します。

### スレッド

- 目的は、クラウドの資格情報を長期の GitHub シークレットとして複製しなくてよくすること。得られるアクセストークンは短期で、ジョブの間だけ有効
- ID トークンを要求するには、ワークフローに `id-token: write` 権限が必要
- トークンには `iss` (`https://token.actions.githubusercontent.com`)、`sub`、`aud`、`repository`、`ref`、`environment`、`job_workflow_ref` などのクレームが入る
- クラウド側のロールの信頼設定で、これらのクレームを事前に決めた条件と照合する

### 出典

- [GitHub Docs: About security hardening with OpenID Connect](https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/about-security-hardening-with-openid-connect) — OIDC の目的、トークンのクレーム
- [GitHub Docs: OpenID Connect reference](https://docs.github.com/en/actions/reference/security/oidc) — id-token: write 権限

### 問題

Q: GitHub Actions の OIDC 連携で、ワークフローが ID トークンを要求するのに必要なのは。
- [x] `id-token: write` 権限
- [ ] クラウドの長期アクセスキーの登録
- [ ] リポジトリの公開設定
- [ ] 外部の認可サーバーの運用
A: ID トークンの要求には `id-token: write` が必要。この方式の狙いは、長期のクラウド資格情報を GitHub に置かないことである。

## non-human-5

status: draft

OIDC 連携の安全性は、クラウド側の**信頼条件**でほぼ決まります。条件が緩いと、無関係なリポジトリのワークフローがロールを引き受けられてしまいます。

### スレッド

- GitHub は、クラウドがトークンを発行する条件を少なくとも一つは定義しなければならない (must) と述べ、条件がなければ信頼できないリポジトリがクラウドリソース向けのトークンを要求できてしまうと注意している
- `sub` は、リポジトリ、ブランチ、タグ、環境のどれかで絞れる。既定の形は `repo:ORG/REPO:ref:refs/heads/BRANCH` や `repo:ORG/REPO:environment:ENV`
- `aud` と組み合わせて、組織の範囲にも絞る。`repository` や `repository_id` で細かく絞ることもできる
- `sub` のカスタマイズをすると `sub` 全体の形が変わるので、クラウド側の条件を先に用意しないと、トークンが受け付けられなくなる

### 出典

- [GitHub Docs: OpenID Connect reference](https://docs.github.com/en/actions/reference/security/oidc) — sub の形式、信頼条件の必須性、カスタマイズ

### 問題

Q: クラウド側の OIDC 信頼設定に、条件を何も定義しないとどうなるか。
- [x] 信頼できないリポジトリがトークンを要求できてしまう
- [ ] GitHub が自動で安全な既定条件を補う
- [ ] 全てのトークンが拒否され安全になる
- [ ] トークンの有効期間が長くなる
A: 条件がなければ、無関係なリポジトリでもトークンを要求できてしまう。少なくとも一つ、通常は sub などで絞った条件を定義する必要がある。
