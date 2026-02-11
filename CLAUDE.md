# CLAUDE.md - AI Task Manager 開発ガイド

このファイルはAIアシスタント（Claude、OpenCodeなど）がこのプロジェクトを理解・開発するためのガイドである。

## プロジェクト概要

AI Task Managerは、OpenCode CLIと連携してAIにタスクを指示・実行させるためのTauriデスクトップアプリケーション。タスクをMarkdownファイルで管理し、Gitで複数端末間の同期を行う。

## 設計ドキュメント

詳細な設計は `doc/` 配下を参照:

- **[データ設計](doc/data-design.md)**: エンティティ定義、ファイル構造、frontmatterフォーマット、型定義
- **[機能設計](doc/feature-design.md)**: 13機能の詳細仕様、Tauriコマンド/イベント一覧、Capabilities設定
- **[画面設計](doc/screen-design.md)**: 5画面のワイヤーフレーム、コンポーネントツリー、ストア設計

## 技術スタック

- **フレームワーク**: Tauri v2（Rust バックエンド + Web フロントエンド）
- **フロントエンド**: React 19 + TypeScript + Vite
- **スタイリング**: Tailwind CSS v4（`@tailwindcss/vite`プラグイン使用）
- **状態管理**: Zustand
- **Markdown**: react-markdown（レンダリング）
- **アイコン**: Lucide React
- **バックエンド**: Rust（Tauri コマンド + serde_yaml でfrontmatter解析）
- **AI CLI**: OpenCode（`opencode run --format json` で非対話実行）
- **Tauriプラグイン**: shell（プロセス起動）, dialog（ディレクトリ選択）

## コマンド

```bash
npm run tauri dev       # 開発サーバー起動（フロントエンド + Tauriアプリ）
npm run dev             # フロントエンドのみ起動
npm run tauri build     # ビルド
npm run build           # 型チェック + ビルド
npm run lint            # ESLintチェック
npm run format          # Prettierフォーマット
```

## プロジェクト構造

```
ai-task-manager/
├── src/                          # フロントエンド（React）
│   ├── components/
│   │   ├── layout/               # レイアウト: MainLayout, Header, Sidebar, StatusBar
│   │   ├── task/                 # タスク: TaskTree, TaskDetail, TaskActions, EmptyState等
│   │   ├── chat/                 # チャット: TaskChat, ChatMessageList, ChatBubble, ChatInput
│   │   ├── dialog/               # ダイアログ: TaskFormDialog, SettingsDialog, DeleteConfirmDialog
│   │   ├── setup/                # 初回セットアップ: SetupScreen
│   │   └── common/               # 共通: SearchBar, StatusBadge
│   ├── stores/                   # Zustand ストア
│   │   ├── taskStore.ts          # タスクデータ・選択状態
│   │   ├── chatStore.ts          # チャットメッセージ
│   │   └── configStore.ts        # アプリ設定
│   ├── types/task.ts             # TypeScript 型定義
│   ├── hooks/                    # カスタムフック
│   └── utils/tauri.ts            # Tauriコマンド呼び出しラッパー
├── src-tauri/                    # バックエンド（Rust）
│   ├── src/
│   │   ├── main.rs
│   │   ├── lib.rs                # Tauriコマンド登録・プラグイン初期化
│   │   ├── commands/             # task.rs, terminal.rs, git.rs
│   │   └── models/task.rs        # Task, ChatMessage, AppConfig 構造体
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   └── capabilities/default.json
├── doc/                          # 設計ドキュメント
│   ├── data-design.md
│   ├── feature-design.md
│   └── screen-design.md
└── ...config files
```

## アーキテクチャ

### データフロー

```
Markdownファイル (tasks/)
  ↕ Rust: serde_yaml でfrontmatter解析、std::fs でファイルI/O
    ↕ Tauri IPC（invoke / events）
      ↕ Zustand ストア
        ↕ React UIコンポーネント
```

### OpenCode連携（→ doc/feature-design.md F07）

```bash
# タスク実行コマンド
opencode run --format json --title "TASK-XXX: {title}" "{content}"

# セッション継続（質問応答後）
opencode run --format json --session {session_id} "{user_response}"
```

- `--format json`: JSON形式でイベントをストリーム出力（1行1JSON）
- プロセス完了後、AIが質問して終了した場合 → `questioning` 状態
- ユーザー応答後、`--session` で同一セッションを継続

### タスク階層とファイル配置（→ doc/data-design.md §2）

| レベル   | ファイルパス                                |
| -------- | ------------------------------------------- |
| 親タスク | `{tasks_dir}/TASK-XXX/index.md`             |
| 子タスク | `{tasks_dir}/TASK-XXX/TASK-YYY/index.md`    |
| 孫タスク | `{tasks_dir}/TASK-XXX/TASK-YYY/TASK-ZZZ.md` |

### Tauriコマンド一覧（→ doc/feature-design.md §3）

| コマンド            | 概要                        |
| ------------------- | --------------------------- |
| `list_tasks`        | 全タスク取得（ツリー）      |
| `get_task`          | タスク詳細取得              |
| `create_task`       | タスク作成                  |
| `update_task`       | タスク更新                  |
| `delete_task`       | タスク削除                  |
| `execute_task`      | OpenCodeでタスク実行        |
| `stop_task`         | 実行中タスクを中断          |
| `send_message`      | AI質問への応答送信          |
| `get_chat_messages` | チャット履歴取得            |
| `git_sync`          | Git同期（pull+commit+push） |
| `get_config`        | アプリ設定取得              |
| `save_config`       | アプリ設定保存              |

## コーディング規約

### フロントエンド（TypeScript/React）

- 関数コンポーネントとフックを使用
- 状態管理はZustandストアに集約
- スタイリングはTailwind CSSユーティリティクラスを使用
- Tauri APIの呼び出しは `src/utils/tauri.ts` 経由

### バックエンド（Rust）

- Tauriコマンドは `commands/` に機能別に配置
- frontmatter解析は `serde_yaml` を使用
- プロセス管理は `tokio::process` を使用
- エラーは `Result<T, String>` で返す

### 共通

- 変数名・関数名は英語、コメント・ドキュメントは日本語
- ESLint + Prettier でコードスタイルを統一
