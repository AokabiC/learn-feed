---
id: sync-hybrid
title: 5. 同期とハイブリッド
---

## まとめ

Q: 同期型パスキーとハイブリッド転送はどう扱うか？
- BE と BS のフラグで、同期の有無と状態が分かる
- 同期型は AAL2 まで。AAL3 の要件を満たさない
- ハイブリッドは QR コードと近接確認で別端末のパスキーを使う

## sync-hybrid-1

status: draft

認証データの BE (ビット 3) はバックアップ可能か、BS (ビット 4) はバックアップ済みかを示す。0/0 は単一端末、1/0 は複数端末対応でバックアップなし、1/1 はバックアップ済み。0/1 は許されない。

### スレッド

- 単一端末の資格情報は端末紛失に弱いため、追加の認証器や回復手段を用意する (SHOULD)
- BS が 0 から 1 に変わったら、パスワードの削除を促してもよい (MAY)
- BE は変わってはならず、サーバーは検証する

### 出典

- [W3C WebAuthn L3 6.1.3 Credential Backup State](https://www.w3.org/TR/webauthn-3/#sctn-credential-backup) — BE と BS
- [W3C WebAuthn L3 6.1 Authenticator Data](https://www.w3.org/TR/webauthn-3/#sctn-authenticator-data) — フラグのビット

### 問題

Q: BE=1、BS=1 の意味は？
- [x] 複数端末対応で、バックアップ済み
- [ ] 単一端末
- [ ] 許されない組み合わせ
- [ ] 複数端末対応だがバックアップなし
A: 0/1 が許されない組み合わせ。

## sync-hybrid-2

status: draft

NIST SP 800-63B-4 付録 B は、同期型認証器を AAL2 では認めるが、AAL3 の非エクスポート要件に反するため AAL3 では使えないとする。検証側は UV を確認する (SHALL)。

### スレッド

- 一般向けのアプリでは、BS を受け入れの条件にしない
- リスクは、共有、同期基盤の侵害、クラウドアカウントの回復の弱さ、失効の難しさ
- 対策は、複数の認証器の紐づけと、回復時のユーザー通知

### 出典

- [NIST SP 800-63B-4 Appendix B Syncable Authenticators](https://pages.nist.gov/800-63-4/sp800-63b/syncable/#appB) — 条件とリスク

### 問題

Q: 同期型パスキーが満たせない NIST の保証レベルは？
- [x] AAL3
- [ ] AAL1
- [ ] AAL2
- [ ] すべて満たす
A: 同期でエクスポートされるため、非エクスポート要件に反する。

## sync-hybrid-3

status: draft

ハイブリッド転送 (cross-device authentication) は、PC の画面の QR コードをスマホで読み、BLE の広告で近接を確認し、トンネルサービス経由で通信する。スマホのパスキーで PC にログインできる。

### スレッド

- 近接確認がなければ、QR コードを使うログインはフィッシングされうる
- 残る脅威は、近くにいる BLE の受信者
- 2 回目以降は QR コードを省略できる場合がある

### 出典

- [A Tour of WebAuthn: Hybrid transport](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#hybrid-transport) — 仕組みと脅威
- [passkeys.dev Terms](https://passkeys.dev/docs/reference/terms/) — CDA

### 問題

Q: ハイブリッド転送で近接確認に使うのは？
- [x] BLE の広告
- [ ] NFC のみ
- [ ] GPS
- [ ] IP アドレス
A: 近接が確認できないと、QR によるフィッシングを防げない。

## sync-hybrid-4

status: draft

CTAP 2.2 の 11.5 でハイブリッド転送が定義される。QR コードは `FIDO:/` で始まる URI で、CBOR のマップに P-256 の公開鍵、16 バイトの秘密、フローのヒントが入る。

### スレッド

- CTAP 2.2 は 2025-07-14 に Proposed Standard になった
- ヒントは ga (認証)、mc (登録)、dcp、dci
- 利用者は仕様を直接扱う必要はなく、ブラウザと OS が実装する

### 出典

- [FIDO CTAP 2.2](https://fidoalliance.org/specs/fido-v2.2-ps-20250714/fido-client-to-authenticator-protocol-v2.2-ps-20250714.html) — ハイブリッドの定義

### 問題

Q: ハイブリッドの QR コードの URI は何で始まる？
- [x] FIDO:/
- [ ] https://
- [ ] otpauth://
- [ ] webauthn:
A: CBOR 化した情報を数字にして載せる。
