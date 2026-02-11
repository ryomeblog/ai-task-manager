import { useMemo } from "react";
import { create } from "zustand";
import type { CreateTaskParams, Task, UpdateTaskParams } from "../types/task";
import * as api from "../utils/tauri";

interface TaskStore {
  tasks: Task[];
  selectedTaskId: string | null;
  searchQuery: string;
  isLoading: boolean;

  loadTasks: () => Promise<void>;
  selectTask: (id: string | null) => void;
  setSearchQuery: (query: string) => void;
  createTask: (params: CreateTaskParams) => Promise<Task>;
  updateTask: (params: UpdateTaskParams) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  executeTask: (id: string) => Promise<string>;
  stopTask: (id: string) => Promise<void>;
}

function findTaskInTree(tasks: Task[], id: string): Task | undefined {
  for (const task of tasks) {
    if (task.id === id) return task;
    const found = findTaskInTree(task.children, id);
    if (found) return found;
  }
  return undefined;
}

function filterTasks(tasks: Task[], query: string): Task[] {
  if (!query.trim()) return tasks;
  const lower = query.toLowerCase();

  return tasks
    .map((task) => {
      const childMatches = filterTasks(task.children, query);
      const selfMatches =
        task.title.toLowerCase().includes(lower) ||
        task.content.toLowerCase().includes(lower);

      if (selfMatches || childMatches.length > 0) {
        return {
          ...task,
          children: selfMatches ? task.children : childMatches,
        };
      }
      return null;
    })
    .filter((t): t is Task => t !== null);
}

export const useTaskStore = create<TaskStore>((set, get) => ({
  tasks: [],
  selectedTaskId: null,
  searchQuery: "",
  isLoading: false,

  loadTasks: async () => {
    try {
      const tasks = await api.listTasks();
      set({ tasks, isLoading: false });
    } catch (err) {
      console.error("[taskStore] loadTasks failed:", err);
      set({ isLoading: false });
    }
  },

  selectTask: (id) => set({ selectedTaskId: id }),

  setSearchQuery: (query) => set({ searchQuery: query }),

  createTask: async (params) => {
    const task = await api.createTask(params);
    const tasks = await api.listTasks();
    set({ tasks, selectedTaskId: task.id, isLoading: false });
    return task;
  },

  updateTask: async (params) => {
    await api.updateTask(params);
    const tasks = await api.listTasks();
    set({ tasks });
  },

  deleteTask: async (id) => {
    await api.deleteTask(id);
    const { selectedTaskId } = get();
    const tasks = await api.listTasks();
    set({
      tasks,
      ...(selectedTaskId === id ? { selectedTaskId: null } : {}),
    });
  },

  executeTask: async (id) => {
    const sessionId = await api.executeTask(id);
    const tasks = await api.listTasks();
    set({ tasks });
    return sessionId;
  },

  stopTask: async (id) => {
    await api.stopTask(id);
    const tasks = await api.listTasks();
    set({ tasks });
  },
}));

// セレクタ — useMemo で参照安定化
export const useSelectedTask = (): Task | undefined => {
  const tasks = useTaskStore((s) => s.tasks);
  const selectedTaskId = useTaskStore((s) => s.selectedTaskId);
  return useMemo(() => {
    if (!selectedTaskId) return undefined;
    return findTaskInTree(tasks, selectedTaskId);
  }, [tasks, selectedTaskId]);
};

export const useFilteredTasks = (): Task[] => {
  const tasks = useTaskStore((s) => s.tasks);
  const searchQuery = useTaskStore((s) => s.searchQuery);
  return useMemo(() => filterTasks(tasks, searchQuery), [tasks, searchQuery]);
};
