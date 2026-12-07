---
id: clients
title: "5. クライアント種別ごとの選び方"
---

## まとめ

Q: クライアントの種類に応じた付与方式の選び方を説明すると？
- ユーザーが関わるなら認可コード + PKCE を基本にし、種類で細部 (秘密の有無、外部ブラウザ、BFF) が変わる
- ブラウザだけの SPA は攻撃面が広く、BFF が最も堅い
- 入力できない機器は device flow、ユーザーがいないバックエンドは client credentials
- パスワードを直接渡す ROPC は使わない

## clients-1

status: draft

サーバーサイドのウェブアプリは confidential client で、**認可コードフロー**を使います。コードの交換時にクライアント認証を行い、トークンはサーバー内だけに置けるため、最も安全に扱えます。

### スレッド

- 加えて PKCE も付けます (RFC 9700 では推奨、OAuth 2.1 ドラフトでは原則必須)。
- サーバーが利用者のブラウザと持つセッションは、トークンとは別の問題です。トピック 05 のセッションと混同しないでください。

### 出典

- [draft-ietf-oauth-v2-1-17 Section 2.1](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-17#section-2.1) — ウェブアプリケーションの分類 (ドラフト)
- [RFC 9700 Section 2.1.1](https://www.rfc-editor.org/rfc/rfc9700#section-2.1.1) — confidential client の PKCE

### 問題

Q: サーバーサイドのウェブアプリがトークンを安全に扱える理由は？
- [x] トークンと資格情報を、ブラウザに出さずサーバー内に置ける
- [ ] サーバーは HTTPS を使うから
- [ ] ブラウザがトークンを暗号化するから
- [ ] 認可サーバーが自動で署名するから
A: 資格情報とトークンをサーバー内で持てる (confidential) ため、利用者のブラウザにトークンが露出しません。

## clients-2

status: draft

ブラウザだけで動く SPA では、**BFF** (Backend For Frontend) が最も堅い構成です。トークンをブラウザに置かず、サーバー側の confidential client が持ち、ブラウザには Cookie のセッションだけを渡します。

### スレッド

- RFC 10017 (ブラウザベースアプリの BCP) は、BFF、トークン仲介バックエンド、純粋なブラウザクライアントの順に、安全性の高い順で並べています。
- 純粋なブラウザクライアントは、悪意ある JavaScript が動く場合の攻撃シナリオのすべてに弱いと書かれています。
- BFF でも、攻撃者のコードがブラウザで動けば BFF 経由で API を呼べます。トークン自体は盗まれませんが、万能ではありません。
- 以前は draft として参照されていましたが、現在は RFC 10017 として発行されています。

### 出典

- [RFC 10017 Section 6.1](https://www.rfc-editor.org/rfc/rfc10017#section-6.1) — BFF の構成と限界
- [RFC 10017 Section 5.1](https://www.rfc-editor.org/rfc/rfc10017#section-5.1) — 悪意ある JavaScript の攻撃シナリオ

### 問題

Q: SPA で BFF を使う主な利点はどれか？
- [x] トークンをブラウザに置かずに済む
- [ ] 悪意ある JavaScript が動いても API を呼ばれない
- [ ] 認可サーバーが不要になる
- [ ] Cookie が一切要らなくなる
A: BFF はトークンをサーバー側に閉じ込めます。ただし、攻撃者のコードが動けば BFF 経由で API を呼べるため、攻撃を完全には防げません。

## clients-3

status: draft

ネイティブアプリは、**外部のユーザーエージェント** (システムのブラウザ) で認可を行い、**PKCE** を使います。アプリ内の埋め込みブラウザだと、ホストアプリが利用者の入力を覗けてしまうためです。

### スレッド

- RFC 8252 は、外部ユーザーエージェントの使用を MUST、public なネイティブクライアントの PKCE を MUST としています。アプリ内ブラウザタブは推奨されています。
- リダイレクト先は、逆ドメイン名のカスタムスキーム、https のクレーム済み URI (推奨 SHOULD)、ループバックの 3 種類です。https の URI が推奨なのは、他のアプリに横取りされにくいからです。

### 出典

- [RFC 8252 Section 8.12](https://www.rfc-editor.org/rfc/rfc8252#section-8.12) — 埋め込みユーザーエージェントの危険
- [RFC 8252 Section 7](https://www.rfc-editor.org/rfc/rfc8252#section-7) — リダイレクト URI の 3 種類

### 問題

Q: ネイティブアプリで埋め込みブラウザを避けるのはなぜか？
- [x] ホストアプリが利用者の資格情報を取得できてしまうから
- [ ] 埋め込みブラウザは HTTPS に対応しないから
- [ ] 埋め込みブラウザは PKCE を使えないから
- [ ] リフレッシュトークンが発行されないから
A: 埋め込みユーザーエージェントでは、ホストアプリが入力内容を観察できるため、RFC 8252 は外部ユーザーエージェントを MUST としています。

## clients-4

status: draft

入力手段の乏しい機器 (テレビなど) には **device flow** を使います。機器は短いユーザーコードを表示し、利用者は別の端末のブラウザでそれを入力して承認します。機器はトークンを得るまで待ち受けます。

### スレッド

- 機器はデバイス認可エンドポイントから device_code、user_code、verification_uri などを受け取り、トークンエンドポイントを一定間隔 (既定 5 秒) で問い合わせます。
- 待ち中は authorization_pending、速すぎれば slow_down (間隔を 5 秒増やす) が返ります。
- 悪用の例は、攻撃者が自分の機器のコードを被害者に承認させる手口です。RFC は、利用者に承認対象の機器を確認させる緩和策を示しています。

### 出典

- [RFC 8628 Section 3.5](https://www.rfc-editor.org/rfc/rfc8628#section-3.5) — ポーリングとエラーコード
- [RFC 8628 Section 5.4](https://www.rfc-editor.org/rfc/rfc8628#section-5.4) — リモートフィッシングの緩和

### 問題

Q: device flow で、機器がトークンを得るまでの動きはどれか？
- [x] user_code を表示し、トークンエンドポイントを定期的に問い合わせる
- [ ] 機器のブラウザで認可コードを受け取る
- [ ] 利用者のパスワードを機器に入力させる
- [ ] 機器がリダイレクト URI で待ち受ける
A: 機器は user_code を見せ、利用者は別端末で承認します。その間、機器は device_code でトークンエンドポイントを問い合わせます。

## clients-5

status: draft

**client credentials** は、利用者のいないバックエンド同士の通信で、**クライアント自身の資格で**トークンを得る方式です。confidential client だけが使えます。

### スレッド

- RFC 6749 は、client credentials グラントは confidential client だけが使う (MUST) と定めています。
- 利用者の承認がないため、スコープは「そのクライアントに許したこと」を表します。利用者の代理で動く API には向きません。

### 出典

- [RFC 6749 Section 4.4](https://www.rfc-editor.org/rfc/rfc6749#section-4.4) — client credentials グラントと confidential 限定

### 問題

Q: client credentials グラントを使えるのはどれか？
- [x] confidential client のみ
- [ ] public client のみ
- [ ] すべてのクライアント
- [ ] 利用者が承認したクライアントのみ
A: 利用者が関わらず、クライアント自身の資格だけで認証するため、秘密を守れる confidential client に限られます。

## clients-6

status: draft

パスワードを直接クライアントに渡す **ROPC** (リソースオーナー パスワード クレデンシャル) は、使ってはなりません (MUST NOT)。資格情報が漏れ、多要素認証にも対応できないためです。

### スレッド

- RFC 9700 は理由として、資格情報の露出、2 要素認証や WebAuthn に対応できないこと、利用者が別の場所で資格情報を入力する習慣が付くこと、を挙げています。
- インプリシットグラントも、アクセストークンを認可レスポンスで返すため SHOULD NOT です。OAuth 2.1 ドラフトは、両方を取り除いています。

### 出典

- [RFC 9700 Section 2.4](https://www.rfc-editor.org/rfc/rfc9700#section-2.4) — ROPC の MUST NOT と理由
- [RFC 9700 Section 2.1.2](https://www.rfc-editor.org/rfc/rfc9700#section-2.1.2) — インプリシットの SHOULD NOT

### 問題

Q: RFC 9700 が ROPC を MUST NOT とする理由として挙げているのはどれか？
- [x] WebAuthn などの強い認証に対応できないから
- [ ] トークンの有効期限を設定できないから
- [ ] リダイレクトが必要で実装が重いから
- [ ] リフレッシュトークンを発行できないから
A: 資格情報がクライアントを通ること、強い認証に対応できないこと、入力習慣が悪化することが理由です。
