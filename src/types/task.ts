export type TaskStatus =
  | "not_started"
  | "in_progress"
  | "questioning"
  | "completed";

export type TaskLevel = "parent" | "child" | "grandchild";

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  content: string;
  projectPath?: string;
  createdAt: string;
  updatedAt: string;
  level: TaskLevel;
  parentId?: string;
  children: Task[];
  filePath: string;
}

export type MessageRole = "user" | "assistant" | "system";

export interface ChatMessage {
  id: string;
  taskId: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  sessionId?: string;
}

export interface AppConfig {
  tasksDir: string;
  opencodePath: string;
  autoCommit: boolean;
}

export interface TaskEvent {
  taskId: string;
  eventType: string;
  content: string;
}

export interface CreateTaskParams {
  title: string;
  content: string;
  parentId?: string;
  projectPath?: string;
}

export interface UpdateTaskParams {
  id: string;
  title?: string;
  content?: string;
  status?: TaskStatus;
  projectPath?: string;
}
