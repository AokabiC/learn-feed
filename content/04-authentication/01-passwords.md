---
id: passwords
title: 1. パスワードの保存と方針
---

## まとめ

Q: 現在のパスワードの方針と保存方法を、理由とともに説明すると？
- 長さを重視し、構成ルールと定期変更は強制しない。漏えいの証拠があれば変更させる
- 既知の漏えいや定番のパスワードはブロックリストで拒否する
- 保存はソルト付きの専用ハッシュ (Argon2id など) で、オフライン攻撃を遅らせる

## passwords-1

status: draft

NIST SP 800-63B-4 は、パスワードの**長さ**を重視する。単独の認証要素なら 15 文字以上、多要素の一部なら 8 文字以上。一方、構成ルールの強制と定期変更の要求は禁止 (SHALL NOT) している。

### スレッド

- 検証側は、最大 64 文字以上を受け付けるべき (SHOULD)。Unicode の 1 コードポイントを 1 文字と数える
- 「大文字・数字・記号を含める」といった構成ルールは課してはいけない
- 定期変更も要求してはいけない。ただし、侵害の証拠があれば変更を求める
- 代わりに長さを求め、ブロックリストで弱い値を弾く (次の投稿)

### 出典

- [NIST SP 800-63B-4 Section 3.1.1](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#password) — 長さ、構成ルール、定期変更

### 問題

Q: NIST SP 800-63B-4 で、検証側がやってはいけないことは。
- [x] 90 日ごとなどの定期的なパスワード変更の要求
- [ ] 15 文字以上の長さの要求
- [ ] パスワードマネージャーの許可
- [ ] 64 文字以上の入力の受け入れ

A: 定期変更の要求は SHALL NOT。長さの要求や、パスワードマネージャーの許可、長い入力の受け入れは求められる側。

## passwords-2

status: draft

NIST は、選ばれたパスワードを、よく使われる・予想される・漏えい済みの値の**ブロックリスト**と照合するよう求める。部分一致ではなく、パスワード全体を比べる。

### スレッド

- 検証側は、パスワードを全体で要求し、一部だけを聞いてはいけない
- パスワードマネージャーと自動入力を許可する (SHALL)
- ヒントの保存や、知識ベース認証 (KBA)・秘密の質問を促すことは禁止
- 構成ルールの代わりに、実際に攻撃で使われる値を弾く、という設計

### 出典

- [NIST SP 800-63B-4 Section 3.1.1](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#password) — ブロックリスト、ヒントと KBA の禁止
- [NIST SP 800-63B-4 Section 3.1.1.2](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#passwordver) — パスワードマネージャーの許可

### 問題

Q: ブロックリストの照合で、正しいのは。
- [x] 漏えい済みや定番の値と、パスワード全体を比べる
- [ ] 大文字と記号の有無で比べる
- [ ] 前回のパスワードとの違いだけを比べる
- [ ] 部分文字列が一致したら必ず拒否する

A: 既知の漏えい・定番のパスワードと全体を照合する。部分文字列や単語ではなく全体の比較。

## passwords-3

status: draft

パスワードは、**ソルト付きで専用のハッシュ方式でハッシュ化**して保存する。NIST は、ソルトを 32 ビット以上、コスト係数は性能に影響しない範囲でできるだけ高くするよう求める。

### スレッド

- ソルトとハッシュ値の両方を、パスワードごとに保存する
- ソルトは、事前計算したテーブルを無効にし、同じパスワードのユーザーが分からないようにする (OWASP)
- 将来の移行のため、ハッシュ方式とコスト係数も保存するのが推奨
- 追加で、鍵付きハッシュや暗号化を重ねる方法もあり、鍵は HSM や TPM で守るのが望ましい (SHOULD)

### 出典

- [NIST SP 800-63B-4 Section 3.1.1.2](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#passwordver) — ソルトとコスト係数の要件
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#salting) — ソルトの目的

### 問題

Q: NIST がパスワード保存で求めることは。
- [x] ソルトとハッシュ値をパスワードごとに保存する
- [ ] 可逆な暗号化で保存し、必要なとき復号する
- [ ] 全ユーザー共通の固定ソルトを使う
- [ ] ハッシュ値だけを保存し、ソルトは捨てる

A: ソルト付きハッシュで、ソルトとハッシュの両方を保存する。ソルトは 32 ビット以上。

## passwords-4

status: draft

OWASP は、パスワードハッシュに **Argon2id** を第一候補とする。最小の設定は、メモリ 19 MiB、反復 2 回、並列度 1。使えなければ scrypt、レガシーなら bcrypt、FIPS が必要なら PBKDF2。

### スレッド

- scrypt は N=2^17 (128 MiB)、r=8、p=1 など。PBKDF2-HMAC-SHA256 は 600,000 回の反復
- bcrypt は作業係数 10 以上。ほとんどの実装で入力が 72 バイトまでなので、最大長を 72 バイトに制限する
- 数値は変わるので、実装時に最新の Cheat Sheet を確認する

### 出典

- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#argon2id) — Argon2id の最小設定とフォールバック
- [OWASP Password Storage Cheat Sheet: bcrypt の入力制限](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#input-limits-of-bcrypt) — 72 バイト

### 問題

Q: OWASP が第一に推奨するパスワードハッシュは。
- [x] Argon2id
- [ ] SHA-256 を 1 回
- [ ] MD5 にソルトを付けたもの
- [ ] bcrypt

A: Argon2id が第一。SHA-256 や MD5 は高速すぎて専用のパスワードハッシュに当たらない。bcrypt は、Argon2id が使えない場合のレガシー向け。

## passwords-5

status: draft

**ペッパー (pepper)** は、全パスワードで共有する秘密で、ソルトと違いデータベースとは別の場所 (シークレット管理や HSM) に置く。多層防御の追加策で、単独では効果がない。

### スレッド

- ユーザーごとのソルトと違い、ペッパーはすべての保存済みパスワードで共通
- 漏えいしたペッパーを変えるには、利用者にパスワードの再設定をしてもらう必要がある
- ペッパーは、パスワードのハッシュ前に混ぜる方式と、ハッシュ後に HMAC で守る方式がある

### 出典

- [OWASP Password Storage Cheat Sheet: peppering](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#peppering) — ペッパーの置き場所と運用

### 問題

Q: ペッパーについて正しいものは。
- [x] DB とは別の場所に秘密として保管する
- [ ] ユーザーごとに別の値を DB に保存する
- [ ] ペッパーだけでパスワードを守れる
- [ ] 漏えいしても変更の影響はない

A: ペッパーはすべてのパスワードで共有する秘密で、DB とは別に保管する。単独では効果がなく、変更には利用者の再設定が必要。
