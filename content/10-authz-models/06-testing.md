---
id: testing
title: 6. 認可のテストと回帰の防止
---

## まとめ

Q: 認可をテストし、回帰を防ぐ方法を説明すると？
- 機能 × ロールの認可マトリクスを機械可読な形で持ち、統合テストの入力にする
- 利用者 A と B を用意し、A が B のオブジェクトに操作できないことを確かめる
- リリースごとに実行して回帰を検出し、権限の肥大化も定期的に見直す

## testing-1

status: draft

認可のテストは、認可マトリクスから始める。OWASP の Authorization Testing Automation は、機能 × 論理ロール (必要ならデータも) の表を作り、それを機械可読な形にして、統合テストの入力にする方法を示す。

### スレッド

- マトリクスが仕様書の役割を持つ。期待する許可・拒否が 1 か所にまとまる
- 実装とテストが同じマトリクスから生成されると、両者のずれが検出しやすい
- 機能を追加したら、マトリクスの行も追加する

### 出典

- [OWASP Authorization Testing Automation Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Testing_Automation_Cheat_Sheet.html) — 認可マトリクスと自動化

### 問題

Q: 認可マトリクスの役割は？
- [x] 機能とロールごとの期待する結果を、テストの入力として持つ
- [ ] 利用者のパスワードを、一覧で管理する
- [ ] 通信を、暗号化する
- [ ] ログの出力を、見やすくする
A: 期待する許可・拒否を 1 か所にまとめ、テストの入力にする。

## testing-2

status: draft

オブジェクト単位の欠陥は、2 人の利用者で確かめる。IDOR のチートシートは、利用者 A と B を作り、A が B のオブジェクトに対して、読み取り・作成・更新・削除・エクスポート・管理操作を行えないことを検証する方法を示す。

### スレッド

- ロールを変えるだけでなく、同じロールの別の利用者を試すのがポイント。BOLA は同じロール内で起きる
- 拒否されることを確かめるテストが中心。通ることを確かめるだけでは欠陥が見つからない
- テナントがあるなら、A と B を別のテナントに置く

### 出典

- [OWASP IDOR Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html) — A と B の利用者で検証する方法

### 問題

Q: BOLA を見つけるテストとして適切なものは？
- [x] 同じロールの別の利用者の、オブジェクトを操作する
- [ ] 管理者の権限で、すべての画面を開く
- [ ] 正常な入力だけを、繰り返し送る
- [ ] 画面のレイアウトを、確認する
A: BOLA は同じロール内でも起きるので、別の利用者のオブジェクトで拒否されるかを試す。

## testing-3

status: draft

認可のテストはリリースごとに回し、回帰を検出する。OWASP の Authorization Cheat Sheet は、単体テストと統合テストを作り、権限の肥大化 (privilege creep) を見直すよう述べる。変更の影響が大きいので、自動化が前提になる。

### スレッド

- 認可の欠陥は、機能追加で既存の経路を変えたときに生まれやすい
- ログを残し、拒否の傾向を監視することも、検出に役立つ
- 人が定期的にロールと権限を棚卸しして、不要な権限を外す

### 出典

- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) — テスト、ログ、権限の見直し
- [OWASP Authorization Testing Automation Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Testing_Automation_Cheat_Sheet.html) — リリースごとの回帰の検出

### 問題

Q: 権限の肥大化 (privilege creep) への対策は？
- [x] ロールと権限を定期的に見直し、不要な権限を外す
- [ ] 新しい権限を、すべて許可しておく
- [ ] 権限の記録を、残さない
- [ ] 一度付けた権限は、変更しない
A: 定期的な見直しで不要な権限を外す。記録も必要。
