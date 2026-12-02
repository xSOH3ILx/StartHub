import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardModule } from '../contracts/module';
import { z } from 'zod';

const repositoryMock = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  subscribe: vi.fn(),
  reset: vi.fn(),
}));

vi.mock('./repository', () => ({
  modulePreferencesRepository: repositoryMock,
}));

import { createDefaultModulePreferences } from './schema';
import { useModulePreferencesStore } from './store';

const configSchema = z.object({
  enabledByDefault: z.boolean().default(true),
  hours: z.number().int().min(1).max(168).default(12),
});

type TestConfig = z.infer<typeof configSchema>;

const moduleStub = {
  id: 'test.module',
  name: 'Test',
  version: '1.0.0',
  slot: 'main',
  defaultEnabled: true,
  defaultOrder: 10,
  configSchema,
  defaultConfig: { enabledByDefault: true, hours: 12 } satisfies TestConfig,
  Component: () => null,
} as unknown as DashboardModule<TestConfig>;

beforeEach(async () => {
  await useModulePreferencesStore.getState().flushPersistence();
  repositoryMock.get.mockReset().mockResolvedValue(createDefaultModulePreferences());
  repositoryMock.set.mockReset().mockResolvedValue(undefined);
  repositoryMock.subscribe.mockReset().mockReturnValue(() => {});
  useModulePreferencesStore.setState({
    preferences: createDefaultModulePreferences(),
    isLoaded: true,
  });
});

describe('module preferences store', () => {
  it('overrides enabled and order', () => {
    expect(useModulePreferencesStore.getState().isEnabled(moduleStub)).toBe(
      true
    );
    expect(
      useModulePreferencesStore.getState().setEnabled('test.module', false)
    ).toBe(true);
    expect(useModulePreferencesStore.getState().isEnabled(moduleStub)).toBe(
      false
    );

    expect(
      useModulePreferencesStore
        .getState()
        .reorderModules(['test.module'])
    ).toBe(true);
    expect(useModulePreferencesStore.getState().getOrder(moduleStub)).toBe(0);
  });

  it('validates config patches against the module schema', () => {
    expect(
      useModulePreferencesStore
        .getState()
        .updateConfig(moduleStub, { hours: 0 })
    ).toBe(false);

    expect(
      useModulePreferencesStore
        .getState()
        .updateConfig(moduleStub, { hours: 24 })
    ).toBe(true);

    expect(useModulePreferencesStore.getState().getConfig(moduleStub)).toEqual({
      enabledByDefault: true,
      hours: 24,
    });
  });

  it('falls back to defaults for missing preferences', () => {
    expect(useModulePreferencesStore.getState().getConfig(moduleStub)).toEqual({
      enabledByDefault: true,
      hours: 12,
    });
  });
});
