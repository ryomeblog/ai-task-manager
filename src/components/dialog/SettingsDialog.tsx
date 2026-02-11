import { X } from "lucide-react";
import { useState } from "react";
import { useConfigStore } from "../../stores/configStore";
import { useTaskStore } from "../../stores/taskStore";
import type { AppConfig } from "../../types/task";
import { open } from "@tauri-apps/plugin-dialog";

interface SettingsDialogProps {
  onClose: () => void;
}

export function SettingsDialog({ onClose }: SettingsDialogProps) {
  const config = useConfigStore((s) => s.config);
  const saveConfig = useConfigStore((s) => s.saveConfig);
  const loadTasks = useTaskStore((s) => s.loadTasks);

  const [tasksDir, setTasksDir] = useState(config?.tasksDir || "");
  const [opencodePath, setOpencodePath] = useState(
    config?.opencodePath || "opencode",
  );
  const [autoCommit, setAutoCommit] = useState(config?.autoCommit || false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSelectDir = async () => {
    const selected = await open({ directory: true });
    if (selected) {
      setTasksDir(selected as string);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tasksDir.trim()) {
      setError("タスクディレクトリを指定してください");
      return;
    }
    setSaving(true);
    try {
      const newConfig: AppConfig = {
        tasksDir,
        opencodePath,
        autoCommit,
      };
      await saveConfig(newConfig);
      await loadTasks();
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-lg rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2 className="text-base font-semibold">設定</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-4">
          <div className="mb-4">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              タスクデータディレクトリ
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={tasksDir}
                onChange={(e) => setTasksDir(e.target.value)}
                className="flex-1 rounded-md border border-gray-200 px-3 py-1.5 text-sm outline-none focus:border-blue-400"
              />
              <button
                type="button"
                onClick={handleSelectDir}
                className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              >
                参照
              </button>
            </div>
          </div>

          <div className="mb-4">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              OpenCode CLIパス
            </label>
            <input
              type="text"
              value={opencodePath}
              onChange={(e) => setOpencodePath(e.target.value)}
              className="w-full rounded-md border border-gray-200 px-3 py-1.5 text-sm outline-none focus:border-blue-400"
            />
          </div>

          <div className="mb-4">
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={autoCommit}
                onChange={(e) => setAutoCommit(e.target.checked)}
                className="rounded"
              />
              タスク変更時に自動でGit commitする
            </label>
          </div>

          {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-gray-300 px-4 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              保存
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
