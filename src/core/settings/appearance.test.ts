import { describe, expect, it } from 'vitest';
import { AppSettingsSchema, createDefaultAppSettings } from './schema';
import { resolveTheme } from './theme';

describe('appearance preferences', () => {
  it('starts fresh profiles in glass with a finite animation', () => {
    const defaults = createDefaultAppSettings();
    expect(resolveTheme(defaults.theme)).toBe('glass');
    expect(defaults.wallpaperMotion).toBe('once');
    expect(AppSettingsSchema.parse(defaults)).toEqual(defaults);
  });

  it.each(['amoled', 'dark', 'light', 'system'])('retains the saved %s theme on upgrade', (theme) => {
    const parsed = AppSettingsSchema.parse({
      theme,
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      denseMode: true,
    });
    expect(parsed).toMatchObject({ theme, denseMode: true, wallpaper: 'waves', wallpaperMotion: 'once' });
  });

  it('validates backdrop choices and keeps opacity in range', () => {
    const settings = createDefaultAppSettings();
    for (const patch of [{ glassOpacity: 64 }, { glassOpacity: 96 }, { wallpaper: 'remote' }, { wallpaperMotion: 'invalid' }]) {
      expect(AppSettingsSchema.safeParse({ ...settings, ...patch }).success).toBe(false);
    }
    expect(AppSettingsSchema.parse({ ...settings, wallpaperMotion: 'off' }).wallpaperMotion).toBe('off');
  });
});
