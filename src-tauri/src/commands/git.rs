use crate::commands::task;
use std::process::Command;

/// tasksディレクトリでgitコマンドを実行
fn run_git(tasks_dir: &str, args: &[&str]) -> Result<String, String> {
    let output = Command::new("git")
        .args(args)
        .current_dir(tasks_dir)
        .output()
        .map_err(|e| format!("git実行エラー: {}", e))?;

    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).to_string())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        Err(format!("git エラー: {}", stderr))
    }
}

#[tauri::command]
pub async fn git_pull(app: tauri::AppHandle) -> Result<String, String> {
    let config = task::get_config(app.clone())
        .await?
        .ok_or("設定が見つかりません")?;
    run_git(&config.tasks_dir, &["pull"])
}

#[tauri::command]
pub async fn git_push(app: tauri::AppHandle) -> Result<String, String> {
    let config = task::get_config(app.clone())
        .await?
        .ok_or("設定が見つかりません")?;
    run_git(&config.tasks_dir, &["push"])
}

#[tauri::command]
pub async fn git_sync(app: tauri::AppHandle) -> Result<String, String> {
    let config = task::get_config(app.clone())
        .await?
        .ok_or("設定が見つかりません")?;
    let tasks_dir = &config.tasks_dir;

    // Pull
    let pull_result = run_git(tasks_dir, &["pull"]);
    if let Err(e) = &pull_result {
        return Err(format!("pull失敗: {}", e));
    }

    // 変更があればcommit
    let status = run_git(tasks_dir, &["status", "--porcelain"])?;
    if !status.trim().is_empty() {
        run_git(tasks_dir, &["add", "-A"])?;
        run_git(tasks_dir, &["commit", "-m", "sync: update tasks"])?;
    }

    // Push
    let push_result = run_git(tasks_dir, &["push"]);
    if let Err(e) = &push_result {
        return Err(format!("push失敗: {}", e));
    }

    Ok("同期完了".to_string())
}
