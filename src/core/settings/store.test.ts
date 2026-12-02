import { beforeEach, describe, expect, it, vi } from 'vitest';

const adapterMock = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  subscribe: vi.fn(),
  reset: vi.fn(),
}));

vi.mock('../storage/wxt-storage.adapter', () => ({
  createWxtStorageAdapter: () => adapterMock,
}));

import { createDefaultAppSettings } from './schema';
import { useAppSettingsStore } from './store';

beforeEach(async () => {
  await useAppSettingsStore.getState().flushPersistence();
  adapterMock.get.mockReset().mockResolvedValue(createDefaultAppSettings());
  adapterMock.set.mockReset().mockResolvedValue(undefined);
  adapterMock.subscribe.mockReset().mockReturnValue(() => {});
  adapterMock.reset.mockReset().mockResolvedValue(undefined);
  useAppSettingsStore.setState({
    settings: createDefaultAppSettings(),
    resolvedTheme: 'amoled',
    isLoaded: false,
  });
});

describe('app settings store', () => {
  it('does not overwrite a local change with a late hydrate result', async () => {
    const { promise, resolve: resolveStored } = Promise.withResolvers<
      ReturnType<typeof createDefaultAppSettings>
    >();
    adapterMock.get.mockReturnValue(promise);

    const hydration = useAppSettingsStore.getState().hydrate();
    expect(
      useAppSettingsStore.getState().updateSettings({ theme: 'light' })
    ).toBe(true);

    resolveStored({
      ...createDefaultAppSettings(),
      theme: 'dark',
      commitId: 'stored-commit',
    });
    await hydration;

    expect(useAppSettingsStore.getState().settings.theme).toBe('light');
    expect(useAppSettingsStore.getState().isLoaded).toBe(true);
  });

  it('applies external settings commits and ignores self commits', async () => {
    let watcher:
      | ((value: ReturnType<typeof createDefaultAppSettings>) => void)
      | undefined;
    adapterMock.subscribe.mockImplementation(
      (
        listener: (
          value: ReturnType<typeof createDefaultAppSettings>
        ) => void
      ) => {
        watcher = listener;
        return () => {};
      }
    );

    await useAppSettingsStore.getState().hydrate();

    const external = {
      ...createDefaultAppSettings(),
      theme: 'dark' as const,
      commitId: 'external',
    };
    watcher?.(external);
    expect(useAppSettingsStore.getState().settings.theme).toBe('dark');

    const own = useAppSettingsStore.getState().settings;
    useAppSettingsStore.setState({ settings: { ...own, theme: 'light' } });
    watcher?.(own);
    expect(useAppSettingsStore.getState().settings.theme).toBe('light');
  });

  it('resets settings and persists defaults', async () => {
    useAppSettingsStore.getState().updateSettings({ denseMode: true });
    expect(useAppSettingsStore.getState().settings.denseMode).toBe(true);

    const reset = await useAppSettingsStore.getState().resetSettings();

    expect(reset).toBe(true);
    expect(useAppSettingsStore.getState().settings.denseMode).toBe(false);
    expect(adapterMock.set).toHaveBeenCalled();
  });
});
