import { Loader2 } from "lucide-react";
import { useCallback, useEffect } from "react";
import { selectMessages, useChatStore } from "../../stores/chatStore";
import { useTaskStore } from "../../stores/taskStore";
import type { Task, TaskEvent } from "../../types/task";
import { useTauriEvent } from "../../hooks/useTauriEvent";
import { ChatInput } from "./ChatInput";
import { ChatMessageList } from "./ChatMessageList";

interface TaskChatProps {
  task: Task;
}

export function TaskChat({ task }: TaskChatProps) {
  const taskId = task.id;
  const messages = useChatStore(selectMessages(taskId));
  const loadMessages = useChatStore((s) => s.loadMessages);
  const sendMessage = useChatStore((s) => s.sendMessage);
  const loadTasks = useTaskStore((s) => s.loadTasks);

  useEffect(() => {
    loadMessages(taskId);
  }, [taskId, loadMessages]);

  // タスクイベントをリッスンしてチャットを更新
  const handleTaskEvent = useCallback(
    (event: TaskEvent) => {
      if (event.taskId === taskId) {
        loadMessages(taskId);
        if (event.eventType === "completed" || event.eventType === "error") {
          loadTasks();
        }
      }
    },
    [taskId, loadMessages, loadTasks],
  );

  useTauriEvent("task-event", handleTaskEvent);

  const handleSend = useCallback(
    (content: string) => {
      sendMessage(taskId, content);
    },
    [taskId, sendMessage],
  );

  const isRunning =
    task.status === "in_progress" || task.status === "questioning";
  const canInput = task.status === "questioning";

  if (messages.length === 0 && task.status === "not_started") {
    return null;
  }

  return (
    <div className="flex flex-col border-t border-gray-200">
      <div className="px-4 py-2 text-xs font-medium text-gray-500">
        チャット
      </div>
      <div className="max-h-64 overflow-y-auto">
        <ChatMessageList messages={messages} />
        {isRunning && messages.length === 0 && (
          <div className="flex items-center gap-2 px-4 py-3 text-sm text-gray-500">
            <Loader2 size={14} className="animate-spin" />
            OpenCode 実行中...
          </div>
        )}
      </div>
      <ChatInput disabled={!canInput} onSend={handleSend} />
    </div>
  );
}
