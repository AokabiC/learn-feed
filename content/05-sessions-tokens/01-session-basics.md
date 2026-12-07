---
id: session-basics
title: 1. セッション ID と Cookie セッション
---

## まとめ

Q: Cookie でログイン状態を保つ仕組みと、セッション ID に求められる性質・固定化対策を説明すると？
- セッション ID は認証の直後にサーバーが発行する推測不能な秘密で、ID 自体は意味を持たない文字列にする
- 認証時と権限変更時に ID を作り直し、自分が発行していない ID は受け付けない (固定化対策)
- Cookie は Secure・HttpOnly・SameSite などの属性で守る

## session-basics-1

status: draft

セッションとは、認証の結果を使い回すための仕組み。認証のたびに資格情報を求めると使い勝手が悪く、回避策 (有効化要素のキャッシュなど) が増えて認証の意図が損なわれるため、認証後はサーバーが発行した秘密 (セッションシークレット) の所持で本人継続を判断する。

### スレッド

- NIST SP 800-63B-4 は、この秘密がソフトウェア (ブラウザなど) とサービスを結びつけるものだと定める。Web ではセッション Cookie が典型例
- Cookie は認証器ではなく、セッション期間だけ使う短命の秘密という位置づけ
- 「ログインしたままにする」機能は、認証の代わりに使ってはいけない (AAL2 で、無操作の制限は超えたが全体の期限は超えていない場合の再認証に限る)

### 出典

- [NIST SP 800-63B-4 Session Management](https://pages.nist.gov/800-63-4/sp800-63b/session/#sessmgmt) — セッションを使う理由
- [NIST SP 800-63B-4 Session Bindings](https://pages.nist.gov/800-63-4/sp800-63b/session/#bindings) — セッションシークレットの定義と「remember me」の制限

### 問題

Q: NIST SP 800-63B-4 で、セッション Cookie の位置づけとして正しいものは？
- [x] 認証器ではなく、セッション期間だけ使う秘密
- [ ] パスワードの代わりに使える恒久的な認証器
- [ ] 長期間保存するほど安全な識別子
- [ ] ユーザーの属性を入れて持ち回る入れ物
A: Cookie は認証器ではなく短期の秘密として扱う。恒久的な認証器とみなすと、盗まれたときの影響が長く残る。

## session-basics-2

status: draft

セッション ID は暗号論的擬似乱数生成器 (CSPRNG) で作り、推測できない長さにする。NIST は 64 ビット以上、OWASP Cheat Sheet も 64 ビット以上のエントロピーを求める。一方 OWASP ASVS 5.0 は参照トークンに 128 ビット以上を要求する。

### スレッド

- 長さではなくエントロピーが重要。一部が固定や予測可能なら、有効なエントロピーはその分減る
- 16 進表記で 64 ビットを得るには 16 文字以上が必要 (OWASP)
- ID は意味を持たない不透明な文字列にする。NIST は Cookie に平文の個人情報を入れてはならないとする
- フレームワーク既定の名前 (JSESSIONID など) は技術の指紋になるため、汎用的な名前に変えることを OWASP は勧める

### 出典

- [OWASP Session Management Cheat Sheet: Session ID Entropy](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#session-id-entropy) — 64 ビット以上と CSPRNG
- [OWASP ASVS 5.0 V7.2](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x16-V7-Session-Management.md#v72-fundamental-session-management-security) — 7.2.3 の 128 ビット
- [NIST SP 800-63B-4 Session Bindings](https://pages.nist.gov/800-63-4/sp800-63b/session/#bindings) — 64 ビット以上

### 問題

Q: ランダムな 16 文字の 16 進セッション ID のうち、前半 8 文字が固定のとき、有効なエントロピーは？
- [x] 32 ビット程度で、不足している
- [ ] 64 ビットあり、基準を満たす
- [ ] 128 ビットあり、十分に安全
- [ ] 固定部分があるほど安全になる
A: 16 進 1 文字は 4 ビット。ランダムな 8 文字は 32 ビットで、OWASP は 64 ビット未満を不十分とする。

## session-basics-3

status: draft

セッション固定化は、攻撃者が決めた ID を被害者に使わせ、ログイン後にその ID で乗っ取る攻撃。対策は、認証 (再認証を含む) のたびに新しい ID を発行して古い ID を無効にすること。権限が変わるときも同様にする。

### スレッド

- OWASP ASVS 7.2.4 は、認証と再認証で新しいセッショントークンを作り、現在のトークンを終了するよう求める
- サーバーが発行していない ID は受け付けず、新しい ID を返す (strict 方式)。受け取った時点で不審な動きとして検知対象にもできる
- ID は URL に載せない。リンク、ログ、Referer、履歴から漏れ、固定化もしやすくなる
- 認証前後で別の ID (名前) を使う方法もある

### 出典

- [OWASP Session Management Cheat Sheet: Renew the Session ID](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#renew-the-session-id-after-any-privilege-level-change) — 権限変更時の再生成と固定化
- [OWASP Session Management Cheat Sheet: Permissive and Strict](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#session-id-generation-and-verification-permissive-and-strict-session-management) — 未発行 ID を受け付けない
- [OWASP ASVS 5.0 V7.2](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x16-V7-Session-Management.md#v72-fundamental-session-management-security) — 7.2.4

### 問題

Q: セッション固定化への基本的な対策は？
- [x] 認証のたびに新しい ID を発行し古い ID を無効にする
- [ ] ログイン前のセッション ID を長くする
- [ ] ログイン後も同じ ID を使い続ける
- [ ] セッション ID を URL に入れて追跡する
A: 攻撃者が事前に知っている ID をログイン後に使わせないことが目的。ID を長くしても、攻撃者が決めた値を使わされる問題は解決しない。

## session-basics-4

status: draft

セッション Cookie には属性を付けて守る。NIST は Secure を必須 (SHALL) とし、HttpOnly、`__Host-` 接頭辞と `Path=/`、`SameSite=Lax` または `Strict` を推奨 (SHOULD) する。

### スレッド

- HttpOnly は JavaScript から読めなくし、XSS による Cookie の窃取を防ぐ。ただし XSS で同じセッションを使った操作までは防げない
- `__Host-` は Secure、Domain なし、`Path=/` をブラウザが強制し、サブドメインからの偽造を防ぐ
- SameSite は CSRF の多層防御であり、CSRF トークンの代わりではない (OWASP)
- Domain 属性は広く設定せず、設定しないのが望ましい。広いと同じドメインの別アプリから ID を差し込まれる
- 有効期限属性はタイムアウトの代わりにならない。期限はサーバー側で強制する

### 出典

- [NIST SP 800-63B-4 Browser Cookies](https://pages.nist.gov/800-63-4/sp800-63b/session/#sesscookies) — 属性の MUST / SHOULD
- [OWASP Session Management Cheat Sheet: Cookies](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#cookie-name-prefixes) — `__Host-` と SameSite の位置づけ

### 問題

Q: NIST SP 800-63B-4 でセッション Cookie に必須 (SHALL) とされている属性は？
- [x] Secure (HTTPS でのみ送る)
- [ ] HttpOnly
- [ ] SameSite=Strict
- [ ] `__Host-` 接頭辞
A: 必須は Secure。HttpOnly、`__Host-`、SameSite は推奨 (SHOULD) で、MUST との区別が問われる。
