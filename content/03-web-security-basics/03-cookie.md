---
id: cookie
title: 3. Cookie の属性
---

## まとめ

Q: セッション Cookie に付ける属性と、それぞれが防ぐもの・防がないものを説明すると？
- Secure は暗号化された経路でだけ送らせるが、ネットワーク上の攻撃者による上書きは防げない
- HttpOnly は JavaScript から読めなくし、XSS による Cookie の窃取を減らす
- SameSite は別サイトからのリクエストに Cookie を付けるかを制御する
- Domain を付けないと host-only になり、`__Host-` 接頭辞で範囲を強制できる
- Cookie は port や path で隔離されない

## cookie-1

status: draft

サーバーは `Set-Cookie` で Cookie を渡し、ブラウザは以後のリクエストの `Cookie` ヘッダーで返す。`Cookie` ヘッダーには名前と値しか入らず、サーバーは有効期限や Secure などの属性を見られない。

### スレッド

- 認証後のセッション ID を持たせる定番の置き場所だが、ブラウザが対象サイトへのリクエストに**自動で付ける**ので、CSRF の原因にもなる。
- `Domain` を付けないと、Cookie は設定したホストだけに返される (host-only)。`Domain` を付けると、そのドメインとサブドメインに広がる。つまり `Domain` を付けるほうが範囲は広い。
- サーバーが `Domain` に指定できるのは、自分のドメインか親ドメインまで。
- 仕様は RFC 6265 が現行で、後継の RFC 6265bis は draft。

### 出典

- [RFC 6265 Section 4.1](https://www.rfc-editor.org/rfc/rfc6265#section-4.1) — Set-Cookie と Cookie の役割
- [RFC 6265 Section 4.1.2.3](https://www.rfc-editor.org/rfc/rfc6265#section-4.1.2.3) — Domain 属性と host-only
- [MDN: Cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies) — Domain は付けるほうが緩い

### 問題

Q: `Domain` 属性を付けない Cookie の送られ先は？
- [x] 設定したホストだけ (サブドメインには送られない)
- [ ] そのドメインのすべてのサブドメイン
- [ ] 同じ site のすべてのホスト
- [ ] 設定した path 以外のすべて
A: Domain を省略すると host-only になり、設定したホストだけに返される。Domain を付けるとサブドメインにも広がる。

## cookie-2

status: draft

**HttpOnly** は、JavaScript (`document.cookie`) から Cookie を読めなくする。**Secure** は、暗号化された HTTPS の経路でだけ送らせる。両方を付けるのがセッション Cookie の基本。

### スレッド

- HttpOnly は XSS の影響を和らげる。ただし XSS でも、ページ内からそのユーザーとして API を呼ぶことはできる。トークンの盗難は防げても、悪用は防げない。
- Secure は機密性だけを守る。ネットワーク上の攻撃者は、安全でない経路から Secure な Cookie を上書きできる (RFC 6265 Section 8.6)。
- 2 つの属性は独立している。
- 経路の保護は、HTTPS と HSTS (この章の末尾) が担う。

### 出典

- [RFC 6265 Section 4.1.2.6](https://www.rfc-editor.org/rfc/rfc6265#section-4.1.2.6) — HttpOnly と Secure は独立
- [RFC 6265 Section 8.6](https://www.rfc-editor.org/rfc/rfc6265#section-8.6) — Secure は完全性を保証しない
- [MDN: Cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies) — HttpOnly は XSS の緩和

### 問題

Q: HttpOnly を付けた Cookie について正しいのは？
- [x] JavaScript からは読めないが、リクエストには付く
- [ ] ブラウザがリクエストに付けなくなる
- [ ] HTTP のときだけ送られる
- [ ] XSS が起きても悪用を完全に防げる
A: HttpOnly は document.cookie から読めなくするだけで、リクエストへの付与は変わらない。XSS では、ページ内から本人として API を呼ばれる点は防げない。

## cookie-3

status: draft

**SameSite** は、別サイトから来たリクエストに Cookie を付けるかを決める。`Strict` は同一サイトからのリクエストだけ、`Lax` はそれに加えて別サイトからのトップレベルのナビゲーション (リンクの遷移)、`None` は常に送る (`Secure` が必要)。

### スレッド

- 属性を省略したときの扱いは、ブラウザによって異なる。MDN は「一部のブラウザは Lax として扱う」と書いている。仕様 (draft) では「Default」という別の扱いで、記述の一部は Lax 相当の動作を含む。省略に頼らず明示するのが安全。
- Lax は、別サイトからの GET の遷移には Cookie を付ける。状態を変える GET は防げない。
- OWASP は、SameSite は多層防御であり、適切な CSRF 対策の代わりにはならないとしている。
- SameSite の判定は origin ではなく site。兄弟サブドメインからのリクエストは same site。

### 出典

- [MDN: Cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies) — Strict・Lax・None と省略時のブラウザ差
- [draft-ietf-httpbis-rfc6265bis](https://httpwg.org/http-extensions/draft-ietf-httpbis-rfc6265bis.html) — (draft) SameSite の値と、省略時は Default 扱い
- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — SameSite は多層防御

### 問題

Q: SameSite=Lax の Cookie が付くのは？
- [x] 別サイトのリンクからのトップレベルの遷移
- [ ] 別サイトのフォームからの POST
- [ ] 別サイトの画像の読み込み
- [ ] 別サイトの fetch
A: Lax は、別サイトからのトップレベルのナビゲーション (リンク遷移) に付く。別サイトからの POST・画像・fetch には付かない。

## cookie-4

status: draft

Cookie 名の接頭辞で、属性の条件を強制できる。`__Secure-` は Secure 付きで設定されたことを、`__Host-` は **Secure・`Path=/`・Domain なし**であることを要求する。`__Host-` の Cookie は、設定したホストだけに送られる。

### スレッド

- ブラウザは、条件を満たさない接頭辞付き Cookie を拒否する (対応する場合)。これは多層防御の仕組み。
- 接頭辞はブラウザが取り除かない。サーバーは接頭辞を含む完全な名前で Cookie を確かめる。
- 兄弟サブドメインからセッション Cookie を上書きされる攻撃 (Cookie tossing) に効くのは `__Host-`。Domain 付きにできないため。
- 接頭辞の定義は RFC 6265bis (draft)。

### 出典

- [draft-ietf-httpbis-rfc6265bis](https://httpwg.org/http-extensions/draft-ietf-httpbis-rfc6265bis.html) — (draft) __Secure- と __Host- の条件
- [MDN: Cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies) — 接頭辞の強制とサーバー側の確認

### 問題

Q: `__Host-` 接頭辞の Cookie に必要な条件は？
- [x] Secure・Path=/ で、Domain を付けない
- [ ] HttpOnly と SameSite=Strict を付ける
- [ ] Domain を親ドメインにする
- [ ] Path を任意にして、Secure は不要
A: __Host- は Secure・Path=/・Domain なしを要求し、設定したホストだけに送られる。HttpOnly や SameSite は条件に含まれない。

## cookie-5

status: draft

Cookie は **port で隔離されない**。同じホストの別 port のサービスが、同じ Cookie を読み書きできる。`Path` も安全のための仕組みではなく、スクリプトからは別の path の Cookie が見える場合がある。

### スレッド

- RFC 6265 は、相互に信頼しないサービスを port 違いで同居させ、Cookie で機密を扱ってはいけないと注意している。
- MDN も、`Path` は安全対策として意図されていないと書いている。
- Cookie の範囲は、同一オリジンポリシーとは別の定義。「別オリジンだから Cookie も別」とは限らない。
- 信頼できないページと同じホストに、認証の Cookie を置かない。

### 出典

- [RFC 6265 Section 8.5](https://www.rfc-editor.org/rfc/rfc6265#section-8.5) — port と path で隔離されない
- [MDN: Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) — Cookie は別の origin の定義

### 問題

Q: 同じホストの別 port で動くサービスは、Cookie をどう扱えるか？
- [x] 同じ Cookie を読み書きできる
- [ ] port が違うので一切見えない
- [ ] 読めるが、書き換えはできない
- [ ] Secure 属性があれば見えない
A: Cookie は port では隔離されない。別オリジンでも、同じホストなら Cookie は共有される。
