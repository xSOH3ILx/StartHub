import { createWxtStorageAdapter } from '../../core/storage/wxt-storage.adapter';
import { createDefaultBookmarksData } from './defaults';
import {
  BOOKMARKS_SCHEMA_VERSION,
  BookmarksStoreSchema,
  type BookmarksStoreData,
} from './schema';

export const bookmarksRepository = createWxtStorageAdapter<BookmarksStoreData>({
  key: 'local:core.bookmarks.v1',
  schema: BookmarksStoreSchema,
  fallback: createDefaultBookmarksData(),
  version: BOOKMARKS_SCHEMA_VERSION,
  migrations: {
    // در نسخه‌های آینده (v2+) تبدیل ساختار داده بدون از دست رفتن اطلاعات اینجا قرار می‌گیرد
  },
});
