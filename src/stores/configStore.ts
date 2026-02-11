import { create } from "zustand";
import type { AppConfig } from "../types/task";
import * as api from "../utils/tauri";

interface ConfigStore {
  config: AppConfig | null;
  isSetupRequired: boolean;
  isLoading: boolean;
  loadConfig: () => Promise<void>;
  saveConfig: (config: AppConfig) => Promise<void>;
}

export const useConfigStore = create<ConfigStore>((set) => ({
  config: null,
  isSetupRequired: false,
  isLoading: true,

  loadConfig: async () => {
    try {
      const config = await api.getConfig();
      set({
        config,
        isSetupRequired: config === null,
        isLoading: false,
      });
    } catch (err) {
      console.error("[configStore] loadConfig failed:", err);
      set({ isSetupRequired: true, isLoading: false });
    }
  },

  saveConfig: async (config: AppConfig) => {
    await api.saveConfig(config);
    set({ config, isSetupRequired: false });
  },
}));
