---
id: attestation
title: 6. アテステーションと拡張
---

## まとめ

Q: アテステーションは何のために使い、どこまで信用できるか？
- 登録時に、認証器の出自を証明する情報をサーバーに渡す仕組み
- 既定は none で、一般向けのアプリは求めないことが多い
- 拡張は結果を保証しない。RP は返らない場合に備える

## attestation-1

status: draft

アテステーションは、認証器が自分の種類を示す証明を登録時に添える仕組み。attestation の指定は none (既定)、indirect、direct、enterprise の 4 つ。

### スレッド

- none はアテステーションを求めない。プライバシーに配慮した既定
- direct は認証器の証明をそのまま受け取る
- enterprise は組織の管理下の認証器を識別するためのもの

### 出典

- [W3C WebAuthn L3 6.5 Attestation Types](https://www.w3.org/TR/webauthn-3/#sctn-attestation-types) — 種類

### 問題

Q: attestation の既定値は？
- [x] none
- [ ] direct
- [ ] indirect
- [ ] enterprise
A: 求めない設定が既定。

## attestation-2

status: draft

アテステーションの種類は Basic、Self、AttCA、AnonCA、None。W3C は、アテステーションだけでは中間者攻撃を防げないと注意する (13.4.4)。

### スレッド

- Android SafetyNet のアテステーション形式は非推奨
- 検証には認証器メーカーのメタデータや信頼ルートが必要
- 信頼できない値を前提に許可判定をしない

### 出典

- [W3C WebAuthn L3 6.5 Attestation Types](https://www.w3.org/TR/webauthn-3/#sctn-attestation-types) — 種類
- [W3C WebAuthn L3 13.4.4 Attestation Limitations](https://www.w3.org/TR/webauthn-3/#sctn-attestation-limitations) — 限界

### 問題

Q: W3C が述べるアテステーションの限界は？
- [x] 中間者攻撃を単独では防げない
- [ ] 常に偽造できる
- [ ] 秘密鍵を漏らす
- [ ] 使うと登録できなくなる
A: アテステーションは出自の確認で、通信路の保護ではない。

## attestation-3

status: draft

プライバシーの観点で、アテステーションを求めると認証器のモデルが分かる。NIST は、公開向けのアプリでは、アテステーションがないことを理由に使用を拒否すべきでない (SHOULD NOT) とする。

### スレッド

- 企業向けでは enterprise アテステーションで、管理された認証器だけを許可できる
- 要件が明確なときだけ direct を使う
- 求めるほど、利用できる認証器が減る

### 出典

- [NIST SP 800-63B-4 Appendix B Syncable Authenticators](https://pages.nist.gov/800-63-4/sp800-63b/syncable/#appB) — 公開アプリでの扱い
- [A Tour of WebAuthn: Enterprise attestation](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#enterprise-attestation) — 企業向け

### 問題

Q: 一般向けのアプリでの NIST の推奨は？
- [x] アテステーションがないことを理由に拒否しない
- [ ] 必ず direct を要求する
- [ ] アテステーションを必須にする
- [ ] 同期型を禁止する
A: 利用可能な認証器を狭めないため。

## attestation-4

status: draft

拡張 (extensions) は追加機能を要求する仕組み。credProps は資格情報の性質、prf は鍵導出、largeBlob は大きなデータの保存。RP は、要求しない拡張が返ることと、要求した拡張が処理されないことに備えなければならない (MUST)。

### スレッド

- 結果は無条件に信頼せず、未対応でも動くようにする
- AAGUID は認証器の種類を示し、パスキープロバイダーの識別に使える
- 拡張の対応状況はブラウザごとに異なる

### 出典

- [W3C WebAuthn L3 10 Defined Extensions](https://www.w3.org/TR/webauthn-3/#sctn-defined-extensions) — credProps、prf、largeBlob
- [A Tour of WebAuthn: Attestation](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#attestation-1) — AAGUID

### 問題

Q: RP が拡張について備えるべきことは？
- [x] 要求していない拡張が返る、要求した拡張が処理されない
- [ ] 必ず全拡張が返る
- [ ] 拡張は使えない
- [ ] 拡張は常に暗号化される
A: 仕様が MUST として求める。
