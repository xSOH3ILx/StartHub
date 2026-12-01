import type { DashboardModule } from '../../core/contracts/module';
import { UpdateBanner } from './components/UpdateBanner';
import {
  UpdaterModuleConfigSchema,
  type UpdaterModuleConfig,
} from './schema';
import { useUpdaterStore } from './store';

let unsubscribeStorage: (() => void) | null = null;
let unsubscribeCheckReq: (() => void) | null = null;
let unsubscribeSyncReq: (() => void) | null = null;
let autoCheckTimer: ReturnType<typeof setTimeout> | null = null;

export const updaterModule: DashboardModule<UpdaterModuleConfig> = {
  id: 'core.updater',
  name: 'بررسی خودکار به‌روزرسانی',
  version: '1.0.0',
  slot: 'header',
  defaultEnabled: true,
  defaultOrder: 5,
  configSchema: UpdaterModuleConfigSchema,
  defaultConfig: {
    repoOwner: 'xSOH3ILx',
    repoName: 'StartHub',
    checkIntervalHours: 12,
    autoCheckEnabled: true,
  },
  Component: UpdateBanner,

  async onInit(context) {
    const store = useUpdaterStore.getState();
    unsubscribeStorage = await store.hydrate(context.eventBus);

    const validatedConfig = UpdaterModuleConfigSchema.parse(
      updaterModule.defaultConfig
    );

    unsubscribeCheckReq = context.eventBus.on('updater:check-requested', () => {
      void useUpdaterStore.getState().checkForUpdates({
        force: true,
        eventBus: context.eventBus,
        config: validatedConfig,
      });
    });

    unsubscribeSyncReq = context.eventBus.on('updater:sync-requested', () => {
      context.eventBus.emit(
        'updater:status-changed',
        useUpdaterStore.getState().getSnapshot()
      );
    });

    // بررسی غیرمسدودکننده پس از رندر اولیه صفحه شروع
    autoCheckTimer = setTimeout(() => {
      void useUpdaterStore.getState().checkForUpdates({
        force: false,
        eventBus: context.eventBus,
        config: validatedConfig,
      });
    }, 400);
  },

  onDestroy() {
    if (autoCheckTimer) {
      clearTimeout(autoCheckTimer);
      autoCheckTimer = null;
    }
    unsubscribeStorage?.();
    unsubscribeStorage = null;
    unsubscribeCheckReq?.();
    unsubscribeCheckReq = null;
    unsubscribeSyncReq?.();
    unsubscribeSyncReq = null;
  },
};
