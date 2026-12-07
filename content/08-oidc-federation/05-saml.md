---
id: saml
title: "5. SAML Web SSO"
---

## まとめ

Q: SAML Web SSO の流れと、SP が検証すべき点を説明すると？
- SP が AuthnRequest を IdP に送り、IdP が署名付きの Assertion を含む Response を POST で返す
- Assertion は Issuer、Subject、Conditions、AuthnStatement を持つ XML
- SP は署名、Recipient、有効期限、InResponseTo、宛先 (Audience) を検証し、再利用を防ぐ

## saml-1

status: draft

SAML 2.0 の Web ブラウザ SSO では、**SP** (サービスを提供する側) が **AuthnRequest** を IdP (認証する側) に送り、IdP が認証して **Assertion** を含む **Response** を返します。どちらも、利用者のブラウザが運びます。

### スレッド

- AuthnRequest は Redirect、POST、Artifact のどのバインディングでも送れます。Response は、POST か Artifact です。URL が長くなりすぎるため、Redirect は使ってはなりません (MUST NOT)。
- IdP が先に Response を送る IdP-initiated も定義されています。この場合 Response に InResponseTo は付きません。
- SP は RelayState で、元のリクエストとの対応付けができます。値は 80 バイトまでで、改ざんを防ぐ保護を付けるべき (SHOULD) です。

### 出典

- [SAML 2.0 Profiles Section 4.1](https://docs.oasis-open.org/security/saml/v2.0/saml-profiles-2.0-os.pdf) — Web ブラウザ SSO プロファイルの手順と Redirect の禁止
- [SAML 2.0 Bindings Section 3.4.3](https://docs.oasis-open.org/security/saml/v2.0/saml-bindings-2.0-os.pdf) — RelayState の上限と保護

### 問題

Q: SAML Web SSO で、Response の送信に使ってはならないバインディングは？
- [x] HTTP Redirect
- [ ] HTTP POST
- [ ] HTTP Artifact
- [ ] SOAP
A: Response は署名付きの XML で長くなり、ほとんどのブラウザの URL 長の上限を超えるため、HTTP Redirect は MUST NOT です。

## saml-2

status: draft

**Assertion** は、IdP が利用者について述べる XML 文書です。誰が発行したか (Issuer)、誰についてか (Subject)、いつまで・誰向けに有効か (Conditions)、どう認証したか (AuthnStatement) を持ちます。

### スレッド

- Web SSO の Response は、少なくとも 1 つの Assertion を含み、各 Assertion に Issuer が必須です。AuthnStatement と、bearer の SubjectConfirmation も少なくとも 1 つ要ります。
- bearer の SubjectConfirmationData には、Recipient (SP の ACS URL) と NotOnOrAfter を入れます。NotBefore は入れてはなりません (MUST NOT)。
- AudienceRestriction に、SP の識別子を入れなければなりません (MUST)。OIDC の ID トークンの aud に似た役割です。

### 出典

- [SAML 2.0 Profiles Section 4.1.4.2](https://docs.oasis-open.org/security/saml/v2.0/saml-profiles-2.0-os.pdf) — Response と Assertion の必須要素
- [SAML 2.0 Core Section 2.5.1](https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf) — Conditions の評価規則

### 問題

Q: SAML の Assertion の AudienceRestriction が示すのはどれか？
- [x] その Assertion を受け取ってよい SP
- [ ] Assertion に署名した IdP
- [ ] 利用者が許可したスコープ
- [ ] Assertion の暗号化に使う鍵
A: AudienceRestriction は宛先 SP の識別子です。他の SP 宛ての Assertion を受け入れないために使います。

## saml-3

status: draft

SP は Response を受け取ったら、**署名**、**Recipient** が自分の ACS URL か、**NotOnOrAfter** が過ぎていないか、**InResponseTo** が送った要求の ID か、を検証しなければなりません (MUST)。

### スレッド

- これらを省くと、他の SP 宛ての Assertion の流用や、期限切れの Assertion の使い回し、要求と無関係な Response の受理を許します。
- 無効な Assertion は破棄すべき (SHOULD) です。
- 署名は、Assertion か Response のどちらかにあれば検証できます。IdP-initiated の Response には InResponseTo が付かないため、要求との照合はできません。

### 出典

- [SAML 2.0 Profiles Section 4.1.4.3](https://docs.oasis-open.org/security/saml/v2.0/saml-profiles-2.0-os.pdf) — SP の検証項目

### 問題

Q: SP が検証する InResponseTo は、何と照合するか？
- [x] SP が送った AuthnRequest の ID
- [ ] IdP の証明書の指紋
- [ ] 利用者のメールアドレス
- [ ] RelayState の値
A: InResponseTo は、どの要求への応答かを示します。SP が送った AuthnRequest の ID と一致しない Response は受け入れません。

## saml-4

status: draft

POST バインディングでは、SP が**使用済みの Assertion の ID を NotOnOrAfter まで保管**して、再利用 (リプレイ) を拒否しなければなりません (MUST)。署名が有効でも、再送された Assertion は有効に見えるからです。

### スレッド

- POST バインディングでは、Assertion に署名がなければなりません (MUST)。
- XML 署名は、署名対象の ID 属性の値を指す Reference を 1 つ持たなければなりません。署名が有効かだけでなく、署名がどの要素を指しているかも意味を持ちます。
- OASIS の仕様書は、署名の位置をずらす XML Signature Wrapping という攻撃名を使っていません。攻撃の詳細はトピック 09 で扱います。

### 出典

- [SAML 2.0 Profiles Section 4.1.4.5](https://docs.oasis-open.org/security/saml/v2.0/saml-profiles-2.0-os.pdf) — 署名とリプレイ防止
- [SAML 2.0 Core Section 5.4](https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf) — 署名の形式と Reference の規則

### 問題

Q: POST バインディングで SP がリプレイを防ぐ方法はどれか？
- [x] 使用済みの Assertion の ID を期限まで保管し、再利用を拒否する
- [ ] Assertion を暗号化して再送を不可能にする
- [ ] Response を毎回 Redirect で送り直す
- [ ] 署名があれば再利用されても問題ない
A: 署名が有効でも再送された Assertion は有効に見えます。そのため、使用済みの ID を NotOnOrAfter まで保管して拒否します。

## saml-5

status: draft

SAML の Redirect バインディングでは、メッセージは **DEFLATE で圧縮して URL に載せ**、署名は XML の中ではなく**クエリパラメーターの `Signature` と `SigAlg`** で付けます。POST の署名とは別物です。

### スレッド

- 署名の対象は、SAMLRequest (または SAMLResponse)、RelayState、SigAlg の各パラメーターを、この順に結合した文字列です。他のクエリ文字列は署名されません。
- 署名値は base64 で、URL エンコードして付けます。

### 出典

- [SAML 2.0 Bindings Section 3.4.4](https://docs.oasis-open.org/security/saml/v2.0/saml-bindings-2.0-os.pdf) — DEFLATE と、クエリ文字列への署名

### 問題

Q: Redirect バインディングの署名は、どこに付くか？
- [x] クエリパラメーターの Signature に付く
- [ ] Assertion の中の XML 署名として付く
- [ ] HTTP の Cookie に付く
- [ ] Authorization ヘッダーに付く
A: URL に載せる都合で、XML 署名ではなく Signature と SigAlg のクエリパラメーターで署名します。署名対象はクエリの一部に限られます。
