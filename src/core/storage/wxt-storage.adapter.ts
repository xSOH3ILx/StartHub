import { storage } from 'wxt/utils/storage';
import type { z } from 'zod';
import type { StorageAdapter } from '../contracts/storage';

type MigrationMap = Record<number, (oldValue: unknown) => unknown>;

interface CreateStorageOptions<T> {
  /** کلید با پیشوند local: برای استفاده از فضای نامحدود لوکال */
  key: `local:${string}`;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  fallback: T;
  version: number;
  migrations?: MigrationMap;
}

export function createWxtStorageAdapter<T>(
  options: CreateStorageOptions<T>
): StorageAdapter<T> {
  const item = storage.defineItem<T>(options.key, {
    fallback: options.fallback,
    version: options.version,
    ...(options.migrations
      ? {
          migrations: options.migrations as Record<number, (oldValue: any) => any>,
        }
      : {}),
  });

  return {
    key: options.key,

    async get(): Promise<T> {
      try {
        const raw = await item.getValue();
        const parsed = options.schema.safeParse(raw);
        if (!parsed.success) {
          console.error(`[Storage:${options.key}] Validation failed:`, parsed.error);
          return options.fallback;
        }
        return parsed.data;
      } catch (error) {
        console.error(`[Storage:${options.key}] Read failed:`, error);
        return options.fallback;
      }
    },

    async set(value: T): Promise<void> {
      const validated = options.schema.parse(value);
      await item.setValue(validated);
    },

    subscribe(listener: (newValue: T) => void): () => void {
      return item.watch((newVal) => {
        if (newVal == null) return;
        const parsed = options.schema.safeParse(newVal);
        if (parsed.success) {
          listener(parsed.data);
        }
      });
    },

    async reset(): Promise<void> {
      await item.setValue(options.fallback);
    },
  };
}
