import { describe, expect, it } from 'vitest';
import type { BookmarksBackupFile } from '../schema';
import { createDefaultBookmarksData } from '../defaults';
import { parseBookmarksBackup } from './backup.service';

function backupFile(): BookmarksBackupFile {
  return {
    app: 'starthub',
    module: 'core.bookmarks',
    exportedAt: new Date().toISOString(),
    payload: createDefaultBookmarksData(),
  };
}

describe('parseBookmarksBackup', () => {
  it('accepts a valid backup file', () => {
    const result = parseBookmarksBackup(JSON.stringify(backupFile()));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.workspaces.length).toBeGreaterThan(0);
    }
  });

  it('rejects malformed JSON', () => {
    const result = parseBookmarksBackup('{not json');
    expect(result.ok).toBe(false);
  });

  it('rejects a wrong app marker', () => {
    const file = { ...backupFile(), app: 'other-app' };
    const result = parseBookmarksBackup(JSON.stringify(file));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('app');
  });

  it('rejects duplicate ids across workspaces', () => {
    const file = backupFile();
    file.payload.workspaces.push({
      ...file.payload.workspaces[0]!,
      groups: [],
    });

    const result = parseBookmarksBackup(JSON.stringify(file));
    expect(result.ok).toBe(false);
  });
});
