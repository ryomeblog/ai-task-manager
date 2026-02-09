# CLAUDE.md - AI Task Manager 開発ガイド

このファイルはAIアシスタント（Claude、OpenCodeなど）がこのプロジェクトを理解・開発するためのガイドである。

## プロジェクト概要

AI Task Managerは、OpenCode CLIと連携してAIにタスクを指示・実行させるためのTauriデスクトップアプリケーション。タスクをMarkdownファイルで管理し、Gitで複数端末間の同期を行う。

## 技術スタック

- **フレームワーク**: Tauri v2（Rust バックエンド + Web フロントエンド）
- **フロントエンド**: React 19 + TypeScript + Vite
- **スタイリング**: Tailwind CSS v4（`@tailwindcss/vite`プラグイン使用）
- **状態管理**: Zustand
- **Markdown**: gray-matter（frontmatter解析）, react-markdown（レンダリング）
- **アイコン**: Lucide React
- **バックエンド**: Rust（Tauri コマンド）
- **AI CLI**: OpenCode（`brew install anomalyco/tap/opencode`）

## コマンド

```bash
# 開発サーバー起動（フロントエンド + Tauriアプリ）
npm run tauri dev

# フロントエンドのみ起動
npm run dev

# ビルド
npm run tauri build

# 型チェック + ビルド
npm run build
```

## プロジェクト構造

```
ai-task-manager/
├── src/                          # フロントエンド（React）
│   ├── components/
│   │   ├── layout/               # レイアウトコンポーネント
│   │   │   ├── MainLayout.tsx
│   │   │   ├── Header.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   └── StatusBar.tsx
│   │   ├── task/                 # タスク関連コンポーネント
│   │   │   ├── TaskTree.tsx
│   │   │   ├── TaskTreeItem.tsx
│   │   │   ├── TaskDetail.tsx
│   │   │   ├── TaskHeader.tsx
│   │   │   ├── TaskMeta.tsx
│   │   │   ├── TaskContent.tsx
│   │   │   ├── TaskActions.tsx
│   │   │   └── EmptyState.tsx
│   │   ├── chat/                 # チャットコンポーネント
│   │   │   ├── TaskChat.tsx
│   │   │   ├── ChatMessageList.tsx
│   │   │   ├── ChatBubble.tsx
│   │   │   └── ChatInput.tsx
│   │   ├── dialog/               # ダイアログコンポーネント
│   │   │   ├── TaskFormDialog.tsx
│   │   │   ├── SettingsDialog.tsx
│   │   │   └── DeleteConfirmDialog.tsx
│   │   ├── setup/                # 初回セットアップ
│   │   │   └── SetupScreen.tsx
│   │   └── common/               # 共通コンポーネント
│   │       ├── SearchBar.tsx
│   │       ├── StatusBadge.tsx
│   │       └── Button.tsx
│   ├── stores/                   # Zustand ストア
│   │   ├── taskStore.ts          # タスクデータ・選択状態
│   │   ├── chatStore.ts          # チャットメッセージ
│   │   └── configStore.ts        # アプリ設定
│   ├── types/                    # TypeScript 型定義
│   │   └── task.ts
│   ├── hooks/                    # カスタムフック
│   │   ├── useTauriEvent.ts      # Tauriイベントリスナー
│   │   └── useTaskExecution.ts   # タスク実行ロジック
│   ├── utils/                    # ユーティリティ
│   │   └── tauri.ts              # Tauriコマンド呼び出しラッパー
│   ├── App.tsx
│   ├── App.css
│   └── main.tsx
├── src-tauri/                    # バックエンド（Rust）
│   ├── src/
│   │   ├── main.rs               # Tauriアプリエントリーポイント
│   │   ├── lib.rs                # Tauriコマンド登録
│   │   ├── commands/             # Tauriコマンド
│   │   │   ├── task.rs           # タスクCRUD（ファイル読み書き）
│   │   │   ├── terminal.rs       # ターミナル起動・OpenCode実行
│   │   │   └── git.rs            # Git操作（commit/push/pull）
│   │   └── models/               # データモデル
│   │       └── task.rs           # Task, ChatMessage, AppConfig
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   └── capabilities/
│       └── default.json
├── doc/                          # 設計ドキュメント
│   ├── data-design.md            # データ設計
│   ├── feature-design.md         # 機能設計
│   └── screen-design.md          # 画面設計
├── package.json
├── tsconfig.json
├── vite.config.ts
└── index.html
```

## アーキテクチャ

### データフロー

```
Markdownファイル (tasks/)
  ↕ Rust Tauri コマンド（ファイルI/O）
    ↕ Tauri IPC
      ↕ React フロントエンド（Zustand ストア）
        ↕ UIコンポーネント
```

### タスクデータモデル

タスクはMarkdownファイル（gray-matter frontmatter + 本文）として保存する。

```typescript
// src/types/task.ts
type TaskStatus = "not_started" | "in_progress" | "questioning" | "completed";

interface Task {
  id: string; // 例: "TASK-001"
  title: string; // タスク名
  status: TaskStatus; // タスク状態
  content: string; // タスク内容（Markdown本文）
  projectPath?: string; // プロジェクトパス（親タスクのみ）
  parentId?: string; // 親タスクID（子・孫タスク）
  children?: Task[]; // 子タスク一覧
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}
```

### タスク階層

3階層のツリー構造:

| レベル   | 粒度         | ディレクトリ構造                      |
| -------- | ------------ | ------------------------------------- |
| 親タスク | サービス全体 | `tasks/TASK-001/index.md`             |
| 子タスク | 機能単位     | `tasks/TASK-001/TASK-002/index.md`    |
| 孫タスク | バグ修正等   | `tasks/TASK-001/TASK-002/TASK-004.md` |

### タスクファイルフォーマット

```markdown
---
id: TASK-001
title: 麻雀点数計算アプリの作成
status: not_started
project_path: /Users/user/projects/mahjong-calculator
created_at: 2025-01-01T00:00:00Z
updated_at: 2025-01-01T00:00:00Z
---

タスクの詳細内容をここに記述する。
この内容がOpenCodeへの指示として使用される。
```

### OpenCode連携

タスク実行時のフロー:

1. フロントエンドがTauriコマンド `execute_task` を呼び出す
2. Rustバックエンドがターミナルプロセスを起動する
   - カレントディレクトリ: 対象タスクの親タスク（最上位）の `project_path`
   - コマンド: `opencode` にタスク内容を指示として渡す
3. OpenCodeが再帰的にタスクを遂行する
4. AIから質問が来た場合:
   - タスク状態を `questioning` に変更
   - フロントエンドのチャットUIで質問を表示
   - ユーザーの応答をOpenCodeに送信
5. 完了時にタスク状態を `completed` に更新

### Git連携

`tasks/` ディレクトリをGitリポジトリとして管理する。Tauriコマンド経由で以下の操作を提供:

- `git_pull`: リモートから最新のタスクデータを取得
- `git_commit`: タスク変更をコミット
- `git_push`: リモートにタスクデータをプッシュ

## コーディング規約

### フロントエンド（TypeScript/React）

- 関数コンポーネントとフックを使用する
- 状態管理はZustandストアに集約する
- スタイリングはTailwind CSSのユーティリティクラスを使用する
- 型定義は `src/types/` に配置する
- コンポーネントは `src/components/` に配置し、1ファイル1コンポーネントとする
- Tauri APIの呼び出しは `@tauri-apps/api` を使用する

### バックエンド（Rust）

- Tauriコマンドは `src-tauri/src/commands/` に機能別に配置する
- エラーハンドリングは `Result` 型を使用する
- ファイルI/Oは `std::fs` を使用する
- プロセス起動は `std::process::Command` またはTauriのshellプラグインを使用する

### 共通

- コミットメッセージは日本語で記述する
- ブランチ戦略: main + feature ブランチ
- コードの言語: 変数名・関数名は英語、コメント・ドキュメントは日本語

## 重要な設計判断

1. **タスクデータをMarkdownファイルで管理する理由**: 人間が直接読み書きでき、Gitとの相性が良い。データベースを使わずファイルベースにすることで、エディタからも直接編集可能。

2. **ディレクトリ階層でタスクの親子関係を表現する理由**: ファイルシステム上で直感的に構造を把握でき、Git差分が見やすい。

3. **Zustandを状態管理に使用する理由**: 軽量でボイラープレートが少なく、Reactとの統合がシンプル。

4. **OpenCode CLIを外部プロセスとして起動する理由**: OpenCodeは独立したCLIツールであり、ターミナル上での対話型実行が前提。Tauriのshell機能でプロセスを管理する。

## 開発時の注意事項

- Tauriのセキュリティ設定（`capabilities/`）でファイルアクセスやshell実行の許可が必要
- `tauri.conf.json` の `security.csp` は開発中は `null`（無制限）だが、本番ビルド時は適切に設定すること
- タスクファイルのfrontmatter解析にはフロントエンド側で `gray-matter` を使用し、Rust側では生のファイル読み書きのみ行う設計も検討可能
- OpenCodeの実行にはユーザー環境にOpenCode CLIがインストールされている必要がある
