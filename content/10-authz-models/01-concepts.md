---
id: concepts
title: 1. 認可の基本原則と部品
---

## まとめ

Q: 認可設計の基本原則と、PDP / PEP / PAP / PIP の役割を説明すると？
- 最小権限、デフォルト拒否、すべてのリクエストでの検証が基本原則
- PDP が判断し、PEP が強制し、PAP がポリシーを管理し、PIP が属性を提供する
- 検証は信頼できるサーバー側の層で行い、クライアントの制御に頼らない

## concepts-1

status: draft

認可の基本原則は、最小権限 (必要な権限だけを与える)、フェイルセーフなデフォルト (明示的に許可されたものだけを通す)、すべてのアクセスの検査 (complete mediation)。Saltzer と Schroeder が 1975 年の論文で設計原則として整理した。

### スレッド

- OWASP の Authorization チートシートも、最小権限、デフォルト拒否、すべてのリクエストでの検証、サーバー側での検査を挙げる
- デフォルト拒否が重要なのは、書き忘れたルールが「許可」ではなく「拒否」に倒れるため
- 検査を一部の経路に限ると、検査のない経路が抜け道になる

### 出典

- [Saltzer and Schroeder, The Protection of Information in Computer Systems](https://web.mit.edu/Saltzer/www/publications/protection/Basic.html) — フェイルセーフなデフォルト、最小権限、完全な仲介
- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) — 最小権限、デフォルト拒否、毎回の検証

### 問題

Q: デフォルト拒否が安全側に働く理由は？
- [x] ルールの書き忘れが、許可ではなく拒否になるため
- [ ] 拒否のほうが、処理が速いため
- [ ] 利用者が、権限の申請をしなくて済むため
- [ ] 管理者が、ルールを書かなくてよくなるため
A: 書き漏れた場合に失敗しても安全な側へ倒れる。速度や運用の手間の話ではない。

## concepts-2

status: draft

認可の構成要素は 4 つ。PDP (Policy Decision Point) が許可・拒否を判断し、PEP (Policy Enforcement Point) がその判断を強制する。PAP (Policy Administration Point) がポリシーを管理し、PIP (Policy Information Point) が判断に使う属性を提供する。

### スレッド

- 判断と強制を分けるのは、ポリシーの変更をアプリのコードの変更にしないため
- NIST SP 800-162 は、これらを分散して置いても、集中させて置いてもよいとする
- API の場合、PEP はたいていゲートウェイやアプリの入口、PDP はポリシーエンジンや自前の判断関数

### 出典

- [NIST SP 800-162](https://doi.org/10.6028/NIST.SP.800-162) — PDP・PEP・PIP・PAP の役割

### 問題

Q: 判断された結果を実際に強制する部品は？
- [x] PEP (Policy Enforcement Point)
- [ ] PDP (Policy Decision Point)
- [ ] PAP (Policy Administration Point)
- [ ] PIP (Policy Information Point)
A: 強制は PEP。判断は PDP、ポリシーの管理は PAP、属性の提供は PIP。

## concepts-3

status: draft

認可は、信頼できるサーバー側の層で強制する。OWASP ASVS 5.0 の V8 は、機能単位 (8.2.1) とデータ単位 (8.2.2) の認可を求め、信頼できるサービス層での強制 (8.3.1) と、権限の変更が即座に反映されること (8.3.2) も要求する。

### スレッド

- 画面でボタンを隠すだけでは認可にならない。API を直接呼べるため
- 自己完結型のトークンに権限を持たせると、変更が反映されるまでに時間差が出る。ASVS はこの点を問う
- ASVS には、認可ルールの文書化の要求 (8.1.x) もある

### 出典

- [OWASP ASVS 5.0 V8 Authorization](https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x17-V8-Authorization.md) — 機能・データ単位の認可、サービス層での強制

### 問題

Q: 認可の強制場所として適切なものは？
- [x] 信頼できるサーバー側のサービス層
- [ ] ブラウザーでボタンを隠す処理
- [ ] クライアントアプリ内の分岐
- [ ] URL を推測されにくくすること
A: 認可はサーバー側で強制する。画面の制御や URL の秘匿は、API の直接呼び出しを防げない。
