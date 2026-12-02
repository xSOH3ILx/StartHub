import { create } from 'zustand';
import type { EventBus } from '../../core/contracts/events';
import type { UpdateCheckStatusPayload } from './events';
import { toast } from '../../shared/ui/Toast';
import { fetchLatestGitHubRelease } from './github-release.service';
import { DEFAULT_UPDATER_STORAGE, updaterRepository } from './repository';
import type { UpdaterModuleConfig, UpdaterStorageData } from './schema';
import { getCurrentExtensionVersion, isNewerVersion } from './version';

interface UpdaterStoreState {
  storage: UpdaterStorageData;
  isHydrated: boolean;
  status: UpdateCheckStatusPayload['status'];
  currentVersion: string;
  errorMessage?: string;

  hydrate: (eventBus: EventBus) => Promise<() => void>;
  checkForUpdates: (options: {
    force?: boolean;
    eventBus: EventBus;
    config: UpdaterModuleConfig;
  }) => Promise<void>;
  dismissCurrentUpdate: (eventBus: EventBus) => Promise<void>;
  getSnapshot: () => UpdateCheckStatusPayload;
}

let inFlightCheck: Promise<void> | null = null;

function deriveStatus(
  storage: UpdaterStorageData,
  currentVersion: string
): UpdateCheckStatusPayload['status'] {
  if (
    storage.latestRelease &&
    isNewerVersion(storage.latestRelease.version, currentVersion)
  ) {
    return 'available';
  }
  return storage.lastCheckedAt ? 'up-to-date' : 'idle';
}

function buildSnapshot(state: {
  status: UpdateCheckStatusPayload['status'];
  currentVersion: string;
  storage: UpdaterStorageData;
  errorMessage?: string;
}): UpdateCheckStatusPayload {
  const rel = state.storage.latestRelease;
  return {
    status: state.status,
    currentVersion: state.currentVersion,
    latestVersion: rel?.version,
    releaseUrl: rel?.htmlUrl,
    downloadUrl: rel?.downloadUrl,
    assetName: rel?.assetName,
    publishedAt: rel?.publishedAt,
    releaseNotes: rel?.releaseNotes,
    lastCheckedAt: state.storage.lastCheckedAt,
    errorMessage: state.errorMessage,
  };
}

export const useUpdaterStore = create<UpdaterStoreState>((set, get) => ({
  storage: DEFAULT_UPDATER_STORAGE,
  isHydrated: false,
  status: 'idle',
  currentVersion: getCurrentExtensionVersion(),
  errorMessage: undefined,

  getSnapshot: () => buildSnapshot(get()),

  hydrate: async (eventBus) => {
    const stored = await updaterRepository.get();
    const currentVersion = getCurrentExtensionVersion();
    const status = deriveStatus(stored, currentVersion);

    set({
      storage: stored,
      isHydrated: true,
      currentVersion,
      status,
      errorMessage: undefined,
    });
    eventBus.emit('updater:status-changed', buildSnapshot(get()));

    return updaterRepository.subscribe((fresh) => {
      const nextStatus = deriveStatus(fresh, currentVersion);
      set({
        storage: fresh,
        isHydrated: true,
        status: nextStatus,
      });
      eventBus.emit('updater:status-changed', buildSnapshot(get()));
    });
  },

  checkForUpdates: async ({ force = false, eventBus, config }) => {
    if (inFlightCheck) {
      return inFlightCheck;
    }

    const { storage, currentVersion } = get();

    if (!force) {
      if (!config.autoCheckEnabled) return;
      if (storage.lastCheckedAt) {
        const elapsedMs = Date.now() - new Date(storage.lastCheckedAt).getTime();
        const intervalMs = config.checkIntervalHours * 60 * 60 * 1000;
        if (!Number.isNaN(elapsedMs) && elapsedMs < intervalMs) {
          return;
        }
      }
    }

    const run = async () => {
      if (force) {
        set({ status: 'checking', errorMessage: undefined });
        eventBus.emit('updater:status-changed', buildSnapshot(get()));
      }

      try {
        const result = await fetchLatestGitHubRelease(
          config.repoOwner,
          config.repoName
        );
        const now = new Date().toISOString();
        const latestStorage = get().storage;

        if (result.kind === 'no-release') {
          const nextStorage: UpdaterStorageData = {
            schemaVersion: latestStorage.schemaVersion,
            lastCheckedAt: now,
          };
          await updaterRepository.set(nextStorage);
          set({
            storage: nextStorage,
            status: 'up-to-date',
            errorMessage: undefined,
          });
          eventBus.emit('updater:status-changed', buildSnapshot(get()));
          if (force) {
            toast.info('هنوز نسخه‌ای در GitHub Releases منتشر نشده است.');
          }
          return;
        }

        const isNew = isNewerVersion(result.release.version, currentVersion);
        const nextStorage: UpdaterStorageData = {
          schemaVersion: latestStorage.schemaVersion,
          lastCheckedAt: now,
          latestRelease: result.release,
          dismissedVersion:
            force && isNew ? undefined : latestStorage.dismissedVersion,
        };

        await updaterRepository.set(nextStorage);
        set({
          storage: nextStorage,
          status: isNew ? 'available' : 'up-to-date',
          errorMessage: undefined,
        });
        eventBus.emit('updater:status-changed', buildSnapshot(get()));

        if (force) {
          if (isNew) {
            toast.info(
              `نسخه جدید StartHub (v${result.release.version}) منتشر شده است!`
            );
          } else {
            toast.success(
              `شما از آخرین نسخه StartHub (v${currentVersion}) استفاده می‌کنید.`
            );
          }
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'خطا در بررسی آپدیت از گیتهاب.';

        if (force) {
          set({ status: 'error', errorMessage: message });
          eventBus.emit('updater:status-changed', buildSnapshot(get()));
          toast.error(message);
        }
      } finally {
        inFlightCheck = null;
      }
    };

    inFlightCheck = run();
    return inFlightCheck;
  },

  dismissCurrentUpdate: async (eventBus) => {
    const { storage } = get();
    const version = storage.latestRelease?.version;
    if (!version) return;

    const nextStorage: UpdaterStorageData = {
      ...storage,
      dismissedVersion: version,
    };
    set({ storage: nextStorage });
    await updaterRepository.set(nextStorage);
    eventBus.emit('updater:status-changed', buildSnapshot(get()));
  },
}));
