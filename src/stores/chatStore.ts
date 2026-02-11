import { create } from "zustand";
import type { ChatMessage } from "../types/task";
import * as api from "../utils/tauri";

const EMPTY_MESSAGES: ChatMessage[] = [];

interface ChatStore {
  messages: Record<string, ChatMessage[]>;
  loadMessages: (taskId: string) => Promise<void>;
  addMessage: (message: ChatMessage) => void;
  sendMessage: (taskId: string, content: string) => Promise<void>;
}

export const useChatStore = create<ChatStore>((set, get) => ({
  messages: {},

  loadMessages: async (taskId: string) => {
    try {
      const msgs = await api.getChatMessages(taskId);
      set((state) => ({
        messages: { ...state.messages, [taskId]: msgs },
      }));
    } catch (err) {
      console.error("[chatStore] loadMessages failed:", err);
      // チャットファイルが存在しない場合は空配列をセット
      set((state) => {
        if (!state.messages[taskId]) {
          return { messages: { ...state.messages, [taskId]: EMPTY_MESSAGES } };
        }
        return state;
      });
    }
  },

  addMessage: (message: ChatMessage) => {
    set((state) => {
      const current = state.messages[message.taskId] || [];
      return {
        messages: {
          ...state.messages,
          [message.taskId]: [...current, message],
        },
      };
    });
  },

  sendMessage: async (taskId: string, content: string) => {
    await api.sendMessage(taskId, content);
    // 送信後にメッセージを再読み込み
    await get().loadMessages(taskId);
  },
}));

/** 安定した空配列を返すセレクタ（taskId毎にキャッシュ） */
const selectorCache = new Map<string, (s: ChatStore) => ChatMessage[]>();
export function selectMessages(taskId: string) {
  let selector = selectorCache.get(taskId);
  if (!selector) {
    selector = (s: ChatStore) => s.messages[taskId] ?? EMPTY_MESSAGES;
    selectorCache.set(taskId, selector);
  }
  return selector;
}
