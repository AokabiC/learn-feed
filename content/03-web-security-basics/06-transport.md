---
id: transport
title: 6. HTTPS・HSTS
---

## まとめ

Q: HTTPS と HSTS が、Cookie やトークンの保護にどう関わるかを説明すると？
- Secure 属性だけでは、ネットワーク上の攻撃者による Cookie の上書きは防げない
- HSTS は、Strict-Transport-Security ヘッダーで、ブラウザに HTTPS だけを使わせる
- HSTS の応答は HTTPS でだけ有効で、証明書エラーは利用者が回避できない
- 初回の訪問は HSTS で守れず、プリロードリストで補う

## transport-1

status: draft

認証の Cookie やトークンは、HTTPS で運ぶ。`Secure` 属性は Cookie を暗号化された経路でだけ**送らせる**が、ネットワーク上の攻撃者が、安全でない経路から Secure な Cookie を**上書きする**ことは防げない。

### スレッド

- RFC 6265 は、Secure が保護するのは機密性だけで、完全性は保証しないとしている (Section 8.6)。
- RFC 6797 は、安全でない接続での盗聴と Cookie の窃取、DNS のなりすましなどの能動的な攻撃を脅威として挙げている。
- 経路を HTTPS に固定する仕組みが HSTS。

### 出典

- [RFC 6265 Section 8.6](https://www.rfc-editor.org/rfc/rfc6265#section-8.6) — Secure は完全性を保証しない
- [RFC 6797 Section 2.3.1](https://www.rfc-editor.org/rfc/rfc6797#section-2.3.1) — 受動的・能動的な攻撃者の脅威

### 問題

Q: Cookie に Secure を付けても残る問題は？
- [x] 安全でない経路から、Cookie を上書きされうる
- [ ] HTTPS でも Cookie が送られない
- [ ] Cookie が JavaScript から読める
- [ ] Cookie の有効期限が失われる
A: Secure は機密性だけを守る。ネットワーク上の攻撃者は、安全でない経路から Secure な Cookie を上書きできる。

## transport-2

status: draft

**HSTS** (HTTP Strict Transport Security) は、`Strict-Transport-Security` ヘッダーで、そのホストに HTTPS だけでアクセスするようブラウザに指示する。`max-age` (秒) は必須で、`includeSubDomains` を付けるとサブドメインにも適用する。

### スレッド

- ブラウザは、HSTS を覚えているホストへの `http` の URL を、読み込む前に `https` に書き換える。
- `max-age=0` で、そのホストの HSTS の設定を取り消す。
- `includeSubDomains` は、`max-age` が 0 のときは無視される。
- RFC 6797 のヘッダーで定義されるのは `max-age` と `includeSubDomains` だけ。`preload` は RFC の外 (次のポスト)。

### 出典

- [RFC 6797 Section 6.1](https://www.rfc-editor.org/rfc/rfc6797#section-6.1) — ヘッダーと max-age・includeSubDomains
- [RFC 6797 Section 8.3](https://www.rfc-editor.org/rfc/rfc6797#section-8.3) — URI の書き換え

### 問題

Q: HSTS を覚えたブラウザが、`http://` の URL を開くときの動作は？
- [x] https に書き換えてからリクエストを送る
- [ ] http のまま送り、応答でリダイレクトを待つ
- [ ] 利用者に警告を出して選ばせる
- [ ] Cookie だけを暗号化して送る
A: HSTS ホストの http の URL は、読み込む前に https に書き換えられる。

## transport-3

status: draft

HSTS ヘッダーは、**HTTPS の応答でだけ有効**。ブラウザは、安全でない経路で受け取った HSTS ヘッダーを無視しなければならない (MUST)。HSTS を有効にしたホストでは、TLS のエラーや警告で接続を終了し、利用者に回避させない。

### スレッド

- サーバーは、HTTP の応答に HSTS ヘッダーを付けてはならない (MUST NOT)。
- HTTP への要求には、HTTPS への恒久的なリダイレクト (301 など) を返すのが SHOULD。
- 証明書エラーを利用者が「続行」できると、中間者攻撃を通してしまう。HSTS は、それを許さない。

### 出典

- [RFC 6797 Section 8.1](https://www.rfc-editor.org/rfc/rfc6797#section-8.1) — 安全でない経路の HSTS ヘッダーは無視
- [RFC 6797 Section 7.2](https://www.rfc-editor.org/rfc/rfc6797#section-7.2) — HTTP に HSTS を付けない、リダイレクト
- [RFC 6797 Section 8.4](https://www.rfc-editor.org/rfc/rfc6797#section-8.4) — TLS エラーで接続を終了

### 問題

Q: HSTS ホストで証明書エラーが出たときの正しい動作は？
- [x] 接続を終了し、利用者に回避させない
- [ ] 警告を出して、続行を選ばせる
- [ ] http に切り替えて接続する
- [ ] エラーを無視して、キャッシュを使う
A: HSTS では、安全なトランスポートのエラーや警告で接続を終了する。回避を許すと、中間者攻撃を通してしまう。

## transport-4

status: draft

HSTS は、**初回の訪問**を守れない。ブラウザがまだ HSTS ヘッダーを受け取っていないため。RFC 6797 は、緩和策として、利用者の設定と、ブラウザに組み込まれたリスト (pre-loaded list) を挙げている。

### スレッド

- HSTS プリロードは、`max-age` が 1 年 (31536000 秒) 以上、`includeSubDomains` と `preload` を付けたヘッダーなどの条件を満たしたドメインを、ブラウザのリストに載せる仕組み。
- プリロードは RFC 6797 の仕様ではなく、ブラウザ側の運用。条件は hstspreload.org にある。
- 同サイトは、主要ブラウザが HTTP のナビゲーションを自動で HTTPS にしているので、プリロードは推奨しないとも書いている。
- サブドメインを含めて HTTPS 化できてから設定する。

### 出典

- [RFC 6797 Section 14.6](https://www.rfc-editor.org/rfc/rfc6797#section-14.6) — 初回の訪問のブートストラップの問題
- [RFC 6797 Section 12.3](https://www.rfc-editor.org/rfc/rfc6797#section-12.3) — 組み込みのリスト
- [HSTS Preload List](https://hstspreload.org/) — 登録の条件

### 問題

Q: HSTS だけでは守れないのは？
- [x] ヘッダーを受け取る前の、初回の訪問
- [ ] 2 回目以降の http の URL
- [ ] max-age の期間中の訪問
- [ ] 証明書エラーが出た接続
A: ブラウザは、まだ HSTS ヘッダーを受け取っていないので、初回は http で接続しうる。プリロードのリストで補う。
