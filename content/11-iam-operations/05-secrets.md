---
id: secrets
title: 5. シークレットの管理とローテーション
---

## まとめ

Q: シークレット管理で、集中管理、短期化、ローテーション、漏洩時の対応をどう設計するか説明すると？
- シークレットを集中管理して散在を減らし、ポリシーと監査を一律に適用する
- 動的で短期の資格情報にして、盗まれたときの影響を小さくする
- ローテーションは自動化し、漏洩の疑いがあれば直ちに実行する
- 漏洩したら失効、ローテーション、削除の順で対処する

## secrets-1

status: draft

シークレットは、集中管理して**散在 (secret sprawl)** を減らします。置き場所が多いほど、ローテーションも監査も取りこぼします。

### スレッド

- OWASP は、集中管理でライフサイクル、アクセス、監査のポリシーを一律に適用できると述べている
- CI/CD については、アプリの実行時のシークレットはパイプラインを通さず、デプロイされたサービスが実行時に自分で取得する方式を推奨している
- 環境変数での受け渡しは、他の方法が使えない場合を除き勧められていない
- Docker の `ENV` や `ARG` に書くとイメージに残るので、使ってはいけない

### 出典

- [OWASP Secrets Management Cheat Sheet 2.2](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html#22-centralize-and-standardize) — 集中管理
- [OWASP Secrets Management Cheat Sheet 3.2](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html#32-where-should-a-secret-be) — CI/CD での置き場所

### 問題

Q: シークレットを集中管理する主な利点は。
- [x] ポリシーと監査を一律に適用でき、散在を減らせる
- [ ] 盗まれても影響が一切なくなる
- [ ] ローテーションが不要になる
- [ ] 環境変数に必ず置けるようになる
A: 集中管理は散在を減らし、ライフサイクル・アクセス・監査のポリシーを一律に適用できる。盗難の影響を消すわけではなく、ローテーションの必要も残る。

## secrets-2

status: draft

長期の固定シークレットより、**動的で短い有効期限の資格情報**を使います。盗まれても、使える時間が短いからです。

### スレッド

- OWASP は、動的シークレットは資格情報窃取の影響範囲 (blast radius) を大きく減らすとしている。短いリース期間を持たせ、明示的に失効させる
- クライアントの再起動では失効しないので、期限と失効の仕組みが別に必要
- CI では、ジョブに限定した一時的な資格情報を使う。ランナーを止めても発行済みの資格情報が自動で失効するわけではない
- 前の章の OIDC 連携と SPIFFE は、この考え方を実装する手段

### 出典

- [OWASP Secrets Management Cheat Sheet 2.4](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html#24-automate-secrets-management) — 動的シークレットと短いリース
- [OWASP Secrets Management Cheat Sheet 3.5](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html#35-rotation-vs-dynamic-creation) — 一時的な資格情報

### 問題

Q: 動的で短期のシークレットが、静的な長期のものより良い理由は。
- [x] 盗まれても使える期間が短く、影響範囲が小さい
- [ ] 暗号の強度が必ず高いから
- [ ] 利用ログが不要になるから
- [ ] 人が覚えやすいから
A: 有効期間が短いため、窃取されても悪用できる時間が限られ、影響範囲が小さい。ログや失効の仕組みは引き続き必要である。

## secrets-3

status: draft

ローテーションは**自動化**し、頻度は暦の固定でなくリスクに応じて決めます。疑わしいときは直ちに実行できる状態にします。

### スレッド

- OWASP は、自動ローテーションは漏洩した秘密が有用な時間を短くし、侵害の疑いがあれば直ちに起動すべきと述べている
- 頻度は「恣意的なカレンダー」でなく、リスクに基づいて決める
- 監査ログには、取得要求、ローテーション、失効、認証エラー、管理操作を残す

### 出典

- [OWASP Secrets Management Cheat Sheet 2.4](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html#24-automate-secrets-management) — 自動ローテーション
- [OWASP Secrets Management Cheat Sheet 2.6](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html#26-auditing) — 監査ログ

### 問題

Q: ローテーションの頻度の決め方として、出典の趣旨に合うのは。
- [x] リスクに基づいて決め、侵害の疑いで直ちに実行する
- [ ] 毎年同じ日に固定する
- [ ] 一度設定したら変えない
- [ ] 利用者から要望があった時だけ行う
A: 恣意的なカレンダーでなくリスクに基づいて決め、侵害の疑いがあれば直ちに実行できるようにする。

## secrets-4

status: draft

シークレットが漏れたら、**失効、ローテーション、削除**の順で封じ込めます。まず悪用できなくするのが先です。

### スレッド

- OWASP の対応手順は、漏洩した鍵は直ちに失効させるべきとしている
- 事前の検出も重要で、IDE や pre-commit フックなど開発の早い段階で検出し、複数の検出ツールを併用する (シフトレフト)
- 前提として、誰のシークレットかが分かっている必要がある。前章の所有者の管理が効く

### 出典

- [OWASP Secrets Management Cheat Sheet 9.2](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html#92-remediation) — 失効、ローテーション、削除
- [OWASP Secrets Management Cheat Sheet 8.1](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html#81-general-detection-approaches) — シフトレフトの検出

### 問題

Q: シークレットが公開リポジトリに漏れたとき、最初にすべきことは。
- [x] そのシークレットを失効させる
- [ ] コミット履歴から消せば十分と判断する
- [ ] 悪用の報告があるまで待つ
- [ ] 同じシークレットを別の場所へ移す
A: 漏洩した鍵は直ちに失効させるのが先で、削除は最後の段階。値が有効なままでは悪用が続くため、履歴から消すだけでは止まらない。
