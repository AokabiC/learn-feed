---
id: id-token
title: "2. ID トークンとクレーム"
---

## まとめ

Q: ID トークンの必須クレームと検証の要点を説明すると？
- 必須は iss、sub、aud、exp、iat。ユーザーの識別は iss + sub の組で行う
- 検証は iss の完全一致、aud に自分の client_id、署名、exp、nonce
- email などは識別子に使わない

## id-token-1

status: draft

ID トークンは JWT で、必須のクレームは **iss、sub、aud、exp、iat** の 5 つです。誰が (iss) 誰について (sub) 誰向けに (aud) いつまで (exp) いつ (iat) 発行したかを示します。

### スレッド

- sub は、発行者の中で一意で、再割り当てされない識別子です。長さは 255 文字までの ASCII です。
- ID トークンは署名されなければなりません (MUST)。alg が none になれるのは、クライアントが事前に登録していて、かつ認可エンドポイントから ID トークンを受け取らない場合だけです。
- ヘッダーの jku、jwk、x5u、x5c は使うべきでない (SHOULD NOT) とされています。

### 出典

- [OpenID Connect Core 1.0 Section 2](https://openid.net/specs/openid-connect-core-1_0.html#IDToken) — 必須クレームと署名の要件

### 問題

Q: ID トークンの必須クレームに含まれないのはどれか？
- [x] nonce
- [ ] iss
- [ ] aud
- [ ] exp
A: 必須は iss、sub、aud、exp、iat です。nonce は、リクエストで送った場合にだけ入るクレームです。

## id-token-2

status: draft

ID トークンの検証では、まず **iss の完全一致**と**aud に自分の client_id が含まれること**を確認します。他者向けのトークンや、別の発行者のトークンを受け入れないためです。

### スレッド

- aud に見知らぬ追加の宛先が入っていたら、クライアントは拒否すべきです。
- コードフローでトークンエンドポイントから TLS 越しに受け取った場合は、TLS によるサーバー検証が署名検証の代わりになりえます (MAY)。それ以外は、OP の鍵で署名を検証します。
- exp を確認し、nonce を送っていたら一致を確認します。署名の既定のアルゴリズムは RS256 です。

### 出典

- [OpenID Connect Core 1.0 Section 3.1.3.7](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation) — ID トークンの検証手順

### 問題

Q: ID トークンの aud の検証として正しいのはどれか？
- [x] 自分の client_id が含まれているか確認する
- [ ] 認可サーバーの URL と一致するか確認する
- [ ] リダイレクト URI と一致するか確認する
- [ ] リソースサーバーの URL と一致するか確認する
A: aud には、そのトークンの宛先 (クライアント) の client_id が入ります。自分宛てでなければ受け入れません。iss は発行者 (認可サーバー) の識別子との照合に使います。

## id-token-3

status: draft

**nonce** は、認可リクエストに入れた値が ID トークンにそのまま返る仕組みです。クライアントは、返った値が**自分のセッションで送ったものと一致するか**を確かめ、他所で発行されたトークンの流し込みを防ぎます。

### スレッド

- nonce は、コードフローでは任意 (OPTIONAL)、インプリシットでは必須 (REQUIRED) です。
- 実装例として、Core はセッションの Cookie 値のハッシュを nonce にする方法を示しています。
- ID トークンの iat は、nonce の保管期間を限定するのに使えます。

### 出典

- [OpenID Connect Core 1.0 Section 3.1.3.7](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation) — nonce の一致と iat の使い道
- [OpenID Connect Core 1.0 Section 15.5.2](https://openid.net/specs/openid-connect-core-1_0.html#NonceNotes) — nonce の実装例

### 問題

Q: nonce の検証で確かめるのはどれか？
- [x] 送った値が ID トークンに同じ値で返っている
- [ ] 値が毎回 6 桁の数字である
- [ ] 値が client_secret のハッシュである
- [ ] 値が認可サーバーの公開鍵で暗号化されている
A: クライアントは、認可リクエストで送った nonce が ID トークンにそのまま返ることを確かめます。これで、別のセッション向けのトークンの流し込みに気づけます。

## id-token-4

status: draft

利用者の識別には、**iss と sub の組**だけを使います。email、電話番号、preferred_username、name は、一意の識別子に使ってはなりません (MUST NOT)。変わりうるからです。

### スレッド

- iss + sub が、Core が安定した識別子として示す唯一の組です。
- Core は、発行者が email の値を別の利用者に再利用してもよい (MAY) と述べています。同じ値が別人を指すこともあれば、本人の値が変わることもあります。
- アカウントの統合 (リンク) は 6 章で扱います。

### 出典

- [OpenID Connect Core 1.0 Section 5.7](https://openid.net/specs/openid-connect-core-1_0.html#ClaimStability) — iss + sub だけが安定

### 問題

Q: 利用者アカウントを一意に識別するキーとして正しいのは？
- [x] iss と sub の組
- [ ] email
- [ ] preferred_username
- [ ] name
A: email などは利用者が変更でき、再利用されることもあります。Core は、これらを一意の識別子に使ってはならない (MUST NOT) としています。

## id-token-5

status: draft

ID トークンの exp は、ログインセッションの長さとは**無関係**です。トークンの有効期限が切れても、利用者のログインが終わったとは限りません。認証の新しさは auth_time で確かめます。

### スレッド

- auth_time は、max_age を使ったときは必須です。acr (認証の強さ) と amr (認証の方法) は任意です。
- 認証の新しさや強さが必要なら、リクエストで要求して、返った値を確認します (SHOULD)。

### 出典

- [OpenID Connect Core 1.0 Section 2](https://openid.net/specs/openid-connect-core-1_0.html#IDToken) — exp、auth_time、acr、amr
- [OpenID Connect Core 1.0 Section 3.1.3.7](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation) — acr と auth_time の確認

### 問題

Q: 利用者が最近認証したかを確かめるのに使うクレームは？
- [x] auth_time
- [ ] exp
- [ ] iat
- [ ] sub
A: auth_time は利用者が認証した時刻です。exp はトークンの有効期限で、セッションの長さとは別物です。
