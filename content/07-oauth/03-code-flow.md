---
id: code-flow
title: "3. 認可コードフローと PKCE"
---

## まとめ

Q: 認可コードフローと、state・PKCE・iss の役割を説明すると？
- トークンはブラウザ経由ではなく、コードをバックチャネルで交換して受け取る
- PKCE は、盗まれたコードをそのままでは使えなくする
- state は CSRF を、iss は複数の認可サーバー間の取り違え (mix-up) を防ぐ

## code-flow-1

status: draft

認可コードフローは、**ブラウザ経由で渡すのは使い捨てのコードだけ**にし、トークンはクライアントが認可サーバーへ直接出向いて受け取る設計です。URL や履歴にトークンを残さないためです。

### スレッド

- 流れは、認可リクエスト、利用者の認証と承認、リダイレクトでコードを返す、クライアントがトークンエンドポイントでコードを交換する、の順です。
- コードは短命で、OAuth 2.1 ドラフトは最大 10 分を推奨しています。使えるのは 1 回です。
- RFC 6749 は、コードが 2 回使われたら拒否しなければならず (MUST)、そのコードで発行済みのトークンは取り消すべき (SHOULD) としています。

### 出典

- [draft-ietf-oauth-v2-1-17 Section 4.1.2](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-17#section-4.1.2) — コードの短命化と束縛 (ドラフト)
- [RFC 6749 Section 4.1.2](https://www.rfc-editor.org/rfc/rfc6749#section-4.1.2) — コードの再利用への対処

### 問題

Q: 認可コードフローで、認可コードの扱いとして正しいのはどれか？
- [x] 短命で、使えるのは 1 回だけにする
- [ ] 長寿命にして、繰り返し再利用できるようにする
- [ ] クライアントシークレットとして保管する
- [ ] リソースサーバーへ送ってデータを取得する
A: コードはトークンと引き換えるための短命の引換券で、再利用されたら拒否します。リソースにアクセスするのはアクセストークンです。

## code-flow-2

status: draft

**PKCE** (ピクシー) は、盗まれた認可コードを使えなくする仕組みです。クライアントが毎回乱数 (code_verifier) を作り、そのハッシュ (code_challenge) を認可リクエストに付け、交換時に元の値を示します。

### スレッド

- 動機は、悪意あるアプリが同じカスタム URI スキームを登録して、コードを横取りする問題でした。コードだけ盗んでも、verifier を知らなければ交換できません。
- code_verifier は 43〜128 文字です。OAuth 2.1 ドラフトは、32 バイトの乱数を base64url にした 43 文字を推奨しています。
- RFC 7636 は、少なくとも 256 ビットのエントロピーを求めています。

### 出典

- [RFC 7636 Section 1](https://www.rfc-editor.org/rfc/rfc7636#section-1) — 横取りされたコードへの対策という動機
- [draft-ietf-oauth-v2-1-17 Section 4.1.1](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-17#section-4.1.1) — verifier の長さと推奨形式 (ドラフト)

### 問題

Q: PKCE で、認可コードが盗まれても悪用されにくいのはなぜか？
- [x] 交換時に、最初に作った乱数 (verifier) の提示が要るから
- [ ] コードが盗まれると自動で失効するから
- [ ] コードが暗号化されて送られるから
- [ ] 交換時に利用者がパスワードを再入力するから
A: 認可リクエストにはハッシュ (challenge) しか載らず、交換には元の verifier が要ります。コードだけを盗んだ攻撃者は verifier を知りません。

## code-flow-3

status: draft

PKCE の方式は **S256** (SHA-256) だけを使います。plain は verifier をそのまま送るため、リクエストを盗み見られると意味を失います。OAuth 2.1 ドラフトでは plain は削除されています。

### スレッド

- RFC 7636 では S256 の対応が必須で、plain は S256 を使えないクライアント向けの例外です。method を省略すると plain 扱いになります。
- RFC 9700 は、S256 だけが verifier を露出しない方式だと述べ、認可サーバーに PKCE 非対応への格下げを防ぐことも求めています。

### 出典

- [RFC 7636 Section 4.2](https://www.rfc-editor.org/rfc/rfc7636#section-4.2) — S256 は必須実装、plain は例外
- [RFC 9700 Section 2.1.1](https://www.rfc-editor.org/rfc/rfc9700#section-2.1.1) — S256 だけが verifier を露出しない
- [draft-ietf-oauth-v2-1-17 Section 4.1.1](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-17#section-4.1.1) — plain の削除 (ドラフト)

### 問題

Q: PKCE で plain 方式を避けるのはなぜか？
- [x] verifier が認可リクエストにそのまま載り、保護にならないから
- [ ] plain は暗号化が重く、遅いから
- [ ] plain は public client で使えないから
- [ ] S256 は verifier を送らなくてよいから
A: plain では challenge と verifier が同じ値です。認可リクエストを盗み見られると、攻撃者は verifier も手に入れます。S256 でも交換時に verifier は送ります。

## code-flow-4

status: draft

PKCE は、public client では**必須** (MUST)、confidential client でも推奨 (RECOMMENDED) です。OAuth 2.1 ドラフトはさらに、クライアントが認可リクエストに付けることを必須にし、認可サーバー側で強制する形が最も強いとしています。

### スレッド

- RFC 9700 は、認可サーバーに PKCE の対応を求めています (MUST)。クライアントの側では、public が MUST、confidential は RECOMMENDED です。
- ドラフトは、confidential client が OIDC の nonce を正しく扱うとき、認可サーバーがそれを十分に確信できるなら例外を認めています。

### 出典

- [RFC 9700 Section 2.1.1](https://www.rfc-editor.org/rfc/rfc9700#section-2.1.1) — public は MUST、confidential は RECOMMENDED
- [draft-ietf-oauth-v2-1-17 Section 7.5.1](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-17#section-7.5.1) — 必須の例外条件 (ドラフト)

### 問題

Q: RFC 9700 での PKCE の扱いとして正しいのはどれか？
- [x] public client は必須、confidential client は推奨
- [ ] confidential client だけ必須
- [ ] どのクライアントでも任意
- [ ] ネイティブアプリでだけ必須
A: public client の PKCE は MUST、confidential client は RECOMMENDED です。認可サーバーは PKCE に対応しなければなりません。

## code-flow-5

status: draft

**state** は、認可リクエストとコールバックを結び付ける値で、他人のコードを自分のセッションに流し込まれる CSRF を防ぎます。ただし CSRF の防止手段は state だけではありません。

### スレッド

- OAuth 2.1 ドラフトは、クライアントが CSRF を防がなければならない (MUST) とし、PKCE か OIDC の nonce で防いでもよい、そうでなければ state を使う、としています。
- 複数の認可サーバーを扱うクライアントは、mix-up (取り違え) の防御も必要です (MUST)。認可レスポンスの iss パラメーターで、どの認可サーバーから来たかを確かめます。
- 攻撃の詳細はトピック 09 で扱います。

### 出典

- [draft-ietf-oauth-v2-1-17 Section 2.3.3](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-17#section-2.3.3) — CSRF 対策の選択肢 (ドラフト)
- [RFC 9700 Section 2.1](https://www.rfc-editor.org/rfc/rfc9700#section-2.1) — mix-up 対策が必須であること

### 問題

Q: OAuth 2.1 ドラフトでの CSRF 対策の説明として正しいのはどれか？
- [x] PKCE や OIDC の nonce で防げるなら、state は必須ではない
- [ ] CSRF 対策は state だけが認められている
- [ ] CSRF 対策は推奨にとどまり、省略してよい
- [ ] CSRF 対策は認可サーバーだけの責務である
A: クライアントは CSRF を防がなければなりません (MUST)。手段は PKCE か nonce で足りるなら、それでも構いません。そうでなければ state を使います。
