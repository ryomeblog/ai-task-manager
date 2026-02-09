# AI Task Manager

AIにタスクを指示し、自律的にタスクを完了させるためのデスクトップタスク管理アプリケーション。

[OpenCode](https://github.com/anomalyco/opencode) CLIと連携し、タスクの作成から実行・完了までを一元管理する。

## 概要

AI Task Managerは、ソフトウェア開発タスクをAIに委任するためのデスクトップアプリケーションである。タスクを作成し「実行」すると、ターミナルが起動してOpenCode CLIにタスク内容が指示として渡される。AIがタスクを完了すると、アプリ側でタスクの状態が自動更新される。

AIからの質問が発生した場合は、アプリ内のチャットインターフェースで応答し、対話的にタスクを進めることができる。

## 機能

- **タスクCRUD**: タスクの作成・編集・削除
- **タスク検索**: タスク名・内容によるフィルタリング・検索
- **タスク実行**: ターミナル起動 → OpenCode CLIへのタスク指示
- **AI質問対応**: タスク実行中のAIからの質問にチャット形式で応答
- **タスク状態管理**: 未着手 → 実行中 → 質問中 → 完了
- **階層管理**: 親タスク・子タスク・孫タスクの3階層構造
- **Markdown管理**: タスクデータをMarkdownファイル（frontmatter付き）で保存
- **Git連携**: タスクデータをGitリポジトリで管理し、複数端末間で同期

## タスク階層

| 階層     | 粒度       | 例                                      |
| -------- | ---------- | --------------------------------------- |
| 親タスク | サービス   | 麻雀点数計算アプリの作成                |
| 子タスク | 機能       | 点棒計算機能の実装、ESLint/Prettier導入 |
| 孫タスク | 修正・改善 | バグ修正、リファクタリング              |

## タスクデータ構造

各タスクは以下のデータを持つ:

| フィールド     | 説明                                                                     |
| -------------- | ------------------------------------------------------------------------ |
| `id`           | タスクID（例: `TASK-001`）                                               |
| `title`        | タスク名                                                                 |
| `status`       | タスク状態: `not_started` / `in_progress` / `questioning` / `completed`  |
| `project_path` | プロジェクトパス（親タスクのみ。ターミナル起動時のカレントディレクトリ） |
| `created_at`   | 作成日時                                                                 |
| `updated_at`   | 更新日時                                                                 |

タスク内容はMarkdown本文として記述される。

## タスクファイル構造

タスクはMarkdownファイルとしてディレクトリ階層で管理される:

```
tasks/
  TASK-001/                        # 親タスク: 麻雀点数計算アプリ
    index.md
    TASK-002/                      # 子タスク: 点棒計算機能
      index.md
      TASK-004.md                  # 孫タスク: バグ修正
      TASK-005.md                  # 孫タスク: リファクタリング
    TASK-003/                      # 子タスク: ESLint導入
      index.md
```

各Markdownファイルのフォーマット:

```markdown
---
id: TASK-001
title: 麻雀点数計算アプリの作成
status: not_started
project_path: /Users/user/projects/mahjong-calculator
created_at: 2025-01-01T00:00:00Z
updated_at: 2025-01-01T00:00:00Z
---

## 概要

麻雀の点数を自動計算するWebアプリケーションを作成する。

## 要件

- 手牌の入力機能
- 点数計算ロジック
- 結果表示UI
```

## タスク実行フロー

```
1. ユーザーがタスク一覧から実行対象を選択
2. デスクトップアプリがターミナルを起動
   - カレントディレクトリ: 親タスクの project_path
3. OpenCode CLIにタスク内容を指示として送信
4. OpenCodeが再帰的にやり取りしてタスクを遂行
   - AIから質問がある場合:
     a. タスク状態が「質問中」に変更
     b. アプリ内チャットUIでユーザーが応答
     c. 応答がOpenCodeに送信され、タスク続行
5. タスク完了時にアプリがタスク状態を「完了」に更新
```

## 技術スタック

| カテゴリ       | 技術                                              |
| -------------- | ------------------------------------------------- |
| フレームワーク | [Tauri v2](https://v2.tauri.app/)                 |
| フロントエンド | React 19, TypeScript, Vite                        |
| スタイリング   | Tailwind CSS v4                                   |
| 状態管理       | Zustand                                           |
| Markdown処理   | gray-matter（frontmatter解析）, react-markdown    |
| アイコン       | Lucide React                                      |
| バックエンド   | Rust（Tauri）                                     |
| AI CLI         | [OpenCode](https://github.com/anomalyco/opencode) |
| データ保存     | Markdownファイル + Git                            |

## セットアップ

### 前提条件

- [Node.js](https://nodejs.org/) (v18以上)
- [Rust](https://www.rust-lang.org/tools/install)
- [OpenCode CLI](https://github.com/anomalyco/opencode)

```bash
brew install anomalyco/tap/opencode
```

### インストール

```bash
git clone <repository-url>
cd ai-task-manager
npm install
```

### 開発

```bash
npm run tauri dev
```

### ビルド

```bash
npm run tauri build
```

## Git連携

タスクデータディレクトリ（`tasks/`）をGitリポジトリとして管理することで、複数端末間でタスクを同期できる。

```bash
cd tasks
git init
git remote add origin <your-tasks-repo-url>
```

アプリ内からGit操作（pull/push/commit）を実行する機能を提供予定。

## ライセンス

MIT
