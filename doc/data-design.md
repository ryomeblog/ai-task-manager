# データ設計

## 1. エンティティ定義

### 1.1 Task（タスク）

タスクの中心エンティティ。Markdownファイル（frontmatter + 本文）として永続化される。

| フィールド     | 型           | 必須 | 説明                                                         |
| -------------- | ------------ | ---- | ------------------------------------------------------------ |
| `id`           | `string`     | Yes  | タスクID。`TASK-{連番3桁}`形式（例: `TASK-001`）             |
| `title`        | `string`     | Yes  | タスク名                                                     |
| `status`       | `TaskStatus` | Yes  | タスク状態                                                   |
| `project_path` | `string`     | No   | プロジェクトの絶対パス。親タスクのみ必須                     |
| `created_at`   | `string`     | Yes  | 作成日時（ISO 8601）                                         |
| `updated_at`   | `string`     | Yes  | 更新日時（ISO 8601）                                         |
| `content`      | `string`     | Yes  | タスク内容（Markdown本文）。OpenCodeへの指示として使用される |

### 1.2 TaskStatus（タスク状態）

```
not_started  → 未着手（デフォルト）
in_progress  → 実行中（OpenCodeがタスクを遂行中）
questioning  → 質問中（AIからの質問待ち）
completed    → 完了
```

#### 状態遷移図

```
                  ┌─────────────┐
                  │ not_started │
                  └──────┬──────┘
                         │ 実行
                         ▼
                  ┌─────────────┐
             ┌───▶│ in_progress │◀───┐
             │    └──────┬──────┘    │
             │           │           │
             │    AIから質問    タスク完了
             │           │           │
             │           ▼           │
             │    ┌─────────────┐    │
             │    │ questioning │    │
             │    └──────┬──────┘    │
             │           │           │
             │     ユーザー応答      │
             │           │           │
             └───────────┘           │
                                     ▼
                  ┌─────────────┐
                  │  completed  │
                  └─────────────┘
```

#### 許可される状態遷移

| 遷移元        | 遷移先        | トリガー                 |
| ------------- | ------------- | ------------------------ |
| `not_started` | `in_progress` | ユーザーがタスクを実行   |
| `in_progress` | `questioning` | AIが質問を送信           |
| `in_progress` | `completed`   | OpenCodeがタスクを完了   |
| `questioning` | `in_progress` | ユーザーが質問に応答     |
| `in_progress` | `not_started` | ユーザーがタスクを中断   |
| `completed`   | `not_started` | ユーザーがタスクを再実行 |

### 1.3 ChatMessage（チャットメッセージ）

タスク実行中のAIとのやり取りを記録する。タスクごとにチャット履歴ファイルで管理する。

| フィールド   | 型            | 必須 | 説明                                         |
| ------------ | ------------- | ---- | -------------------------------------------- |
| `id`         | `string`      | Yes  | メッセージID（UUID v4）                      |
| `task_id`    | `string`      | Yes  | 関連タスクID                                 |
| `role`       | `MessageRole` | Yes  | 送信者の役割                                 |
| `content`    | `string`      | Yes  | メッセージ内容                               |
| `created_at` | `string`      | Yes  | 送信日時（ISO 8601）                         |
| `session_id` | `string`      | No   | OpenCodeのセッションID。実行の関連付けに使用 |

#### MessageRole

```
user      → ユーザーからのメッセージ（質問への応答）
assistant → AIからのメッセージ（質問・進捗報告）
system    → システムメッセージ（実行開始・完了通知など）
```

### 1.4 AppConfig（アプリ設定）

アプリケーション全体の設定。JSONファイルで管理する。

| フィールド      | 型       | 必須 | 説明                                                      |
| --------------- | -------- | ---- | --------------------------------------------------------- |
| `tasks_dir`     | `string` | Yes  | タスクデータの保存先ディレクトリの絶対パス                |
| `opencode_path` | `string` | No   | OpenCode CLIのパス（デフォルト: `opencode`）              |
| `auto_commit`   | `bool`   | No   | タスク変更時に自動でGit commitするか（デフォルト: false） |

---

## 2. ファイル構造

### 2.1 タスクデータディレクトリ

```
{tasks_dir}/
├── .git/                              # Gitリポジトリ（他端末と同期用）
├── _config.json                       # タスクリポジトリの設定
├── _counter.json                      # ID連番カウンター
│
├── TASK-001/                          # 親タスク: 麻雀点数計算アプリ
│   ├── index.md                       # 親タスク本体
│   ├── chat.jsonl                     # 親タスクのチャット履歴
│   │
│   ├── TASK-002/                      # 子タスク: 点棒計算機能
│   │   ├── index.md                   # 子タスク本体
│   │   ├── chat.jsonl                 # 子タスクのチャット履歴
│   │   ├── TASK-005.md                # 孫タスク: 入力バリデーション修正
│   │   └── TASK-005.chat.jsonl        # 孫タスクのチャット履歴
│   │
│   ├── TASK-003/                      # 子タスク: UI実装
│   │   ├── index.md
│   │   ├── chat.jsonl
│   │   └── TASK-006.md                # 孫タスク: レスポンシブ対応
│   │
│   └── TASK-004/                      # 子タスク: ESLint/Prettier導入
│       └── index.md
│
└── TASK-007/                          # 親タスク: ポートフォリオサイト
    ├── index.md
    └── TASK-008/                      # 子タスク: About ページ
        └── index.md
```

#### ファイル配置ルール

| タスク階層 | ファイルパス                                |
| ---------- | ------------------------------------------- |
| 親タスク   | `{tasks_dir}/TASK-XXX/index.md`             |
| 子タスク   | `{tasks_dir}/TASK-XXX/TASK-YYY/index.md`    |
| 孫タスク   | `{tasks_dir}/TASK-XXX/TASK-YYY/TASK-ZZZ.md` |

#### チャット履歴の配置ルール

| タスク階層 | ファイルパス                                        |
| ---------- | --------------------------------------------------- |
| 親タスク   | `{tasks_dir}/TASK-XXX/chat.jsonl`                   |
| 子タスク   | `{tasks_dir}/TASK-XXX/TASK-YYY/chat.jsonl`          |
| 孫タスク   | `{tasks_dir}/TASK-XXX/TASK-YYY/TASK-ZZZ.chat.jsonl` |

### 2.2 タスクMarkdownフォーマット

#### 親タスク (`TASK-001/index.md`)

```markdown
---
id: TASK-001
title: 麻雀点数計算アプリの作成
status: not_started
project_path: /Users/user/projects/mahjong-calculator
created_at: 2025-06-01T10:00:00Z
updated_at: 2025-06-01T10:00:00Z
---

## 概要

麻雀の点数を自動計算するWebアプリケーションを作成する。

## 要件

- Next.js + TypeScript で構築
- 手牌の入力UI
- 点数計算ロジック
- 結果表示
```

#### 子タスク (`TASK-001/TASK-002/index.md`)

```markdown
---
id: TASK-002
title: 点棒計算機能の実装
status: not_started
created_at: 2025-06-01T10:30:00Z
updated_at: 2025-06-01T10:30:00Z
---

## タスク内容

手牌から点数を計算するコアロジックを実装する。

## 仕様

- 符計算
- 翻数計算
- 点数早見表との照合
```

#### 孫タスク (`TASK-001/TASK-002/TASK-005.md`)

```markdown
---
id: TASK-005
title: 符計算のオフバイワンエラー修正
status: not_started
created_at: 2025-06-05T14:00:00Z
updated_at: 2025-06-05T14:00:00Z
---

## バグ内容

ツモ上がりの場合に符が2符少なく計算されるバグを修正する。

## 再現手順

1. ツモ上がりで30符の手を入力
2. 結果が28符と表示される
```

### 2.3 チャット履歴フォーマット (`chat.jsonl`)

JSONL（1行1メッセージ）形式で保存する。Gitでの差分管理に適している。

```jsonl
{"id":"a1b2c3d4","task_id":"TASK-002","role":"system","content":"タスクを開始しました","created_at":"2025-06-02T09:00:00Z","session_id":"sess_abc123"}
{"id":"e5f6g7h8","task_id":"TASK-002","role":"assistant","content":"点棒計算のテストケースについて質問があります。30符4翻の場合、親と子で異なる点数を返す仕様で合っていますか？","created_at":"2025-06-02T09:05:00Z","session_id":"sess_abc123"}
{"id":"i9j0k1l2","task_id":"TASK-002","role":"user","content":"はい、親は12000点、子は8000点です。","created_at":"2025-06-02T09:10:00Z","session_id":"sess_abc123"}
{"id":"m3n4o5p6","task_id":"TASK-002","role":"system","content":"タスクが完了しました","created_at":"2025-06-02T09:30:00Z","session_id":"sess_abc123"}
```

### 2.4 IDカウンター (`_counter.json`)

```json
{
  "next_id": 9
}
```

タスク作成時に `next_id` を読み取り、`TASK-{next_id を3桁ゼロ埋め}` を生成してインクリメントする。

### 2.5 アプリ設定ファイル

Tauriの `app_data_dir` に保存する（例: `~/Library/Application Support/com.ryoishii.ai-task-manager/config.json`）。

```json
{
  "tasks_dir": "/Users/user/tasks",
  "opencode_path": "opencode",
  "auto_commit": false
}
```

---

## 3. TypeScript 型定義

```typescript
// src/types/task.ts

export type TaskStatus =
  | "not_started"
  | "in_progress"
  | "questioning"
  | "completed";

export type TaskLevel = "parent" | "child" | "grandchild";

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  content: string;
  projectPath?: string; // 親タスクのみ
  createdAt: string;
  updatedAt: string;
  // 以下はファイル構造から算出（frontmatterには含めない）
  level: TaskLevel;
  parentId?: string;
  children: Task[];
  filePath: string; // Markdownファイルの絶対パス
}

export type MessageRole = "user" | "assistant" | "system";

export interface ChatMessage {
  id: string;
  taskId: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  sessionId?: string;
}

export interface AppConfig {
  tasksDir: string;
  opencodePath: string;
  autoCommit: boolean;
}
```

---

## 4. Rust 構造体定義

```rust
// src-tauri/src/models/task.rs

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum TaskStatus {
    NotStarted,
    InProgress,
    Questioning,
    Completed,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaskFrontmatter {
    pub id: String,
    pub title: String,
    pub status: TaskStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub project_path: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Task {
    #[serde(flatten)]
    pub frontmatter: TaskFrontmatter,
    pub content: String,
    pub level: String,          // "parent" | "child" | "grandchild"
    pub parent_id: Option<String>,
    pub children: Vec<Task>,
    pub file_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub id: String,
    pub task_id: String,
    pub role: String,           // "user" | "assistant" | "system"
    pub content: String,
    pub created_at: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub session_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppConfig {
    pub tasks_dir: String,
    #[serde(default = "default_opencode_path")]
    pub opencode_path: String,
    #[serde(default)]
    pub auto_commit: bool,
}

fn default_opencode_path() -> String {
    "opencode".to_string()
}
```

---

## 5. Markdownパース仕様

### frontmatter 解析

Rust側で `---` 区切りのYAML frontmatterを解析する。

```
---\n{YAML}\n---\n{Markdown本文}
```

- frontmatter部分: YAMLとしてパースし `TaskFrontmatter` にデシリアライズ
- 本文部分: そのまま `content` フィールドに格納

### frontmatter シリアライズ

タスク保存時は `TaskFrontmatter` をYAMLにシリアライズし、`---` 区切りで本文と結合してファイルに書き込む。

---

## 6. タスク階層の解決

タスクの親子関係はディレクトリ構造から算出する。frontmatterには親子関係の情報を持たない。

### 階層判定ルール

ファイルパスから階層を判定する:

```
{tasks_dir}/TASK-XXX/index.md                     → parent（depth=1）
{tasks_dir}/TASK-XXX/TASK-YYY/index.md             → child（depth=2）
{tasks_dir}/TASK-XXX/TASK-YYY/TASK-ZZZ.md          → grandchild（depth=2, ファイル名がTASK-*)
```

### 親タスクの特定

子タスク・孫タスクの `parentId` は、ディレクトリパスの1つ上のTASK-IDから決定する:

- `TASK-001/TASK-002/index.md` → parentId = `TASK-001`
- `TASK-001/TASK-002/TASK-005.md` → parentId = `TASK-002`

### project_path の継承

子タスク・孫タスクを実行する際の `project_path` は、最上位の親タスクから継承する:

- `TASK-005`（孫）→ `TASK-002`（子）→ `TASK-001`（親）の `project_path` を使用
