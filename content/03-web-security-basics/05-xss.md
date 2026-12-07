---
id: xss
title: 5. XSS と、トークンが盗まれる経路・CSP
---

## まとめ

Q: XSS がなぜ認証にとって致命的で、どう防ぐかを説明すると？
- XSS は、サイト上で攻撃者のスクリプトが動くことで、利用者として何でもできる
- 主な防御は、出力する文脈に合わせたエンコードと、危険な API を避けること
- HttpOnly は Cookie の窃取を防ぐが、ページ内からの操作は防げない
- XSS があると CSRF 対策も破られる
- CSP は多層防御で、nonce を使った strict CSP が勧められる

## xss-1

status: draft

**XSS** (クロスサイトスクリプティング) は、信頼できないデータがページに入り、攻撃者のスクリプトがそのサイトのオリジンで動いてしまうこと。主な防御は、**出力先の文脈に合わせたエンコード**。

### スレッド

- OWASP は、信頼できないデータを加えるすべての場所に防御が必要で、99 か所を守っても 1 か所の漏れで脆弱になるとしている。
- HTML 本文は HTML エンティティ、属性は必ず引用符で囲んで属性エンコード、URL はパーセントエンコード。JavaScript や CSS に信頼できないデータを入れるのは避ける。
- 多くのフレームワークは、出力を既定でエスケープする。これを使う。

### 出典

- [OWASP XSS Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html) — 文脈ごとのエンコード

### 問題

Q: XSS の防御として基本になるのは？
- [x] 出力先の文脈に合わせてエンコードする
- [ ] 入力時に特定の文字を一度だけ削除する
- [ ] Cookie に Secure を付ける
- [ ] HTTPS に切り替える
A: 脆弱性は、信頼できないデータをどの文脈に出力するかで決まる。HTTPS や Secure は、スクリプトの注入を防がない。

## xss-2

status: draft

フレームワークの**エスケープを避ける API**と、DOM の危険な書き込み先 (sink) が、XSS の典型的な入口。`innerHTML` ではなく、`textContent` や `value` を使う。

### スレッド

- 例: React の `dangerouslySetInnerHTML`、Angular の `bypassSecurityTrustAs*`、Lit の `unsafeHTML`。名前の通り、検証済みのデータにだけ使う。
- HTML を受け付ける必要があるときは、保守されたサニタイザー (例: DOMPurify) を使い、サニタイズ後に加工しない。
- WAF は、文脈に応じたエンコードの代わりにならない。
- イベントハンドラ属性 (`onclick` など) は危険な文脈。`addEventListener()` を使う。

### 出典

- [OWASP XSS Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html) — エスケープ回避 API・DOM sink・サニタイザー

### 問題

Q: 利用者の入力をページに表示するとき、安全な書き方は？
- [x] textContent に代入する
- [ ] innerHTML に代入する
- [ ] 入力をそのまま script 要素に入れる
- [ ] dangerouslySetInnerHTML に渡す
A: textContent は文字列として扱うので、HTML として解釈されない。他の 3 つは入力を HTML やコードとして解釈しうる。

## xss-3

status: draft

XSS でトークンが盗まれる経路は、`document.cookie` や localStorage を読むこと。**HttpOnly** の Cookie は JavaScript から読めないので窃取は防げるが、攻撃者のスクリプトは、ページ内から本人として API を呼べる。

### スレッド

- localStorage はオリジンごとのストレージで、同じオリジンのスクリプトなら読める。XSS のスクリプトは同じオリジンで動くので、読める。
- OWASP は、XSS はすべての CSRF 対策を破りうると警告している。スクリプトがページ内で CSRF トークンを取得して使えるため。
- だから、XSS の防御が先、CSRF 対策や HttpOnly は、その上の層。

### 出典

- [MDN: Cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies) — HttpOnly は JavaScript から読めない
- [MDN: Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) — localStorage はオリジン単位
- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — XSS はすべての CSRF 対策を破りうる

### 問題

Q: HttpOnly の Cookie を使っていても、XSS で起きうるのは？
- [x] ページ内から本人の権限で API を呼ばれる
- [ ] Cookie の値を document.cookie で読まれる
- [ ] Cookie の Secure 属性が外れる
- [ ] 通信が平文になる
A: HttpOnly は Cookie の読み取りを防ぐが、スクリプトは同じオリジンで本人として動けるので、API を呼べる。

## xss-4

status: draft

**CSP** (Content Security Policy) は、読み込める・実行できるスクリプトを制限する。strict CSP は、**nonce** か**ハッシュ**を使う。nonce は、HTTP 応答ごとに生成する、使い捨てのランダム値。

### スレッド

- `strict-dynamic` を付けると、nonce かハッシュで信頼されたスクリプトが読み込むスクリプトも信頼される。
- nonce は応答ごとに新しく作り、推測できないこと。全 script タグに自動で nonce を付けるミドルウェアは、注入されたスクリプトにも付けてしまうので危険。
- ハッシュは、空白 1 文字の変更でも合わなくなる。
- 推奨例は、`base-uri 'none'` と `object-src 'none'` も指定すること。

### 出典

- [OWASP Content Security Policy Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html) — strict CSP・nonce・ハッシュ・strict-dynamic・base-uri・object-src

### 問題

Q: CSP の nonce について正しいのは？
- [x] 応答ごとに生成する、推測できない使い捨ての値
- [ ] サイトで固定の値にして、全ページで使う
- [ ] スクリプトの内容のハッシュ値
- [ ] ユーザー ID から計算する値
A: nonce は応答ごとの使い捨てのランダム値。固定や推測可能だと、攻撃者が注入したスクリプトに同じ値を付けられる。

## xss-5

status: draft

**CSP は XSS の唯一の防御にしない**。OWASP は、CSP を多層防御と位置づけ、安全な開発の実践が主な防御としている。導入時は `Content-Security-Policy-Report-Only` で、ブロックせずに違反の報告だけを集められる。

### スレッド

- Report-Only は、ブロックする CSP と並行して使うこともできる。導入前の確認に使われる。
- `frame-ancestors` は、このページを埋め込めるサイトを制御する。`X-Frame-Options` の後継で、`<meta>` では無視され、`default-src` にもフォールバックしない。
- Trusted Types は、危険な DOM の書き込みを制限できるが、入力をサニタイズはしない。

### 出典

- [OWASP Content Security Policy Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html) — 多層防御・Report-Only・frame-ancestors
- [OWASP XSS Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html) — CSP は多層防御、Trusted Types

### 問題

Q: CSP を新しく導入するとき、ブロックせずに影響を確かめる方法は？
- [x] Content-Security-Policy-Report-Only を使う
- [ ] frame-ancestors を * にする
- [ ] nonce を固定値にする
- [ ] script-src を指定しない
A: Report-Only は違反を報告するだけで、ブロックしない。段階的な導入に使う。
