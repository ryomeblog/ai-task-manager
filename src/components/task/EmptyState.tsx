import { ListTodo } from "lucide-react";

export function EmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center text-gray-400">
      <ListTodo size={48} strokeWidth={1} />
      <p className="mt-4 text-sm">タスクを選択してください</p>
    </div>
  );
}
