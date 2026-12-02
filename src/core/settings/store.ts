import { create } from 'zustand';
import { createId } from '../../shared/utils/id';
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
  Omit<AppSettingsData, 'schemaVersion' | 'updatedAt' | 'commitId'>
>;

interface AppSettingsState {
  settings: AppSettingsData;
  resolvedTheme: ResolvedTheme;
  isLoaded: boolean;

  hydrate: () => Promise<() => void>;
  updateSettings: (patch: AppSettingsPatch) => boolean;
  resetSettings: () => Promise<boolean>;
  flushPersistence: () => Promise<boolean>;
}

let writeQueue: Promise<boolean> = Promise.resolve(true);

function getInitialSettings(): AppSettingsData {
  const defaults = createDefaultAppSettings();
  return {
    ...defaults,
    theme: readCachedThemePref(),
  };
}

export const useAppSettingsStore = create<AppSettingsState>((set, get) => {
  const selfCommits = new Set<string>();
  let localMutations = 0;

  const rememberSelfCommit = (commitId: string) => {
    selfCommits.add(commitId);
    if (selfCommits.size > 100) {
      const oldest = selfCommits.values().next().value;
      if (oldest) selfCommits.delete(oldest);
    }
  };

  const persist = (
    validated: AppSettingsData,
    previous: AppSettingsData
  ): Promise<boolean> => {
    writeQueue = writeQueue
      .catch(() => false)
      .then(async () => {
        try {
          await settingsRepository.set(validated);
          return true;
        } catch (error) {
          console.error('[AppSettingsStore] Persist failed:', error);
          if (get().settings.commitId === validated.commitId) {
            const fallbackResolved = applyThemeToDom(previous.theme);
            set({ settings: previous, resolvedTheme: fallbackResolved });
          }
          return false;
        }
      });

    return writeQueue;
  };

  const commit = (nextRaw: AppSettingsData): boolean => {
    const previous = get().settings;
    const candidate: AppSettingsData = {
      ...nextRaw,
      commitId: createId('commit'),
      updatedAt: new Date().toISOString(),
    };
    const parsed = AppSettingsSchema.safeParse(candidate);
    if (!parsed.success) {
      console.error(
        '[AppSettingsStore] Invalid settings update:',
        parsed.error
      );
      return false;
    }

    const validated = parsed.data;
    localMutations += 1;
    rememberSelfCommit(validated.commitId);
    const resolvedTheme = applyThemeToDom(validated.theme);
    set({ settings: validated, resolvedTheme });
    void persist(validated, previous);
    return true;
  };

  return {
    settings: getInitialSettings(),
    resolvedTheme: resolveTheme(readCachedThemePref()),
    isLoaded: false,

    hydrate: async () => {
      const mutationsBeforeRead = localMutations;
      const stored = await settingsRepository.get();

      // تغییر کاربر پیش از پایان خواندن استوریج نباید بازنویسی شود
      if (localMutations === mutationsBeforeRead) {
        const resolvedTheme = applyThemeToDom(stored.theme);
        set({ settings: stored, resolvedTheme, isLoaded: true });
      } else {
        set({ isLoaded: true });
      }

      const unsubStorage = settingsRepository.subscribe((fresh) => {
        if (selfCommits.has(fresh.commitId)) return;
        if (fresh.commitId === get().settings.commitId) return;

        const nextResolved = applyThemeToDom(fresh.theme);
        set({ settings: fresh, resolvedTheme: nextResolved, isLoaded: true });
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
      return commit({ ...current, ...patch });
    },

    resetSettings: async () => {
      const previous = get().settings;
      const fresh = createDefaultAppSettings();
      localMutations += 1;
      rememberSelfCommit(fresh.commitId);
      const resolvedTheme = applyThemeToDom(fresh.theme);
      set({ settings: fresh, resolvedTheme });
      return persist(fresh, previous);
    },

    flushPersistence: () => writeQueue,
  };
});
