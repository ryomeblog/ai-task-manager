import { Pencil, Play, Plus, Square, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTaskStore } from "../../stores/taskStore";
import type { Task } from "../../types/task";
import { DeleteConfirmDialog } from "../dialog/DeleteConfirmDialog";
import { TaskFormDialog } from "../dialog/TaskFormDialog";

interface TaskActionsProps {
  task: Task;
}

export function TaskActions({ task }: TaskActionsProps) {
  const executeTask = useTaskStore((s) => s.executeTask);
  const stopTask = useTaskStore((s) => s.stopTask);
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showAddChild, setShowAddChild] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState("");

  const isRunning =
    task.status === "in_progress" || task.status === "questioning";
  const canAddChild = task.level !== "grandchild";

  const handleExecute = async () => {
    setExecuting(true);
    setError("");
    try {
      await executeTask(task.id);
    } catch (err) {
      console.error("[TaskActions] execute failed:", err);
      setError(String(err));
    } finally {
      setExecuting(false);
    }
  };

  const handleStop = async () => {
    setError("");
    try {
      await stopTask(task.id);
    } catch (err) {
      console.error("[TaskActions] stop failed:", err);
      setError(String(err));
    }
  };

  const childLabel = task.level === "parent" ? "子タスク追加" : "孫タスク追加";

  return (
    <>
      <div className="border-t border-gray-200 px-6 py-3">
        {error && (
          <div className="mb-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}
        <div className="flex items-center gap-2">
          {!isRunning ? (
            <button
              onClick={handleExecute}
              disabled={executing}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Play size={14} />
              {executing ? "起動中..." : "実行"}
            </button>
          ) : (
            <button
              onClick={handleStop}
              className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700"
            >
              <Square size={14} />
              中断
            </button>
          )}
          {canAddChild && (
            <button
              onClick={() => setShowAddChild(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-blue-300 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50"
            >
              <Plus size={14} />
              {childLabel}
            </button>
          )}
          <button
            onClick={() => setShowEdit(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
          >
            <Pencil size={14} />
            編集
          </button>
          <button
            onClick={() => setShowDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
          >
            <Trash2 size={14} />
            削除
          </button>
        </div>
      </div>

      {showEdit && (
        <TaskFormDialog editTask={task} onClose={() => setShowEdit(false)} />
      )}
      {showAddChild && (
        <TaskFormDialog
          defaultParentId={task.id}
          onClose={() => setShowAddChild(false)}
        />
      )}
      {showDelete && (
        <DeleteConfirmDialog task={task} onClose={() => setShowDelete(false)} />
      )}
    </>
  );
}
