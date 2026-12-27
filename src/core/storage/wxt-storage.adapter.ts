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

function getCorruptBackupKey(key: string): `local:${string}` {
  const name = key.startsWith('local:') ? key.slice('local:'.length) : key;
  return `local:${name}.corrupt`;
}

async function preserveCorruptValue(key: string, raw: unknown): Promise<void> {
  try {
    await storage.setItem(getCorruptBackupKey(key), raw);
    console.error(
      `[Storage:${key}] Invalid payload preserved at ${getCorruptBackupKey(key)}.`
    );
  } catch (error) {
    console.error(`[Storage:${key}] Failed to preserve invalid payload:`, error);
  }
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

    async get({ strict = false } = {}): Promise<T> {
      try {
        const raw = await item.getValue();
        const parsed = options.schema.safeParse(raw);
        if (!parsed.success) {
          console.error(`[Storage:${options.key}] Validation failed:`, parsed.error);
          await preserveCorruptValue(options.key, raw);
          if (strict) throw parsed.error;
          return options.fallback;
        }
        return parsed.data;
      } catch (error) {
        if (strict) throw error;
        console.error(`[Storage:${options.key}] Read failed:`, error);
        return options.fallback;
      }
    },

    async set(value: T): Promise<T> {
      const validated = options.schema.parse(value);
      await item.setValue(validated);
      return validated;
    },

    subscribe(listener: (newValue: T) => void): () => void {
      return item.watch((newVal) => {
        if (newVal == null) return;
        const parsed = options.schema.safeParse(newVal);
        if (parsed.success) {
          listener(parsed.data);
        } else {
          console.error(
            `[Storage:${options.key}] Invalid watched value:`,
            parsed.error
          );
          void preserveCorruptValue(options.key, newVal);
        }
      });
    },

    async reset(): Promise<void> {
      await item.setValue(options.fallback);
    },
  };
}
