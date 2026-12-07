---
id: shared-signals
title: 3. セッションをまたぐ信号の共有
---

## まとめ

Q: 共有シグナル (SSF・CAEP・RISC) が解決する問題と、それぞれの役割を説明すると？
- ログイン時点だけでなく、その後の状態変化 (セッションの失効、アカウント停止など) を、連携する相手に知らせる必要がある
- SSF は送信側 (Transmitter) と受信側 (Receiver) がイベントを運ぶ枠組みで、イベントは SET (JWT) で、push か poll で届く
- CAEP は継続的なアクセス評価向けのイベント、RISC はアカウントの危険に関するイベントを定める

## shared-signals-1

status: draft

SSO や OAuth では、ログインした時点の判断が**その後の状態変化に追随できない**。Shared Signals Framework (SSF) は、連携する相手同士が「この利用者に何が起きたか」のイベントを送り合う枠組み。

### スレッド

- イベントを送る側が Transmitter、受ける側が Receiver。両者の間の経路を Event Stream と呼び、送るイベントの種類、配送方法、対象の主体を設定する。
- 主体 (subject principal) は利用者のほか、デバイスやテナント、グループなど。
- SSF 1.0 は OpenID Foundation の Shared Signals ワークグループによる Standards Track 文書で、2025-08-29 付。

### 出典

- [OpenID Shared Signals Framework 1.0](https://openid.net/specs/openid-sharedsignals-framework-1_0.html) — 枠組みの概念 (Section 2、8)

### 問題

Q: SSF の Event Stream が定めるものはどれか。
- [x] 送るイベントの種類、配送方法、対象の主体
- [ ] 利用者のパスワードの強度
- [ ] アクセストークンの署名アルゴリズム
- [ ] 認可コードの有効期間
A: Event Stream は Transmitter から Receiver へのイベントの送り方の設定。認証や OAuth のトークンの仕様ではない。

## shared-signals-2

status: draft

SSF のイベントは **Security Event Token (SET)** という JWT で運ぶ。配送は 2 通りで、Transmitter が送りつける push (RFC 8935) と、Receiver が取りに行く poll (RFC 8936)。

### スレッド

- SET のヘッダーは `typ` を `secevent+jwt` にし、イベントは `events` クレームに入れる。主体は `sub_id` で表す。`sub` と `exp` は入れない。
- Transmitter の設定は `/.well-known/ssf-configuration` で見つけられる。
- Receiver は理解できないフィールドを無視する。

### 出典

- [SSF 1.0 Section 4](https://openid.net/specs/openid-sharedsignals-framework-1_0.html) — SET の形式 (4.1、4.2)
- [SSF 1.0 Section 6](https://openid.net/specs/openid-sharedsignals-framework-1_0.html) — push と poll
- [SSF 1.0 Section 7](https://openid.net/specs/openid-sharedsignals-framework-1_0.html) — Transmitter の探索

### 問題

Q: SSF の poll 配送の説明として正しいものはどれか。
- [x] Receiver が、Transmitter の用意したエンドポイントから SET を取得する
- [ ] Transmitter が、Receiver のエンドポイントへ SET を POST する
- [ ] ブラウザがリダイレクトで SET を運ぶ
- [ ] Receiver と Transmitter が WebSocket で常時接続する
A: poll は RFC 8936 で、Receiver が取りに行く。Transmitter が POST するのは push (RFC 8935)。

## shared-signals-3

status: draft

CAEP (Continuous Access Evaluation Profile) は、**ログイン後もアクセス可否を評価し続ける**ためのイベント群。セッション失効、トークンのクレーム変更、認証情報の変更などを知らせる。

### スレッド

- 主な型は Session Revoked、Token Claims Change、Credential Change、Assurance Level Change、Device Compliance Change。
- 例: ユーザーが複数の地域から同時にアクセスしてポリシー違反になったら、Session Revoked で相手のセッションを終わらせる。
- 例: デバイスが信頼する場所を出て非準拠になったら、Device Compliance Change を送る。

### 出典

- [OpenID CAEP 1.0](https://openid.net/specs/openid-caep-1_0.html) — イベント型と例 (Section 3)

### 問題

Q: CAEP の Session Revoked が表すものはどれか。
- [x] 対象の主体のセッションが失効したこと
- [ ] パスワードが漏えいしたこと
- [ ] アカウントが完全に削除されたこと
- [ ] メールアドレスが別の人に割り当てられたこと
A: 3 つ目以降はアカウントの危険に関する RISC 側のイベント (漏えいは Credential Compromise、削除は Account Purged、再割り当ては Identifier Recycled)。

## shared-signals-4

status: draft

RISC (Risk Incident Sharing and Coordination) は、**アカウントに起きた危険をほかのサービスに知らせる**イベント群。連携先が自分のところの対応 (再認証、凍結など) を取れる。

### スレッド

- 例: Account Disabled (理由に `hijacking` など)、Account Purged、Credential Compromise (`credential_type` が必須)、Identifier Changed、Identifier Recycled、Recovery Activated。
- Identifier Changed は、その識別子 (メールや電話) の権威を持つ側だけが送るべきとされる。
- RISC 側の Sessions Revoked は非推奨で、新規の実装は CAEP の `session-revoked` を使う。

### 出典

- [OpenID RISC Profile 1.0](https://openid.net/specs/openid-risc-1_0.html) — イベント型と非推奨の注記 (Section 2)

### 問題

Q: 新規実装でセッションの失効を伝えるときに使うべきなのはどれか。
- [x] CAEP の `session-revoked`
- [ ] RISC の Sessions Revoked
- [ ] RISC の Account Purged
- [ ] CAEP の Credential Change
A: RISC の Sessions Revoked は非推奨で、CAEP の `session-revoked` を使う。Account Purged はアカウント削除、Credential Change は認証情報の変更を表す。
