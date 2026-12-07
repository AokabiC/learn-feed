---
id: proofing
title: 4. 身元確認と登録
---

## まとめ

Q: 身元確認から登録までの流れと、日本のオンライン本人確認の位置づけを説明すると？
- 身元確認は、識別 (resolution)・証拠の検証 (validation)・本人との結びつけ (verification) に分かれる
- 証拠には強さ (fair・strong・superior) があり、IAL ごとに必要な水準が違う
- 登録では、認証器をアカウントに binding し、検証済みの宛先へ通知する
- 日本の犯罪収益移転防止法では、ホ・ヘ・ト方式などオンラインで完結する本人確認の方法が定められている

## proofing-1

status: draft

NIST SP 800-63A-4 は、身元確認を 3 つの工程に分ける。**識別 (resolution)** は集団の中で一意な人かを調べ、**検証 (validation)** は証拠と属性が本物か確かめ、**本人確認 (verification)** は検証した身元と、目の前の申請者を結びつける。

### スレッド

- 本人確認の方法には、確認コード、顔画像の比較、生体の自動比較、取引の確認などがある
- 知識ベースの本人確認 (KBV) と知識ベース認証 (KBA) は、身元確認に使ってはいけない (SHALL NOT)
- 手続きの形は 4 種類。リモートか対面か、担当者が立ち会うか自動かで分ける

### 出典

- [NIST SP 800-63A-4 Section 2.3](https://pages.nist.gov/800-63-4/sp800-63a.html#resolve) — 識別
- [NIST SP 800-63A-4 Section 2.5](https://pages.nist.gov/800-63-4/sp800-63a.html#identity-verification) — 本人確認の方法と KBV の禁止
- [NIST SP 800-63A-4 Section 2.1.3](https://pages.nist.gov/800-63-4/sp800-63a.html#ProofingTypes) — 手続きの 4 種類

### 問題

Q: NIST で、身元確認の本人確認に使ってはいけないのは。
- [x] 知識ベースの本人確認 (KBV)
- [ ] 確認コード
- [ ] 顔画像の比較
- [ ] 取引の確認

A: KBV と KBA は身元確認に使えない (SHALL NOT)。残りは、本人確認の方法として挙げられている。

## proofing-2

status: draft

身元確認で使う**証拠**には強さがあり、fair、strong、superior の順に条件が厳しくなる。superior は、デジタル署名で暗号的に検証でき、対面の登録で実在を確かめた証拠などが条件に入る。

### スレッド

- strong には、発行手続きが規制当局や公的に説明責任を負う機関の定期的な監督下にあること、顔画像などの生体情報があることが含まれる
- IAL2 は、より多くの証拠と厳密な検証を求める
- どの証拠がどの強さかの例は、SP 800-63A-4 の付録 A にある

### 出典

- [NIST SP 800-63A-4 Section 2.4.1](https://pages.nist.gov/800-63-4/sp800-63a.html#evidence-strength) — 証拠の強さ
- [NIST SP 800-63A-4 Section 1](https://pages.nist.gov/800-63-4/sp800-63a.html#identity-assurance-levels) — IAL2 の説明

### 問題

Q: NIST の証拠の強さを、弱い順に並べたのは。
- [x] fair、strong、superior
- [ ] superior、strong、fair
- [ ] strong、fair、superior
- [ ] fair、superior、strong

A: 条件は fair、strong、superior の順に厳しくなる。

## proofing-3

status: draft

日本では、犯罪収益移転防止法の施行規則第 6 条第 1 項第 1 号が、オンラインで完結する本人確認の方法を定める。**ホ方式**は顔写真付き書類の画像と容貌の画像、**ヘ方式**は書類の IC チップ情報と容貌の画像を受け取る。

### スレッド

- **ト方式**は、1 枚だけ発行される本人確認書類の画像や IC チップ情報に加え、(1) 金融機関などが本人特定事項を確認済みであることの確認、または (2) 確認済みの口座への振込を使う
- 公的個人認証サービスの電子証明書を使う方法も、従前からオンラインで完結できる
- 金融庁の Q&A は、2027 年 3 月 31 日までと 4 月 1 日以降で別紙を分けている。具体的な改正内容は、官報と最新の Q&A で確かめること

### 出典

- [金融庁 犯収法の本人確認 Q&A](https://www.fsa.go.jp/common/law/guide/kakunin-qa.html) — 公的個人認証、2027 年 4 月 1 日の前後で別紙
- [金融庁 2018 年 11 月 30 日の発表](https://www.fsa.go.jp/news/30/sonota/20181130/20181130.html) — ホ・ヘ・ト方式

### 問題

Q: ヘ方式で受け取るものは。
- [x] 書類の IC チップ情報と、容貌の画像
- [ ] 書類の画像と、容貌の画像
- [ ] 書類の写しの郵送
- [ ] 少額の振込の記録のみ

A: ヘ方式は IC チップ情報と容貌の画像。書類の画像と容貌の画像はホ方式。

## proofing-4

status: draft

身元確認に成功したら、**登録 (enrollment)** でアカウントを作り、認証器を身元に **binding** する。申請者の検証済みの宛先に、通知も送る。

### スレッド

- アカウントには、検証済みの宛先が少なくとも 1 つ必要
- CSP は不正対策のプログラムを持つ。すべての身元確認で、死亡記録の照会が必須
- 生体情報の収集には、明示的な同意が必要。リモート収集には提示攻撃検知が必要
- 顔画像の照合のような生体の利用は、人口集団ごとの性能差にも制限がある

### 出典

- [NIST SP 800-63A-4 Section 5](https://pages.nist.gov/800-63-4/sp800-63a.html#accounts) — 登録と binding
- [NIST SP 800-63A-4 Section 3.2](https://pages.nist.gov/800-63-4/sp800-63a.html#FraudMgmt) — 不正管理と死亡記録の照会
- [NIST SP 800-63A-4 Section 3.1.11](https://pages.nist.gov/800-63-4/sp800-63a.html#ProofBios) — 生体情報の同意と性能

### 問題

Q: 身元確認で、生体情報を集めるときに必要なのは。
- [x] 申請者全員からの明示的な同意
- [ ] 同意なしで収集して通知する
- [ ] 提示攻撃検知は常に不要
- [ ] 対面のときだけ同意を取る

A: CSP は全申請者から明示的な同意を得る。リモートでは提示攻撃検知も必要。
