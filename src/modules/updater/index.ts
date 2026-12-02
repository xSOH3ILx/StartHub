import type { DashboardModule } from '../../core/contracts/module';
import { useModulePreferencesStore } from '../../core/preferences/store';
import { UpdateBanner } from './components/UpdateBanner';
import {
  DEFAULT_UPDATER_CONFIG,
  UpdaterModuleConfigSchema,
  type UpdaterModuleConfig,
} from './schema';
import { useUpdaterStore } from './store';

let unsubscribeStorage: (() => void) | null = null;
let unsubscribeCheckReq: (() => void) | null = null;
let unsubscribeSyncReq: (() => void) | null = null;
let unsubscribePreferences: (() => void) | null = null;

export const updaterModule: DashboardModule<UpdaterModuleConfig> = {
  id: 'core.updater',
  name: 'بررسی خودکار به‌روزرسانی',
  version: '1.0.0',
  slot: 'header',
  defaultEnabled: true,
  defaultOrder: 5,
  configSchema: UpdaterModuleConfigSchema,
  defaultConfig: DEFAULT_UPDATER_CONFIG,
  configFields: [
    {
      key: 'autoCheckEnabled',
      label: 'بررسی خودکار به‌روزرسانی',
      description:
        'هر چند ساعت یک‌بار، نسخه جدید در GitHub Releases بررسی می‌شود.',
      kind: 'boolean',
    },
    {
      key: 'checkIntervalHours',
      label: 'فاصله بررسی خودکار (ساعت)',
      description: 'مقدار مجاز بین ۱ تا ۱۶۸ ساعت است.',
      kind: 'number',
      min: 1,
      max: 168,
    },
  ],
  Component: UpdateBanner,

  async onInit(context) {
    const store = useUpdaterStore.getState();
    unsubscribeStorage = await store.hydrate(context.eventBus);

    let config = useModulePreferencesStore
      .getState()
      .getConfig(updaterModule);

    unsubscribePreferences = useModulePreferencesStore.subscribe((state) => {
      if (state.isLoaded) {
        config = state.getConfig(updaterModule);
      }
    });

    unsubscribeCheckReq = context.eventBus.on('updater:check-requested', () => {
      void useUpdaterStore.getState().checkForUpdates({
        force: true,
        eventBus: context.eventBus,
        config,
      });
    });

    unsubscribeSyncReq = context.eventBus.on('updater:sync-requested', () => {
      context.eventBus.emit(
        'updater:status-changed',
        useUpdaterStore.getState().getSnapshot()
      );
    });
  },

  onDestroy() {
    unsubscribeStorage?.();
    unsubscribeStorage = null;
    unsubscribeCheckReq?.();
    unsubscribeCheckReq = null;
    unsubscribeSyncReq?.();
    unsubscribeSyncReq = null;
    unsubscribePreferences?.();
    unsubscribePreferences = null;
  },
};
