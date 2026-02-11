import { Plus } from "lucide-react";
import { useState } from "react";
import { SearchBar } from "../common/SearchBar";
import { TaskFormDialog } from "../dialog/TaskFormDialog";
import { TaskTree } from "../task/TaskTree";

export function Sidebar() {
  const [showCreate, setShowCreate] = useState(false);

  return (
    <>
      <aside className="flex h-full w-72 shrink-0 flex-col border-r border-gray-200 bg-white">
        <div className="flex flex-col gap-2 p-3">
          <SearchBar />
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-dashed border-gray-300 px-3 py-1.5 text-sm text-gray-600 hover:border-blue-400 hover:text-blue-600"
          >
            <Plus size={14} />
            新規作成
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          <TaskTree />
        </div>
      </aside>
      {showCreate && <TaskFormDialog onClose={() => setShowCreate(false)} />}
    </>
  );
}
