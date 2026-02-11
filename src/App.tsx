import { listen } from "@tauri-apps/api/event";
import { useEffect } from "react";
import "./App.css";
import { MainLayout } from "./components/layout/MainLayout";
import { SetupScreen } from "./components/setup/SetupScreen";
import { useConfigStore } from "./stores/configStore";
import { useTaskStore } from "./stores/taskStore";
import * as api from "./utils/tauri";

function App() {
  const isSetupRequired = useConfigStore((s) => s.isSetupRequired);
  const isLoading = useConfigStore((s) => s.isLoading);
  const config = useConfigStore((s) => s.config);
  const loadConfig = useConfigStore((s) => s.loadConfig);
  const loadTasks = useTaskStore((s) => s.loadTasks);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (!isSetupRequired && !isLoading) {
      loadTasks();
    }
  }, [isSetupRequired, isLoading, loadTasks]);

  // 設定読み込み後にファイル監視を開始
  useEffect(() => {
    if (!config?.tasksDir) return;
    api.startWatcher(config.tasksDir).catch((err) => {
      console.error("[App] startWatcher failed:", err);
    });
  }, [config?.tasksDir]);

  // tasks-changed イベントを受け取ったらタスク一覧を再読み込み
  useEffect(() => {
    if (isSetupRequired || isLoading) return;
    const unlisten = listen("tasks-changed", () => {
      loadTasks();
    });
    return () => {
      unlisten.then((fn) => fn());
    };
  }, [isSetupRequired, isLoading, loadTasks]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <p className="text-sm text-gray-400">読み込み中...</p>
      </div>
    );
  }

  if (isSetupRequired) {
    return <SetupScreen />;
  }

  return <MainLayout />;
}

export default App;
