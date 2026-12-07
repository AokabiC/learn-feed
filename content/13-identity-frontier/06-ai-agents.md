---
id: ai-agents
title: 6. AI エージェントの認可
---

## まとめ

Q: MCP の認可が、OAuth のどの仕様をどう組み合わせて、何を防いでいるかを説明すると？
- MCP サーバーは OAuth のリソースサーバーで、MCP クライアントは OAuth クライアント
- 保護リソースメタデータ (RFC 9728) で認可サーバーを見つけ、`resource` (RFC 8707) でトークンの宛先を固定する
- トークンの宛先検証とトークンの素通し (passthrough) の禁止で、トークンの流用と confused deputy を防ぐ

## ai-agents-1

status: draft

MCP (Model Context Protocol) の認可は、**HTTP の MCP サーバーを OAuth のリソースサーバー、MCP クライアントを OAuth クライアントとして扱う**。新しい認可を作らず、既存の OAuth を組み合わせる。

### スレッド

- 認可は OPTIONAL。HTTP 系のトランスポートは本仕様に従うべき (SHOULD) で、STDIO は従わず環境から資格情報を取る。
- 土台は OAuth 2.1 の IETF ドラフト (確認した 2025-11-25 版は draft-ietf-oauth-v2-1-13)、RFC 8414、RFC 9728 など。OAuth 2.1 は RFC になっていない。
- 本章は 2025-11-25 版の仕様に基づく。

### 出典

- [MCP Authorization (2025-11-25)](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization) — 役割・要件・標準との関係

### 問題

Q: MCP の認可仕様で、MCP サーバーの OAuth 上の役割はどれか。
- [x] リソースサーバー
- [ ] OAuth クライアント
- [ ] 認可サーバー
- [ ] リソースオーナー
A: MCP サーバーはトークンを受けるリソースサーバー。MCP クライアントが OAuth クライアント。

## ai-agents-2

status: draft

クライアントは事前に認可サーバーを知らない。MCP サーバーは **RFC 9728 の保護リソースメタデータ**で、`authorization_servers` を教える。401 の `WWW-Authenticate` の `resource_metadata` か、well-known の URI で見つける。

### スレッド

- RFC 9728 は、リソースサーバーが能力と関連する認可サーバーを機械可読に公開する標準の方法を与える。
- MCP サーバーは RFC 9728 を実装しなければならず、`authorization_servers` に 1 つ以上を入れる。クライアントも、これで認可サーバーを探さなければならない。
- 認可サーバーのメタデータは RFC 8414 か OpenID Connect Discovery で取る。

### 出典

- [RFC 9728 Section 2](https://www.rfc-editor.org/rfc/rfc9728#section-2) — authorization_servers
- [RFC 9728 Section 5](https://www.rfc-editor.org/rfc/rfc9728#section-5) — WWW-Authenticate の resource_metadata
- [MCP Authorization (2025-11-25)](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization#authorization-server-discovery) — 探索の要件

### 問題

Q: MCP クライアントは、認可サーバーをどうやって見つけるか。
- [x] MCP サーバーの保護リソースメタデータの `authorization_servers` から
- [ ] クライアントに固定された認可サーバーの URL から
- [ ] ユーザーが毎回 URL を入力して
- [ ] DNS の TXT レコードから
A: MCP 仕様は RFC 9728 の保護リソースメタデータでの探索を求める。

## ai-agents-3

status: draft

MCP クライアントは、認可要求とトークン要求に **`resource` パラメーター (RFC 8707) を必ず付け**、トークンの宛先を MCP サーバーに固定する。MCP サーバーは、自分宛てでないトークンを受けてはならない。

### スレッド

- RFC 8707 の目的は、トークンを特定のリソースに限定すること。特定リソース向けのトークンは、別のリソースに持ち込んで使えない。
- MCP サーバーは、受けたトークンが自分宛てか検証しなければならず、ほかのトークンを受けたり転送したりしてはならない。
- 上流の API を呼ぶ場合、受けたトークンをそのまま渡さず (passthrough の禁止)、上流の認可サーバーが別に発行したトークンを使う。
- トークンが素通しされると、下流の API が MCP サーバー由来と誤信する confused deputy が起きうる。

### 出典

- [RFC 8707 Section 2](https://www.rfc-editor.org/rfc/rfc8707#section-2) — resource パラメーターと audience の制限
- [MCP Authorization: Access Token Privilege Restriction](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization#access-token-privilege-restriction) — 宛先検証と passthrough の禁止

### 問題

Q: MCP サーバーが上流の API を呼ぶとき、受け取ったトークンの扱いとして正しいものはどれか。
- [x] そのまま渡さず、上流向けに別のトークンを使う
- [ ] そのまま上流の API に渡して、権限を引き継ぐ
- [ ] 受け取ったトークンを上流のクエリ文字列に付ける
- [ ] 宛先の検証を省いて、どの宛先のトークンも受ける
A: MCP 仕様は passthrough を禁止し、上流には別に発行されたトークンを使うと定める。

## ai-agents-4

status: draft

MCP クライアントとサーバーに事前の関係がないのが普通なので、MCP は**Client ID Metadata Documents (CIMD)** を使う。HTTPS の URL を `client_id` にし、その先の JSON にクライアントの情報を置く。

### スレッド

- 優先順位は、事前登録の情報、CIMD (認可サーバーが `client_id_metadata_document_supported` で示した場合)、動的クライアント登録 (RFC 7591)、手入力。
- 動的クライアント登録は MAY で、以前の版との互換のために残っている。
- CIMD は IETF のドラフト (draft-ietf-oauth-client-id-metadata-document-00)。認可サーバーが URL を取得するので SSRF への注意が要る。
- localhost のリダイレクト URI は、CIMD だけでは成りすましを防げない。

### 出典

- [MCP Authorization: Client Registration Approaches](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization#client-registration-approaches) — 優先順位
- [MCP Authorization: Client ID Metadata Document Security](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization#client-id-metadata-document-security) — SSRF と localhost の注意

### 問題

Q: CIMD で `client_id` に使うのはどれか。
- [x] クライアントのメタデータを置いた HTTPS の URL
- [ ] 認可サーバーが連番で発行した数字
- [ ] クライアントの IP アドレス
- [ ] 利用者のメールアドレス
A: HTTPS で path を持つ URL を `client_id` とし、その JSON を認可サーバーが取りに行く。
