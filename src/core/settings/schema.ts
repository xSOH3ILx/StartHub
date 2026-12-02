import { z } from 'zod';
import { createId } from '../../shared/utils/id';

export const SETTINGS_SCHEMA_VERSION = 1 as const;

export const ThemeModeSchema = z.enum(['system', 'light', 'dark', 'amoled']);
export const LinkOpenBehaviorSchema = z.enum([
  'site-default',
  'always-new-tab',
  'always-same-tab',
]);

export const AppSettingsSchema = z.object({
  schemaVersion: z.literal(SETTINGS_SCHEMA_VERSION),
  theme: ThemeModeSchema.default('amoled'),
  linkOpenBehavior: LinkOpenBehaviorSchema.default('site-default'),
  showDomainSubtitle: z.boolean().default(true),
  denseMode: z.boolean().default(false),
  autoFocusSearch: z.boolean().default(false),
  clearSearchOnOpen: z.boolean().default(true),
  /** شناسه یکتای هر تغییر؛ برای همگام‌سازی بین تب‌ها و rollback دقیق */
  commitId: z.string().min(1).default('legacy'),
  updatedAt: z.string().datetime(),
});

export type ThemeMode = z.infer<typeof ThemeModeSchema>;
export type ResolvedTheme = 'light' | 'dark' | 'amoled';
export type LinkOpenBehavior = z.infer<typeof LinkOpenBehaviorSchema>;
export type AppSettingsData = z.infer<typeof AppSettingsSchema>;

export function createDefaultAppSettings(): AppSettingsData {
  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    theme: 'amoled',
    linkOpenBehavior: 'site-default',
    showDomainSubtitle: true,
    denseMode: false,
    autoFocusSearch: false,
    clearSearchOnOpen: true,
    commitId: createId('commit'),
    updatedAt: new Date().toISOString(),
  };
}

export function resolveOpenInNewTab(
  siteOpenInNewTab: boolean,
  behavior: LinkOpenBehavior
): boolean {
  if (behavior === 'always-new-tab') return true;
  if (behavior === 'always-same-tab') return false;
  return siteOpenInNewTab;
}
