# 体験ツアーガイドラジオ 診断サイト（taiken.yuukipodcast.com）

民泊版（minpaku.yuukipodcast.com）と同じ「リスナーの状況に合わせておすすめ回を振り分ける」診断サイト。
GitHub Pages でホストする静的サイトで、**管理画面（admin.html）から質問・振り分け・おすすめ回を編集して公開**できる。

## 構成

| ファイル | 役割 |
|---|---|
| `index.html` | トップページ |
| `onboarding.html` | 診断（分岐する質問） |
| `result.html` | 診断結果（`?outcome=キー`） |
| `admin.html` | 管理画面（編集＋公開） |
| `assets/app.js` | 診断・結果の描画ロジック |
| `assets/admin.js` | 管理画面のロジック＋GitHub公開 |
| `assets/style.css` | 共通スタイル |
| `data/routing.json` | 質問ツリー・結果画面・メタ情報 |
| `data/episodes.json` | 全エピソードのカタログ（#1〜#128） |

サイトの中身は **`data/` の2つのJSONだけ**で決まる。管理画面はこのJSONを編集して、GitHubへコミット（＝Pagesが再デプロイ）する。

## 管理画面の使い方

1. `https://taiken.yuukipodcast.com/admin.html` を開く
2. タブごとに編集
   - **基本設定** … 番組名・見出し・配信リンク
   - **診断ツリー** … 質問と選択肢、選択肢の遷移先（別の質問 or 結果画面）
   - **結果画面** … カテゴリ名・リード文・おすすめの回（並び替え可）
   - **エピソード** … 各回のSpotify URL・再生時間（検索で全回から編集可）
3. **▶ プレビュー** … 未公開の下書きを別タブで確認
4. **🚀 公開する** … GitHubへコミット（約1分でサイト反映）

### 公開に必要なトークン（初回のみ）

管理画面の「公開設定」タブに以下を入力（ブラウザ内にのみ保存）:
- owner: `Yukitchy`
- repo: `taiken-radio-site`
- branch: `main`
- token: GitHubの **fine-grained personal access token**
  - 対象リポジトリ: `taiken-radio-site` のみ
  - 権限: **Contents: Read and write**
  - 発行: GitHub → Settings → Developer settings → Fine-grained tokens

トークンが無くても「⬇ JSONを保存」で `routing.json` / `episodes.json` を書き出し、手動コミットでも公開できる。

## ローカル確認

```
python3 -m http.server 8971 --directory .
# → http://localhost:8971/
```

## デプロイ（初回）

GitHub Pages + カスタムドメイン `taiken.yuukipodcast.com`。
DNSに `taiken` の CNAME レコード（→ `Yukitchy.github.io`）を追加する。
