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

declare module '../../core/contracts/events' {
  interface AppEventMap {
    'updater:check-requested': undefined;
    'updater:sync-requested': undefined;
    'updater:status-changed': UpdateCheckStatusPayload;
  }
}
