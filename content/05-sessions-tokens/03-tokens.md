---
id: tokens
title: 3. JWT を自前のセッションに使う
---

## まとめ

Q: JWT をセッションに使うとき、何に注意する？
- JWT は署名で改ざんを防ぐだけで、中身は暗号化されない
- 検証は署名だけでなく、アルゴリズム、exp、iss、aud、type まで行う
- サーバーに状態を持たない設計は即時失効と相性が悪く、失効の仕組みを足すと実質ステートフルになる

## tokens-1

status: draft

JWT は自己完結型トークンで、署名付きでも暗号化されているとは限らない。署名された JWT の中身は誰でも読めるため、秘密情報を入れてはならない。

### スレッド

- ASVS V9 は、自己完結型トークンと、サーバーに状態を持つ参照トークンを区別する
- 参照トークンは中身を持たず、サーバーが照会して意味を解決する。セッション ID はその一種
- 機密を守りたいなら JWE などの暗号化が別途必要 (OWASP JWT Cheat Sheet)

### 出典

- [OWASP ASVS 5.0 V9](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x18-V9-Self-contained-Tokens.md) — 自己完結型と参照トークンの定義
- [OWASP JWT Cheat Sheet: Signed JWTs Are Not Confidential](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html#signed-jwts-are-not-confidential) — 署名は機密性を与えない

### 問題

Q: 署名だけが付いた JWT について正しいものは？
- [x] 改ざんは検知できるが、中身は読める
- [ ] 中身も暗号化されている
- [ ] 秘密情報を入れても安全
- [ ] 署名があれば失効も自動で行われる
A: 署名が保証するのは完全性だけ。機密性は別の仕組みが必要。

## tokens-2

status: draft

JWT の検証は署名の確認だけでは足りない。ASVS 9.1 は署名の検証、許可するアルゴリズムの限定 (「none」を拒否)、鍵の取得元の信頼を求める。9.2 は exp と nbf、トークンの種類、aud の確認を求める。

### スレッド

- RFC 7519 では exp の時刻以降は受理してはならない (MUST NOT)。nbf には数分程度の許容を持たせてよい
- 9.2.4: 1 つの鍵を複数のオーディエンスで使うなら、オーディエンスごとの制限を設ける
- jku、x5u、jwk ヘッダーは許可リストで確認する (9.1.3)

### 出典

- [OWASP ASVS 5.0 V9.1](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x18-V9-Self-contained-Tokens.md) — 9.1.1 から 9.1.3
- [OWASP ASVS 5.0 V9.2](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x18-V9-Self-contained-Tokens.md) — 9.2.1 から 9.2.4
- [RFC 7519 4.1.4 exp](https://www.rfc-editor.org/rfc/rfc7519) — exp の扱い

### 問題

Q: ASVS 9.1.2 が求めるアルゴリズムの扱いは？
- [x] 許可リストで限定し、「none」を受け付けない
- [ ] ヘッダーの alg をそのまま信頼する
- [ ] 署名の検証を省略してよい
- [ ] 強いアルゴリズムなら無制限に許す
A: 攻撃者が選べるヘッダーの alg を信頼してはならない。

## tokens-3

status: draft

JWT 実装の定番の落とし穴は、alg を攻撃者に選ばせること。「none」で署名を省略させる、RS256 の公開鍵を HS256 の秘密鍵として使わせる (鍵の取り違え) などがある。RFC 8725 はこれらへの対策を挙げる。

### スレッド

- 対策は、ライブラリに期待するアルゴリズムを渡し、鍵とアルゴリズムの対応を固定すること (RFC 8725 の 3.1)
- 同じ発行元が別用途で出した JWT の取り違え (cross-JWT confusion) は、aud や typ で防ぐ (2.8、3.9、3.11)
- kid や jku は、インジェクションや SSRF の入口になる (3.10)

### 出典

- [RFC 8725 2.1 Weak Signatures and Insufficient Signature Validation](https://www.rfc-editor.org/rfc/rfc8725.html) — none と鍵の取り違え
- [RFC 8725 3.1 Perform Algorithm Verification](https://www.rfc-editor.org/rfc/rfc8725.html) — アルゴリズムの検証
- [OWASP JWT Cheat Sheet: Key Type Confusion](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html#key-type-confusion) — 鍵種別の取り違え

### 問題

Q: RS256 の公開鍵を HS256 の鍵として使わせる攻撃への基本的な対策は？
- [x] 鍵ごとに期待するアルゴリズムを固定する
- [ ] ヘッダーの alg に従って検証する
- [ ] 公開鍵を秘密にする
- [ ] 署名の検証を二重に行う
A: 公開鍵は公開されている前提。検証側がアルゴリズムを決める。

## tokens-4

status: draft

JWT を「ステートレスなセッション」として使うのは推奨されない。OWASP JWT Cheat Sheet は、サーバーが状態を持たない利点が、即時失効できない欠点と引き換えだとする。失効のために拒否リストを持てば、ステートフルになる。

### スレッド

- ASVS 7.4.1: 自己完結型トークンの場合、拒否リスト、ユーザーごとの not-before 時刻、ユーザーごとの鍵ローテーションのいずれかで無効化する
- 拒否リストのキーは、トークンやそのハッシュではなく jti と iss の組にする (署名のバリエーションで回避されるため)
- 短い有効期限で緩和できるが、即時失効はできない

### 出典

- [OWASP JWT Cheat Sheet: Not Using JWTs](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html#not-using-jwts) — セッションに使うことへの注意
- [OWASP JWT Cheat Sheet: JWT Denylist](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html#jwt-denylist) — 拒否リストの作り方
- [OWASP ASVS 5.0 V7.4](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x16-V7-Session-Management.md) — 7.4.1

### 問題

Q: ASVS 7.4.1 が自己完結型トークンの無効化に認めている方法は？
- [x] 拒否リスト、ユーザーごとの not-before、鍵ローテーション
- [ ] クライアントでトークンを削除するだけ
- [ ] 有効期限を長くする
- [ ] 何もしない
A: 自己完結型トークンは、サーバー側に何らかの状態を持たないと失効できない。
