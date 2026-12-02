import { createWxtStorageAdapter } from '../storage/wxt-storage.adapter';
import {
  MODULE_PREFERENCES_SCHEMA_VERSION,
  ModulePreferencesSchema,
  createDefaultModulePreferences,
  type ModulePreferencesData,
} from './schema';

export const modulePreferencesRepository =
  createWxtStorageAdapter<ModulePreferencesData>({
    key: 'local:core.module-preferences.v1',
    schema: ModulePreferencesSchema,
    fallback: createDefaultModulePreferences(),
    version: MODULE_PREFERENCES_SCHEMA_VERSION,
  });
