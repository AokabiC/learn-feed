---
id: csrf
title: 4. CSRF とその対策
---

## まとめ

Q: CSRF がなぜ起き、どの対策をどう組み合わせるかを説明すると？
- ブラウザは別サイトからのリクエストにも Cookie を自動で付けるので、本人の権限で操作を送られる
- 対策の中心は推測できない CSRF トークン (同期トークンか署名付き二重送信 Cookie)
- SameSite・Origin 検証・Fetch Metadata は多層防御で、単独の代わりにならない
- 状態変更に GET を使わず、ログインフォームも対象にする
- XSS があるとこれらの対策は破られる

## csrf-1

status: draft

**CSRF** (クロスサイトリクエストフォージェリ) は、ログイン済みの利用者のブラウザに、別サイトから本人の権限で操作を送らせる攻撃。Cookie が自動で付くことと、別オリジンへの書き込み (フォーム送信) が許されることが原因。

### スレッド

- 攻撃者は応答を読めない。狙うのは、パスワード変更・送金など、状態を変える操作。
- OWASP は、CSRF トークンがなければ攻撃者は有効なリクエストを作れないとして、トークンを対策の中心に据えている。
- 認証を Cookie に頼る API は影響を受ける。`Authorization` ヘッダーでトークンを付ける API は、ブラウザが自動で付けないので、この種の CSRF の影響は受けにくい。

### 出典

- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — CSRF トークンの考え方
- [MDN: Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) — 別オリジンへの書き込みは許される

### 問題

Q: CSRF が成立する条件に当たるのは？
- [x] ブラウザが Cookie を自動で付ける
- [ ] 攻撃者が応答本文を読める
- [ ] サーバーが HTTP を使っている
- [ ] パスワードが推測しやすい
A: 別サイトのフォームからのリクエストにも Cookie が付くことが原因。攻撃者は応答を読めなくてもよい。

## csrf-2

status: draft

**同期トークンパターン**は、サーバーが推測できないトークンをセッションに結び付けて発行し、リクエストにトークンが付いていなければ拒否する。ステートフルな実装に勧められる方式。

### スレッド

- トークンはセッションごとの秘密で、サーバー側に保存して照合する。攻撃者はこれを知らないので、有効なリクエストを作れない。
- 乱数の質が重要。推測できるトークンでは意味がない (前の章の乱数)。
- トークンは、フォームの hidden フィールドや、API のカスタムヘッダーで送る。

### 出典

- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — 同期トークンパターン

### 問題

Q: 同期トークンパターンで、トークンが CSRF を防げるのはなぜか？
- [x] 攻撃者はトークンを知らず、有効なリクエストを作れない
- [ ] トークンがあるとブラウザが Cookie を送らなくなる
- [ ] トークンで通信が暗号化される
- [ ] トークンが毎回サイトを別オリジンにする
A: トークンは推測できない秘密で、別サイトの攻撃者は取得できない。サーバーが照合して、ないものを拒否する。

## csrf-3

status: draft

セッションを持たない実装には、**署名付き二重送信 Cookie** が勧められる。トークンをセッションの値と結び付け、HMAC-SHA-256 で署名し、検証時に再計算して**定数時間で比較**する。

### スレッド

- 署名なしで、Cookie とリクエストの値を比べるだけの素朴な二重送信は、Cookie を注入されると破られるので避ける。
- トークンは、セッション固有の値に明示的に結び付ける。
- ここで、第 1 章の HMAC、定数時間比較、第 4 章の乱数がつながる。

### 出典

- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — 署名付き二重送信 Cookie、HMAC、定数時間比較

### 問題

Q: 署名付き二重送信 Cookie で署名を付ける理由は？
- [x] Cookie を注入されても、有効なトークンを作れなくするため
- [ ] トークンを暗号化して長くするため
- [ ] ブラウザの SameSite を有効にするため
- [ ] HttpOnly の代わりにするため
A: 素朴な二重送信は、Cookie を注入できる攻撃者に破られる。サーバーの秘密で HMAC を付ければ、攻撃者は有効な値を作れない。

## csrf-4

status: draft

**SameSite Cookie・Origin 検証・Fetch Metadata** は多層防御。OWASP は、SameSite は適切な CSRF 対策の代わりにならないとしている。Fetch Metadata の `Sec-Fetch-Site` は、CSRF 防御の主要な手がかり。

### スレッド

- `Sec-Fetch-Site` が cross-site の状態変更リクエストを拒否できる。非対応のブラウザには、`Origin` の検証で代替する。
- `Origin` は完全なオリジンで比べる。ヘッダーがない、`null` であることは、同一オリジンの証拠にならない。
- カスタムヘッダー (例: `X-CSRF-Token`) は、別オリジンからだと preflight が必要になるので、CORS が厳格であることが前提で効く。

### 出典

- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — SameSite・Fetch Metadata・Origin 検証

### 問題

Q: SameSite=Lax だけを CSRF 対策にしたとき、残る問題は？
- [x] 状態を変える GET は、別サイトのリンク遷移で実行される
- [ ] Cookie が JavaScript から読まれる
- [ ] 通信が盗聴される
- [ ] パスワードが総当たりされる
A: Lax は別サイトからの GET の遷移に Cookie を付ける。状態変更に GET を使うと防げない。SameSite は多層防御の 1 つ。

## csrf-5

status: draft

**状態を変える操作に GET を使わない**。GET は SameSite=Lax でも防げず、URL に載るので、トークンがログ・履歴・Referer から漏れうる。ログインフォームも CSRF の対象。

### スレッド

- ログイン CSRF は、攻撃者のアカウントで被害者をログインさせる攻撃。被害者が入力した情報が、攻撃者のアカウントに残る。
- 対策は、ログインフォームにもトークンを付けることと、認証後にセッションを作り直すこと (セッション固定の防止にもなる)。
- 重要な操作では、ユーザーの再認証などの確認を追加する。

### 出典

- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — GET を使わない、ログイン CSRF

### 問題

Q: ログインフォームに CSRF 対策が必要なのはなぜか？
- [x] 攻撃者のアカウントで被害者をログインさせられるから
- [ ] ログイン前は Cookie が存在しないから
- [ ] ログイン時に XSS が起きるから
- [ ] パスワードが平文で送られるから
A: 未認証でも CSRF は起きる。被害者が攻撃者のアカウントでログインさせられると、入力した情報が攻撃者のアカウントに残る。
