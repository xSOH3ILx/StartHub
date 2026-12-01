import { createWxtStorageAdapter } from '../../core/storage/wxt-storage.adapter';
import {
  UPDATER_SCHEMA_VERSION,
  UpdaterStorageSchema,
  type UpdaterStorageData,
} from './schema';

export const DEFAULT_UPDATER_STORAGE: UpdaterStorageData = {
  schemaVersion: UPDATER_SCHEMA_VERSION,
};

export const updaterRepository = createWxtStorageAdapter<UpdaterStorageData>({
  key: 'local:core.updater.v1',
  schema: UpdaterStorageSchema,
  fallback: DEFAULT_UPDATER_STORAGE,
  version: UPDATER_SCHEMA_VERSION,
});
