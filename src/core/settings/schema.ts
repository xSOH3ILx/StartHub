import { z } from 'zod';
import { createId } from '../../shared/utils/id';

export const SETTINGS_SCHEMA_VERSION = 1 as const;

export const ThemeModeSchema = z.enum(['system', 'light', 'dark', 'amoled', 'glass']);
export const LinkOpenBehaviorSchema = z.enum([
  'site-default',
  'always-new-tab',
  'always-same-tab',
]);

export const AppSettingsSchema = z.object({
  schemaVersion: z.literal(SETTINGS_SCHEMA_VERSION),
  theme: ThemeModeSchema.default('glass'),
  wallpaper: z.enum(['waves', 'dusk', 'plain']).default('waves'),
  wallpaperMotion: z.enum(['off', 'once', 'loop']).default('once'),
  glassOpacity: z.number().int().min(65).max(95).default(76),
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
export type ResolvedTheme = Exclude<ThemeMode, 'system'>;
export type LinkOpenBehavior = z.infer<typeof LinkOpenBehaviorSchema>;
export type AppSettingsData = z.infer<typeof AppSettingsSchema>;

export function createDefaultAppSettings(): AppSettingsData {
  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    theme: 'glass',
    wallpaper: 'waves',
    wallpaperMotion: 'once',
    glassOpacity: 76,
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
