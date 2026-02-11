use crate::models::task::*;
use chrono::Utc;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;

/// アプリ設定ファイルのパスを取得
fn config_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app_data_dir取得エラー: {}", e))?;
    Ok(dir.join("config.json"))
}

/// アプリ設定を読み込む
fn load_config(app: &tauri::AppHandle) -> Result<AppConfig, String> {
    let path = config_path(app)?;
    if !path.exists() {
        return Err("設定ファイルが存在しません".to_string());
    }
    let raw = fs::read_to_string(&path).map_err(|e| format!("設定読み込みエラー: {}", e))?;
    serde_json::from_str(&raw).map_err(|e| format!("設定解析エラー: {}", e))
}

/// tasks_dirのパスを取得
fn tasks_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let config = load_config(app)?;
    Ok(PathBuf::from(&config.tasks_dir))
}

/// カウンターファイルのパスを取得してnext_idを採番・インクリメント
fn next_task_id(tasks_dir: &Path) -> Result<String, String> {
    let counter_path = tasks_dir.join("_counter.json");
    let mut counter: Counter = if counter_path.exists() {
        let raw =
            fs::read_to_string(&counter_path).map_err(|e| format!("カウンター読み込みエラー: {}", e))?;
        serde_json::from_str(&raw).map_err(|e| format!("カウンター解析エラー: {}", e))?
    } else {
        Counter::default()
    };
    let id = format!("TASK-{:03}", counter.next_id);
    counter.next_id += 1;
    let json = serde_json::to_string_pretty(&counter).map_err(|e| e.to_string())?;
    fs::write(&counter_path, json).map_err(|e| format!("カウンター書き込みエラー: {}", e))?;
    Ok(id)
}

/// ディレクトリを再帰的に走査してタスクツリーを構築
fn scan_tasks(dir: &Path, level: u32, parent_id: Option<&str>) -> Result<Vec<Task>, String> {
    let mut tasks = Vec::new();
    if !dir.exists() {
        return Ok(tasks);
    }

    let mut entries: Vec<_> = fs::read_dir(dir)
        .map_err(|e| format!("ディレクトリ読み込みエラー: {}", e))?
        .filter_map(|e| e.ok())
        .collect();
    entries.sort_by_key(|e| e.file_name());

    for entry in entries {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();

        if path.is_dir() && name.starts_with("TASK-") {
            // 親タスクまたは子タスクのディレクトリ
            let index_path = path.join("index.md");
            if index_path.exists() {
                let raw = fs::read_to_string(&index_path)
                    .map_err(|e| format!("ファイル読み込みエラー: {}", e))?;
                let (fm, content) = parse_frontmatter(&raw)?;
                let task_level = match level {
                    0 => "parent",
                    1 => "child",
                    _ => "grandchild",
                };
                // 子タスク（ディレクトリ内のサブディレクトリと.mdファイル）を再帰的に取得
                let children = scan_tasks(&path, level + 1, Some(&fm.id))?;
                tasks.push(Task {
                    id: fm.id.clone(),
                    title: fm.title,
                    status: fm.status,
                    content,
                    project_path: fm.project_path,
                    created_at: fm.created_at,
                    updated_at: fm.updated_at,
                    level: task_level.to_string(),
                    parent_id: parent_id.map(|s| s.to_string()),
                    children,
                    file_path: index_path.to_string_lossy().to_string(),
                });
            }
        } else if path.is_file()
            && name.starts_with("TASK-")
            && name.ends_with(".md")
            && name != "index.md"
        {
            // 孫タスク（.mdファイル）
            let raw = fs::read_to_string(&path)
                .map_err(|e| format!("ファイル読み込みエラー: {}", e))?;
            let (fm, content) = parse_frontmatter(&raw)?;
            tasks.push(Task {
                id: fm.id.clone(),
                title: fm.title,
                status: fm.status,
                content,
                project_path: fm.project_path,
                created_at: fm.created_at,
                updated_at: fm.updated_at,
                level: "grandchild".to_string(),
                parent_id: parent_id.map(|s| s.to_string()),
                children: Vec::new(),
                file_path: path.to_string_lossy().to_string(),
            });
        }
    }
    Ok(tasks)
}

/// タスクツリーからIDで検索
fn find_task_in_tree<'a>(tasks: &'a [Task], id: &str) -> Option<&'a Task> {
    for task in tasks {
        if task.id == id {
            return Some(task);
        }
        if let Some(found) = find_task_in_tree(&task.children, id) {
            return Some(found);
        }
    }
    None
}

/// 親タスク（最上位）のproject_pathを取得
fn resolve_project_path(tasks: &[Task], task: &Task) -> Option<String> {
    if task.level == "parent" {
        return task.project_path.clone();
    }
    if let Some(parent_id) = &task.parent_id {
        if let Some(parent) = find_task_in_tree(tasks, parent_id) {
            return resolve_project_path(tasks, parent);
        }
    }
    None
}

// --- Tauriコマンド ---

#[tauri::command]
pub async fn list_tasks(app: tauri::AppHandle) -> Result<Vec<Task>, String> {
    let dir = tasks_dir(&app)?;
    scan_tasks(&dir, 0, None)
}

#[tauri::command]
pub async fn get_task(app: tauri::AppHandle, id: String) -> Result<Task, String> {
    let dir = tasks_dir(&app)?;
    let tasks = scan_tasks(&dir, 0, None)?;
    find_task_in_tree(&tasks, &id)
        .cloned()
        .ok_or(format!("タスク {} が見つかりません", id))
}

#[tauri::command]
pub async fn create_task(
    app: tauri::AppHandle,
    title: String,
    content: String,
    parent_id: Option<String>,
    project_path: Option<String>,
) -> Result<Task, String> {
    let dir = tasks_dir(&app)?;
    let id = next_task_id(&dir)?;
    let now = Utc::now().to_rfc3339();

    // ファイルパスを決定
    let (file_path, level) = if let Some(ref pid) = parent_id {
        // 親タスクのツリーから対象を検索してパスを算出
        let tasks = scan_tasks(&dir, 0, None)?;
        let parent = find_task_in_tree(&tasks, pid)
            .ok_or(format!("親タスク {} が見つかりません", pid))?;
        let parent_dir = Path::new(&parent.file_path).parent().unwrap();

        if parent.level == "parent" {
            // 子タスク作成
            let task_dir = parent_dir.join(&id);
            fs::create_dir_all(&task_dir)
                .map_err(|e| format!("ディレクトリ作成エラー: {}", e))?;
            (task_dir.join("index.md"), "child".to_string())
        } else if parent.level == "child" {
            // 孫タスク作成
            let file = parent_dir.join(format!("{}.md", id));
            (file, "grandchild".to_string())
        } else {
            return Err("孫タスクの下にタスクは作成できません".to_string());
        }
    } else {
        // 親タスク作成
        let task_dir = dir.join(&id);
        fs::create_dir_all(&task_dir).map_err(|e| format!("ディレクトリ作成エラー: {}", e))?;
        (task_dir.join("index.md"), "parent".to_string())
    };

    let fm = TaskFrontmatter {
        id: id.clone(),
        title: title.clone(),
        status: TaskStatus::NotStarted,
        project_path: if level == "parent" {
            project_path.clone()
        } else {
            None
        },
        created_at: now.clone(),
        updated_at: now.clone(),
    };

    let raw = serialize_frontmatter(&fm, &content)?;
    fs::write(&file_path, &raw).map_err(|e| format!("ファイル書き込みエラー: {}", e))?;

    Ok(Task {
        id,
        title,
        status: TaskStatus::NotStarted,
        content,
        project_path: fm.project_path,
        created_at: now.clone(),
        updated_at: now,
        level,
        parent_id,
        children: Vec::new(),
        file_path: file_path.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub async fn update_task(
    app: tauri::AppHandle,
    id: String,
    title: Option<String>,
    content: Option<String>,
    status: Option<String>,
    project_path: Option<String>,
) -> Result<Task, String> {
    let dir = tasks_dir(&app)?;
    let tasks = scan_tasks(&dir, 0, None)?;
    let task = find_task_in_tree(&tasks, &id)
        .cloned()
        .ok_or(format!("タスク {} が見つかりません", id))?;

    let raw =
        fs::read_to_string(&task.file_path).map_err(|e| format!("ファイル読み込みエラー: {}", e))?;
    let (mut fm, old_content) = parse_frontmatter(&raw)?;

    if let Some(t) = &title {
        fm.title = t.clone();
    }
    if let Some(s) = &status {
        fm.status = serde_json::from_value(serde_json::Value::String(s.clone()))
            .map_err(|_| format!("無効なステータス: {}", s))?;
    }
    if let Some(pp) = &project_path {
        fm.project_path = Some(pp.clone());
    }
    fm.updated_at = Utc::now().to_rfc3339();

    let new_content = content.as_deref().unwrap_or(&old_content);
    let raw_out = serialize_frontmatter(&fm, new_content)?;
    fs::write(&task.file_path, &raw_out).map_err(|e| format!("ファイル書き込みエラー: {}", e))?;

    Ok(Task {
        id: fm.id,
        title: fm.title,
        status: fm.status,
        content: new_content.to_string(),
        project_path: fm.project_path,
        created_at: fm.created_at,
        updated_at: fm.updated_at,
        level: task.level,
        parent_id: task.parent_id,
        children: task.children,
        file_path: task.file_path,
    })
}

#[tauri::command]
pub async fn delete_task(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let dir = tasks_dir(&app)?;
    let tasks = scan_tasks(&dir, 0, None)?;
    let task = find_task_in_tree(&tasks, &id)
        .cloned()
        .ok_or(format!("タスク {} が見つかりません", id))?;

    let path = Path::new(&task.file_path);
    if task.level == "grandchild" {
        // 孫タスク: .md ファイルと .chat.jsonl を削除
        fs::remove_file(path).map_err(|e| format!("ファイル削除エラー: {}", e))?;
        let chat_path = path.with_extension("chat.jsonl");
        if chat_path.exists() {
            let _ = fs::remove_file(chat_path);
        }
    } else {
        // 親/子タスク: ディレクトリごと削除
        let parent_dir = path.parent().unwrap();
        fs::remove_dir_all(parent_dir).map_err(|e| format!("ディレクトリ削除エラー: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
pub async fn get_config(app: tauri::AppHandle) -> Result<Option<AppConfig>, String> {
    let path = config_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let raw = fs::read_to_string(&path).map_err(|e| format!("設定読み込みエラー: {}", e))?;
    let config: AppConfig =
        serde_json::from_str(&raw).map_err(|e| format!("設定解析エラー: {}", e))?;
    Ok(Some(config))
}

#[tauri::command]
pub async fn save_config(app: tauri::AppHandle, config: AppConfig) -> Result<(), String> {
    let path = config_path(&app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("ディレクトリ作成エラー: {}", e))?;
    }
    // tasks_dirが存在しなければ作成
    let tasks_path = Path::new(&config.tasks_dir);
    if !tasks_path.exists() {
        fs::create_dir_all(tasks_path).map_err(|e| format!("タスクディレクトリ作成エラー: {}", e))?;
    }
    // _counter.jsonがなければ作成
    let counter_path = tasks_path.join("_counter.json");
    if !counter_path.exists() {
        let counter = Counter::default();
        let json = serde_json::to_string_pretty(&counter).map_err(|e| e.to_string())?;
        fs::write(&counter_path, json).map_err(|e| format!("カウンター書き込みエラー: {}", e))?;
    }
    let json =
        serde_json::to_string_pretty(&config).map_err(|e| format!("設定シリアライズエラー: {}", e))?;
    fs::write(&path, json).map_err(|e| format!("設定書き込みエラー: {}", e))?;
    Ok(())
}

/// project_pathを外部に公開するヘルパー
pub fn get_project_path_for_task(
    app: &tauri::AppHandle,
    task_id: &str,
) -> Result<String, String> {
    let dir = tasks_dir(app)?;
    let tasks = scan_tasks(&dir, 0, None)?;
    let task = find_task_in_tree(&tasks, task_id)
        .ok_or(format!("タスク {} が見つかりません", task_id))?;
    resolve_project_path(&tasks, task).ok_or("project_pathが設定されていません".to_string())
}
