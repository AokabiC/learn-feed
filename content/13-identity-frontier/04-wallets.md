---
id: wallets
title: 4. デジタル ID ウォレットと検証可能な資格情報
---

## まとめ

Q: ウォレット型の ID の仕組みと、SD-JWT・OpenID4VCI / VP が果たす役割を説明すると？
- 発行者 (Issuer)、保持者 (Holder)、検証者 (Verifier) の 3 者モデルで、保持者がウォレットに資格情報を持って提示する
- SD-JWT は、保持者が一部の属性だけを選んで見せる (選択的開示) ための形式
- OpenID4VCI が発行、OpenID4VP が提示のプロトコルで、どちらも OAuth を土台にする

## wallets-1

status: draft

検証可能な資格情報 (Verifiable Credential, VC) のモデルは、**発行者が発行し、保持者が持ち、検証者に提示する**3 者。従来の ID 連携と違い、提示の主導権が保持者にある。

### スレッド

- W3C VC Data Model 2.0 は 2025-05-15 に W3C 勧告 (Recommendation) になった。
- 資格情報は改ざん検出でき、作成者を暗号で検証できる。保持者が複数の資格情報から作る提示 (presentation) も同様。
- データモデルの仕様なので、保護の方法は別の仕様で与える。JOSE / COSE で包む方式と、Data Integrity で埋め込む方式がある。

### 出典

- [W3C Verifiable Credentials Data Model v2.0](https://www.w3.org/TR/vc-data-model-2.0/#ecosystem-overview) — 状態・3 者の役割
- [W3C VC Data Model 2.0 Securing mechanisms](https://www.w3.org/TR/vc-data-model-2.0/#securing-mechanisms) — 保護の仕組み

### 問題

Q: VC のモデルで、検証者に資格情報を提示するのは誰か。
- [x] 保持者 (Holder)
- [ ] 発行者 (Issuer)
- [ ] 検証者 (Verifier)
- [ ] 認可サーバー
A: 保持者が提示する。発行者は発行する側、検証者は受け取って検証する側。

## wallets-2

status: draft

SD-JWT (RFC 9901) は、**JWT の一部の項目だけを選んで見せる**選択的開示の形式。発行者は各項目を「ソルト付きハッシュ」に置き換えて署名し、保持者が見せる項目の中身 (Disclosure) だけを添える。

### スレッド

- 検証者は、受け取った Disclosure のハッシュを署名された JWT の中のダイジェストと照合する。隠した項目は照合の対象にならない。
- Disclosure は [salt, 名前, 値] の JSON 配列を base64url にしたもの。形式は `<JWT>~<Disclosure>~...~` で、末尾にキー束縛 JWT (KB-JWT) を付けられる。
- KB-JWT は、保持者の鍵 (`cnf`) を持つことを証明し、`aud`・`nonce`・`sd_hash` を含む。盗んだ SD-JWT の使い回しを防ぐ。
- RFC 9901 は 2025 年 11 月の Proposed Standard。

### 出典

- [RFC 9901 Section 1](https://www.rfc-editor.org/rfc/rfc9901#section-1) — ソルト付きハッシュによる選択的開示
- [RFC 9901 Section 4](https://www.rfc-editor.org/rfc/rfc9901#section-4) — Disclosure・形式・KB-JWT

### 問題

Q: SD-JWT で検証者が、開示された項目を信頼できる理由はどれか。
- [x] Disclosure のハッシュが、発行者の署名付き JWT のダイジェストと一致する
- [ ] Disclosure が保持者によって暗号化されている
- [ ] 保持者がその項目に独自の署名を付けている
- [ ] 検証者が発行者に毎回問い合わせて確認する
A: 発行者の署名はダイジェストを含む JWT にあり、開示された中身のハッシュと照合する。暗号化も保持者の署名も問い合わせも不要。

## wallets-3

status: draft

OpenID4VCI は、**ウォレットが発行者から資格情報を受け取る**ための API。OpenID Foundation の Final (2025-09-16)。OAuth 2.0 を土台に、資格情報の発行者がリソースサーバーの役割を担う。

### スレッド

- 発行者は Credential Offer を QR コードなどでウォレットに渡す。値渡し (`credential_offer`) と参照 (`credential_offer_uri`) のどちらか。
- ウォレットは Credential Endpoint に要求する。保持者の鍵への結び付けには、`aud` と `nonce` (`c_nonce`) を含む proof を使う。
- OAuth の拡張として、Pre-Authorized Code グラント、RFC 9396 の `openid_credential` タイプ、`issuer_state` を加える。PKCE と PAR は推奨。

### 出典

- [OpenID4VCI 1.0 Section 4](https://openid.net/specs/openid-4-verifiable-credential-issuance-1_0.html#section-4) — Credential Offer
- [OpenID4VCI 1.0 Section 8](https://openid.net/specs/openid-4-verifiable-credential-issuance-1_0.html#section-8) — Credential Endpoint と proof
- [OpenID4VCI 1.0 Section 3.2](https://openid.net/specs/openid-4-verifiable-credential-issuance-1_0.html#section-3.2) — OAuth との関係

### 問題

Q: OpenID4VCI での発行者の OAuth 上の役割はどれか。
- [x] リソースサーバー
- [ ] OAuth クライアント
- [ ] リソースオーナー
- [ ] 検証者
A: ウォレットが OAuth クライアントで、発行者の Credential Endpoint が保護されたリソース。認可サーバーは別の主体でもよい。

## wallets-4

status: draft

OpenID4VP は、**検証者が資格情報を要求し、ウォレットが提示する**プロトコル。OpenID Foundation の Final (2025-07-09)。要求は DCQL (Digital Credentials Query Language) という JSON で書く。

### スレッド

- 応答は `vp_token` で、1 つ以上の提示を含む。アクセストークンではなく提示が返る。
- 形式に依存せず、W3C VC、ISO mdoc (ISO/IEC 18013-5)、IETF の SD-JWT VC に対応するプロファイルがある。
- `direct_post` はウォレットが HTTPS で応答を POST する方式で、別端末の流れや大きな応答に向く。
- ブラウザ経由で呼ぶ Digital Credentials API は、次の章 (ブラウザ) で扱う。

### 出典

- [OpenID4VP 1.0 Section 6](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html#section-6) — DCQL
- [OpenID4VP 1.0 Section 8](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html#section-8) — vp_token と応答モード
- [OpenID4VP 1.0 Appendix B](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html#appendix-B) — 形式ごとのプロファイル

### 問題

Q: OpenID4VP で、ウォレットが検証者に返すのは何か。
- [x] 資格情報の提示を含む `vp_token`
- [ ] 発行者の秘密鍵
- [ ] 利用者のパスワードのハッシュ
- [ ] 認可サーバーが発行したリフレッシュトークン
A: `vp_token` に 1 つ以上の提示が入る。この応答はアクセストークンの代わりに返る。

## wallets-5

status: draft

mDL (モバイル運転免許証) は、ISO/IEC 18013-5 が定める**スマートフォン上の運転免許証**。ウォレットと検証用リーダー、リーダーと発行機関の間のインターフェースを定め、データの出所と完全性の検証を可能にする。

### スレッド

- 初版は 2021 年 9 月の発行。ISO のページでは「改訂予定の国際規格」の段階 (2024-12-10 時点) と表示されている。原文は有料のため、ここでは ISO の概要ページの記述の範囲で書く。
- 範囲外: 保持者の同意の取得方法、mDL データと秘密鍵の保管の要件。
- OpenID4VP は、mdoc (ISO/IEC 18013-5) をその提示形式の 1 つとして扱う。

### 出典

- [ISO/IEC 18013-5:2021](https://www.iso.org/standard/69084.html) — 範囲・発行年・状態
- [OpenID4VP 1.0 Appendix B](https://openid.net/specs/openid-4-verifiable-presentations-1_0.html#appendix-B) — mdoc のプロファイル

### 問題

Q: ISO/IEC 18013-5 が範囲外としているものはどれか。
- [x] 保持者の同意を得る方法
- [ ] mDL と mDL リーダーの間のインターフェース
- [ ] mDL データの出所の認証
- [ ] mDL データの完全性の検証
A: 同意の取得方法は範囲外。ほかの 3 つは、ISO のページが範囲として挙げている。

## wallets-6

status: draft

EU デジタル ID ウォレットは、**EU 加盟国が市民に提供するウォレット**。規則 (EU) 2024/1183 が根拠で、欧州委員会は「2026 年末までに」提供されると説明している。

### スレッド

- 利用者は共有する情報を選べ、各国の eID から登録し、運転免許証や卒業証書などと結び付けられる。
- 設計の共通の土台は Architecture and Reference Framework (ARF)。確認した最新は v3.0.0 (2026-07-21)。
- 使う形式やプロトコルの詳細は、ARF の各章の確認が要る。ここでは断定しない。

### 出典

- [European Commission: EU Digital Identity Regulation](https://digital-strategy.ec.europa.eu/en/policies/eudi-regulation) — 規則番号・2026 年末・機能
- [EUDI Wallet ARF](https://eudi.dev/latest/) — ARF の位置づけと版

### 問題

Q: 欧州委員会のページが述べる EU デジタル ID ウォレットの機能はどれか。
- [x] 共有する情報を利用者が選べる
- [ ] すべての情報を常に発行者に報告する
- [ ] 加盟国ごとに別々の規則に従う
- [ ] 利用者の生体情報を中央で保管する
A: 利用者が第三者と共有する情報を選べる。ほかの選択肢は、ページに書かれていない。
