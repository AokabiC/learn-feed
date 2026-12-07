---
id: modern
title: "7. OAuth 2.1 と Security BCP"
---

## まとめ

Q: OAuth 2.1 と Security BCP (RFC 9700) が OAuth 2.0 から変えた点を説明すると？
- OAuth 2.1 はドラフトで、2.0 のベストプラクティスを 1 つにまとめる
- PKCE 必須、リダイレクト URI の完全一致、インプリシットと ROPC の廃止
- RFC 9700 は発行済みの BCP で、実装はまずこちらに従う

## modern-1

status: draft

**OAuth 2.1** は、OAuth 2.0 と、その後に積み重なったベストプラクティスを 1 つの仕様にまとめる取り組みです。現時点ではまだ**ドラフト**で、承認されれば RFC 6749 と 6750 を置き換える (Obsoletes) 予定です。

### スレッド

- 取り込まれる内容は、PKCE の必須化、リダイレクト URI の完全一致、インプリシットと ROPC の削除などです。
- 仕様として固定されていないため、「OAuth 2.1 で必須」と書くときは、ドラフトの記述であることを区別します。
- 今すぐ従うべき拠り所は、RFC として発行済みの RFC 9700 です。

### 出典

- [draft-ietf-oauth-v2-1-17](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-17) — ドラフトの状態と、置き換え対象
- [draft-ietf-oauth-v2-1-17 Section 10.1](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-17#section-10.1) — インプリシットの削除 (ドラフト)

### 問題

Q: OAuth 2.1 の現在の位置づけとして正しいのはどれか？
- [x] まだドラフトで、承認されれば 6749 などを置き換える
- [ ] すでに RFC として発行されている
- [ ] OAuth 2.0 と別の独立したプロトコルである
- [ ] OpenID Connect の後継規格である
A: draft-ietf-oauth-v2-1 は、ドラフトの段階です。2.0 の内容とベストプラクティスを統合するもので、新しいプロトコルではありません。

## modern-2

status: draft

**RFC 9700** (OAuth 2.0 Security BCP) は、発行済みのベストプラクティスです。PKCE、完全一致のリダイレクト、mix-up 対策、送信者制約トークンなどを、必須 (MUST) と推奨 (SHOULD) に分けて示しています。

### スレッド

- 必須の例: public client の PKCE、ROPC の禁止 (MUST NOT)、リソースサーバーの aud 検証、複数の認可サーバーでの mix-up 対策。
- 推奨の例: インプリシットの不使用 (SHOULD NOT)、アクセストークンの送信者制約、メタデータ (RFC 8414) の公開、非対称なクライアント認証。
- 認可エンドポイントでは CORS に対応してはなりません (MUST NOT)。

### 出典

- [RFC 9700 Section 2](https://www.rfc-editor.org/rfc/rfc9700#section-2) — 推奨事項の一覧と、MUST / SHOULD の区別

### 問題

Q: RFC 9700 で推奨 (SHOULD NOT) にとどまり、禁止 (MUST NOT) ではないのはどれか？
- [x] インプリシットグラントの使用
- [ ] ROPC グラントの使用
- [ ] http のリダイレクト URI (ループバックを除く)
- [ ] 認可エンドポイントでの CORS 対応
A: インプリシットは SHOULD NOT、ROPC は MUST NOT です。OAuth 2.1 ドラフトはどちらも削除しています。

## modern-3

status: draft

**もう使わない方式**を整理します。ROPC は禁止、インプリシットは非推奨で、どちらも OAuth 2.1 ドラフトから削除されています。代わりに、認可コード + PKCE を使います。

### スレッド

- インプリシットは、認可レスポンスでアクセストークンを直接返します。リフレッシュトークンも、クライアント認証もありません。
- RFC 6749 の 10.16 は、インプリシットでアクセストークンを流用した成りすましを指摘しています。トークンがクライアント向けに発行されたかを確かめる手段 (オーディエンス制限など) がないと、認証には使ってはなりません。
- ブラウザだけの構成では、認可コード + PKCE が代替で、さらに堅くするなら BFF です。

### 出典

- [RFC 6749 Section 10.16](https://www.rfc-editor.org/rfc/rfc6749#section-10.16) — インプリシットでの成りすまし
- [RFC 9700 Section 2.1.2](https://www.rfc-editor.org/rfc/rfc9700#section-2.1.2) — インプリシットを使わない

### 問題

Q: インプリシットグラントの代わりに推奨される方式は？
- [x] 認可コードフロー + PKCE
- [ ] ROPC グラント
- [ ] client credentials グラント
- [ ] 平文パスワードを送る Basic 認証
A: トークンをブラウザ経由で返さない認可コードフローに PKCE を付ける方式が代替です。ROPC は禁止、client credentials は利用者のいない用途向けです。
