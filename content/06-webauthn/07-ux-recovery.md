---
id: ux-recovery
title: 7. 導入と回復の設計
---

## まとめ

Q: パスキーを実際に導入するときの設計は？
- 強い認証のあとに登録を促し、複数登録と管理画面を用意する
- 紛失に備えた回復手段を設計する。ここが最も狙われやすい
- パスワードを廃止するかは、BS の状態と回復手段を見て決める

## ux-recovery-1

status: draft

登録の促しは、強い認証でログインしたあとに行う。passkeys.dev は、isUserVerifyingPlatformAuthenticatorAvailable で対応を確認し、authenticatorAttachment でクロスデバイスの利用を判別する。

### スレッド

- 拒否されたら繰り返し促さない
- 登録後に、いつでもパスキーでログインできることを示す
- クロスデバイスの場合は、端末に保存する案内を出す

### 出典

- [passkeys.dev Bootstrapping](https://passkeys.dev/docs/use-cases/bootstrapping/) — 導入の流れ

### 問題

Q: 登録を促すタイミングとして適切なのは？
- [x] 強い認証でログインした後
- [ ] 初回アクセス時
- [ ] ログアウト時
- [ ] 認証前
A: 本人確認がされた状態で行う。

## ux-recovery-2

status: draft

1 つのアカウントに複数のパスキーを登録できるようにし、一覧と名前、削除の画面を用意する。AAGUID でプロバイダーを表示できる。

### スレッド

- 最後の 1 つを消す操作は、回復手段があるか確認する
- 端末を失ったとき、同期されていない単一端末のパスキーだけだと詰む
- 追加の認証器の登録を促す

### 出典

- [A Tour of WebAuthn: The server side](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#the-server-side) — 複数のパスキー
- [W3C WebAuthn L3 6.1.3 Credential Backup State](https://www.w3.org/TR/webauthn-3/#sctn-credential-backup) — 単一端末の注意

### 問題

Q: 単一端末のパスキーだけを持つ利用者に必要なのは？
- [x] 追加の認証器や回復手段
- [ ] 何もしない
- [ ] パスワードを必ず削除
- [ ] 登録を禁止
A: 端末の紛失で、アカウントに入れなくなるため。

## ux-recovery-3

status: draft

回復手段は攻撃者の入口になる。パスキーが強くても、弱い回復手段 (SMS やメールだけ) があると、そこが最弱点になる。NIST は、クラウドアカウントの回復の弱さを同期型のリスクに挙げる。

### スレッド

- 回復時は利用者に通知する (NIST の緩和策)
- 回復の強さは、別の認証手段との組み合わせで決める
- アカウント回復の詳細は他のトピックで扱う

### 出典

- [NIST SP 800-63B-4 Appendix B Syncable Authenticators](https://pages.nist.gov/800-63-4/sp800-63b/syncable/#appB) — リスクと緩和策

### 問題

Q: 回復手段の設計で最も重要なのは？
- [x] 最も弱い手段が全体の強さになる
- [ ] 回復手段は不要
- [ ] SMS だけで十分
- [ ] 回復は常に自動
A: 弱い回復手段が攻撃の入口になる。

## ux-recovery-4

status: draft

パスワードを廃止するかは慎重に決める。W3C は、BS が 0 から 1 に変わったときにパスワードの削除を促してもよい (MAY) とする。A Tour of WebAuthn も、BE と BS を見て判断するよう勧める。

### スレッド

- 同期されている (BS=1) ことが、回復できる根拠の 1 つになる
- 同期されない資格情報だけの場合は、他の手段を残す
- 移行期は、パスワードとの併用になる

### 出典

- [W3C WebAuthn L3 6.1.3 Credential Backup State](https://www.w3.org/TR/webauthn-3/#sctn-credential-backup) — 促してよい条件
- [A Tour of WebAuthn: The server side](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#the-server-side) — BE と BS の使い方

### 問題

Q: パスワード削除を促してよい目安は？
- [x] BS が 0 から 1 に変わったとき
- [ ] 登録の直後に必ず
- [ ] BE が 0 のとき
- [ ] 何もしないとき
A: バックアップされた時点で、端末紛失に強くなる。

## ux-recovery-5

status: draft

Signal API で、サーバーの状態をクライアントに伝えられる。signalUnknownCredential は削除済みの資格情報、signalAllAcceptedCredentials は有効な一覧、signalCurrentUserDetails はユーザー名の更新を伝える。

### スレッド

- 利用者が削除したパスキーが、パスキープロバイダーに残り続けるのを防ぐ
- A Tour of WebAuthn の執筆時点では Signal API は未整備で、「パスキーのリセット」ボタンを勧めていた
- 対応はブラウザとプロバイダー次第

### 出典

- [W3C WebAuthn L3 Signal Methods](https://www.w3.org/TR/webauthn-3/#sctn-signal-methods) — Signal API
- [A Tour of WebAuthn: The server side](https://imperialviolet.org/tourofwebauthn/tourofwebauthn.html#the-server-side) — リセットの考え方

### 問題

Q: signalUnknownCredential の用途は？
- [x] サーバーが削除した資格情報をクライアントに知らせる
- [ ] 新しい鍵の作成
- [ ] パスワードの送信
- [ ] 署名の検証
A: 古いパスキーが候補に出続けるのを防ぐ。
