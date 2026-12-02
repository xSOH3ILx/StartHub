import { z } from 'zod';
import { createId } from '../../shared/utils/id';

export const MODULE_PREFERENCES_SCHEMA_VERSION = 1 as const;

export const ModulePreferenceSchema = z.object({
  enabled: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
  config: z.record(z.unknown()).optional(),
});

export const ModulePreferencesSchema = z.object({
  schemaVersion: z.literal(MODULE_PREFERENCES_SCHEMA_VERSION),
  modules: z.record(z.string(), ModulePreferenceSchema).default({}),
  commitId: z.string().min(1).default('legacy'),
  updatedAt: z.string().datetime(),
});

export type ModulePreference = z.infer<typeof ModulePreferenceSchema>;
export type ModulePreferencesData = z.infer<typeof ModulePreferencesSchema>;

export function createDefaultModulePreferences(): ModulePreferencesData {
  return {
    schemaVersion: MODULE_PREFERENCES_SCHEMA_VERSION,
    modules: {},
    commitId: createId('commit'),
    updatedAt: new Date().toISOString(),
  };
}
