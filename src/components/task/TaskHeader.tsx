import type { Task } from "../../types/task";
import { StatusBadge } from "../common/StatusBadge";

interface TaskHeaderProps {
  task: Task;
}

export function TaskHeader({ task }: TaskHeaderProps) {
  return (
    <div className="border-b border-gray-200 px-6 py-4">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold text-gray-900">
          <span className="text-gray-400">{task.id}:</span> {task.title}
        </h1>
        <StatusBadge status={task.status} showLabel size={16} />
      </div>
      <div className="mt-2 flex gap-4 text-xs text-gray-500">
        {task.projectPath && (
          <span title={task.projectPath}>パス: {task.projectPath}</span>
        )}
        <span>
          作成: {new Date(task.createdAt).toLocaleDateString("ja-JP")}
        </span>
        <span>
          更新: {new Date(task.updatedAt).toLocaleDateString("ja-JP")}
        </span>
      </div>
    </div>
  );
}
