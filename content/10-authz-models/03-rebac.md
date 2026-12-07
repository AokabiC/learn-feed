---
id: rebac
title: 3. ReBAC と Zanzibar
---

## まとめ

Q: ReBAC と Zanzibar 系システムの考え方を説明すると？
- 権限を、オブジェクトと利用者の関係 (タプル) と、関係の導出規則で表す
- グループや親子の関係をたどって、権限を計算する
- 権限の変更直後の整合性 (new enemy 問題) が、分散システムの課題になる

## rebac-1

status: draft

ReBAC (関係ベースのアクセス制御) は、「誰がどのオブジェクトとどんな関係か」を保存して判断する。Google の Zanzibar 論文は、関係を `オブジェクト#関係@利用者` のタプルで表し、グループは userset (集合) として扱う。

### スレッド

- 例: `doc:readme#owner@10` は、利用者 10 が doc:readme の owner であることを表す
- `doc:readme#viewer@group:eng#member` は、eng グループの member 全員を viewer にする
- フォルダの親子関係も同じタプルで表し、「親の viewer は子の viewer」のような導出規則を設定で書ける
- Zanzibar は、Calendar、Cloud、Drive、Maps、Photos、YouTube などで使われていると論文は述べる

### 出典

- [Zanzibar: Google's Consistent, Global Authorization System](https://www.usenix.org/conference/atc19/presentation/pang) — タプル、userset、導出規則

### 問題

Q: Zanzibar のタプルが表すものは？
- [x] オブジェクトと利用者 (または集合) の関係
- [ ] 利用者のパスワードと、ハッシュ値
- [ ] リクエストの、HTTP メソッドと URL
- [ ] 利用者が持つ、ロールの一覧のみ
A: タプルは `オブジェクト#関係@利用者`。ロールのみを表すものではなく、グループやフォルダの関係も同じ形で表せる。

## rebac-2

status: draft

SpiceDB は、スキーマで definition (型)、relation (関係)、permission (権限) を定義する。permission は `+` (和)、`&` (積)、`-` (差)、`->` (矢印: 関係をたどる) で組み立てる。例: `permission read = reader + parent_folder->read`。

### スレッド

- 矢印 `->` は、親フォルダの read を引き継ぐような「たどる」処理を表す
- 注意: 和は積と差より優先される。式の見た目と評価順が異なる場合がある
- permission は計算される値なので、relationship として直接書き込めない
- OpenFGA も同様に、type・relation・object・user とタプル、認可モデルで表す

### 出典

- [SpiceDB Schema](https://authzed.com/docs/spicedb/concepts/schema) — definition・relation・permission と演算子
- [OpenFGA Concepts](https://openfga.dev/docs/concepts) — type・relation・tuple・認可モデル

### 問題

Q: SpiceDB の permission を直接書き込めない理由は？
- [x] 関係から計算される値で、保存されるのは relationship のため
- [ ] permission は、読み取り専用のファイルのため
- [ ] 管理者以外が書き込めないため
- [ ] relation より、優先度が低いため
A: 保存するのは relationship で、permission は関係から計算される。

## rebac-3

status: draft

Zanzibar が扱う難所に new enemy 問題がある。権限を外した直後の変更前のデータを読み、元の権限で新しいコンテンツを見られてしまう問題。論文は zookie (整合性トークン) と、Spanner による外部整合性、スナップショット読み取りで対処する。

### スレッド

- OpenFGA は整合性モードを選べる。MINIMIZE_LATENCY が既定で、HIGHER_CONSISTENCY はキャッシュを使わない
- 整合性を強くするほど遅くなる。判断の重要度に応じて選ぶ
- 速さと新しさのトレードオフは、認可を外部サービスに出す設計で必ず考える点

### 出典

- [Zanzibar: Google's Consistent, Global Authorization System](https://www.usenix.org/conference/atc19/presentation/pang) — new enemy 問題、zookie
- [OpenFGA Consistency](https://openfga.dev/docs/interacting/consistency) — 整合性モード

### 問題

Q: new enemy 問題の説明として正しいものは？
- [x] 権限を外した直後でも、古い状態で判断されてしまう
- [ ] 同じタプルが、重複して保存される
- [ ] ロールの数が、爆発的に増える
- [ ] スキーマの記述が、複雑になる
A: 権限の変更の順序と判断の新しさの問題。zookie などで対処する。
