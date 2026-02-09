# 機能設計

## 1. 機能一覧

| No  | 機能カテゴリ | 機能名           | 優先度 | 説明                                   |
| --- | ------------ | ---------------- | ------ | -------------------------------------- |
| F01 | タスク管理   | タスク作成       | 高     | 親・子・孫タスクの新規作成             |
| F02 | タスク管理   | タスク編集       | 高     | タスク名・内容・状態の編集             |
| F03 | タスク管理   | タスク削除       | 高     | タスクの削除（子孫も含む）             |
| F04 | タスク管理   | タスク一覧表示   | 高     | ツリー形式でのタスク一覧表示           |
| F05 | タスク管理   | タスク詳細表示   | 高     | タスクの詳細情報・内容の表示           |
| F06 | タスク管理   | タスク検索       | 中     | タスク名・内容によるフィルタリング     |
| F07 | タスク実行   | タスク実行       | 高     | OpenCode CLIでタスクを実行             |
| F08 | タスク実行   | タスク中断       | 中     | 実行中のタスクを中断                   |
| F09 | AI連携       | チャット表示     | 高     | AIとのやり取り履歴表示                 |
| F10 | AI連携       | 質問応答         | 高     | AIからの質問にチャットで応答           |
| F11 | Git連携      | Git同期          | 中     | pull/commit/pushによるタスクデータ同期 |
| F12 | 設定         | アプリ設定       | 中     | タスクディレクトリ・OpenCodeパスの設定 |
| F13 | 初期設定     | 初回セットアップ | 高     | タスクディレクトリの指定               |

---

## 2. 機能詳細

### F01: タスク作成

#### 概要

新しいタスクを作成する。親タスク・子タスク・孫タスクのいずれかを選択して作成できる。

#### 入力

| 項目             | 必須     | 条件                   |
| ---------------- | -------- | ---------------------- |
| タスク名         | Yes      | 1文字以上              |
| タスク内容       | Yes      | Markdown形式           |
| プロジェクトパス | 条件付き | 親タスクの場合のみ必須 |
| 親タスク         | 条件付き | 子タスク作成時に選択   |
| 親子タスク       | 条件付き | 孫タスク作成時に選択   |

#### 処理フロー

```
1. ユーザーがフォームに入力
2. バリデーション
   - タスク名が空でないこと
   - 親タスクの場合、project_pathが有効なディレクトリであること
   - 孫タスクの場合、親（子タスク）が存在すること
3. IDの採番（_counter.jsonからnext_idを取得してインクリメント）
4. ディレクトリ・ファイルの作成
   - 親タスク: {tasks_dir}/TASK-XXX/index.md を作成
   - 子タスク: {tasks_dir}/TASK-{parent}/TASK-XXX/index.md を作成
   - 孫タスク: {tasks_dir}/TASK-{grandparent}/TASK-{parent}/TASK-XXX.md を作成
5. frontmatter + 本文をMarkdownファイルに書き込み
6. _counter.jsonを更新
7. （auto_commit有効時）Git commit
8. UIのタスク一覧を更新
```

#### Tauriコマンド

```rust
#[tauri::command]
async fn create_task(
    title: String,
    content: String,
    parent_id: Option<String>,
    project_path: Option<String>,
) -> Result<Task, String>
```

---

### F02: タスク編集

#### 概要

既存タスクのタスク名・内容・プロジェクトパスを編集する。

#### 処理フロー

```
1. ユーザーがタスク詳細画面で「編集」を選択
2. 編集フォームにて、既存内容を表示
3. ユーザーが内容を変更して保存
4. バリデーション（F01と同様）
5. frontmatterの updated_at を現在日時に更新
6. Markdownファイルを上書き保存
7. （auto_commit有効時）Git commit
8. UIを更新
```

#### Tauriコマンド

```rust
#[tauri::command]
async fn update_task(
    id: String,
    title: Option<String>,
    content: Option<String>,
    project_path: Option<String>,
) -> Result<Task, String>
```

---

### F03: タスク削除

#### 概要

タスクを削除する。子タスク・孫タスクが存在する場合は確認ダイアログを表示する。

#### 処理フロー

```
1. ユーザーが削除を選択
2. 子孫タスクが存在する場合、確認ダイアログを表示
   「このタスクには N 件の子タスクがあります。すべて削除しますか？」
3. ユーザーが確認
4. ファイル・ディレクトリを削除
   - 親タスク: TASK-XXX/ ディレクトリごと削除
   - 子タスク: TASK-XXX/TASK-YYY/ ディレクトリごと削除
   - 孫タスク: TASK-XXX/TASK-YYY/TASK-ZZZ.md と .chat.jsonl を削除
5. （auto_commit有効時）Git commit
6. UIを更新
```

#### Tauriコマンド

```rust
#[tauri::command]
async fn delete_task(id: String) -> Result<(), String>
```

---

### F04: タスク一覧表示

#### 概要

タスクをツリー形式で一覧表示する。各タスクのステータスをアイコン・色で視覚的に区別する。

#### 処理フロー

```
1. アプリ起動時 or タスクディレクトリ変更時に全タスクを読み込み
2. ディレクトリ構造を走査し、全Markdownファイルを読み込み
3. frontmatterをパースしてTask構造体に変換
4. 親子関係をディレクトリ構造から算出してツリーを構築
5. フロントエンドのZustandストアに格納
6. ツリーコンポーネントで描画
```

#### 表示情報

| 項目      | 表示内容                     |
| --------- | ---------------------------- |
| アイコン  | 状態に応じたアイコン（後述） |
| タスクID  | `TASK-001` 形式              |
| タスク名  | テキスト                     |
| 展開/折畳 | 子タスクがある場合のトグル   |

#### 状態アイコン

| 状態          | アイコン         | 色     |
| ------------- | ---------------- | ------ |
| `not_started` | Circle（空の丸） | グレー |
| `in_progress` | Loader（回転）   | 青     |
| `questioning` | MessageCircle    | 黄     |
| `completed`   | CheckCircle      | 緑     |

#### Tauriコマンド

```rust
#[tauri::command]
async fn list_tasks() -> Result<Vec<Task>, String>
```

---

### F05: タスク詳細表示

#### 概要

選択されたタスクの詳細情報と内容をMarkdownレンダリングで表示する。

#### 表示内容

| セクション   | 内容                                     |
| ------------ | ---------------------------------------- |
| ヘッダー     | タスク名、ステータスバッジ、操作ボタン   |
| メタ情報     | ID、作成日時、更新日時、プロジェクトパス |
| 本文         | Markdownレンダリングされたタスク内容     |
| チャット履歴 | AI とのやり取り（F09参照）               |

---

### F06: タスク検索

#### 概要

タスク名・タスク内容のテキスト検索によるフィルタリング。

#### 処理フロー

```
1. ユーザーが検索バーにテキストを入力
2. 入力テキストでタスク名・内容を部分一致フィルタリング（大文字小文字無視）
3. マッチしたタスクのみツリーに表示
   - マッチしたタスクの親タスクも表示（ツリー構造を維持）
4. 検索テキストが空の場合は全タスクを表示
```

#### 検索は即時フィルタ（デバウンス300ms）で、Zustandストアのフィルタリングで実現する。バックエンドへのリクエストは不要。

---

### F07: タスク実行

#### 概要

選択したタスクをOpenCode CLIで実行する。OpenCodeの `run` コマンドを `--format json` オプション付きで子プロセスとして起動し、stdoutのJSONイベントストリームを解析してタスク状態を管理する。

#### 実行コマンド

```bash
cd {project_path}
opencode run --format json --title "TASK-XXX: {title}" "{task_content}"
```

- `{project_path}`: 親タスク（最上位）の `project_path`
- `--format json`: JSON形式でイベントをストリーム出力
- `--title`: OpenCodeセッションの識別用タイトル
- `{task_content}`: タスクのMarkdown本文

#### 処理フロー

```
1. ユーザーがタスク詳細画面で「実行」ボタンをクリック
2. フロントエンドがTauriコマンド execute_task を呼び出す
3. Rustバックエンドの処理:
   a. 対象タスクの親タスク（最上位）の project_path を取得
   b. タスク状態を in_progress に更新
   c. チャット履歴にsystemメッセージ「タスクを開始しました」を追記
   d. OpenCode CLIを子プロセスとして起動
      - cwd: project_path
      - command: opencode run --format json --title "..." "{content}"
   e. stdoutからJSONイベントを1行ずつ読み取る
   f. イベントをTauriイベントとしてフロントエンドに送信
4. フロントエンドの処理:
   a. Tauriイベントをリッスン
   b. AIメッセージをチャット履歴に追加
   c. AIからの質問を検出した場合:
      - タスク状態を questioning に変更
      - チャットUIで質問を表示し、ユーザー入力を待機
5. プロセス終了時:
   a. タスク状態を completed に更新
   b. チャット履歴にsystemメッセージ「タスクが完了しました」を追記
```

#### OpenCodeのJSONイベント解析

`opencode run --format json` の出力は1行1JSONイベント形式。主要なイベントタイプ:

- **テキスト出力**: AIの応答テキスト → チャット履歴に追記
- **ツール使用**: AIがファイル編集等を実行 → チャット履歴に追記
- **完了**: セッション終了 → タスク完了処理

#### 質問検出

OpenCodeのJSON出力ストリームの終了（プロセス待機状態）を質問として検出する。

- OpenCodeが応答後にユーザー入力を待っている状態 = 質問中
- タスク状態を `questioning` に変更
- ユーザーがチャットUIで応答 → stdinに書き込み → `in_progress` に戻す

#### Tauriコマンド・イベント

```rust
// タスク実行開始
#[tauri::command]
async fn execute_task(id: String) -> Result<String, String>
// 戻り値: セッションID

// ユーザーからの応答送信（stdinへ書き込み）
#[tauri::command]
async fn send_message(session_id: String, message: String) -> Result<(), String>

// フロントエンドへのイベント（Tauriイベントシステム）
// イベント名: "task-event"
// ペイロード: { task_id, event_type, content }
```

---

### F08: タスク中断

#### 概要

実行中のタスクを中断する。OpenCodeプロセスを終了する。

#### 処理フロー

```
1. ユーザーが「中断」ボタンをクリック
2. Tauriコマンド stop_task を呼び出す
3. Rustバックエンドが子プロセスを kill
4. タスク状態を not_started に更新
5. チャット履歴にsystemメッセージ「タスクを中断しました」を追記
6. UIを更新
```

#### Tauriコマンド

```rust
#[tauri::command]
async fn stop_task(id: String) -> Result<(), String>
```

---

### F09: チャット表示

#### 概要

タスクに関連するAIとのやり取り履歴をチャット形式で表示する。

#### 処理フロー

```
1. タスク詳細画面を表示時、chat.jsonl を読み込み
2. JSONL形式の各行をパースしてChatMessage配列に変換
3. role に応じてチャットバブルのスタイルを分ける
   - user: 右寄せ、青背景
   - assistant: 左寄せ、グレー背景
   - system: 中央寄せ、薄い背景、小さいフォント
4. タスク実行中はリアルタイムでメッセージが追加される
```

#### Tauriコマンド

```rust
#[tauri::command]
async fn get_chat_messages(task_id: String) -> Result<Vec<ChatMessage>, String>
```

---

### F10: 質問応答

#### 概要

AIからの質問に対してユーザーがチャットUIから応答する。

#### 処理フロー

```
1. タスク状態が questioning の場合、チャットUIの入力欄を活性化
2. ユーザーがメッセージを入力して送信
3. チャット履歴にuserメッセージを追記
4. send_message コマンドでOpenCodeプロセスのstdinにメッセージを送信
5. タスク状態を in_progress に更新
6. OpenCodeの応答を待機（F07のイベントリスニングで継続）
```

---

### F11: Git同期

#### 概要

タスクデータディレクトリのGit操作を行う。

#### 操作

| 操作   | 内容                             |
| ------ | -------------------------------- |
| Pull   | `git pull origin main`           |
| Commit | `git add -A && git commit -m ""` |
| Push   | `git push origin main`           |
| Sync   | Pull → Commit → Push を一括実行  |

#### 処理フロー（Sync）

```
1. ユーザーが「同期」ボタンをクリック
2. git pull を実行
   - コンフリクト発生時はエラーメッセージを表示して中断
3. 変更がある場合、git add -A && git commit -m "sync: update tasks"
4. git push を実行
5. タスク一覧をリロード
```

#### Tauriコマンド

```rust
#[tauri::command]
async fn git_sync() -> Result<String, String>

#[tauri::command]
async fn git_pull() -> Result<String, String>

#[tauri::command]
async fn git_push() -> Result<String, String>
```

---

### F12: アプリ設定

#### 概要

アプリケーションの設定を変更する。

#### 設定項目

| 項目               | 説明                                 | デフォルト     |
| ------------------ | ------------------------------------ | -------------- |
| タスクディレクトリ | タスクデータの保存先                 | （初回に設定） |
| OpenCodeパス       | OpenCode CLIの実行パス               | `opencode`     |
| 自動コミット       | タスク変更時に自動でGit commitするか | `false`        |

#### Tauriコマンド

```rust
#[tauri::command]
async fn get_config() -> Result<AppConfig, String>

#[tauri::command]
async fn save_config(config: AppConfig) -> Result<(), String>
```

---

### F13: 初回セットアップ

#### 概要

アプリの初回起動時にタスクデータの保存先を設定する。

#### 処理フロー

```
1. アプリ起動時に設定ファイルの存在を確認
2. 設定ファイルがない場合、セットアップ画面を表示
3. ユーザーがタスクディレクトリを選択（ディレクトリ選択ダイアログ）
4. 選択されたディレクトリの確認:
   a. 既存のtasksリポジトリがある場合 → そのまま使用
   b. 空のディレクトリの場合 → _counter.json を作成
   c. ディレクトリが存在しない場合 → 作成して初期化
5. 設定ファイルを保存
6. メイン画面に遷移
```

---

## 3. Tauriコマンド一覧

| コマンド名          | 引数                                        | 戻り値             | 説明             |
| ------------------- | ------------------------------------------- | ------------------ | ---------------- |
| `list_tasks`        | なし                                        | `Vec<Task>`        | 全タスク取得     |
| `get_task`          | `id: String`                                | `Task`             | タスク詳細取得   |
| `create_task`       | `title, content, parent_id?, project_path?` | `Task`             | タスク作成       |
| `update_task`       | `id, title?, content?, project_path?`       | `Task`             | タスク更新       |
| `delete_task`       | `id: String`                                | `()`               | タスク削除       |
| `execute_task`      | `id: String`                                | `String`           | タスク実行       |
| `stop_task`         | `id: String`                                | `()`               | タスク中断       |
| `send_message`      | `session_id: String, message: String`       | `()`               | 質問応答         |
| `get_chat_messages` | `task_id: String`                           | `Vec<ChatMessage>` | チャット履歴取得 |
| `git_sync`          | なし                                        | `String`           | Git同期          |
| `git_pull`          | なし                                        | `String`           | Git pull         |
| `git_push`          | なし                                        | `String`           | Git push         |
| `get_config`        | なし                                        | `AppConfig`        | 設定取得         |
| `save_config`       | `config: AppConfig`                         | `()`               | 設定保存         |

---

## 4. Tauriイベント一覧

| イベント名            | ペイロード                            | 説明                       |
| --------------------- | ------------------------------------- | -------------------------- |
| `task-event`          | `{ task_id, event_type, content }`    | タスク実行中のイベント通知 |
| `task-status-changed` | `{ task_id, old_status, new_status }` | タスク状態変更通知         |

### task-event の event_type

| event_type  | content          | 説明               |
| ----------- | ---------------- | ------------------ |
| `message`   | AIの応答テキスト | AIからのメッセージ |
| `tool_use`  | ツール名と引数   | AIがツールを使用   |
| `question`  | 質問テキスト     | AIからの質問       |
| `completed` | 完了メッセージ   | タスク完了         |
| `error`     | エラーメッセージ | エラー発生         |

---

## 5. Tauri Capabilities（権限設定）

タスク実行にはファイルアクセスとシェル実行の権限が必要。

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "Capability for the main window",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "opener:default",
    "shell:allow-spawn",
    "shell:allow-stdin-write",
    "shell:allow-kill",
    "fs:allow-read",
    "fs:allow-write",
    "dialog:allow-open"
  ]
}
```

※ Tauri v2のプラグインとして `tauri-plugin-shell`, `tauri-plugin-fs`, `tauri-plugin-dialog` が必要。
