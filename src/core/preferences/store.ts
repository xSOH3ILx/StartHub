import { create } from 'zustand';
import type { DashboardModule } from '../contracts/module';
import { createId } from '../../shared/utils/id';
import { modulePreferencesRepository } from './repository';
import {
  ModulePreferencesSchema,
  createDefaultModulePreferences,
  type ModulePreferencesData,
} from './schema';

interface ModulePreferencesState {
  preferences: ModulePreferencesData;
  isLoaded: boolean;

  hydrate: () => Promise<() => void>;
  flushPersistence: () => Promise<boolean>;
  isEnabled: (module: { id: string; defaultEnabled: boolean }) => boolean;
  getOrder: (module: { id: string; defaultOrder: number }) => number;
  getConfig: <TConfig>(module: DashboardModule<TConfig>) => TConfig;
  setEnabled: (moduleId: string, enabled: boolean) => boolean;
  setOrder: (moduleId: string, order: number) => boolean;
  reorderModules: (orderedIds: string[]) => boolean;
  updateConfig: <TConfig>(
    module: DashboardModule<TConfig>,
    patch: Partial<TConfig>
  ) => boolean;
  reset: () => Promise<boolean>;
}

let writeQueue: Promise<boolean> = Promise.resolve(true);

export const useModulePreferencesStore = create<ModulePreferencesState>(
  (set, get) => {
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
      validated: ModulePreferencesData,
      previous: ModulePreferencesData
    ): Promise<boolean> => {
      writeQueue = writeQueue
        .catch(() => false)
        .then(async () => {
          try {
            await modulePreferencesRepository.set(validated);
            return true;
          } catch (error) {
            console.error(
              '[ModulePreferencesStore] Persist failed:',
              error
            );
            if (get().preferences.commitId === validated.commitId) {
              set({ preferences: previous });
            }
            return false;
          }
        });

      return writeQueue;
    };

    const commit = (nextRaw: ModulePreferencesData): boolean => {
      const previous = get().preferences;
      const candidate: ModulePreferencesData = {
        ...nextRaw,
        commitId: createId('commit'),
        updatedAt: new Date().toISOString(),
      };
      const parsed = ModulePreferencesSchema.safeParse(candidate);
      if (!parsed.success) {
        console.error(
          '[ModulePreferencesStore] Invalid preferences:',
          parsed.error
        );
        return false;
      }

      const validated = parsed.data;
      localMutations += 1;
      rememberSelfCommit(validated.commitId);
      set({ preferences: validated });
      void persist(validated, previous);
      return true;
    };

    return {
      preferences: createDefaultModulePreferences(),
      isLoaded: false,

      hydrate: async () => {
        const mutationsBeforeRead = localMutations;
        const stored = await modulePreferencesRepository.get();

        if (localMutations === mutationsBeforeRead) {
          set({ preferences: stored, isLoaded: true });
        } else {
          set({ isLoaded: true });
        }

        return modulePreferencesRepository.subscribe((fresh) => {
          if (selfCommits.has(fresh.commitId)) return;
          if (fresh.commitId === get().preferences.commitId) return;
          set({ preferences: fresh, isLoaded: true });
        });
      },

      flushPersistence: () => writeQueue,

      isEnabled: (module) =>
        get().preferences.modules[module.id]?.enabled ?? module.defaultEnabled,

      getOrder: (module) =>
        get().preferences.modules[module.id]?.order ?? module.defaultOrder,

      getConfig: <TConfig,>(module: DashboardModule<TConfig>): TConfig => {
        const pref = get().preferences.modules[module.id];
        if (!pref?.config) return module.defaultConfig;

        const parsed = module.configSchema.safeParse({
          ...module.defaultConfig,
          ...pref.config,
        });
        return parsed.success ? parsed.data : module.defaultConfig;
      },

      setEnabled: (moduleId, enabled) => {
        const current = get().preferences;
        return commit({
          ...current,
          modules: {
            ...current.modules,
            [moduleId]: { ...current.modules[moduleId], enabled },
          },
        });
      },

      setOrder: (moduleId, order) => {
        const current = get().preferences;
        return commit({
          ...current,
          modules: {
            ...current.modules,
            [moduleId]: { ...current.modules[moduleId], order },
          },
        });
      },

      reorderModules: (orderedIds) => {
        const current = get().preferences;
        const modules = { ...current.modules };
        orderedIds.forEach((moduleId, index) => {
          modules[moduleId] = { ...modules[moduleId], order: index };
        });
        return commit({ ...current, modules });
      },

      updateConfig: (module, patch) => {
        const current = get().preferences;
        const existing = current.modules[module.id]?.config ?? {};
        const parsed = module.configSchema.safeParse({
          ...module.defaultConfig,
          ...existing,
          ...patch,
        });
        if (!parsed.success) return false;

        return commit({
          ...current,
          modules: {
            ...current.modules,
            [module.id]: {
              ...current.modules[module.id],
              config: parsed.data as Record<string, unknown>,
            },
          },
        });
      },

      reset: async () => {
        const previous = get().preferences;
        const fresh = createDefaultModulePreferences();
        localMutations += 1;
        rememberSelfCommit(fresh.commitId);
        set({ preferences: fresh });
        return persist(fresh, previous);
      },
    };
  }
);
