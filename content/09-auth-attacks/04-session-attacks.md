---
id: session-attacks
title: 4. セッションへの攻撃
---

## まとめ

Q: セッションを狙う攻撃と、その防御を説明すると？
- セッション固定は、認証前に決まった ID を認証後も使わせる。権限変更のたびに ID を再発行して防ぐ
- 盗まれた ID は持ち主として扱われるため、属性・有効期限・サーバー側の無効化で被害を縮める
- ログイン CSRF は、攻撃者のアカウントへ被害者をログインさせる。認証前のトークンで防ぐ

## session-attacks-1

status: draft

セッション固定 (session fixation) は、攻撃者が知っているセッション ID を被害者に使わせ、被害者がログインしたあとにその ID で乗っ取る攻撃。防ぐ鍵は、認証など権限が変わるたびにセッション ID を新しく発行すること。

### スレッド

- 認証の前後で ID が同じだと、認証前に攻撃者が知った ID が、そのまま認証済みになる
- OWASP は、サーバーが発行していない ID を拒否する厳格なモード、URL から ID を受け付けないことも述べる
- 再発行は、権限の変更全般 (ログイン、権限昇格、再認証など) が対象

### 出典

- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) — ID の再発行、厳格モード、URL からの受け付け禁止

### 問題

Q: セッション固定への基本的な対策は？
- [x] ログインなど権限が変わるたびに、ID を新しく発行する
- [ ] ログイン後も、同じ ID を長く使い続ける
- [ ] ID を、URL のパラメーターで渡す
- [ ] ID の文字数を、短くして扱いやすくする
A: 認証前の ID を引き継がないことが要点。URL への ID の埋め込みはかえって危険。

## session-attacks-2

status: draft

セッション ID は盗まれると持ち主として扱われる。NIST SP 800-63B-4 は、セッションの秘密に 64 ビット以上、Secure・HttpOnly・SameSite などの Cookie 属性を求め、localStorage に置かないことも述べる。サーバー側で無効にできる設計も要る。

### スレッド

- ログアウトは、Cookie を消すだけでは足りない。サーバー側でセッションを無効にする (OWASP)
- 無活動のタイムアウトと、絶対的な有効期限の両方を持たせる
- 盗まれた秘密の使い回しを抑える手法として、端末に結びつけるセッション (DBSC) が挙げられている
- 脅威としては、XSS と CSRF が挙がっている

### 出典

- [NIST SP 800-63B-4 Session Management](https://pages.nist.gov/800-63-4/sp800-63b.html#sessmgmt) — 秘密の強度、Cookie の扱い、保存場所
- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) — サーバー側での無効化、タイムアウト

### 問題

Q: ログアウトの実装として適切なものは？
- [x] サーバー側でセッションを無効にする
- [ ] ブラウザーの Cookie を消すだけにする
- [ ] ブラウザーを閉じれば自動で終わるとみなす
- [ ] 画面をログイン画面へ戻すだけにする
A: Cookie を消すだけでは、控えた ID がサーバーで有効なまま。ブラウザーを閉じても確実に終わらない。

## session-attacks-3

status: draft

ログイン CSRF は、攻撃者が自分のアカウントに被害者をログインさせる攻撃。被害者はそれと気づかず、自分の情報を攻撃者のアカウントに入力しうる。OWASP は、ログインフォームにも認証前 (pre-session) のトークンを付け、認証後はその前セッションを破棄するよう述べる。

### スレッド

- 通常の CSRF はログイン済みの権限を悪用するが、ログイン CSRF は「ログインさせる」こと自体が目的
- ログインの前にも状態を結びつける必要があるのが、見落とされやすい点
- Cookie の SameSite 属性は別トピックで詳しく扱う

### 出典

- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) — ログイン CSRF の説明と、認証前トークンによる対策

### 問題

Q: ログイン CSRF で起きることは？
- [x] 被害者が、攻撃者のアカウントにログインさせられる
- [ ] 攻撃者が、被害者のパスワードを読み取る
- [ ] 被害者のセッション ID が、URL から漏れる
- [ ] 攻撃者が、被害者のアカウントをロックする
A: 目的は被害者を攻撃者のアカウントへログインさせること。他の選択肢は別の攻撃。
