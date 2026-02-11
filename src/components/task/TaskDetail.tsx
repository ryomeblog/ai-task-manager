import { useSelectedTask } from "../../stores/taskStore";
import { TaskChat } from "../chat/TaskChat";
import { EmptyState } from "./EmptyState";
import { TaskActions } from "./TaskActions";
import { TaskContent } from "./TaskContent";
import { TaskHeader } from "./TaskHeader";

export function TaskDetail() {
  const task = useSelectedTask();

  if (!task) {
    return <EmptyState />;
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <TaskHeader task={task} />
      <div className="flex-1 overflow-y-auto">
        <TaskContent content={task.content} />
        <TaskChat task={task} />
      </div>
      <TaskActions task={task} />
    </div>
  );
}
