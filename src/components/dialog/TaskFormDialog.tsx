import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { useTaskStore } from "../../stores/taskStore";
import type { Task, TaskLevel } from "../../types/task";
import { open } from "@tauri-apps/plugin-dialog";

function findTaskInTree(tasks: Task[], id: string): Task | undefined {
  for (const task of tasks) {
    if (task.id === id) return task;
    const found = findTaskInTree(task.children, id);
    if (found) return found;
  }
  return undefined;
}

interface TaskFormDialogProps {
  onClose: () => void;
  editTask?: Task;
  defaultParentId?: string;
}

export function TaskFormDialog({
  onClose,
  editTask,
  defaultParentId,
}: TaskFormDialogProps) {
  const tasks = useTaskStore((s) => s.tasks);
  const createTask = useTaskStore((s) => s.createTask);
  const updateTask = useTaskStore((s) => s.updateTask);

  const isEdit = !!editTask;

  // defaultParentId から親タスクの情報を取得して初期値を決定
  const defaults = useMemo(() => {
    if (editTask) {
      return {
        level: editTask.level,
        parentId: editTask.parentId || "",
        childParentId: "",
      };
    }
    if (!defaultParentId) {
      return { level: "parent" as TaskLevel, parentId: "", childParentId: "" };
    }
    const parentTask = findTaskInTree(tasks, defaultParentId);
    if (!parentTask) {
      return { level: "child" as TaskLevel, parentId: defaultParentId, childParentId: "" };
    }
    if (parentTask.level === "parent") {
      // 親タスクから子タスクを作成
      return { level: "child" as TaskLevel, parentId: defaultParentId, childParentId: "" };
    }
    // 子タスクから孫タスクを作成
    return {
      level: "grandchild" as TaskLevel,
      parentId: parentTask.parentId || "",
      childParentId: defaultParentId,
    };
  }, [editTask, defaultParentId, tasks]);

  const [taskType, setTaskType] = useState<TaskLevel>(defaults.level);
  const [parentId, setParentId] = useState(defaults.parentId);
  const [childParentId, setChildParentId] = useState(defaults.childParentId);
  const [title, setTitle] = useState(editTask?.title || "");
  const [content, setContent] = useState(editTask?.content || "");
  const [projectPath, setProjectPath] = useState(editTask?.projectPath || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // defaultParentId が指定されている場合はレベル・親の選択をロック
  const isParentLocked = !!defaultParentId && !isEdit;

  // 親タスク一覧
  const parentTasks = tasks;
  // 選択した親タスクの子タスク一覧
  const childTasks = parentId
    ? tasks.find((t) => t.id === parentId)?.children || []
    : [];

  const handleSelectDir = async () => {
    const selected = await open({ directory: true });
    if (selected) {
      setProjectPath(selected as string);
    }
  };

  const validate = (): boolean => {
    if (!title.trim()) {
      setError("タスク名を入力してください");
      return false;
    }
    if (taskType === "parent" && !isEdit && !projectPath.trim()) {
      setError("プロジェクトパスを入力してください");
      return false;
    }
    if (taskType === "child" && !parentId) {
      setError("親タスクを選択してください");
      return false;
    }
    if (taskType === "grandchild" && !childParentId) {
      setError("子タスクを選択してください");
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!validate()) return;

    setSaving(true);
    try {
      if (isEdit) {
        await updateTask({
          id: editTask.id,
          title,
          content,
          projectPath: taskType === "parent" ? projectPath : undefined,
        });
      } else {
        const pid =
          taskType === "grandchild"
            ? childParentId
            : taskType === "child"
              ? parentId
              : undefined;
        await createTask({
          title,
          content,
          parentId: pid || undefined,
          projectPath: taskType === "parent" ? projectPath : undefined,
        });
      }
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-lg rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2 className="text-base font-semibold">
            {isEdit ? "タスクの編集" : "タスクの作成"}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4">
          {/* タスク種類（新規作成のみ） */}
          {!isEdit && !isParentLocked && (
            <div className="mb-4">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                タスクの種類
              </label>
              <div className="flex gap-1">
                {(["parent", "child", "grandchild"] as TaskLevel[]).map(
                  (type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setTaskType(type)}
                      className={`rounded-md px-3 py-1.5 text-sm ${
                        taskType === type
                          ? "bg-blue-600 text-white"
                          : "border border-gray-300 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      {type === "parent"
                        ? "親タスク"
                        : type === "child"
                          ? "子タスク"
                          : "孫タスク"}
                    </button>
                  ),
                )}
              </div>
            </div>
          )}

          {/* 親タスク（ロック時は表示のみ） */}
          {!isEdit && isParentLocked && (
            <div className="mb-4">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                追加先
              </label>
              <p className="rounded-md border border-gray-100 bg-gray-50 px-3 py-1.5 text-sm text-gray-700">
                {(() => {
                  const parent = findTaskInTree(tasks, defaultParentId!);
                  return parent
                    ? `${parent.id}: ${parent.title}（${taskType === "child" ? "子タスク" : "孫タスク"}として作成）`
                    : defaultParentId;
                })()}
              </p>
            </div>
          )}

          {/* 親タスク選択 */}
          {!isEdit &&
            !isParentLocked &&
            (taskType === "child" || taskType === "grandchild") && (
              <div className="mb-4">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  親タスク
                </label>
                <select
                  value={parentId}
                  onChange={(e) => {
                    setParentId(e.target.value);
                    setChildParentId("");
                  }}
                  className="w-full rounded-md border border-gray-200 px-3 py-1.5 text-sm outline-none focus:border-blue-400"
                >
                  <option value="">選択してください</option>
                  {parentTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id}: {t.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

          {/* 子タスク選択（孫タスクのみ） */}
          {!isEdit &&
            !isParentLocked &&
            taskType === "grandchild" &&
            parentId && (
              <div className="mb-4">
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  子タスク
                </label>
                <select
                  value={childParentId}
                  onChange={(e) => setChildParentId(e.target.value)}
                  className="w-full rounded-md border border-gray-200 px-3 py-1.5 text-sm outline-none focus:border-blue-400"
                >
                  <option value="">選択してください</option>
                  {childTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id}: {t.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

          {/* タスク名 */}
          <div className="mb-4">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              タスク名
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-gray-200 px-3 py-1.5 text-sm outline-none focus:border-blue-400"
              placeholder="タスク名を入力"
            />
          </div>

          {/* プロジェクトパス（親タスクのみ） */}
          {taskType === "parent" && (
            <div className="mb-4">
              <label className="mb-1 block text-sm font-medium text-gray-700">
                プロジェクトパス
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={projectPath}
                  onChange={(e) => setProjectPath(e.target.value)}
                  className="flex-1 rounded-md border border-gray-200 px-3 py-1.5 text-sm outline-none focus:border-blue-400"
                  placeholder="/Users/user/projects/..."
                />
                <button
                  type="button"
                  onClick={handleSelectDir}
                  className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                >
                  参照
                </button>
              </div>
            </div>
          )}

          {/* タスク内容 */}
          <div className="mb-4">
            <label className="mb-1 block text-sm font-medium text-gray-700">
              タスク内容（Markdown）
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={8}
              className="w-full rounded-md border border-gray-200 px-3 py-2 font-mono text-sm outline-none focus:border-blue-400"
              placeholder="タスクの詳細をMarkdownで記述..."
            />
          </div>

          {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-gray-300 px-4 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isEdit ? "保存" : "作成"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
