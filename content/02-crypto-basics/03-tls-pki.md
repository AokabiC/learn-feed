---
id: tls-pki
title: 3. 鍵交換・TLS・証明書と PKI
---

## まとめ

Q: HTTPS の接続で、鍵交換・署名・MAC・証明書がそれぞれ何をしているかを説明すると？
- TLS 1.3 は機密性・認証・完全性を持つ安全な通信路を作り、鍵交換は (EC)DHE か PSK を使う
- 静的 RSA の鍵交換は廃止され、公開鍵による鍵交換は前方秘匿性を持つ
- CertificateVerify は署名でサーバーの秘密鍵の保有を示し、Finished は MAC でハンドシェイクを確認する
- 証明書は公開鍵と主体を結び付けた、CA の署名付きデータ
- 0-RTT データはリプレイされうる

## tls-pki-1

status: draft

**TLS** (Transport Layer Security) は、2 者間に「安全な通信路」を作る。保証するのは認証・機密性・完全性。TLS 1.3 では、ハンドシェイクで暗号方式の合意・相手の認証・共有秘密鍵の確立を行う。

### スレッド

- ハンドシェイクは「鍵交換」「サーバーパラメータ」「認証」の段階から成る (RFC 8446 Section 2)。
- 認証は任意で、サーバー認証が一般的。クライアント証明書によるクライアント認証もできる。
- 通信の暗号化には AEAD (認証付き暗号) だけが残った。TLS 1.3 では古い共通鍵方式が削除された。
- 本トピックの前提は「Web の認証は TLS の上で行われる」こと。トークンやパスワードが平文で流れないのは TLS のおかげ。

### 出典

- [RFC 8446 Section 1](https://www.rfc-editor.org/rfc/rfc8446#section-1) — TLS の目的 (認証・機密性・完全性)
- [RFC 8446 Section 2](https://www.rfc-editor.org/rfc/rfc8446#section-2) — ハンドシェイクの段階

### 問題

Q: TLS 1.3 が提供する性質として正しいのは？
- [x] 認証・機密性・完全性
- [ ] 認可 (誰が何をしてよいか) の判断
- [ ] ブラウザ上のスクリプトの無害化
- [ ] パスワードの強度の保証
A: TLS は 2 者間の通信路を保護する。どのユーザーに何を許すかという認可や、ブラウザ内のスクリプトの安全性は TLS の範囲外。

## tls-pki-2

status: draft

TLS 1.3 の鍵交換は **(EC)DHE** (楕円曲線 Diffie-Hellman) か PSK (事前共有鍵)。静的 RSA 鍵交換と静的 DH は廃止されたので、公開鍵による鍵交換は常に**前方秘匿性**を持つ。

### スレッド

- 前方秘匿性 (forward secrecy) とは、サーバーの長期秘密鍵が後で漏れても、過去の通信は解読できないこと。通信ごとに使い捨ての値で鍵を作るため。
- 鍵交換は「公開値をやり取りして、両者が同じ秘密を導く」仕組み。通信を盗聴しても秘密は計算できない。
- PSK だけを使うと、アプリケーションデータの前方秘匿性は失われる。(EC)DHE と組み合わせると保たれる。

### 出典

- [RFC 8446 Section 1.2](https://www.rfc-editor.org/rfc/rfc8446#section-1.2) — 静的 RSA・静的 DH の廃止と前方秘匿性
- [RFC 8446 Section 2](https://www.rfc-editor.org/rfc/rfc8446#section-2) — 鍵交換の 3 モード (EC)DHE・PSK・PSK+(EC)DHE
- [RFC 8446 Section 2.2](https://www.rfc-editor.org/rfc/rfc8446#section-2.2) — PSK 単独は前方秘匿性を失う

### 問題

Q: 前方秘匿性があると何が守られるか？
- [x] 長期秘密鍵が後で漏れても、過去の通信は解読されない
- [ ] 通信の経路上の盗聴を、物理的に不可能にする
- [ ] サーバー証明書が失効しなくなる
- [ ] 通信が常に高速になる
A: 通信ごとの使い捨ての値で鍵を作るため、後から長期鍵を入手されても過去の通信は復元できない。盗聴自体を防ぐわけではない。

## tls-pki-3

status: draft

TLS 1.3 では、署名と MAC が別々の役目を担う。**CertificateVerify** は、サーバーの証明書の公開鍵に対応する秘密鍵を持つことを、ハンドシェイク全体への**署名**で示す。**Finished** は、ハンドシェイク全体への **MAC** で鍵の確認を行う。

### スレッド

- CertificateVerify により、盗聴者が証明書を使い回しても成り済ませない。署名できるのは秘密鍵の持ち主だけ。
- Finished は、双方が同じ鍵を導いたこと (鍵確認) と、相手の身元と鍵の結び付きを確かめる。
- 前の 2 章の部品が、ここで両方使われている。署名は「秘密鍵の持ち主であること」、MAC は「同じ共有鍵を導いたこと」を示す。

### 出典

- [RFC 8446 Section 4.4.3](https://www.rfc-editor.org/rfc/rfc8446#section-4.4.3) — CertificateVerify はハンドシェイク全体への署名
- [RFC 8446 Section 4.4.4](https://www.rfc-editor.org/rfc/rfc8446#section-4.4.4) — Finished はハンドシェイク全体への MAC

### 問題

Q: TLS 1.3 で、サーバーが証明書の秘密鍵を持っていることを示すのは？
- [x] CertificateVerify の署名
- [ ] Finished の署名
- [ ] 証明書そのものの送付
- [ ] 鍵交換で送る DH の公開値
A: CertificateVerify がハンドシェイク全体への署名で、秘密鍵の保有を示す。Finished は MAC。証明書は公開情報なので、送るだけでは秘密鍵の保有の証明にならない。

## tls-pki-4

status: draft

**証明書**は、公開鍵と持ち主 (主体) を結び付けた、発行者 (CA) の署名付きデータ。X.509 証明書は `tbsCertificate`・`signatureAlgorithm`・`signatureValue` から成り、署名は `tbsCertificate` に対して付く。

### スレッド

- `tbsCertificate` には発行者名・主体名・主体の公開鍵・有効期間・拡張が入る。有効期間の境界は含む (inclusive)。
- ホスト名は `subjectAltName` 拡張に入る (DNS 名・IP・URI など)。
- 証明書が CA のものかは `basicConstraints` の `cA` で示す。`keyUsage` の `keyCertSign` は、その鍵で証明書の署名を検証してよいことを示す。
- 信頼する CA から証明書までの連鎖を検証するのが証明書パスの検証 (RFC 5280 Section 6)。CA 自体の信頼は、ブラウザや OS が持つルート証明書に基づく。
- 失効は CRL (署名と時刻の付いた、失効した証明書のシリアル番号の一覧) などで確認する。

### 出典

- [RFC 5280 Section 4.1](https://www.rfc-editor.org/rfc/rfc5280#section-4.1) — 証明書の基本構造と署名
- [RFC 5280 Section 4.2.1.6](https://www.rfc-editor.org/rfc/rfc5280#section-4.2.1.6) — subjectAltName
- [RFC 5280 Section 4.2.1.3](https://www.rfc-editor.org/rfc/rfc5280#section-4.2.1.3) — keyUsage
- [RFC 5280 Section 5](https://www.rfc-editor.org/rfc/rfc5280#section-5) — CRL

### 問題

Q: X.509 証明書の署名は何に対して付くか？
- [x] 発行者名・主体・公開鍵・有効期間などを含む tbsCertificate
- [ ] 通信全体の内容
- [ ] 秘密鍵そのもの
- [ ] 利用者のパスワード
A: 証明書の署名は tbsCertificate (署名対象の証明書情報) に対して付き、公開鍵と主体の結び付きを CA が保証する。通信全体への署名は TLS の CertificateVerify。

## tls-pki-5

status: draft

TLS 1.3 の **0-RTT データ**は、前方秘匿性がなく、接続をまたいだリプレイを防げない。RFC 8446 は 0-RTT の安全性が弱いと明記している。認証に関わる操作 (ログインや決済など) を 0-RTT で受け付けてはいけない。

### スレッド

- 同じ接続内では 0-RTT データの重複は起きない。リプレイされうるのは、別の接続としてやり直されたとき。
- リプレイの対策は RFC 8446 Section 8 に、攻撃の説明は Appendix E.5 にある。
- API の設計では、副作用のあるリクエスト (状態を変える POST など) を 0-RTT に載せないのが無難。

### 出典

- [RFC 8446 Section 2.3](https://www.rfc-editor.org/rfc/rfc8446#section-2.3) — 0-RTT の性質と注意
- [RFC 8446 Section 8](https://www.rfc-editor.org/rfc/rfc8446#section-8) — リプレイへの対策

### 問題

Q: TLS 1.3 の 0-RTT データの性質として正しいのは？
- [x] 別の接続として再送 (リプレイ) されうる
- [ ] 通常のデータと同じく前方秘匿性を持つ
- [ ] 同じ接続内でも何度でも複製される
- [ ] サーバー認証の前に必ず暗号化が外れる
A: 0-RTT データは前方秘匿性がなく、接続をまたいだリプレイを防げない。同じ接続内で複製されることはない。
