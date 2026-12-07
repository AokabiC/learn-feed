---
id: pqc
title: 7. 耐量子計算機暗号と認証
---

## まとめ

Q: NIST が 2024 年に標準化した耐量子の 3 つの規格の役割と、移行の位置づけを説明すると？
- FIPS 203 (ML-KEM) は鍵の共有、FIPS 204 (ML-DSA) と FIPS 205 (SLH-DSA) は署名
- 将来の量子計算機に耐えると期待される方式で、NIST は今から使うべきとしている
- 量子に脆弱な方式からの移行は NIST IR 8547 が扱う

## pqc-1

status: draft

NIST は 2024-08-13 に**耐量子の 3 つの規格**を出した。FIPS 203 (ML-KEM)、FIPS 204 (ML-DSA)、FIPS 205 (SLH-DSA)。量子計算機でも破られにくいと考えられている方式。

### スレッド

- NIST は、ML-DSA、SLH-DSA、ML-KEM が大半の導入の基礎になるとし、「今から使える、使うべき」と述べている。
- 別の方式 HQC と Falcon も、標準化に向けて選定されて進行中。

### 出典

- [NIST PQC プロジェクト](https://csrc.nist.gov/projects/post-quantum-cryptography) — 3 規格と NIST の見解
- [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) — 公開日

### 問題

Q: 2024 年に NIST が出した耐量子規格の組み合わせとして正しいものはどれか。
- [x] FIPS 203・204・205
- [ ] FIPS 140-3・186-5・197
- [ ] FIPS 180-4・202・198
- [ ] FIPS 201-3・203・206
A: 2024-08-13 に FIPS 203 (ML-KEM)、204 (ML-DSA)、205 (SLH-DSA) が発行された。

## pqc-2

status: draft

3 つは役割が違う。**ML-KEM は鍵の共有 (KEM)**、**ML-DSA と SLH-DSA は署名**。認証との関係が深いのは署名で、署名者の認証と改ざん検出に使う。

### スレッド

- ML-KEM は、2 者が公開された経路で共有秘密鍵を合意するための方式。安全性は Module-LWE の困難さに基づく。
- ML-DSA は署名の生成と検証で、改ざん検出・署名者の認証・否認防止を提供する。
- SLH-DSA は SPHINCS+ に基づくステートレスなハッシュベース署名。
- JWT や WebAuthn などへの組み込みの状態は、本稿では確かめていないので断定しない。

### 出典

- [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) — ML-KEM の目的
- [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) — ML-DSA の目的
- [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final) — SLH-DSA の由来

### 問題

Q: ML-KEM の用途はどれか。
- [x] 2 者が共有秘密鍵を合意する
- [ ] ドキュメントにデジタル署名する
- [ ] パスワードをハッシュ化して保存する
- [ ] ワンタイムパスワードを生成する
A: ML-KEM は鍵カプセル化メカニズム。署名は ML-DSA と SLH-DSA。

## pqc-3

status: draft

NIST IR 8547 は、**量子に脆弱な方式から耐量子の方式へ移る方針**を示す。最終版は 2026 年 10 月。移行の期限の数値は、本文を確かめられていないので書かない。

### スレッド

- 文書は、量子に脆弱な既存の標準と、移行先の耐量子の標準を整理するもの。
- 最終版は米国の大統領令 14412 と OMB メモ M-26-15 を支える位置づけ。
- FIPS 203 のページには、修正予定の問題があるという注記 (2025-11-17 付) がある。規格の版は常に確認する。

### 出典

- [NIST IR 8547 (Final)](https://csrc.nist.gov/pubs/ir/8547/final) — 状態・目的
- [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) — 修正予定の注記

### 問題

Q: NIST IR 8547 が扱う内容はどれか。
- [x] 量子に脆弱な方式から耐量子の方式への移行
- [ ] パスワードの長さの最小値
- [ ] OAuth のトークンの有効期限
- [ ] パスキーの登録手順
A: IR 8547 は耐量子の標準への移行を扱う。ほかは別の文書の範囲。
