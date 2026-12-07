# content/06-webauthn/06-attestation.md の校正報告 (gemini)

報告

事実の誤り・出典不備を直したポスト

⚬ attestation-1: 出典が「6.5 Attestation Types」となっていたが、attestation オプションの 4 値と既定値 none の定義元は 5.4 / 5.4.7 であるため出典を差し替えた（根拠: https://www.w3.org/TR/webauthn-3/#enum-attestation-convey ）。
⚬ attestation-2: 出典の節番号が「6.5 Attestation Types」となっていたが、正しくは「6.5.3 Attestation Types」であるため修正し、スレッドの Android SafetyNet 非推奨の裏付けとして 8.5 を追加した（根拠: https://www.w3.org/TR/webauthn-3/#sctn-attestation-types 、https://www.w3.org/TR/webauthn-3/#sctn-android-safetynet-attestation ）。
⚬ attestation-3: NIST SP 800-63B-4 Appendix B の SHOULD NOT は広範な公開向けアプリにおける「同期型認証器の使用」を対象としているため、記述を一次情報に合わせて正確化した（根拠: https://pages.nist.gov/800-63-4/sp800-63b/syncable/#appB ）。
⚬ attestation-4: RP が未要求の拡張や未処理の拡張に備える MUST 要件は Section 10 ではなく 7.1 (および 7.2) の規定であるため、出典に 7.1 を追加した（根拠: https://www.w3.org/TR/webauthn-3/#sctn-registering-a-new-credential ）。

draft のまま残したポスト

⚬ なし（すべてのポストについて一次情報で照合できたため、status: reviewed に更新した）。

開けなかった URL

⚬ なし（記載の URL はすべてアクセスできた）。

構成について気づいたこと

⚬ attestation-4 のスレッドにある AAGUID の話題は「拡張」ではなく認証器データ / アテステーション寄りの話題であるため、章全体の流れとしては attestation-1 〜 attestation-3 のいずれかに寄せると 1 ポスト 1 論点がいっそう明確になる（今回はポスト構成を維持するため元の位置に残した）。
⚬ 全ポストで解説 (A:) が 40 文字未満かつ誤答の否定が不足していたため加筆し、attestation-2 〜 attestation-4 では正解だけが長くなりすぎないよう選択肢の長さと粒度をそろえた。

校正後の章ファイル
