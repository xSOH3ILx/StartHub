export interface UpdateCheckStatusPayload {
  status: 'idle' | 'checking' | 'available' | 'up-to-date' | 'error';
  currentVersion: string;
  latestVersion?: string;
  releaseUrl?: string;
  downloadUrl?: string;
  assetName?: string;
  publishedAt?: string;
  releaseNotes?: string;
  lastCheckedAt?: string;
  errorMessage?: string;
}

export interface AppEventMap {
  'search:query-changed': { query: string };
  'search:focus-requested': undefined;
  'workspace:changed': { workspaceId: string };
  'backup:export-requested': undefined;
  'settings:open-requested': undefined;
  'updater:check-requested': undefined;
  'updater:sync-requested': undefined;
  'updater:status-changed': UpdateCheckStatusPayload;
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
