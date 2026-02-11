import { useFilteredTasks } from "../../stores/taskStore";
import { TaskTreeItem } from "./TaskTreeItem";

export function TaskTree() {
  const tasks = useFilteredTasks();

  if (tasks.length === 0) {
    return (
      <div className="px-4 py-8 text-center text-sm text-gray-400">
        タスクがありません
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0.5 px-2">
      {tasks.map((task) => (
        <TaskTreeItem key={task.id} task={task} depth={0} />
      ))}
    </div>
  );
}
