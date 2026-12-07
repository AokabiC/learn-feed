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

status: reviewed

アテステーションは、認証器の出自や性質を示す暗号学的証明を登録時に添える仕組みである。RP は attestation で none (既定)、indirect、direct、enterprise の 4 つを指定できる。認証器の種類はプライバシー情報になり得るため、既定は証明を求めない none である。

### スレッド

- none はアテステーションを求めない。プライバシーに配慮した既定である
- indirect はクライアントが証明を匿名化または置き換えてよい指定である
- direct は認証器が生成した証明をそのまま受け取る指定である
- enterprise は組織の管理下にある認証器を識別するための指定である

### 出典

- [W3C WebAuthn L3 5.4.7 Attestation Conveyance Preference Enumeration](https://www.w3.org/TR/webauthn-3/#enum-attestation-convey) — none、indirect、direct、enterprise の 4 つの指定と既定値 none

### 問題

Q: attestation の既定値は？
- [x] none
- [ ] direct
- [ ] indirect
- [ ] enterprise
A: プライバシー保護のため、証明を求めない none が既定値である。direct や indirect、enterprise はいずれも認証器からの証明を明示的に求める設定であり、既定ではない。

## attestation-2

status: reviewed

アテステーションの種別は Basic、Self、AttCA、AnonCA、None の 5 つである。ただし W3C は、アテステーション単独では中間者攻撃を防げないと注意している (13.4.4)。利用者が意図した認証器が生成した証明か、攻撃者の認証器が生成した証明かまでは検証できないためである。

### スレッド

- Android SafetyNet のアテステーション形式は WebAuthn L3 で非推奨となっている
- 検証には認証器メーカーのメタデータや信頼ルートが必要である
- 信頼できない値を前提に許可判定をしてはならない

### 出典

- [W3C WebAuthn L3 6.5.3 Attestation Types](https://www.w3.org/TR/webauthn-3/#sctn-attestation-types) — Basic、Self、AttCA、AnonCA、None の 5 種別
- [W3C WebAuthn L3 8.5 Android SafetyNet Attestation Statement Format](https://www.w3.org/TR/webauthn-3/#sctn-android-safetynet-attestation) — Android SafetyNet 形式の非推奨
- [W3C WebAuthn L3 13.4.4 Attestation Limitations](https://www.w3.org/TR/webauthn-3/#sctn-attestation-limitations) — 単独では中間者攻撃を防げない限界

### 問題

Q: W3C が述べるアテステーションの限界は？
- [x] 単独では中間者攻撃を防げない
- [ ] 証明は常に偽造できてしまう
- [ ] 認証器の秘密鍵を漏らしてしまう
- [ ] 使うと資格情報を登録できない
A: アテステーションは認証器の出自を示すのみで、利用者が意図した認証器からの証明か中間者攻撃によるものかは区別できない。正しく検証すれば常に偽造できるわけではなく、秘密鍵を漏らす仕組みでもない。

## attestation-3

status: reviewed

アテステーションを求めると認証器のモデルが分かるため、プライバシーや利用可能性に影響する。NIST は広範な公開向けアプリで、アテステーションがないことを理由に同期型認証器の使用を妨げるべきでない (SHOULD NOT) とする。消費者向け製品では対応が限られ、必須にするとフィッシングに弱い認証手段へ利用者が流れる恐れがあるためである。

### スレッド

- 企業向けでは enterprise アテステーションで、管理された認証器だけを許可できる
- 要件が明確なときだけ direct を使う
- アテステーションを求めるほど、利用できる認証器が減る

### 出典

- [NIST SP 800-63B-4 Appendix B Syncable Authenticators](https://pages.nist.gov/800-63-4/sp800-63b/syncable/#appB) — 公開向けアプリでの同期型認証器とアテステーションの扱い (SHOULD NOT)
- [A Tour of WebAuthn: Enterprise attestation](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#enterprise-attestation) — 企業向けアテステーションの運用

### 問題

Q: 一般向けのアプリでの NIST の推奨は？
- [x] アテステーションがなくても拒否しない
- [ ] すべての登録で direct を必須にする
- [ ] アテステーションの検証を必須にする
- [ ] 同期型認証器の利用をすべて禁止する
A: 消費者向け製品ではアテステーション対応が限られ、必須にするとフィッシングに弱い認証手段へ利用者が移る恐れがある。direct やアテステーションを必須にしたり、同期型認証器を禁止したりするのは公開向けアプリの推奨に反する。

## attestation-4

status: reviewed

拡張 (extensions) は登録や認証時に追加機能を要求する仕組みである。credProps は資格情報の性質、prf は鍵導出、largeBlob は大きなデータの保存に使う。すべての拡張はクライアントと認証器の双方で任意 (OPTIONAL) のため、RP は未要求の拡張が返ることと、要求した拡張が処理されないことの両方に備えなければならない (MUST)。

### スレッド

- 拡張の結果は無条件に信頼せず、未対応でも動くように設計する
- AAGUID は認証器のモデルを示し、パスキープロバイダーの識別に使える
- 拡張の対応状況はブラウザや認証器ごとに異なる

### 出典

- [W3C WebAuthn L3 7.1 Registering a New Credential](https://www.w3.org/TR/webauthn-3/#sctn-registering-a-new-credential) — 未要求の拡張と未処理の拡張に備える MUST 要件
- [W3C WebAuthn L3 10 Defined Extensions](https://www.w3.org/TR/webauthn-3/#sctn-defined-extensions) — credProps、prf、largeBlob の定義
- [A Tour of WebAuthn: Attestation](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#attestation-1) — AAGUID による認証器モデルやパスキープロバイダーの識別

### 問題

Q: RP が拡張について備えるべきことは？
- [x] 未要求の拡張が返ることや、要求した拡張が未処理になること
- [ ] 要求したすべての拡張の結果が必ず返ってくることを前提にする
- [ ] ブラウザと認証器が仕様上のすべての拡張に対応していること
- [ ] 拡張の出力がすべて暗号化されて返ってくることを前提にする
A: すべての拡張はクライアントと認証器の双方で任意 (OPTIONAL) であり、仕様は未要求の拡張が返る場合と要求した拡張が処理されない場合への対応を MUST としている。全拡張の対応や返却、常時暗号化を前提にすることはできない。
