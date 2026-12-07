---
id: storage
title: 4. トークンの置き場所
---

## まとめ

Q: ブラウザでトークンやセッション ID をどこに置くべきか？
- localStorage や sessionStorage には置かない。XSS で盗まれる
- HttpOnly で Secure の Cookie か、サーバー側で持つ BFF に任せる
- 保管場所を工夫しても、XSS の攻撃者が新しいトークンを取得する経路は塞げない

## storage-1

status: draft

NIST は、セッションシークレットを Local Storage に置くべきでない (SHOULD NOT) とする。同じオリジンの JavaScript から読めるため、XSS で盗まれる。OWASP も、トークンを localStorage や sessionStorage に置かないよう勧める。

### スレッド

- HttpOnly Cookie は JavaScript から読めない。XSS の被害は減るが、ブラウザ経由の操作までは防げない
- 代わりに HttpOnly、Secure、SameSite の Cookie か、BFF を使う (OWASP)

### 出典

- [NIST SP 800-63B-4 Access Tokens](https://pages.nist.gov/800-63-4/sp800-63b/session/#access-tokens) — Local Storage を避ける
- [OWASP Session Management Cheat Sheet: The LocalStorage API](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#the-localstorage-api) — 保存してはならない理由

### 問題

Q: localStorage にトークンを置くのが避けられる主な理由は？
- [x] XSS で JavaScript から読み取られる
- [ ] 容量が小さすぎる
- [ ] 有効期限を設定できない
- [ ] サーバーに送られてしまう
A: 同じオリジンのスクリプトから自由に読める。

## storage-2

status: draft

RFC 10017 (ブラウザベースのアプリ向けの OAuth 2.0、BCP 212) は、ブラウザで JavaScript から扱う方式を比べ、BFF (Backend For Frontend) を最も強い選択肢とする。BFF がトークンを持つ機密クライアントになり、ブラウザには Cookie だけを渡す。

### スレッド

- BFF の Cookie は Secure と HttpOnly が MUST、SameSite=Strict が SHOULD、Domain は付けず、`__Host-Http-` 接頭辞を SHOULD とする
- トークンをブラウザに置かないため、XSS でトークンが漏れる経路が消える
- OAuth のトークンの扱いは 07 で扱う。ここでは自前セッションの置き場所の考え方として押さえる

### 出典

- [RFC 10017 6.1 Backend For Frontend](https://www.rfc-editor.org/rfc/rfc10017) — BFF の位置づけ
- [RFC 10017 6.1.3.2 Cookie Security](https://www.rfc-editor.org/rfc/rfc10017) — Cookie の属性

### 問題

Q: RFC 10017 で BFF の Cookie に必須 (MUST) とされている属性は？
- [x] Secure と HttpOnly
- [ ] SameSite=None
- [ ] Domain の指定
- [ ] Max-Age の無期限化
A: SameSite=Strict と `__Host-Http-` 接頭辞は SHOULD。

## storage-3

status: draft

RFC 10017 は、Cookie を JavaScript のストレージとして使うのは NOT RECOMMENDED とし、Service Worker や Web Worker、メモリ上への保持、永続ストレージも検討している。どの方法でも、XSS の攻撃者に完全には対抗できないと述べる。

### スレッド

- 分離したストレージでも、攻撃者が新しい認可フローを起動してトークンを取得できる
- 攻撃の段階は、盗んだトークンの利用から、ブラウザ内でのトークン要求まで広がる (5.1)
- 結論は、XSS を防ぐこと、トークンの価値を下げること (短命、スコープ限定)、BFF の採用を組み合わせる

### 出典

- [RFC 10017 5.1 Attacks on Browser-Based Apps](https://www.rfc-editor.org/rfc/rfc10017) — 攻撃シナリオ
- [RFC 10017 8 Token Storage in the Browser](https://www.rfc-editor.org/rfc/rfc10017) — 保管方法の比較

### 問題

Q: RFC 10017 の見解として正しいものは？
- [x] 隔離したストレージでも新しいフローによるトークン取得は防げない
- [ ] Web Worker に置けば XSS は無害になる
- [ ] メモリ上なら完全に安全
- [ ] localStorage が最も安全
A: 保管場所の工夫は被害を減らすが、XSS の根本対策にはならない。
