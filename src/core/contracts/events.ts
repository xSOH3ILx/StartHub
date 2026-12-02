/**
 * رویدادهای پوسته (shell) در هسته تعریف می‌شوند.
 * هر ماژول می‌تواند با module augmentation در فایل events خودش
 * کلیدهای اختصاصی‌اش را به AppEventMap اضافه کند؛ بدون تغییر هسته.
 */
export interface AppEventMap {
  'search:query-changed': { query: string };
  'search:focus-requested': undefined;
  'workspace:changed': { workspaceId: string };
  'settings:open-requested': undefined;
  'module:error': { moduleId: string; message: string };
}

export type AppEventKey = keyof AppEventMap;

export type EventHandler<K extends AppEventKey> = (
  payload: AppEventMap[K]
) => void;

export interface EventBus {
  emit<K extends AppEventKey>(event: K, payload: AppEventMap[K]): void;
  on<K extends AppEventKey>(event: K, handler: EventHandler<K>): () => void;
}
