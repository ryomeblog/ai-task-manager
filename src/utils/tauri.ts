import { invoke } from "@tauri-apps/api/core";
import type {
  AppConfig,
  ChatMessage,
  CreateTaskParams,
  Task,
  UpdateTaskParams,
} from "../types/task";

// --- タスクCRUD ---

export async function listTasks(): Promise<Task[]> {
  return invoke("list_tasks");
}

export async function getTask(id: string): Promise<Task> {
  return invoke("get_task", { id });
}

export async function createTask(params: CreateTaskParams): Promise<Task> {
  return invoke("create_task", {
    title: params.title,
    content: params.content,
    parentId: params.parentId ?? null,
    projectPath: params.projectPath ?? null,
  });
}

export async function updateTask(params: UpdateTaskParams): Promise<Task> {
  return invoke("update_task", {
    id: params.id,
    title: params.title ?? null,
    content: params.content ?? null,
    status: params.status ?? null,
    projectPath: params.projectPath ?? null,
  });
}

export async function deleteTask(id: string): Promise<void> {
  return invoke("delete_task", { id });
}

// --- ターミナル・OpenCode ---

export async function executeTask(id: string): Promise<string> {
  return invoke("execute_task", { id });
}

export async function stopTask(id: string): Promise<void> {
  return invoke("stop_task", { id });
}

export async function sendMessage(
  taskId: string,
  message: string,
): Promise<void> {
  return invoke("send_message", { taskId, message });
}

export async function getChatMessages(taskId: string): Promise<ChatMessage[]> {
  return invoke("get_chat_messages", { taskId });
}

// --- Git ---

export async function gitSync(): Promise<string> {
  return invoke("git_sync");
}

export async function gitPull(): Promise<string> {
  return invoke("git_pull");
}

export async function gitPush(): Promise<string> {
  return invoke("git_push");
}

// --- ファイル監視 ---

export async function startWatcher(tasksDir: string): Promise<void> {
  return invoke("start_watcher", { tasksDir });
}

// --- 設定 ---

export async function getConfig(): Promise<AppConfig | null> {
  return invoke("get_config");
}

export async function saveConfig(config: AppConfig): Promise<void> {
  return invoke("save_config", { config });
}
