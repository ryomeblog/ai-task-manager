mod commands;
mod models;

use commands::terminal::ProcessManager;
use commands::watcher::WatcherState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(ProcessManager::new())
        .manage(WatcherState::new())
        .invoke_handler(tauri::generate_handler![
            // タスクCRUD
            commands::task::list_tasks,
            commands::task::get_task,
            commands::task::create_task,
            commands::task::update_task,
            commands::task::delete_task,
            commands::task::get_config,
            commands::task::save_config,
            // ターミナル・OpenCode
            commands::terminal::execute_task,
            commands::terminal::stop_task,
            commands::terminal::send_message,
            commands::terminal::get_chat_messages,
            // ファイル監視
            commands::watcher::start_watcher,
            // Git
            commands::git::git_pull,
            commands::git::git_push,
            commands::git::git_sync,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
