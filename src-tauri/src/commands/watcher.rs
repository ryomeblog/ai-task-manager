use notify_debouncer_mini::{new_debouncer, DebouncedEventKind};
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;
use tauri::Emitter;

/// ファイル監視の状態を保持するState
pub struct WatcherState {
    /// 監視を停止するためのフラグ（将来用）
    _active: Mutex<bool>,
}

impl WatcherState {
    pub fn new() -> Self {
        WatcherState {
            _active: Mutex::new(false),
        }
    }
}

/// タスクディレクトリのファイル監視を開始する
#[tauri::command]
pub async fn start_watcher(app: tauri::AppHandle, tasks_dir: String) -> Result<(), String> {
    let path = PathBuf::from(&tasks_dir);
    if !path.exists() {
        return Err(format!("ディレクトリが存在しません: {}", tasks_dir));
    }

    let app_clone = app.clone();

    // デバウンス付きファイル監視を別スレッドで起動
    std::thread::spawn(move || {
        let (tx, rx) = std::sync::mpsc::channel();

        let mut debouncer = match new_debouncer(Duration::from_secs(1), tx) {
            Ok(d) => d,
            Err(e) => {
                eprintln!("[watcher] debouncer作成エラー: {}", e);
                return;
            }
        };

        if let Err(e) = debouncer
            .watcher()
            .watch(&path, notify::RecursiveMode::Recursive)
        {
            eprintln!("[watcher] 監視開始エラー: {}", e);
            return;
        }

        println!("[watcher] ファイル監視開始: {}", path.display());

        // イベントループ
        loop {
            match rx.recv() {
                Ok(Ok(events)) => {
                    // .md ファイルの変更のみ対象
                    let has_md_change = events.iter().any(|e| {
                        e.kind == DebouncedEventKind::Any
                            && e.path
                                .extension()
                                .is_some_and(|ext| ext == "md")
                    });
                    if has_md_change {
                        println!("[watcher] タスクファイル変更を検知");
                        let _ = app_clone.emit("tasks-changed", ());
                    }
                }
                Ok(Err(e)) => {
                    eprintln!("[watcher] 監視エラー: {:?}", e);
                }
                Err(e) => {
                    eprintln!("[watcher] チャネルエラー: {}", e);
                    break;
                }
            }
        }
    });

    Ok(())
}
