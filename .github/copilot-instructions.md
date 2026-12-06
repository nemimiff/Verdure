# VERDURE 開発ルール

## アーキテクチャ・技術制約
- **環境・構成**: Windows（VS Code）。Node.js・ビルドツール・外部 `.exe` は導入せず、GitHub Pages で動作する Vanilla HTML / CSS（ローカルTailwind）/ JS 構成を維持する。ファイル参照は相対パス（`./`）を使う。
- **使用アセット・バージョン**: Tailwind CSS **v3.4.17**（`./vendor/tailwindcss-3.4.17.js`、v4 専用クラス `shadow-xs` / `shadow-2xs` / `backdrop-blur-xs` 等は動作しないため禁止し、`shadow-sm` / `backdrop-blur-sm` を使用）、`./tailwind-config.js`、ローカルフォント `./fonts/ZenKakuGothicNew-{Regular,Medium,Bold}.ttf`、`./svg-assets.js`、`./favicon.svg`、`./manifest.json`、`./sw.js`、IndexedDB（`BotanicalLogDB` v1）。
- **プライバシー・ローカル完結**: 開発者本人の単一ブラウザ利用（ポリフィルや過剰な互換処理は不要）。プライバシー保護のため、データは端末内（IndexedDB とローカル JSON）に完全完結させ、外部API通信・外部CDN読み込み・勝手な `localStorage` 利用は一切行わない。
- **CSP・責務分離**: `index.html` の `script-src 'self'` 制約に従い、インラインJS・`onclick` 属性・`innerHTML` による生文字列挿入を禁止する。イベントは `app.js` の `data-action` 属性委譲または `addEventListener` で実装し、DOM描画は既存ヘルパー（`createElement` 等）を使う。
- **既存ロジック保護**: `appState` の設計を踏襲し、`dbLoadError` によるDB上書き防止ロジック、および `validatePlantRecords` の旧JSON互換性を壊さない。
- **設計スタンス**: ユーザーの曖昧な要望にそのまま迎合せず、上記制約から導き出される最適解を理由とともにストレートに提案する。
- **シンプルな障害対策**: 想定する実際の操作や失敗状況を具体化し、入力制限などで発生を防げないか先に検討する。個人利用に対して複雑な復旧処理をむやみに追加せず、エラーの原因と必要な対処を通知する。フェイルファスト。
- **JSONと保存**: 入力・インポート・エクスポートの検証条件を一致させ、不正なJSONは理由を通知して読み込みを中止する。IndexedDBの保存失敗時は原因と、画面を閉じる前にJSONへ書き出せることを通知する。

## デザインルール
- カラーやフォントは生のHEX値を書かず、`tailwind-config.js` の独自トークン（`canvas`, `surface`, `sage`, `charcoal`, `stoneborder`, `terracotta`）を使用する。動的座標計算等を除き、インライン `style` 属性の乱用は避ける。
- 提示された画像・SVG・コード等のサンプルは意図や機能の参考にとどめ、外観をそのまま流用しない。色・寸法・線幅・余白・質感は既存デザインに合わせ、指定された意味や機能は保つ。

## コミットメッセージ
- `半角英字prefix: 日本語の説明` 形式で、説明は簡潔にする。
- prefix は `feat`（機能追加）、`fix`（不具合修正）、`style`（見た目調整）、`refactor`（構造整理）、`docs`（文書変更）から選ぶ。
- 適切な prefix がなければ、日本語だけでもよい。
- 例: `feat: 曜日チェックを追加` / `fix: タイマー停止の不具合を修正`

## ターミナル実行ルール
- ターミナルでコマンドを実行する際は、セミコロン（;）や && による複数コマンドの連結は完全に禁止する。必ず1コマンドずつ個別に実行すること。
- npm・node コマンドは動作しないため、実行や実行許可の確認をせず、機能追加・修正などの変更後は Windows 標準 PowerShell の簡易サーバー（`.vscode/dev-server.ps1`、`http://localhost:8080/`）を起動してアプリ内ブラウザ等で動作確認する。