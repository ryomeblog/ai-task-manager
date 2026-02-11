import { FolderOpen } from "lucide-react";
import { useState } from "react";
import { useConfigStore } from "../../stores/configStore";
import { useTaskStore } from "../../stores/taskStore";
import type { AppConfig } from "../../types/task";
import { open } from "@tauri-apps/plugin-dialog";

export function SetupScreen() {
  const saveConfig = useConfigStore((s) => s.saveConfig);
  const loadTasks = useTaskStore((s) => s.loadTasks);

  const [tasksDir, setTasksDir] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSelectDir = async () => {
    const selected = await open({ directory: true });
    if (selected) {
      setTasksDir(selected as string);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tasksDir.trim()) {
      setError("タスクデータの保存先を指定してください");
      return;
    }
    setSaving(true);
    try {
      const config: AppConfig = {
        tasksDir,
        opencodePath: "opencode",
        autoCommit: false,
      };
      await saveConfig(config);
      await loadTasks();
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-screen items-center justify-center bg-gray-50">
      <div className="w-full max-w-md rounded-lg bg-white p-8 shadow-lg">
        <h1 className="mb-2 text-xl font-bold text-gray-900">
          AI Task Manager
        </h1>
        <p className="mb-6 text-sm text-gray-500">
          タスクデータの保存先を設定してください
        </p>

        <form onSubmit={handleSubmit}>
          <div className="mb-6">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              タスクデータディレクトリ
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={tasksDir}
                onChange={(e) => setTasksDir(e.target.value)}
                placeholder="/Users/user/tasks"
                className="flex-1 rounded-md border border-gray-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400"
              />
              <button
                type="button"
                onClick={handleSelectDir}
                className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <FolderOpen size={16} />
                参照
              </button>
            </div>
          </div>

          {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            セットアップ開始
          </button>
        </form>
      </div>
    </div>
  );
}
