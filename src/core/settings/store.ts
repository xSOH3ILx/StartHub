import { create } from 'zustand';
import { createWxtStorageAdapter } from '../storage/wxt-storage.adapter';
import {
  AppSettingsSchema,
  SETTINGS_SCHEMA_VERSION,
  createDefaultAppSettings,
  type AppSettingsData,
  type ResolvedTheme,
} from './schema';
import {
  applyThemeToDom,
  readCachedThemePref,
  resolveTheme,
  subscribeSystemThemeChange,
} from './theme';

const settingsRepository = createWxtStorageAdapter<AppSettingsData>({
  key: 'local:core.settings.v1',
  schema: AppSettingsSchema,
  fallback: createDefaultAppSettings(),
  version: SETTINGS_SCHEMA_VERSION,
});

export type AppSettingsPatch = Partial<
  Omit<AppSettingsData, 'schemaVersion' | 'updatedAt'>
>;

interface AppSettingsState {
  settings: AppSettingsData;
  resolvedTheme: ResolvedTheme;
  isLoaded: boolean;

  hydrate: () => Promise<() => void>;
  updateSettings: (patch: AppSettingsPatch) => void;
  resetSettings: () => Promise<void>;
}

let writeQueue: Promise<void> = Promise.resolve();

function getInitialSettings(): AppSettingsData {
  const defaults = createDefaultAppSettings();
  return {
    ...defaults,
    theme: readCachedThemePref(),
  };
}

export const useAppSettingsStore = create<AppSettingsState>((set, get) => {
  const commit = (nextRaw: AppSettingsData) => {
    const previous = get().settings;
    const candidate: AppSettingsData = {
      ...nextRaw,
      updatedAt: new Date().toISOString(),
    };
    const parsed = AppSettingsSchema.safeParse(candidate);
    if (!parsed.success) {
      console.error('[AppSettingsStore] Invalid settings update:', parsed.error);
      return;
    }

    const validated = parsed.data;
    const resolvedTheme = applyThemeToDom(validated.theme);
    set({ settings: validated, resolvedTheme });

    writeQueue = writeQueue
      .catch(() => {})
      .then(async () => {
        try {
          await settingsRepository.set(validated);
        } catch (err) {
          console.error('[AppSettingsStore] Persist failed:', err);
          if (get().settings.updatedAt === validated.updatedAt) {
            const fallbackResolved = applyThemeToDom(previous.theme);
            set({ settings: previous, resolvedTheme: fallbackResolved });
          }
        }
      });
  };

  return {
    settings: getInitialSettings(),
    resolvedTheme: resolveTheme(readCachedThemePref()),
    isLoaded: false,

    hydrate: async () => {
      const stored = await settingsRepository.get();
      const resolvedTheme = applyThemeToDom(stored.theme);
      set({ settings: stored, resolvedTheme, isLoaded: true });

      const unsubStorage = settingsRepository.subscribe((fresh) => {
        if (fresh.updatedAt !== get().settings.updatedAt) {
          const nextResolved = applyThemeToDom(fresh.theme);
          set({ settings: fresh, resolvedTheme: nextResolved, isLoaded: true });
        }
      });

      const unsubSystem = subscribeSystemThemeChange(() => {
        const current = get().settings;
        if (current.theme === 'system') {
          const nextResolved = applyThemeToDom('system');
          set({ resolvedTheme: nextResolved });
        }
      });

      return () => {
        unsubStorage();
        unsubSystem();
      };
    },

    updateSettings: (patch) => {
      const current = get().settings;
      commit({ ...current, ...patch });
    },

    resetSettings: async () => {
      const fresh = createDefaultAppSettings();
      const resolvedTheme = applyThemeToDom(fresh.theme);
      set({ settings: fresh, resolvedTheme });
      writeQueue = writeQueue
        .catch(() => {})
        .then(async () => {
          await settingsRepository.set(fresh);
        });
      await writeQueue;
    },
  };
});
