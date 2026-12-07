---
id: logout
title: "4. ログアウト"
---

## まとめ

Q: OIDC の 3 つのログアウト方式の違いと選び方を説明すると？
- RP-Initiated は、RP が OP のログアウトを開始する
- Front-Channel はブラウザ経由で届き、サードパーティコンテンツの制限で失敗しうる
- Back-Channel はサーバー同士で確実だが、OP から RP に到達できる必要がある

## logout-1

status: draft

SSO では、RP (アプリ) のログアウトだけでは OP (認証を行うサーバー) のセッションが残ります。**RP-Initiated Logout** は、RP が利用者を OP の `end_session_endpoint` に送って、OP のログアウトを開始する方式です。

### スレッド

- パラメーターは id_token_hint (推奨)、logout_hint、client_id、post_logout_redirect_uri、state、ui_locales です。
- post_logout_redirect_uri は事前登録され、完全一致でなければなりません。
- OP は、id_token_hint がないとき、他に確認する手段がなければリダイレクトしてはなりません (MUST NOT)。

### 出典

- [OpenID Connect RP-Initiated Logout 1.0 Section 2](https://openid.net/specs/openid-connect-rpinitiated-1_0.html#RPLogout) — リクエストのパラメーター
- [OpenID Connect RP-Initiated Logout 1.0 Section 3](https://openid.net/specs/openid-connect-rpinitiated-1_0.html#RedirectionAfterLogout) — ログアウト後のリダイレクト

### 問題

Q: post_logout_redirect_uri の扱いとして正しいのは？
- [x] 事前登録した URI と完全一致する場合に使う
- [ ] 任意の URL を指定できる
- [ ] ドメインが同じなら許可する
- [ ] ID トークンに必ず含まれる
A: 任意の URL へ送れると、ログアウト後の画面が悪用されます。そのため事前登録した URI との完全一致で判断します。

## logout-2

status: draft

OP は、ログアウト要求を受けたら、**他の RP にも通知してから**リダイレクトします。ただし、通知がすべての RP に届くとは限らないため、RP 自身のローカルログアウトは設計の選択になります。

### スレッド

- OP は、id_token_hint のトークンを自分が発行したか検証します。セッションが新しいなら、期限切れの ID トークンも受け付けるべき (SHOULD) です。
- OP は、OP 自体からもログアウトするか利用者に確認すべき (SHOULD) です。id_token_hint がないときは必ず確認しなければなりません (MUST)。
- 通知の方式として次の 2 つがあります。

### 出典

- [OpenID Connect RP-Initiated Logout 1.0 Section 2](https://openid.net/specs/openid-connect-rpinitiated-1_0.html#RPLogout) — OP の振る舞い
- [OpenID Connect RP-Initiated Logout 1.0 Section 4](https://openid.net/specs/openid-connect-rpinitiated-1_0.html#ValidationAndErrorHandling) — 検証とエラー処理

### 問題

Q: id_token_hint がない RP-Initiated Logout で、OP がすべきことは？
- [x] 利用者にログアウトの確認を必ず取る
- [ ] 確認なしで自動的にログアウトする
- [ ] リクエストを無視する
- [ ] 任意の URL にリダイレクトする
A: id_token_hint がないと誰が要求したか確かめにくいため、OP は利用者に確認しなければなりません (MUST)。

## logout-3

status: draft

**Front-Channel Logout** は、OP が RP の登録済み `frontchannel_logout_uri` を iframe で開き、RP がセッションを破棄する方式です。**ブラウザ頼み**なので、失敗する場合があります。

### スレッド

- iss と sid はクエリパラメーターで、片方を送るなら両方を送らなければなりません。応答は Cache-Control: no-store です。
- ブラウザがサードパーティコンテンツを制限するため、RP のセッションが消えないことがあります。仕様は防御的な実装を勧めており、Back-Channel は影響を受けないとされています。

### 出典

- [OpenID Connect Front-Channel Logout 1.0 Section 3](https://openid.net/specs/openid-connect-frontchannel-1_0.html#OPLogout) — OP が iframe を描画し、iss と sid を付ける
- [OpenID Connect Front-Channel Logout 1.0 Section 4.1](https://openid.net/specs/openid-connect-frontchannel-1_0.html#ThirdPartyContent) — サードパーティコンテンツの制限

### 問題

Q: Front-Channel Logout が失敗しうるのはなぜか？
- [x] ブラウザがサードパーティコンテンツを制限するから
- [ ] ID トークンの署名が検証できないから
- [ ] RP が OP に到達できないから
- [ ] logout_token が長すぎるから
A: OP が開く iframe は RP から見てサードパーティ文脈になり、Cookie などが送られないことがあります。RP が OP に到達できない問題は Back-Channel 側の弱点です。

## logout-4

status: draft

**Back-Channel Logout** は、OP が RP の `backchannel_logout_uri` へ `logout_token` を**直接 POST** する方式です。ブラウザを介さず確実ですが、RP が OP から到達できる必要があります。

### スレッド

- logout_token には、iss、aud、iat、exp、jti、events が必須で、sub と sid の少なくとも 1 つを含みます。nonce は禁止 (PROHIBITED) で、これは ID トークンとして使い回されないようにするためです。
- 受け入れる側が成功なら 200 を返し、失敗なら 400 を返します。OP は 204 も成功として扱うべきです。
- 弱点は、ファイアウォールや NAT の内側にある RP が公開 OP から通知を受けられない点です。

### 出典

- [OpenID Connect Back-Channel Logout 1.0 Section 2.4](https://openid.net/specs/openid-connect-backchannel-1_0.html#LogoutToken) — logout_token のクレーム
- [OpenID Connect Back-Channel Logout 1.0 Section 2.6](https://openid.net/specs/openid-connect-backchannel-1_0.html#Validation) — 検証と応答
- [OpenID Connect Back-Channel Logout 1.0 Introduction](https://openid.net/specs/openid-connect-backchannel-1_0.html#Introduction) — 長所と短所

### 問題

Q: logout_token に含めてはならないクレームは？
- [x] nonce
- [ ] iss
- [ ] jti
- [ ] events
A: nonce は禁止されています。偽造した logout_token を ID トークンとして受け入れさせる攻撃を避けるためです。

## logout-5

status: draft

logout_token に **sid がない**場合、RP はその利用者の全セッションをログアウトします。そのため、RP は sid を要求する設定にもできます (`backchannel_logout_session_required`)。

### スレッド

- RP が受けた通知への対応は、セッションの終了だけではありません。offline_access なしで発行したリフレッシュトークンは取り消すべき (SHOULD) とされ、offline_access 付きのものは通常は取り消すべきではありません。
- 状態はすべて明示的に渡す必要があり、RP がセッション終了の処理を自分で実装します。

### 出典

- [OpenID Connect Back-Channel Logout 1.0 Section 2.4](https://openid.net/specs/openid-connect-backchannel-1_0.html#LogoutToken) — sid がないときの意図
- [OpenID Connect Back-Channel Logout 1.0 Section 2.7](https://openid.net/specs/openid-connect-backchannel-1_0.html#BCActions) — RP の処理
- [OpenID Connect Back-Channel Logout 1.0 Section 2.2](https://openid.net/specs/openid-connect-backchannel-1_0.html#BCRegistration) — RP のメタデータ

### 問題

Q: logout_token に sid がないとき、RP はどうするか？
- [x] その利用者の RP 上の全セッションをログアウトする
- [ ] 通知を無視する
- [ ] 最新のセッションだけをログアウトする
- [ ] 400 を返してやり直しを求める
A: sid がなければセッションを特定できないため、その利用者の全セッションをログアウトします。
