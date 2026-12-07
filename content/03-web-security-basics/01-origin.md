---
id: origin
title: 1. Origin・Site・同一オリジンポリシー
---

## まとめ

Q: Origin と Site の違い、同一オリジンポリシーが何を許し何を防ぐかを説明すると？
- Origin は scheme・host・port の組で、3 つすべてが一致して同一オリジンになる
- Site は scheme と host (登録可能ドメイン) で見る粗い単位で、Origin より広い
- ブラウザは別オリジンへの書き込みと埋め込みは許し、読み取りは原則禁じる
- Cookie は別の定義で扱われ、Origin の境界とは一致しない

## origin-1

status: draft

**Origin** は、URL の scheme (`https`)・host・port の組。3 つがすべて一致するときだけ同一オリジン (same origin) になる。`https://a.example` と `http://a.example` は scheme が違うので別オリジン。

### スレッド

- RFC 6454 は、同じ scheme・host・port を持つ URI を同じ保護ドメインとして扱う (Section 3.2)。
- port が URL にないときは、その scheme の既定ポートで比較する (Section 4)。
- Origin は、Web のセキュリティ判断の基本単位。同一オリジンポリシー (same-origin policy) も、WebAuthn の rpId の検証もこれを基にする。

### 出典

- [RFC 6454 Section 3.2](https://www.rfc-editor.org/rfc/rfc6454#section-3.2) — 同じ scheme・host・port が同じオリジン
- [RFC 6454 Section 4](https://www.rfc-editor.org/rfc/rfc6454#section-4) — port 省略時は既定ポート
- [WHATWG HTML: Origin](https://html.spec.whatwg.org/multipage/browsers.html#origin) — 同一オリジンの定義

### 問題

Q: `https://app.example.com` と同一オリジンなのは？
- [x] https://app.example.com/login
- [ ] http://app.example.com
- [ ] https://api.example.com
- [ ] https://app.example.com:8443
A: パスが違っても、scheme・host・port が同じなら同一オリジン。scheme が違う、host が違う、port が違う場合はすべて別オリジン。

## origin-2

status: draft

**Site** は Origin より粗い単位。WHATWG HTML では、same site は scheme と host で判断する。port は無視される。Cookie の SameSite など「サイト」を基準にする仕組みで使う。

### スレッド

- 同一オリジンは scheme・host・port、same site は scheme・host (port は無視)。つまり `https://a.example:8443` と `https://a.example` は別オリジンだが same site。
- 「schemelessly same site」は scheme も無視し、登録可能ドメイン (registrable domain) が同じかで比べる。
- WHATWG は、可能なら same site より同一オリジンの判定を使うよう勧めている。サイトの境界は粗く、攻撃者の管理下にある兄弟サブドメインも含みうるため。

### 出典

- [WHATWG HTML: Origin](https://html.spec.whatwg.org/multipage/browsers.html#origin) — site・same site・schemelessly same site の定義

### 問題

Q: `https://a.example:8443` と `https://a.example` の関係は？
- [x] 別オリジンだが、same site
- [ ] 同一オリジン
- [ ] 別オリジンで、別サイト
- [ ] 同一オリジンだが、別サイト
A: port が違うので別オリジン。same site の判定では port を無視するので同じサイト。

## origin-3

status: draft

**同一オリジンポリシー**は、別オリジンへの「読み取り」を原則禁じる。一方、別オリジンへの書き込み (リンク・リダイレクト・フォーム送信) と埋め込み (`<img>`・`<script src>`・`<iframe>`) は、多くの場合許す。

### スレッド

- つまり、別サイトのページから、あなたの銀行サイトへ POST を送ること自体は止められない。これが CSRF の前提。
- 読み取りは禁止でも、画像の寸法が読めるなど、埋め込みで情報が漏れることはある。
- 別オリジンのスクリプトとは、`window.postMessage` で通信する。
- localStorage や IndexedDB はオリジンごとに分かれ、別オリジンのスクリプトは読み書きできない。

### 出典

- [MDN: Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) — 書き込み・埋め込み・読み取りの扱い、ストレージの分離

### 問題

Q: 同一オリジンポリシーが、通常は止めないのは？
- [x] 別オリジンのサイトへのフォーム送信
- [ ] 別オリジンの localStorage の読み取り
- [ ] fetch で得た別オリジンの応答本文の読み取り
- [ ] 別オリジンの iframe の DOM の読み取り
A: 書き込み (リンク・リダイレクト・フォーム送信) は多くの場合許される。読み取りは原則禁止。この非対称さが CSRF の土台になる。

## origin-4

status: draft

Origin が信頼できる単位として決まらない場合、`Origin` ヘッダーの値は `null` になる。`data:` URI のように固有の識別子を持つ**不透明オリジン (opaque origin)** は、`null` と書かれ、他のどのオリジンとも一致しない。

### スレッド

- RFC 6454 は、scheme・host・port の組でないオリジンは `null` と直列化するとしている。
- プライバシーに敏感な文脈でも `null` を送る (MUST)。
- `Origin: null` は、同一オリジンの証拠にならない。許可リストに `null` を入れてはいけない。
- 参考: `Origin` ヘッダーはリクエストを開始した側のオリジンを示す。CSRF 対策や CORS の許可判断で使う。

### 出典

- [RFC 6454 Section 6](https://www.rfc-editor.org/rfc/rfc6454#section-6) — 不透明オリジンの null
- [RFC 6454 Section 7.3](https://www.rfc-editor.org/rfc/rfc6454#section-7.3) — プライバシーに敏感な文脈では null を送る
- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — Origin: null は同一オリジンの証拠ではない

### 問題

Q: `Origin: null` を受け取ったときの扱いとして正しいのは？
- [x] 同一オリジンの証拠にならないので、許可しない
- [ ] 自サイトからのリクエストとして許可する
- [ ] ヘッダーがないので、常に許可する
- [ ] ローカルネットワークからなので、許可する
A: null は不透明オリジンやプライバシーの理由で送られる値で、信頼の根拠にならない。許可リストに入れない。
