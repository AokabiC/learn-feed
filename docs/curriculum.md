# カリキュラム設計

認証・認可を、専門家として設計・レビューできる水準まで学ぶための構成。評価の高い技術書と、知識体系・検証基準の構成を突き合わせて決めた。

## 参考にした書籍・資料と、そこから取り入れたこと

| 資料 | 構成の特徴 | 取り入れたこと |
|---|---|---|
| [OAuth 2 in Action](https://www.manning.com/books/oauth-2-in-action) (Richer, Sanso, 2017。邦訳『OAuth徹底入門』) | 動機 → 全体像 → クライアント・リソース・認可サーバーを作る → 各役割の脆弱性 → トークン・OIDC・bearer 以外へ発展 | 「作る → 壊す → 発展」の順。攻撃を役割ごとに整理する (09) |
| [OAuth 2.0 Simplified](https://www.oauth.com/) (Parecki) | 先に動かして全体像 → クライアント種別ごとのフロー → 認可サーバー実装者向けの各論 → PKCE・デバイス・OIDC | クライアント種別 (SPA・BFF・ネイティブ・デバイス) で章を立てる (07) |
| [API Security in Action](https://www.manning.com/books/api-security-in-action) (Madden, 2020) | 脅威モデル → セッション → トークン → JWT → OAuth/OIDC → RBAC/ABAC → ケイパビリティ → サービス間 | 認証 (セッション・トークン) と認可を別トピックにする (05, 10)。サービス間・非人間 ID を扱う (11) |
| [Real-World Cryptography](https://www.manning.com/books/real-world-cryptography) (Wong, 2021) / [暗号技術入門 第3版](https://www.sbcr.jp/product/4797382228/) (結城, 2015) | 部品 (ハッシュ・MAC・署名・鍵交換・乱数) → プロトコル (TLS・認証) | 暗号は「部品 → プロトコル」の順で、認証に必要な範囲に絞る (02) |
| [Webブラウザセキュリティ](https://www.lambdanote.com/products/wbs) (米内, 2021) / [体系的に学ぶ 安全なWebアプリケーションの作り方 第2版](https://honto.jp/netstore/pd-book_29065005.html) (徳丸, 2018) | Origin を境界とした仕組み・Cookie・通信の安全性。セッション管理の不備 | ブラウザの前提知識を独立させる (03)。セッション管理を独立させる (05) |
| [パスキーのすべて](https://gihyo.jp/dp/ebook/2025/978-4-297-14654-2) (えーじ, 倉林, 小岩井, 2025) / [A Tour of WebAuthn](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html) (Langley, 2024) | 背景 → 概念 → UX → API → サーバー → attestation・拡張・復旧。U2F から歴史順に積む | 背景から入り、UX と復旧まで扱う (06) |
| [OpenID Connect入門](https://gihyo.jp/book/2026/978-4-297-15456-1) (土岐, 2026) / Auth屋『OAuth、OAuth認証、OpenID Connectの違いを整理して理解できる本』 | 「OAuth 認証」の問題 → ID トークン → フロー → トークン検証 → ログアウト → 脅威 | OAuth と OIDC を分け、OIDC は「OAuth 認証の問題」から入る。ログアウトを独立した章にする (08) |
| [Zero Trust Networks 第2版](https://www.oreilly.com/library/view/zero-trust-networks/9781492096580/) (2024) | 信頼の管理 → 認可判断 → デバイス・ID・アプリ・通信 | ゼロトラストを設計の章に入れる (12) |
| [NIST SP 800-63-4](https://pages.nist.gov/800-63-4/) (2025) | デジタル ID モデル、IAL / AAL / FAL、リスク管理 5 ステップ | 全体像の背骨にする (01)。各トピックの基準値の出典にする (04, 05, 08, 12) |
| [IDPro Body of Knowledge](https://bok.idpro.org/) / [CIDPRO の試験範囲](https://idpro.org/wp-content/uploads/2021/06/CIDPRO-Objectives-and-Topics.pdf) | 識別子・ライフサイクル・身元確認・アクセス制御・非人間 ID・法規制・運用 | 書籍が薄い領域 (ライフサイクル、ガバナンス、非人間 ID、運用) を補う (11, 12) |
| [CISSP Domain 5](https://www.isc2.org/certifications/cissp/cissp-certification-exam-outline) (2024) | 識別・認証戦略、フェデレーション、認可メカニズム、プロビジョニング | 抜けがないかの確認に使う |
| [OWASP ASVS 5.0](https://github.com/OWASP/ASVS/tree/master/5.0/en) V6〜V10 / [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/) | 認証・セッション・認可・自己完結トークン・OAuth/OIDC の検証要件 | 「実装で何を確かめるか」を各トピックの問題に反映する |

## 全体の流れ

書籍に共通する流れは「動機 → 用語と全体像 → 仕組み → 攻撃 → 設計と運用 → 発展」。これをレベルに対応させる。

| レベル | 目的 |
|---|---|
| L0 入口 | 地図を持つ。どの技術がどの層の話かを判断できる |
| L1 前提知識 | 暗号とブラウザの仕組み。後のすべての「なぜ」の土台 |
| L2 仕組み | 認証・セッション・パスキー・OAuth・OIDC を、仕様の言葉で説明できる |
| L3 攻撃と防御 | 既知の攻撃を、仕組みのどこを突くかで説明できる |
| L4 設計と運用 | 要件から方式を選び、運用まで含めて設計・レビューできる |
| L5 最前線 | 新しい仕様が何を解決するために出てきたかを説明できる |

## トピックと章

各トピックの章は 4〜7、1 章あたりのポストは 3〜6 を目安にする。領域記号 (A〜P) は、知識体系を横断して整理した 16 領域に対応する (下の表)。

### L0 入口

**01-identity-overview: 認証・認可の全体像** (領域 A, B)
1. map: ログインを層で分ける (識別・身元確認・認証・認可・セッション・ライフサイクル)
2. model: デジタル ID のモデル (主体・アカウント・識別子・属性、CSP・IdP・RP・verifier の役割)
3. assurance: 保証レベル (IAL・AAL・FAL と、リスクに応じて選ぶ考え方)
4. landscape: 分野の地図 (従業員向け IAM・顧客向け CIAM・非人間 ID、標準化団体 IETF・OpenID Foundation・W3C・FIDO Alliance・NIST)

### L1 前提知識

**02-crypto-basics: 認証のための暗号** (領域 N)
1. hash-mac: ハッシュと MAC
2. signature: 公開鍵暗号と署名
3. tls-pki: 鍵交換・TLS・証明書と PKI
4. randomness: 乱数と秘密の扱い
5. jose: JOSE (JWS・JWE・JWK・JWT の構造)

**03-web-security-basics: ブラウザと Web のセキュリティ** (前提)
1. origin: Origin・Site・同一オリジンポリシー
2. cors: CORS
3. cookie: Cookie の属性 (SameSite・Secure・HttpOnly・__Host- など)
4. csrf: CSRF とその対策
5. xss: XSS と、トークンが盗まれる経路・CSP
6. transport: HTTPS・HSTS

### L2 仕組み

**04-authentication: 認証の仕組みと認証器** (領域 C, D, E)
1. passwords: パスワードの保存と方針 (Argon2id などの保存方法、NIST の長さ・ブロックリスト・定期変更不要)
2. mfa: 多要素認証と認証器の種類 (OTP・TOTP・プッシュ・SMS の位置づけ)
3. phishing-resistance: フィッシング耐性 (何が「耐性」なのか、AAL との関係)
4. proofing: 身元確認と登録 (IAL、eKYC、登録時の binding)
5. recovery: アカウント復旧と認証器のライフサイクル (秘密の質問を使わない理由など)

**05-sessions-tokens: セッションとトークン** (領域 F)
1. session-basics: セッション ID と Cookie セッション (生成・再生成・固定化対策)
2. lifetime: 有効期限と再認証 (NIST の値、操作の重要度による再認証)
3. tokens: 自己完結トークンと参照トークン (JWT の検証項目、失効の難しさ)
4. storage: トークンの置き場所 (Cookie・メモリ・localStorage、BFF)
5. logout: ログアウトと失効 (全端末ログアウト、サーバー側の無効化)

**06-webauthn: パスキー / WebAuthn** (領域 D)
1. background: パスワードの限界と U2F から パスキーまで
2. basics: 公開鍵による認証と rpId・オリジン
3. ceremony: 登録と認証の流れ (discoverable credential、Conditional UI)
4. server: サーバー側の検証 (challenge・origin・rpIdHash・UP/UV・signCount)
5. sync-hybrid: 同期パスキーと hybrid (クロスデバイス)・CTAP
6. attestation: attestation と拡張
7. ux-recovery: UX・導入戦略・復旧

**07-oauth: OAuth 2.0** (領域 J)
1. why: なぜ OAuth か (パスワードを渡す問題と委譲)
2. roles: 4 つのロールとクライアントの種類 (confidential・public、登録)
3. code-flow: 認可コードフロー・state・PKCE
4. tokens: アクセストークン・リフレッシュトークン・スコープ・寿命とローテーション
5. clients: クライアント種別ごとの選び方 (Web・SPA・BFF・ネイティブ・デバイスフロー・client credentials)
6. resource-server: リソースサーバー (トークン検証、イントロスペクション、JWT アクセストークン、失効)
7. modern: OAuth 2.1 と Security BCP (RFC 9700)、使わなくなったフロー

**08-oidc-federation: OpenID Connect とフェデレーション** (領域 I)
1. oauth-authn: 「OAuth 認証」の何が問題か
2. id-token: ID トークン (クレーム・検証・nonce)
3. flows: OIDC のフロー・Discovery・UserInfo
4. logout: ログアウト (RP-Initiated・Front-Channel・Back-Channel)
5. saml: SAML Web SSO (アサーション・署名検証の落とし穴)
6. federation-design: SSO とフェデレーションの設計 (IdP の選択、FAL、アカウントのリンク)

### L3 攻撃と防御

**09-auth-attacks: 認証と連携への攻撃** (領域 D, F, H, J)
1. threat-model: 認証の脅威モデリング (何を守り、誰が攻めるか)
2. credential: クレデンシャルスタッフィング・総当たり・レート制限
3. phishing: フィッシング・AiTM・MFA 疲労攻撃
4. session-attacks: セッションハイジャック・固定化・ログイン CSRF
5. oauth-attacks: OAuth / OIDC への攻撃 (リダイレクト URI・コードインジェクション・Mix-Up・トークン漏えい)
6. jwt-attacks: JWT への攻撃 (alg・鍵の取り違え・kid)
7. recovery-attacks: 復旧とサポート窓口を狙う攻撃 (SIM スワップ、ソーシャルエンジニアリング)

### L4 設計と運用

**10-authz-models: 認可の設計と実装** (領域 G, H)
1. concepts: 認可の基礎 (最小権限、PDP・PEP・PAP・PIP)
2. models: ACL・RBAC・ABAC・ReBAC・ケイパビリティ
3. rebac: ReBAC と Zanzibar (OpenFGA・SpiceDB)
4. policy-engines: ポリシーエンジン (OPA・Cedar)
5. implementation: API の認可の実装 (BOLA / IDOR、マルチテナント、フィールド単位)
6. testing: 認可のテストと回帰の防止

**11-iam-operations: ID のライフサイクルとガバナンス** (領域 K, L, M)
1. lifecycle: 入社・異動・退職 (JML) とプロビジョニング (SCIM)
2. governance: アクセスレビューと職務分掌
3. privileged: 特権アクセス管理 (PAM・JIT・緊急用アカウント)
4. non-human: 非人間 ID とワークロード ID (サービスアカウント、SPIFFE、CI の OIDC 連携)
5. secrets: シークレットの管理とローテーション

**12-auth-design: 認証基盤の設計** (領域 O, P)
1. architecture: 方式の選択 (自前・IDaaS・ブローカー、CIAM と従業員向けの違い)
2. risk: リスクにもとづく保証レベルの選び方 (NIST のリスク管理 5 ステップ)
3. zero-trust: ゼロトラストと継続的な評価
4. multi-tenant: マルチテナントと B2B の SSO
5. observability: ログ・監査・検知・インシデント対応
6. privacy: プライバシーと同意 (データ最小化、ペアワイズ識別子、法規制)
7. migration: 移行 (パスキーへの移行、IdP の移行)

### L5 最前線

**13-identity-frontier: 最前線** (領域 J, O)
1. sender-constrained: 送信者制約付きトークン (DPoP・mTLS)
2. fapi: 高セキュリティ向けプロファイル (FAPI 2.0・PAR・RAR)
3. shared-signals: セッションをまたぐ信号の共有 (SSF・CAEP・RISC)
4. wallets: デジタル ID ウォレットと検証可能な資格情報 (VC・OpenID4VCI / VP・SD-JWT・mDL)
5. browser-identity: ブラウザと ID 連携の変化 (FedCM・サードパーティ Cookie)
6. ai-agents: AI エージェントの認可 (MCP の認可など)
7. pqc: 耐量子計算機暗号と認証

## 領域の対応表

知識体系 (IDPro BoK / CIDPRO、CISSP Domain 5、OWASP ASVS 5.0、NIST SP 800-63-4) を横断して整理した 16 領域と、担当するトピック。

| 領域 | 内容 | トピック |
|---|---|---|
| A | IAM の基礎・用語・デジタル ID モデル | 01 |
| B | 識別子・属性・アカウント | 01 |
| C | 身元確認と登録 | 04 |
| D | 認証器・パスワード・MFA・パスキー | 04, 06, 09 |
| E | アカウント復旧・認証器のライフサイクル | 04, 09 |
| F | セッション管理・再認証 | 05, 09 |
| G | 認可モデルとポリシー | 10 |
| H | 認可の実装欠陥と検証 | 09, 10 |
| I | フェデレーション・SSO (SAML / OIDC) | 08 |
| J | OAuth 2.0 とトークン | 07, 09, 13 |
| K | ライフサイクル・プロビジョニング・ガバナンス | 11 |
| L | 特権アクセスと最小権限 | 11 |
| M | 非人間 ID・ワークロード ID・シークレット | 11 |
| N | 暗号・PKI | 02 |
| O | プライバシー・法規制・同意・分散 ID | 12, 13 |
| P | アーキテクチャ・脅威モデリング・運用 | 09, 12 |
