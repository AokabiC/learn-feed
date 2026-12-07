---
id: policy-engines
title: 4. ポリシーエンジン
---

## まとめ

Q: ポリシーエンジン (OPA・Cedar) の考え方と特徴を説明すると？
- 判断 (ポリシー) と強制 (アプリ) を分け、ポリシーをコードの外で管理する
- OPA は Rego で任意の構造の判断を返し、Cedar は PARC のリクエストに許可・拒否を返す
- デフォルト拒否や forbid の優先など、安全側に倒れる規則を理解しておく

## policy-engines-1

status: draft

OPA (Open Policy Agent) は、ポリシーの判断をアプリから切り離す。アプリが構造化された入力 (input) を渡して問い合わせ、OPA が判断を返す。判断は許可・拒否に限らず任意の構造化データにでき、ポリシーは Rego で書く。

### スレッド

- 強制するのはアプリ側 (PEP)。OPA は判断だけを担う (PDP)
- ポリシーを再デプロイなしで更新しやすい
- 注意: Rego では、条件が成立しない場合は「偽」ではなく「未定義」になる

### 出典

- [OPA Documentation](https://www.openpolicyagent.org/docs) — 判断と強制の分離、構造化された入力と出力
- [OPA Policy Language](https://www.openpolicyagent.org/docs/policy-language) — Rego と未定義の扱い

### 問題

Q: OPA が担うのは？
- [x] ポリシーの判断 (PDP の役割)
- [ ] リクエストの強制 (PEP の役割)
- [ ] 利用者の認証
- [ ] データベースの保存
A: OPA は判断を返し、強制するのはアプリ側。

## policy-engines-2

status: draft

OPA の「未定義」は罠になりやすい。`allow` の条件が成立しないと、allow は偽ではなく未定義になる。呼び出し側が未定義を許可と取り違えないよう、`default allow := false` でデフォルト拒否を明示する。

### スレッド

- 未定義を「許可なし」と扱うか、エラーと扱うかを、呼び出し側が決めておく
- デフォルト値を宣言すれば、結果は常に値を持つ
- 先の章の「デフォルト拒否」を、ポリシー言語の側で実現する方法

### 出典

- [OPA Policy Language: Undefined Values](https://www.openpolicyagent.org/docs/policy-language#undefined-values) — 未定義の意味
- [OPA Policy Language: Default Keyword](https://www.openpolicyagent.org/docs/policy-language#default-keyword) — default の指定

### 問題

Q: `default allow := false` の目的は？
- [x] 条件が成立しないときの結果を、拒否に固定する
- [ ] すべてのリクエストを、拒否する
- [ ] ポリシーの実行を、高速にする
- [ ] 入力の検証を、省略する
A: 条件を満たさない場合に未定義とならず、拒否の値になる。すべてを拒否するわけではない。

## policy-engines-3

status: draft

Cedar は、リクエストを PARC (principal、action、resource、context) で表す。判断の規則は 3 つ。満たされた forbid が 1 つでもあれば Deny、なければ満たされた permit があれば Allow、どちらもなければ Deny。

### スレッド

- 性質は、デフォルト拒否、forbid が permit に優先、エラー時はそのポリシーを無視 (skip on error)
- forbid が優先されるので、「この条件では必ず禁止」を後から足しても、permit に覆されない
- OPA が自由な構造の判断を返すのに対し、Cedar は許可・拒否の判断に絞った設計

### 出典

- [Cedar Authorization](https://docs.cedarpolicy.com/auth/authorization.html) — PARC、判断アルゴリズム、性質

### 問題

Q: Cedar で permit と forbid の両方が満たされたときの結果は？
- [x] Deny になる (forbid が優先)
- [ ] Allow になる (permit が優先)
- [ ] エラーになる
- [ ] 後に書かれたほうが優先される
A: forbid が 1 つでも満たされれば Deny。書かれた順序は関係しない。
