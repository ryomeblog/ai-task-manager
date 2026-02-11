import { AlertTriangle, X } from "lucide-react";
import { useState } from "react";
import { useTaskStore } from "../../stores/taskStore";
import type { Task } from "../../types/task";

interface DeleteConfirmDialogProps {
  task: Task;
  onClose: () => void;
}

function countChildren(task: Task): number {
  let count = task.children.length;
  for (const child of task.children) {
    count += countChildren(child);
  }
  return count;
}

export function DeleteConfirmDialog({
  task,
  onClose,
}: DeleteConfirmDialogProps) {
  const deleteTask = useTaskStore((s) => s.deleteTask);
  const [deleting, setDeleting] = useState(false);

  const childCount = countChildren(task);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteTask(task.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-sm rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2 className="text-base font-semibold">タスクの削除</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-4">
          <div className="flex items-start gap-3">
            <AlertTriangle
              size={20}
              className="mt-0.5 shrink-0 text-amber-500"
            />
            <div>
              <p className="text-sm text-gray-700">
                <strong>
                  {task.id}「{task.title}」
                </strong>
                を削除しますか？
              </p>
              {childCount > 0 && (
                <p className="mt-1 text-sm text-gray-500">
                  このタスクには {childCount}{" "}
                  件の子タスクがあります。すべて削除されます。
                </p>
              )}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-3">
          <button
            onClick={onClose}
            className="rounded-md border border-gray-300 px-4 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
          >
            キャンセル
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="rounded-md bg-red-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            削除
          </button>
        </div>
      </div>
    </div>
  );
}
