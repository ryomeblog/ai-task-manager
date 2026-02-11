import { CheckCircle, Circle, Loader, MessageCircle } from "lucide-react";
import type { TaskStatus } from "../../types/task";

const statusConfig: Record<
  TaskStatus,
  { label: string; color: string; Icon: React.ComponentType<{ size?: number }> }
> = {
  not_started: { label: "未着手", color: "text-gray-400", Icon: Circle },
  in_progress: { label: "実行中", color: "text-blue-500", Icon: Loader },
  questioning: {
    label: "質問中",
    color: "text-amber-500",
    Icon: MessageCircle,
  },
  completed: { label: "完了", color: "text-green-500", Icon: CheckCircle },
};

interface StatusBadgeProps {
  status: TaskStatus;
  showLabel?: boolean;
  size?: number;
}

export function StatusBadge({
  status,
  showLabel = false,
  size = 16,
}: StatusBadgeProps) {
  const config = statusConfig[status];
  const { Icon } = config;

  return (
    <span className={`inline-flex items-center gap-1 ${config.color}`}>
      <Icon size={size} />
      {showLabel && <span className="text-xs font-medium">{config.label}</span>}
    </span>
  );
}
