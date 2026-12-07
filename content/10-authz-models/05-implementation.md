---
id: implementation
title: 5. API の認可実装
---

## まとめ

Q: API の認可で起きやすい欠陥と、実装の対策を説明すると？
- オブジェクト (BOLA)、プロパティ (BOPLA)、機能 (BFLA) の 3 つの単位で検査が必要
- ID を受け取る処理は、そのオブジェクトへの権限を検査する。自分の ID との比較だけでは足りない
- マルチテナントでは、テナント条件を必ず付け、さらに個別の権限も検査する

## implementation-1

status: draft

BOLA (Broken Object Level Authorization) は、API が受け取ったオブジェクトの ID に対して、操作の権限を検査しない欠陥。OWASP API Security Top 10 2023 の第 1 位。JWT の利用者 ID とパラメーターの ID を比べるだけでは足りない。

### スレッド

- IDOR (Insecure Direct Object Reference) とほぼ同じ問題。ID を変えるだけで他人のデータに届く
- 対策は、ID を受け取る全エンドポイントで、利用者がそのオブジェクトに持つ権限を検査すること
- 推測しにくい GUID は、補助にとどまる (多層防御)

### 出典

- [OWASP API1:2023 Broken Object Level Authorization](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/) — BOLA の説明と対策
- [OWASP IDOR Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html) — GUID は補助、権限の検査が本質

### 問題

Q: BOLA への対策として適切なものは？
- [x] ID を受け取るたびに、そのオブジェクトへの権限を検査する
- [ ] ID を GUID にして、推測できなくする
- [ ] ID を暗号化して、URL に埋め込む
- [ ] 画面に、他人のデータのリンクを出さない
A: 検査が本質。GUID は補助にとどまり、暗号化や画面の制御は検査の代わりにならない。

## implementation-2

status: draft

検索の段階でスコープを絞る実装が堅い。IDOR のチートシートは、`@current_user.projects.find(id)` のように、現在の利用者のデータの範囲に限って取得する書き方を勧める。他人の ID を渡されても、そもそも見つからない。

### スレッド

- 「取得してから検査する」より、「検査済みの範囲から取得する」ほうが検査漏れを作りにくい
- 見つからない場合は 404 を返すと、他者のオブジェクトの存在も伝えない (Multi Tenant のチートシートも同じ方針)
- スコープの絞り込みは必要条件。個別のオブジェクトの権限 (所有者・ロール・ACL) の検査も別に要る

### 出典

- [OWASP IDOR Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html) — 利用者の範囲で検索する書き方
- [OWASP Multi Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html) — 404 を返す、スコープは必要だが十分でない

### 問題

Q: 利用者の範囲に絞って検索する書き方の利点は？
- [x] 他人の ID では、そもそも対象が見つからない
- [ ] 検索が、必ず速くなる
- [ ] 認可の検査を、一切しなくてよくなる
- [ ] ID を、暗号化しなくてよくなる
A: 範囲外の ID は見つからず、検査漏れが減る。ただし個別の権限の検査は別に必要。

## implementation-3

status: draft

プロパティと機能の単位でも検査が要る。BOPLA はオブジェクトの一部の項目の過剰な露出と、一括代入 (mass assignment) を併せた欠陥。BFLA は管理用機能など、本来使えない機能を呼べる欠陥で、URL や HTTP メソッドの違いが穴になる。

### スレッド

- BOPLA: 返す項目を明示し、更新できる項目を許可リストで決める。ASVS 8.2.3 も項目単位の認可を求める
- BFLA: 管理系のエンドポイントを URL のパスから推測してはならない。HTTP メソッドを変えた経路も検査する
- 3 つの単位 (オブジェクト、プロパティ、機能) を、設計時に洗い出しておく

### 出典

- [OWASP API3:2023 BOPLA](https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/) — 過剰な露出と一括代入の統合
- [OWASP API5:2023 BFLA](https://owasp.org/API-Security/editions/2023/en/0xa5-broken-function-level-authorization/) — 機能単位の認可、HTTP メソッド

### 問題

Q: BFLA の説明として正しいものは？
- [x] 本来使えない機能 (管理用など) を呼べてしまう
- [ ] 他人のオブジェクトの ID を指定すると読める
- [ ] 返却する項目が、必要以上に多い
- [ ] パスワードが、平文で保存されている
A: 機能単位の認可の欠陥。他人のオブジェクトを読めるのは BOLA、項目の過剰な返却は BOPLA。

## implementation-4

status: draft

マルチテナントでは、テナントの ID を利用者の入力から信用しない。OWASP は、検証済みのテナント文脈をサーバー側で確定し、すべてのクエリ・キャッシュキー・保存先にテナントの範囲を含めるよう述べる。ASVS 8.4.1 もテナント間の制御を求める。

### スレッド

- ヘッダーやパラメーターのテナント ID は、選ぶためのもので、権限の証明ではない
- 例: キャッシュのキーにテナント ID を含めないと、別のテナントの値を返しうる
- 非同期処理でも、メッセージの項目を鵜呑みにせず、消費側でテナント文脈と権限を再確認する

### 出典

- [OWASP Multi Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html) — テナント文脈、キャッシュ、非同期処理
- [OWASP ASVS 5.0 V8 Authorization](https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x17-V8-Authorization.md) — テナント間の制御 (8.4.1)

### 問題

Q: リクエストヘッダーのテナント ID の扱いとして適切なものは？
- [x] サーバー側で検証し、権限の証明とはみなさない
- [ ] そのまま信用して、クエリに使う
- [ ] ID が複雑なら、検証を省く
- [ ] テナント ID を、キャッシュのキーから外す
A: クライアントが送るテナント ID は選択肢にすぎない。ID の複雑さは認可の代わりにならない。
