import type { DashboardModule } from '../../core/contracts/module';
import { BookmarksModuleView } from './components/BookmarksModuleView';
import {
  BookmarksModuleConfigSchema,
  type BookmarksModuleConfig,
} from './schema';
import { useBookmarksStore } from './store';

let unsubscribeStorage: (() => void) | null = null;

export const bookmarksModule: DashboardModule<BookmarksModuleConfig> = {
  id: 'core.bookmarks',
  name: 'مدیریت سایت‌ها و بوکمارک‌ها',
  version: '1.0.0',
  slot: 'main',
  defaultEnabled: true,
  defaultOrder: 10,
  configSchema: BookmarksModuleConfigSchema,
  defaultConfig: {},
  Component: BookmarksModuleView,

  async onInit() {
    unsubscribeStorage = await useBookmarksStore.getState().hydrate();
  },

  onDestroy() {
    unsubscribeStorage?.();
    unsubscribeStorage = null;
    void useBookmarksStore.getState().flushPersistence();
  },
};
