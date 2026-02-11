import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTaskStore } from "../../stores/taskStore";
import type { Task } from "../../types/task";
import { StatusBadge } from "../common/StatusBadge";

interface TaskTreeItemProps {
  task: Task;
  depth: number;
}

export function TaskTreeItem({ task, depth }: TaskTreeItemProps) {
  const [expanded, setExpanded] = useState(true);
  const selectedTaskId = useTaskStore((s) => s.selectedTaskId);
  const selectTask = useTaskStore((s) => s.selectTask);
  const hasChildren = task.children.length > 0;
  const isSelected = selectedTaskId === task.id;

  return (
    <div>
      <button
        onClick={() => selectTask(task.id)}
        className={`flex w-full items-center gap-1 rounded-md px-2 py-1 text-left text-sm hover:bg-gray-100 ${
          isSelected ? "bg-blue-50 text-blue-700" : "text-gray-700"
        }`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            className="shrink-0 p-0.5 text-gray-400 hover:text-gray-600"
          >
            {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
        ) : (
          <span className="w-5 shrink-0" />
        )}
        <StatusBadge status={task.status} size={14} />
        <span className="truncate">{task.title}</span>
      </button>
      {expanded &&
        hasChildren &&
        task.children.map((child) => (
          <TaskTreeItem key={child.id} task={child} depth={depth + 1} />
        ))}
    </div>
  );
}
