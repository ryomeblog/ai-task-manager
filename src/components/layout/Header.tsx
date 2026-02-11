import { GitBranch, Settings } from "lucide-react";
import { useState } from "react";
import { SettingsDialog } from "../dialog/SettingsDialog";
import * as api from "../../utils/tauri";

export function Header() {
  const [showSettings, setShowSettings] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await api.gitSync();
    } catch (err) {
      console.error("Git sync error:", err);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <>
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4">
        <h1 className="text-sm font-semibold text-gray-700">AI Task Manager</h1>
        <div className="flex items-center gap-1">
          <button
            onClick={handleSync}
            disabled={syncing}
            title="Git同期"
            className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
          >
            <GitBranch size={16} />
          </button>
          <button
            onClick={() => setShowSettings(true)}
            title="設定"
            className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          >
            <Settings size={16} />
          </button>
        </div>
      </header>
      {showSettings && (
        <SettingsDialog onClose={() => setShowSettings(false)} />
      )}
    </>
  );
}
