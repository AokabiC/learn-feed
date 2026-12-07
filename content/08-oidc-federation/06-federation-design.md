---
id: federation-design
title: "6. SSO とフェデレーションの設計"
---

## まとめ

Q: フェデレーションの設計で決めることと、NIST の FAL の考え方を説明すると？
- フェデレーションは、IdP と RP の信頼関係 (trust agreement) と識別子の取り決めの上に成り立つ
- FAL は、Assertion の注入対策、宛先の限定、鍵と信頼の確立方法を段階で示す
- アカウントのリンクは、認証済みのセッションで行い、メールで自動的に結び付けない

## federation-design-1

status: draft

フェデレーションでは、IdP と RP が事前に**信頼関係 (trust agreement)** を取り決めます。どの属性を渡すか、保存方針、アカウントの扱いなどを決め、利用者の識別は**federated identifier** で行います。

### スレッド

- federated identifier は、IdP が割り当てる subject 識別子と、IdP を示す issuer 識別子の組です。OIDC の iss + sub と同じ構造です。
- 信頼関係には、事前に結ぶ方式 (pre-established) と、利用者の操作で成立する方式 (subscriber-driven) があります。
- FAL2 以上は、信頼関係を事前に結ぶことが必要です。

### 出典

- [NIST SP 800-63C-4 Federated Identifiers](https://pages.nist.gov/800-63-4/sp800-63c.html#federated-identifier) — subject と issuer の組
- [NIST SP 800-63C-4 Trust Agreement](https://pages.nist.gov/800-63-4/sp800-63c.html#trust-agreement) — 信頼関係の確立
- [NIST SP 800-63C-4 FAL](https://pages.nist.gov/800-63-4/sp800-63c.html#fal) — FAL ごとの要件

### 問題

Q: NIST SP 800-63C-4 で、federated identifier は何の組か？
- [x] IdP が割り当てた subject 識別子と、IdP の issuer 識別子
- [ ] 利用者のメールアドレスと電話番号
- [ ] RP のクライアント ID とシークレット
- [ ] セッション ID と認証時刻
A: 一般的な IdP では、subject と issuer の論理的な組が federated identifier です。メールアドレスのような属性は含みません。

## federation-design-2

status: draft

**FAL** (Federation Assurance Level) は、フェデレーションの保証レベルを 1 から 3 で示します。上がるほど、**Assertion の宛先の限定、注入対策、信頼と鍵の確立**が厳しくなります。

### スレッド

- 宛先の限定は、FAL1 は複数の RP を許し (単一が推奨)、FAL2 と FAL3 は 1 つの RP だけです。
- 注入対策は、FAL1 は推奨、FAL2 と FAL3 は必須で、フェデレーションは RP から始めます。
- 信頼関係は、FAL1 は利用者主導か事前、FAL2 と FAL3 は事前です。提示は、FAL1 と FAL2 が bearer の Assertion、FAL3 は holder-of-key か bound authenticator です。
- 上位の FAL は、下位の要件も満たします。

### 出典

- [NIST SP 800-63C-4 FAL](https://pages.nist.gov/800-63-4/sp800-63c.html#fal) — FAL の要件表

### 問題

Q: NIST の FAL3 で、Assertion の提示に求められるのはどれか？
- [x] holder-of-key か bound authenticator
- [ ] bearer の Assertion
- [ ] メールアドレスの確認
- [ ] 利用者の自己申告
A: FAL1 と FAL2 は bearer の Assertion ですが、FAL3 は持ち主の証明が追加で要ります。

## federation-design-3

status: draft

RP は、Assertion の**宛先 (audience) に自分が含まれるか**を必ず確認します。他の RP 向けの Assertion を、自分に注入されたり再生されたりするのを防ぐためです。

### スレッド

- NIST は、すべての RP が audience を確認しなければならない (SHALL) としています。IdP は、特定の RP 向けに限定した Assertion を発行すべきです (SHOULD)。
- IdP が署名し、RP が期待する IdP の鍵で検証することは FAL1 から必要です。
- この考え方は、07 章のリソースサーバーの aud 検証、SAML の AudienceRestriction、OIDC の aud に共通です。

### 出典

- [NIST SP 800-63C-4 Audience Restriction](https://pages.nist.gov/800-63-4/sp800-63c.html#audience-restriction) — 宛先の確認
- [NIST SP 800-63C-4 Injection Protection](https://pages.nist.gov/800-63-4/sp800-63c.html#injection-protection) — 注入対策

### 問題

Q: RP が Assertion の audience を確認する目的は？
- [x] 他の RP 向けの Assertion の注入と再生を防ぐ
- [ ] Assertion を短くする
- [ ] 利用者の同意を取る
- [ ] IdP の鍵を更新する
A: 自分宛てでない Assertion を拒否することで、他の RP 向けに発行されたものを流用する攻撃を避けられます。

## federation-design-4

status: draft

**アカウントのリンク**は、1 つの RP アカウントに複数の federated identifier を結び付けることです。リンクの操作は、**そのアカウントの認証済みセッション**で行わなければなりません (SHALL)。

### スレッド

- NIST は、新しい識別子を結び付ける前に、既存の federated identifier のどれかで認証させることを勧めています (SHOULD)。
- 追加や削除があったときは、利用者に通知します (SHALL)。
- すでにある利用者情報との突き合わせ (アカウントの名寄せ) は別の手順で、要求した属性が利用者を一意に決められることを確かめてから結び付けます。メールアドレスだけを信用しない理由は 02 章の id-token-4 にあります。

### 出典

- [NIST SP 800-63C-4 Account Linking](https://pages.nist.gov/800-63-4/sp800-63c.html#account-linking) — リンクの要件と通知

### 問題

Q: アカウントのリンクで、NIST が求めているのはどれか？
- [x] 認証済みのセッションでリンク操作を行う
- [ ] 同じメールアドレスなら自動で結び付ける
- [ ] リンク後は通知しない
- [ ] IdP が RP のパスワードを引き継ぐ
A: リンクは、そのアカウントとして認証済みのセッションでだけ行います。メールの一致だけで自動で結び付けると、他人のアカウントを乗っ取れる恐れがあります。

## federation-design-5

status: draft

複数の IdP を並べるときは、**利用者が選び、後で思い出せる**画面にします。NIST は、IdP の選択肢の見せ方をユーザーテストで確かめること、IdP ごとの特性を伝えることを勧めています。

### スレッド

- NIST は、利用者が選択肢の多さに迷うことと、アカウントを作った IdP を覚えていられないことを、課題として挙げています。

### 出典

- [NIST SP 800-63C-4 Provide a Clear Means for Selecting and Remembering IdPs](https://pages.nist.gov/800-63-4/sp800-63c.html#provide-a-clear-means-for-selecting-and-remembering-idps) — IdP 選択の UX

### 問題

Q: 複数 IdP を扱う RP が、NIST に沿ってまず確かめるべきことは？
- [x] 利用者が IdP を選び、思い出せる画面になっているか
- [ ] すべての IdP を同じ見た目にすること
- [ ] IdP を 1 つに固定すること
- [ ] IdP の選択を毎回ランダムにすること
A: NIST は、IdP の選択肢の見せ方をユーザーテストで確かめることを勧め、IdP を思い出せない利用者が困ることも指摘しています。
