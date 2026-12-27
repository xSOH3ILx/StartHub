import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookmarksStoreSchema, type BookmarksStoreData } from './schema';

const repositoryMock = vi.hoisted(() => ({
  key: 'local:core.bookmarks.v1',
  get: vi.fn(),
  set: vi.fn(),
  subscribe: vi.fn(),
}));

vi.mock('./repository', () => ({
  bookmarksRepository: repositoryMock,
}));

vi.mock('../../shared/ui/Toast', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

import { createDefaultBookmarksData } from './defaults';
import { createBookmarksStore } from './store';

let store: ReturnType<typeof createBookmarksStore>;
let persisted: BookmarksStoreData;
let watchers: Set<(fresh: BookmarksStoreData) => void>;

function draftItem(title = 'Example') {
  return {
    title,
    url: 'https://example.com',
    icon: { type: 'auto' as const },
    tags: ['tools'],
    openInNewTab: false,
  };
}

function notify(fresh = persisted) {
  for (const listener of watchers) listener(structuredClone(fresh));
}

beforeEach(async () => {
  let lockQueue: Promise<unknown> = Promise.resolve();
  vi.stubGlobal('navigator', {
    locks: {
      request<T>(key: string, operation: () => Promise<T>): Promise<T> {
        expect(key).toBe(repositoryMock.key);
        const result = lockQueue.then(operation);
        lockQueue = result.catch(() => {});
        return result;
      },
    },
  });
  persisted = createDefaultBookmarksData();
  watchers = new Set();
  repositoryMock.get.mockReset().mockImplementation(async () => structuredClone(persisted));
  repositoryMock.set.mockReset().mockImplementation(async (data: BookmarksStoreData) => {
    persisted = BookmarksStoreSchema.parse(data);
    notify();
    return structuredClone(persisted);
  });
  repositoryMock.subscribe.mockReset().mockImplementation((listener) => {
    watchers.add(listener);
    return () => watchers.delete(listener);
  });
  store = createBookmarksStore();
  await store.getState().hydrate();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('bookmarks store', () => {
  it('adds a workspace and publishes it after saving a fresh commit', async () => {
    const before = store.getState().data;
    const workspaceId = await store.getState().addWorkspace({
      name: 'New tab',
      icon: 'Globe',
    });

    expect(workspaceId).not.toBeNull();
    expect(store.getState().data.activeWorkspaceId).toBe(workspaceId);
    expect(persisted.commitId).not.toBe(before.commitId);
    expect(persisted.workspaces).toHaveLength(before.workspaces.length + 1);
  });

  it('protects new children from stale deletion confirmations', async () => {
    const state = store.getState();
    const ws = persisted.workspaces[0]!;
    const group = ws.groups[0]!;
    await state.addItem(ws.id, group.id, draftItem());
    expect(await state.deleteGroup(ws.id, group)).toBe(false);
    expect(await state.deleteWorkspace(ws)).toBe(false);
    expect(repositoryMock.set).toHaveBeenCalledTimes(1);
    expect(await state.deleteGroup(ws.id, persisted.workspaces[0]!.groups[0]!)).toBe(true);
  });

  it('rejects a stale item edit or delete after a peer changes the URL', async () => {
    const state = store.getState();
    const ws = persisted.workspaces[0]!;
    const group = ws.groups[0]!;
    const item = group.items[0]!;
    expect(await state.updateItem(ws.id, group.id, group.id, item, draftItem())).toBe(true);
    expect(await state.updateItem(ws.id, group.id, group.id, item, draftItem('Other'))).toBe(false);
    expect(await state.deleteItem(ws.id, group.id, item)).toBe(false);
    expect(repositoryMock.set).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid workspace and keeps state unchanged', async () => {
    const before = store.getState().data;
    await expect(
      store.getState().addWorkspace({ name: '   ', icon: 'Globe' })
    ).resolves.toBeNull();
    expect(store.getState().data).toBe(before);
  });

  it('preserves independent edits from two tabs starting from the same commit', async () => {
    const peer = createBookmarksStore();
    const unsubscribe = await peer.getState().hydrate();
    const workspace = persisted.workspaces[0]!;
    const [first, second] = workspace.groups;

    const firstEdit = store.getState().toggleGroupCollapse(workspace.id, first!.id);
    const secondEdit = peer.getState().toggleGroupCollapse(workspace.id, second!.id);
    await expect(Promise.all([firstEdit, secondEdit])).resolves.toEqual([true, true]);

    await vi.waitFor(() => {
      expect(store.getState().data.commitId).toBe(persisted.commitId);
      expect(peer.getState().data.commitId).toBe(persisted.commitId);
    });
    expect(persisted.workspaces[0]?.groups.slice(0, 2).map((group) => group.collapsed))
      .toEqual([true, true]);
    unsubscribe();
  });

  it('restores a deleted item at its original index', async () => {
    const state = store.getState();
    const workspace = state.data.workspaces[0]!;
    const group = workspace.groups[0]!;
    await state.addItem(workspace.id, group.id, draftItem('A'));
    await state.addItem(workspace.id, group.id, draftItem('B'));

    const currentItems = store.getState().data.workspaces[0]!.groups[0]!.items;
    const item = currentItems.at(-2)!;
    const index = currentItems.length - 2;
    await expect(state.deleteItem(workspace.id, group.id, item)).resolves.toBe(true);
    await expect(state.restoreItem(workspace.id, group.id, item, index)).resolves.toBe(true);
    expect(store.getState().data.workspaces[0]?.groups[0]?.items[index]?.id).toBe(item.id);
  });

  it('refreshes from storage without publishing a delayed change event', async () => {
    const older = structuredClone(persisted);
    persisted = { ...persisted, activeWorkspaceId: 'ws-daily', commitId: 'external-commit' };
    notify({ ...older, commitId: 'outdated-event' });
    await vi.waitFor(() => {
      expect(store.getState().data.commitId).toBe('external-commit');
      expect(store.getState().data.activeWorkspaceId).toBe('ws-daily');
    });
    expect(repositoryMock.set).not.toHaveBeenCalled();
  });

  it('keeps state unchanged when saving fails and accepts a retry', async () => {
    repositoryMock.set.mockRejectedValueOnce(new Error('quota exceeded'));
    const before = store.getState().data;
    const draft = { name: 'Retry', icon: 'Globe' };

    await expect(store.getState().addWorkspace(draft)).resolves.toBeNull();
    expect(store.getState().data).toBe(before);

    await expect(store.getState().addWorkspace(draft)).resolves.toEqual(expect.any(String));
    expect(persisted.workspaces.map((workspace) => workspace.name)).toContain('Retry');
  });

  it('leaves stored data intact when the transaction cannot read it', async () => {
    repositoryMock.get.mockRejectedValueOnce(new Error('read failed'));
    const before = store.getState().data;
    await expect(store.getState().setActiveWorkspace('ws-daily')).resolves.toBe(false);
    expect(repositoryMock.get).toHaveBeenLastCalledWith({ strict: true });
    expect(repositoryMock.set).not.toHaveBeenCalled();
    expect(store.getState().data).toBe(before);
  });

  it('rejects duplicate workspace ids on import', async () => {
    const workspace = store.getState().data.workspaces[0]!;
    await expect(store.getState().importWorkspace(workspace)).resolves.toBe(false);
  });
});
