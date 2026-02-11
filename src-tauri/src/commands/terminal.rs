use crate::commands::task;
use crate::models::task::*;
use chrono::Utc;
use std::fs;
use std::path::Path;
/// State（将来の拡張用に保持）
pub struct ProcessManager;

impl ProcessManager {
    pub fn new() -> Self {
        ProcessManager
    }
}

// ---------------------------------------------------------------------------
// ヘルパー
// ---------------------------------------------------------------------------

/// チャットメッセージをJSONLファイルに追記
fn append_chat_message(tasks_dir: &str, task_id: &str, msg: &ChatMessage) -> Result<(), String> {
    let tasks_path = Path::new(tasks_dir);
    let chat_path = find_chat_path(tasks_path, task_id)?;
    let line =
        serde_json::to_string(msg).map_err(|e| format!("メッセージシリアライズエラー: {}", e))?;
    use std::io::Write;
    let mut file = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&chat_path)
        .map_err(|e| format!("チャットファイル書き込みエラー: {}", e))?;
    writeln!(file, "{}", line).map_err(|e| format!("チャットファイル書き込みエラー: {}", e))?;
    Ok(())
}

/// タスクIDからチャットファイルのパスを解決
fn find_chat_path(tasks_dir: &Path, task_id: &str) -> Result<std::path::PathBuf, String> {
    find_chat_path_recursive(tasks_dir, task_id)
        .ok_or(format!("タスク {} のパスが見つかりません", task_id))
}

fn find_chat_path_recursive(dir: &Path, task_id: &str) -> Option<std::path::PathBuf> {
    if !dir.is_dir() {
        return None;
    }
    let entries = fs::read_dir(dir).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();

        if path.is_dir() && name == task_id {
            return Some(path.join("chat.jsonl"));
        }
        if path.is_file() && name == format!("{}.md", task_id) {
            return Some(dir.join(format!("{}.chat.jsonl", task_id)));
        }
        if path.is_dir() && name.starts_with("TASK-") {
            if let Some(found) = find_chat_path_recursive(&path, task_id) {
                return Some(found);
            }
        }
    }
    None
}

/// macOSのGUIアプリはシェルのPATHを継承しないので、ユーザーのPATHを取得
fn get_user_path() -> Option<String> {
    if let Ok(path) = std::env::var("PATH") {
        if path.contains("/usr/local/bin") || path.contains("/opt/homebrew/bin") {
            return Some(path);
        }
    }
    if let Ok(output) = std::process::Command::new("/bin/sh")
        .arg("-l")
        .arg("-c")
        .arg("echo $PATH")
        .output()
    {
        let path = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if !path.is_empty() {
            return Some(path);
        }
    }
    None
}

/// コマンドパスを解決（相対名ならwhichで探す）
fn resolve_command_path(cmd: &str) -> String {
    if cmd.starts_with('/') {
        return cmd.to_string();
    }
    if let Some(path) = get_user_path() {
        if let Ok(output) = std::process::Command::new("/usr/bin/env")
            .arg("which")
            .arg(cmd)
            .env("PATH", &path)
            .output()
        {
            let resolved = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !resolved.is_empty() && resolved.starts_with('/') {
                return resolved;
            }
        }
    }
    cmd.to_string()
}

/// シェル用のシングルクォートエスケープ
fn shell_escape(s: &str) -> String {
    format!("'{}'", s.replace('\'', "'\\''"))
}

// ---------------------------------------------------------------------------
// Tauriコマンド
// ---------------------------------------------------------------------------

/// タスクを実行（Terminal.appでOpenCodeを起動）
#[tauri::command]
pub async fn execute_task(app: tauri::AppHandle, id: String) -> Result<String, String> {
    let config_opt: Option<AppConfig> = task::get_config(app.clone()).await?;
    let config = config_opt.ok_or("設定が見つかりません")?;

    // タスク情報取得
    let task_data = task::get_task(app.clone(), id.clone()).await?;
    let project_path = task::get_project_path_for_task(&app, &id)?;
    let task_file_path = task_data.file_path.clone();

    // ステータスをin_progressに更新
    task::update_task(
        app.clone(),
        id.clone(),
        None,
        None,
        Some("in_progress".to_string()),
        None,
    )
    .await?;

    // 開始メッセージをチャットに記録
    let start_msg = ChatMessage {
        id: uuid::Uuid::new_v4().to_string(),
        task_id: id.clone(),
        role: "system".to_string(),
        content: "タスクを開始しました".to_string(),
        created_at: Utc::now().to_rfc3339(),
        session_id: None,
    };
    let _ = append_chat_message(&config.tasks_dir, &id, &start_msg);

    // OpenCodeのパスを解決
    let opencode_path = resolve_command_path(&config.opencode_path);
    let user_path = get_user_path().unwrap_or_default();

    // Terminal.appで実行する .command スクリプトを生成
    let script_dir = std::env::temp_dir().join("ai-task-manager");
    fs::create_dir_all(&script_dir)
        .map_err(|e| format!("一時ディレクトリ作成エラー: {}", e))?;
    let script_path = script_dir.join(format!("{}.command", id));

    let mut script = String::new();
    script.push_str("#!/bin/bash\n\n");

    // このターミナルウィンドウのIDを記録（後で閉じるために使用）
    script.push_str("WINDOW_ID=$(osascript -e 'tell application \"Terminal\" to id of front window' 2>/dev/null)\n\n");

    // PATHを補完
    script.push_str(&format!("export PATH={}\n", shell_escape(&user_path)));
    // プロジェクトディレクトリへ移動
    script.push_str(&format!("cd {}\n\n", shell_escape(&project_path)));

    // OpenCodeを実行（--session なし = 新規セッション）
    script.push_str(&format!(
        "{} run --title {} {}\n",
        shell_escape(&opencode_path),
        shell_escape(&format!("{}: {}", task_data.id, task_data.title)),
        shell_escape(&task_data.content),
    ));
    script.push_str("EXIT_CODE=$?\n\n");

    // OpenCode終了後: タスクファイルのステータスを更新
    script.push_str(&format!("TASK_FILE={}\n", shell_escape(&task_file_path)));
    script.push_str("if [ $EXIT_CODE -eq 0 ]; then\n");
    script.push_str("  sed -i '' 's/^status: .*/status: completed/' \"$TASK_FILE\"\n");
    script.push_str("else\n");
    script.push_str("  sed -i '' 's/^status: .*/status: not_started/' \"$TASK_FILE\"\n");
    script.push_str("fi\n\n");

    // ターミナルウィンドウを閉じる
    script.push_str("if [ -n \"$WINDOW_ID\" ]; then\n");
    script.push_str("  osascript -e \"tell application \\\"Terminal\\\" to close (every window whose id is $WINDOW_ID)\" 2>/dev/null &\n");
    script.push_str("fi\n");
    script.push_str("exit $EXIT_CODE\n");

    fs::write(&script_path, &script)
        .map_err(|e| format!("スクリプト書き込みエラー: {}", e))?;

    // 実行権限を付与
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&script_path, fs::Permissions::from_mode(0o755))
            .map_err(|e| format!("権限設定エラー: {}", e))?;
    }

    // Terminal.appで開く
    std::process::Command::new("open")
        .arg(&script_path)
        .spawn()
        .map_err(|e| {
            // 起動失敗時はステータスを戻す
            let app2 = app.clone();
            let id2 = id.clone();
            tokio::spawn(async move {
                let _ = task::update_task(
                    app2, id2, None, None,
                    Some("not_started".to_string()), None,
                )
                .await;
            });
            format!("ターミナル起動エラー: {}", e)
        })?;

    Ok(id)
}

/// タスクを中断（ステータスをnot_startedに戻す）
#[tauri::command]
pub async fn stop_task(app: tauri::AppHandle, id: String) -> Result<(), String> {
    task::update_task(
        app.clone(),
        id.clone(),
        None,
        None,
        Some("not_started".to_string()),
        None,
    )
    .await?;
    Ok(())
}

/// メッセージをチャット履歴に記録
#[tauri::command]
pub async fn send_message(
    app: tauri::AppHandle,
    task_id: String,
    message: String,
) -> Result<(), String> {
    let config_opt: Option<AppConfig> = task::get_config(app.clone()).await?;
    let config = config_opt.ok_or("設定が見つかりません")?;

    let msg = ChatMessage {
        id: uuid::Uuid::new_v4().to_string(),
        task_id: task_id.clone(),
        role: "user".to_string(),
        content: message.clone(),
        created_at: Utc::now().to_rfc3339(),
        session_id: None,
    };
    append_chat_message(&config.tasks_dir, &task_id, &msg)?;
    Ok(())
}

/// チャット履歴を取得
#[tauri::command]
pub async fn get_chat_messages(
    app: tauri::AppHandle,
    task_id: String,
) -> Result<Vec<ChatMessage>, String> {
    let config_opt: Option<AppConfig> = task::get_config(app.clone()).await?;
    let config = config_opt.ok_or("設定が見つかりません")?;

    let tasks_path = Path::new(&config.tasks_dir);
    let chat_path = match find_chat_path(tasks_path, &task_id) {
        Ok(p) => p,
        Err(_) => return Ok(Vec::new()),
    };

    if !chat_path.exists() {
        return Ok(Vec::new());
    }

    let raw =
        fs::read_to_string(&chat_path).map_err(|e| format!("チャット読み込みエラー: {}", e))?;
    let messages: Vec<ChatMessage> = raw
        .lines()
        .filter(|line| !line.trim().is_empty())
        .filter_map(|line| serde_json::from_str(line).ok())
        .collect();
    Ok(messages)
}
