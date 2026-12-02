import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BookmarkItem } from './schema';

const repositoryMock = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  subscribe: vi.fn(),
  reset: vi.fn(),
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
import { useBookmarksStore } from './store';

function firstGroup() {
  const workspace = useBookmarksStore.getState().data.workspaces[0]!;
  return { workspace, group: workspace.groups[0]! };
}

function draftItem(title = 'Example') {
  return {
    title,
    url: 'https://example.com',
    icon: { type: 'auto' as const },
    tags: ['tools'],
    openInNewTab: false,
  };
}

beforeEach(async () => {
  await useBookmarksStore.getState().flushPersistence();
  vi.useFakeTimers();
  repositoryMock.get.mockReset().mockResolvedValue(createDefaultBookmarksData());
  repositoryMock.set.mockReset().mockResolvedValue(undefined);
  repositoryMock.subscribe.mockReset().mockReturnValue(() => {});
  repositoryMock.reset.mockReset().mockResolvedValue(undefined);
  useBookmarksStore.setState({
    data: createDefaultBookmarksData(),
    isLoaded: true,
    searchQuery: '',
  });
});

afterEach(async () => {
  await useBookmarksStore.getState().flushPersistence();
  vi.useRealTimers();
});

describe('bookmarks store', () => {
  it('adds a workspace and persists a fresh commit id', async () => {
    const before = useBookmarksStore.getState().data;
    const workspaceId = useBookmarksStore.getState().addWorkspace({
      name: 'New tab',
      icon: 'Globe',
    });

    expect(workspaceId).not.toBeNull();
    expect(useBookmarksStore.getState().data.activeWorkspaceId).toBe(
      workspaceId
    );

    await useBookmarksStore.getState().flushPersistence();

    const persisted = repositoryMock.set.mock.calls.at(-1)?.[0];
    expect(persisted.commitId).not.toBe(before.commitId);
    expect(persisted.workspaces).toHaveLength(before.workspaces.length + 1);
  });

  it('rejects an invalid workspace and keeps state unchanged', () => {
    const before = useBookmarksStore.getState().data;
    const workspaceId = useBookmarksStore.getState().addWorkspace({
      name: '   ',
      icon: 'Globe',
    });

    expect(workspaceId).toBeNull();
    expect(useBookmarksStore.getState().data).toBe(before);
  });

  it('debounces writes until the timer elapses', async () => {
    const { workspace, group } = firstGroup();
    useBookmarksStore.getState().addItem(workspace.id, group.id, draftItem());

    expect(repositoryMock.set).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(repositoryMock.set).toHaveBeenCalledTimes(1);
  });

  it('restores a deleted item at its original index', () => {
    const { workspace, group } = firstGroup();
    const state = useBookmarksStore.getState();

    state.addItem(workspace.id, group.id, draftItem('A'));
    state.addItem(workspace.id, group.id, draftItem('B'));

    const currentGroup = useBookmarksStore
      .getState()
      .data.workspaces.find((item) => item.id === workspace.id)!
      .groups.find((item) => item.id === group.id)!;
    const item = currentGroup.items.at(-1)! as BookmarkItem;
    const index = currentGroup.items.length - 1;

    expect(
      useBookmarksStore
        .getState()
        .deleteItem(workspace.id, group.id, item.id)
    ).toBe(true);
    expect(
      useBookmarksStore
        .getState()
        .restoreItem(workspace.id, group.id, item, index)
    ).toBe(true);

    const restoredGroup = useBookmarksStore
      .getState()
      .data.workspaces.find((entry) => entry.id === workspace.id)!
      .groups.find((entry) => entry.id === group.id)!;

    expect(restoredGroup.items[index]?.id).toBe(item.id);
  });

  it('applies external commits and ignores its own writes in the watcher', async () => {
    let watcher: ((value: ReturnType<typeof createDefaultBookmarksData>) => void) | undefined;
    repositoryMock.subscribe.mockImplementation(
      (
        listener: (
          value: ReturnType<typeof createDefaultBookmarksData>
        ) => void
      ) => {
        watcher = listener;
        return () => {};
      }
    );

    await useBookmarksStore.getState().hydrate();

    const { workspace, group } = firstGroup();
    useBookmarksStore.getState().addItem(workspace.id, group.id, draftItem());
    const ownCommit = useBookmarksStore.getState().data;

    useBookmarksStore.setState({
      data: { ...ownCommit, activeWorkspaceId: 'ws-daily' },
    });
    watcher?.(ownCommit);
    expect(useBookmarksStore.getState().data.activeWorkspaceId).toBe(
      'ws-daily'
    );

    const external = {
      ...createDefaultBookmarksData(),
      commitId: 'external-commit',
    };
    watcher?.(external);
    expect(useBookmarksStore.getState().data.commitId).toBe('external-commit');
  });

  it('rolls back when persistence fails', async () => {
    repositoryMock.set.mockRejectedValueOnce(new Error('quota exceeded'));
    const before = useBookmarksStore.getState().data;

    expect(
      useBookmarksStore.getState().addWorkspace({
        name: 'Will fail',
        icon: 'Globe',
      })
    ).not.toBeNull();

    const persisted = await useBookmarksStore.getState().flushPersistence();

    expect(persisted).toBe(false);
    expect(useBookmarksStore.getState().data.commitId).toBe(before.commitId);
  });

  it('rejects duplicate workspace ids on import', () => {
    const workspace = useBookmarksStore.getState().data.workspaces[0]!;
    expect(useBookmarksStore.getState().importWorkspace(workspace)).toBe(false);
  });
});
