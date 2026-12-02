import { create } from 'zustand';
import { arrayMove } from '@dnd-kit/sortable';
import { appEventBus } from '../../core/event-bus/event-bus';
import { toast } from '../../shared/ui/Toast';
import { createId } from '../../shared/utils/id';
import { createDefaultBookmarksData } from './defaults';
import { bookmarksRepository } from './repository';
import {
  BookmarksStoreSchema,
  type BookmarkGroup,
  type BookmarkItem,
  type BookmarksStoreData,
  type SiteIcon,
  type Workspace,
  type WorkspaceDensity,
  type WorkspaceDomainVisibility,
} from './schema';

export interface SiteDraftInput {
  title: string;
  url: string;
  description?: string;
  icon: SiteIcon;
  tags: string[];
  shortcut?: string;
  openInNewTab: boolean;
}

export interface GroupDraftInput {
  title: string;
  accentColor?: string;
  columns: number;
}

export interface WorkspaceDraftInput {
  name: string;
  description?: string;
  icon: string;
  accentColor?: string;
  columns?: number;
  density?: WorkspaceDensity;
  domainSubtitle?: WorkspaceDomainVisibility;
}

interface BookmarksState {
  data: BookmarksStoreData;
  isLoaded: boolean;
  searchQuery: string;

  hydrate: () => Promise<() => void>;
  flushPersistence: () => Promise<boolean>;
  setSearchQuery: (query: string) => void;

  // Workspace Actions
  setActiveWorkspace: (workspaceId: string) => boolean;
  addWorkspace: (input: WorkspaceDraftInput) => string | null;
  updateWorkspace: (workspaceId: string, input: WorkspaceDraftInput) => boolean;
  deleteWorkspace: (workspaceId: string) => boolean;
  reorderWorkspaces: (activeWorkspaceId: string, overWorkspaceId: string) => boolean;
  moveWorkspaceToIndex: (workspaceId: string, targetIndex: number) => boolean;

  // Group Actions
  addGroup: (workspaceId: string, input: GroupDraftInput) => string | null;
  updateGroup: (
    workspaceId: string,
    groupId: string,
    input: GroupDraftInput,
    targetWorkspaceId?: string
  ) => boolean;
  deleteGroup: (workspaceId: string, groupId: string) => boolean;
  toggleGroupCollapse: (workspaceId: string, groupId: string) => boolean;
  reorderGroups: (
    workspaceId: string,
    activeGroupId: string,
    overGroupId: string
  ) => boolean;
  moveGroupToWorkspace: (
    sourceWorkspaceId: string,
    targetWorkspaceId: string,
    groupId: string
  ) => boolean;

  // Site Item Actions
  addItem: (
    workspaceId: string,
    groupId: string,
    input: SiteDraftInput
  ) => string | null;
  updateItem: (
    workspaceId: string,
    sourceGroupId: string,
    targetGroupId: string,
    itemId: string,
    input: SiteDraftInput
  ) => boolean;
  deleteItem: (workspaceId: string, groupId: string, itemId: string) => boolean;
  moveItem: (
    workspaceId: string,
    sourceGroupId: string,
    targetGroupId: string,
    activeItemId: string,
    overItemId?: string
  ) => boolean;
  restoreItem: (
    workspaceId: string,
    groupId: string,
    item: BookmarkItem,
    index: number
  ) => boolean;

  // Backup & Import Actions
  importBackupData: (
    incoming: BookmarksStoreData,
    mode: 'replace' | 'merge'
  ) => boolean;
  importWorkspace: (workspace: Workspace) => boolean;
  resetToDefaults: () => Promise<boolean>;
}

/** تأخیر ذخیره‌سازی برای جلوگیری از نوشتن کل درخت در هر تغییر کوچک */
const PERSIST_DEBOUNCE_MS = 200;

function sanitizeStoreData(raw: BookmarksStoreData): BookmarksStoreData {
  const first = raw.workspaces[0];

  // داده خالی را به اعتبارسنجی Zod می‌سپاریم تا به‌جای crash رد شود
  if (!first) return raw;

  if (raw.workspaces.some((workspace) => workspace.id === raw.activeWorkspaceId)) {
    return raw;
  }

  return { ...raw, activeWorkspaceId: first.id };
}

function touch(
  data: BookmarksStoreData,
  commitId: string
): BookmarksStoreData {
  return {
    ...data,
    commitId,
    updatedAt: new Date().toISOString(),
  };
}

function mapWorkspace(
  data: BookmarksStoreData,
  workspaceId: string,
  update: (workspace: Workspace) => Workspace
): BookmarksStoreData | null {
  let found = false;
  const workspaces = data.workspaces.map((workspace) => {
    if (workspace.id !== workspaceId) return workspace;
    found = true;
    return update(workspace);
  });

  return found ? { ...data, workspaces } : null;
}

function siteFields(input: SiteDraftInput) {
  return {
    title: input.title.trim().slice(0, 80),
    url: input.url.trim(),
    description: input.description?.trim().slice(0, 160) || undefined,
    icon: input.icon,
    tags: input.tags
      .map((tag) => tag.trim().slice(0, 30))
      .filter(Boolean)
      .slice(0, 20),
    shortcut: input.shortcut?.trim().slice(0, 10) || undefined,
    openInNewTab: input.openInNewTab,
  };
}

export const useBookmarksStore = create<BookmarksState>((set, get) => {
  const selfCommits = new Set<string>();
  let localMutations = 0;
  let persistTimer: ReturnType<typeof setTimeout> | null = null;
  let pending: {
    data: BookmarksStoreData;
    baseline: BookmarksStoreData;
  } | null = null;
  let writeChain: Promise<boolean> = Promise.resolve(true);

  const rememberSelfCommit = (commitId: string) => {
    selfCommits.add(commitId);
    if (selfCommits.size > 100) {
      const oldest = selfCommits.values().next().value;
      if (oldest) selfCommits.delete(oldest);
    }
  };

  const flushPersistence = (): Promise<boolean> => {
    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = null;
    }

    const job = pending;
    pending = null;
    if (!job) return writeChain;

    writeChain = writeChain
      .catch(() => false)
      .then(async () => {
        try {
          await bookmarksRepository.set(job.data);
          return true;
        } catch (error) {
          console.error('[BookmarksStore] Persist error:', error);
          if (get().data.commitId === job.data.commitId) {
            set({ data: job.baseline });
          }
          toast.error('ذخیره‌سازی در حافظه مرورگر ناموفق بود.');
          return false;
        }
      });

    return writeChain;
  };

  const schedulePersistence = (
    data: BookmarksStoreData,
    baseline: BookmarksStoreData
  ) => {
    if (!pending) {
      pending = { data, baseline };
    } else {
      pending.data = data;
    }

    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      void flushPersistence();
    }, PERSIST_DEBOUNCE_MS);
  };

  const commit = (nextRaw: BookmarksStoreData): boolean => {
    const previous = get().data;

    let candidate: BookmarksStoreData;
    try {
      candidate = touch(sanitizeStoreData(nextRaw), createId('commit'));
    } catch (error) {
      console.error('[BookmarksStore] Failed to prepare mutation:', error);
      toast.error('خطای اعتبارسنجی داده؛ تغییرات ذخیره نشد.');
      return false;
    }

    const parsed = BookmarksStoreSchema.safeParse(candidate);
    if (!parsed.success) {
      console.error(
        '[BookmarksStore] Validation rejected state mutation:',
        parsed.error
      );
      toast.error('خطای اعتبارسنجی داده؛ تغییرات ذخیره نشد.');
      return false;
    }

    const validated = parsed.data;
    localMutations += 1;
    rememberSelfCommit(validated.commitId);
    set({ data: validated });
    schedulePersistence(validated, previous);
    return true;
  };

  return {
    data: createDefaultBookmarksData(),
    isLoaded: false,
    searchQuery: '',

    hydrate: async () => {
      const stored = sanitizeStoreData(await bookmarksRepository.get());
      const mutationsBeforeRead = localMutations;

      // اگر کاربر پیش از پایان hydrate تغییر داده باشد، داده محلی جدیدتر است
      if (mutationsBeforeRead === 0) {
        set({ data: stored, isLoaded: true });
      } else {
        set({ isLoaded: true });
      }

      // همگام‌سازی لحظه‌ای بین تب‌های باز؛ نوشته‌های خودمان نادیده گرفته می‌شوند
      const unsubscribe = bookmarksRepository.subscribe((fresh) => {
        if (selfCommits.has(fresh.commitId)) return;
        set({ data: sanitizeStoreData(fresh), isLoaded: true });
      });

      return unsubscribe;
    },

    flushPersistence,

    setSearchQuery: (query) => {
      set({ searchQuery: query });
      appEventBus.emit('search:query-changed', { query });
    },

    // --- Workspaces ---
    setActiveWorkspace: (workspaceId) => {
      const current = get().data;
      if (!current.workspaces.some((workspace) => workspace.id === workspaceId)) {
        return false;
      }
      if (current.activeWorkspaceId === workspaceId) return true;

      const ok = commit({ ...current, activeWorkspaceId: workspaceId });
      if (ok) {
        appEventBus.emit('workspace:changed', { workspaceId });
      }
      return ok;
    },

    addWorkspace: (input) => {
      const id = createId('ws');
      const current = get().data;
      const newWorkspace: Workspace = {
        id,
        name: input.name.trim().slice(0, 40),
        description: input.description?.trim().slice(0, 120) || undefined,
        icon: input.icon || 'LayoutGrid',
        accentColor: input.accentColor || undefined,
        columns: Math.min(3, Math.max(1, input.columns ?? 2)),
        density: input.density ?? 'inherit',
        domainSubtitle: input.domainSubtitle ?? 'inherit',
        groups: [
          {
            id: createId('grp'),
            title: 'سایت‌های پرکاربرد',
            accentColor: '#3b82f6',
            columns: 2,
            collapsed: false,
            items: [],
          },
        ],
      };

      const ok = commit({
        ...current,
        activeWorkspaceId: id,
        workspaces: [...current.workspaces, newWorkspace],
      });
      return ok ? id : null;
    },

    updateWorkspace: (workspaceId, input) => {
      const current = get().data;
      const next = mapWorkspace(current, workspaceId, (workspace) => ({
        ...workspace,
        name: input.name.trim().slice(0, 40),
        description: input.description?.trim().slice(0, 120) || undefined,
        icon: input.icon || workspace.icon,
        accentColor: input.accentColor || undefined,
        columns: Math.min(3, Math.max(1, input.columns ?? workspace.columns)),
        density: input.density ?? workspace.density,
        domainSubtitle: input.domainSubtitle ?? workspace.domainSubtitle,
      }));

      return next ? commit(next) : false;
    },

    deleteWorkspace: (workspaceId) => {
      const current = get().data;
      if (current.workspaces.length <= 1) return false;
      if (!current.workspaces.some((workspace) => workspace.id === workspaceId)) {
        return false;
      }

      const remaining = current.workspaces.filter(
        (workspace) => workspace.id !== workspaceId
      );
      const nextActive =
        current.activeWorkspaceId === workspaceId
          ? (remaining[0]?.id ?? current.activeWorkspaceId)
          : current.activeWorkspaceId;

      return commit({
        ...current,
        activeWorkspaceId: nextActive,
        workspaces: remaining,
      });
    },

    reorderWorkspaces: (activeWorkspaceId, overWorkspaceId) => {
      if (activeWorkspaceId === overWorkspaceId) return true;
      const current = get().data;
      const oldIndex = current.workspaces.findIndex(
        (workspace) => workspace.id === activeWorkspaceId
      );
      const newIndex = current.workspaces.findIndex(
        (workspace) => workspace.id === overWorkspaceId
      );
      if (oldIndex === -1 || newIndex === -1) return false;

      return commit({
        ...current,
        workspaces: arrayMove(current.workspaces, oldIndex, newIndex),
      });
    },

    moveWorkspaceToIndex: (workspaceId, targetIndex) => {
      const current = get().data;
      const oldIndex = current.workspaces.findIndex(
        (workspace) => workspace.id === workspaceId
      );
      if (oldIndex === -1) return false;

      const clampedTarget = Math.max(
        0,
        Math.min(current.workspaces.length - 1, targetIndex)
      );
      if (oldIndex === clampedTarget) return true;

      return commit({
        ...current,
        workspaces: arrayMove(current.workspaces, oldIndex, clampedTarget),
      });
    },

    // --- Groups ---
    addGroup: (workspaceId, input) => {
      const id = createId('grp');
      const current = get().data;
      const newGroup: BookmarkGroup = {
        id,
        title: input.title.trim().slice(0, 60),
        accentColor: input.accentColor ?? '#3b82f6',
        columns: Math.min(4, Math.max(1, input.columns)),
        collapsed: false,
        items: [],
      };

      const next = mapWorkspace(current, workspaceId, (workspace) => ({
        ...workspace,
        groups: [...workspace.groups, newGroup],
      }));

      return next && commit(next) ? id : null;
    },

    updateGroup: (sourceWorkspaceId, groupId, input, targetWorkspaceId) => {
      const current = get().data;
      const destWorkspaceId =
        targetWorkspaceId &&
        current.workspaces.some((workspace) => workspace.id === targetWorkspaceId)
          ? targetWorkspaceId
          : sourceWorkspaceId;

      const sourceWorkspace = current.workspaces.find(
        (workspace) => workspace.id === sourceWorkspaceId
      );
      const existingGroup = sourceWorkspace?.groups.find(
        (group) => group.id === groupId
      );
      if (!existingGroup) return false;

      const updatedGroup: BookmarkGroup = {
        ...existingGroup,
        title: input.title.trim().slice(0, 60),
        accentColor: input.accentColor,
        columns: Math.min(4, Math.max(1, input.columns)),
      };

      if (destWorkspaceId === sourceWorkspaceId) {
        return commit({
          ...current,
          workspaces: current.workspaces.map((workspace) =>
            workspace.id === sourceWorkspaceId
              ? {
                  ...workspace,
                  groups: workspace.groups.map((group) =>
                    group.id === groupId ? updatedGroup : group
                  ),
                }
              : workspace
          ),
        });
      }

      return commit({
        ...current,
        workspaces: current.workspaces.map((workspace) => {
          if (workspace.id === sourceWorkspaceId) {
            return {
              ...workspace,
              groups: workspace.groups.filter((group) => group.id !== groupId),
            };
          }
          if (workspace.id === destWorkspaceId) {
            return {
              ...workspace,
              groups: [...workspace.groups, updatedGroup],
            };
          }
          return workspace;
        }),
      });
    },

    deleteGroup: (workspaceId, groupId) => {
      const current = get().data;
      const workspace = current.workspaces.find(
        (item) => item.id === workspaceId
      );
      if (!workspace?.groups.some((group) => group.id === groupId)) return false;

      return commit({
        ...current,
        workspaces: current.workspaces.map((item) =>
          item.id === workspaceId
            ? {
                ...item,
                groups: item.groups.filter((group) => group.id !== groupId),
              }
            : item
        ),
      });
    },

    toggleGroupCollapse: (workspaceId, groupId) => {
      const current = get().data;
      const workspace = current.workspaces.find(
        (item) => item.id === workspaceId
      );
      if (!workspace?.groups.some((group) => group.id === groupId)) return false;

      return commit({
        ...current,
        workspaces: current.workspaces.map((item) =>
          item.id === workspaceId
            ? {
                ...item,
                groups: item.groups.map((group) =>
                  group.id === groupId
                    ? { ...group, collapsed: !group.collapsed }
                    : group
                ),
              }
            : item
        ),
      });
    },

    reorderGroups: (workspaceId, activeGroupId, overGroupId) => {
      if (activeGroupId === overGroupId) return true;
      const current = get().data;

      const next = mapWorkspace(current, workspaceId, (workspace) => {
        const oldIndex = workspace.groups.findIndex(
          (group) => group.id === activeGroupId
        );
        const newIndex = workspace.groups.findIndex(
          (group) => group.id === overGroupId
        );
        if (oldIndex === -1 || newIndex === -1) return workspace;
        return {
          ...workspace,
          groups: arrayMove(workspace.groups, oldIndex, newIndex),
        };
      });

      if (!next) return false;
      const before = current.workspaces.find(
        (workspace) => workspace.id === workspaceId
      );
      const after = next.workspaces.find(
        (workspace) => workspace.id === workspaceId
      );
      if (before === after) return false;

      return commit(next);
    },

    moveGroupToWorkspace: (sourceWorkspaceId, targetWorkspaceId, groupId) => {
      if (sourceWorkspaceId === targetWorkspaceId) return false;
      const current = get().data;

      const sourceWorkspace = current.workspaces.find(
        (workspace) => workspace.id === sourceWorkspaceId
      );
      const targetExists = current.workspaces.some(
        (workspace) => workspace.id === targetWorkspaceId
      );
      const movingGroup = sourceWorkspace?.groups.find(
        (group) => group.id === groupId
      );
      if (!movingGroup || !targetExists) return false;

      return commit({
        ...current,
        workspaces: current.workspaces.map((workspace) => {
          if (workspace.id === sourceWorkspaceId) {
            return {
              ...workspace,
              groups: workspace.groups.filter((group) => group.id !== groupId),
            };
          }
          if (workspace.id === targetWorkspaceId) {
            return {
              ...workspace,
              groups: [...workspace.groups, movingGroup],
            };
          }
          return workspace;
        }),
      });
    },

    // --- Site Items ---
    addItem: (workspaceId, groupId, input) => {
      const current = get().data;
      const workspace = current.workspaces.find(
        (item) => item.id === workspaceId
      );
      if (!workspace?.groups.some((group) => group.id === groupId)) return null;

      const id = createId('site');
      const now = new Date().toISOString();
      const newItem: BookmarkItem = {
        id,
        ...siteFields(input),
        createdAt: now,
        updatedAt: now,
      };

      const next = mapWorkspace(current, workspaceId, (item) => ({
        ...item,
        groups: item.groups.map((group) =>
          group.id === groupId
            ? { ...group, collapsed: false, items: [...group.items, newItem] }
            : group
        ),
      }));

      return next && commit(next) ? id : null;
    },

    updateItem: (workspaceId, sourceGroupId, targetGroupId, itemId, input) => {
      const current = get().data;
      const workspace = current.workspaces.find(
        (item) => item.id === workspaceId
      );
      const sourceGroup = workspace?.groups.find(
        (group) => group.id === sourceGroupId
      );
      const existingItem = sourceGroup?.items.find((item) => item.id === itemId);
      if (!workspace || !existingItem) return false;
      if (!workspace.groups.some((group) => group.id === targetGroupId)) {
        return false;
      }

      const updatedItem: BookmarkItem = {
        ...existingItem,
        ...siteFields(input),
        updatedAt: new Date().toISOString(),
      };

      if (sourceGroupId === targetGroupId) {
        return commit({
          ...current,
          workspaces: current.workspaces.map((item) =>
            item.id === workspaceId
              ? {
                  ...item,
                  groups: item.groups.map((group) =>
                    group.id === sourceGroupId
                      ? {
                          ...group,
                          items: group.items.map((site) =>
                            site.id === itemId ? updatedItem : site
                          ),
                        }
                      : group
                  ),
                }
              : item
          ),
        });
      }

      return commit({
        ...current,
        workspaces: current.workspaces.map((item) =>
          item.id === workspaceId
            ? {
                ...item,
                groups: item.groups.map((group) => {
                  if (group.id === sourceGroupId) {
                    return {
                      ...group,
                      items: group.items.filter((site) => site.id !== itemId),
                    };
                  }
                  if (group.id === targetGroupId) {
                    return {
                      ...group,
                      collapsed: false,
                      items: [...group.items, updatedItem],
                    };
                  }
                  return group;
                }),
              }
            : item
        ),
      });
    },

    deleteItem: (workspaceId, groupId, itemId) => {
      const current = get().data;
      const workspace = current.workspaces.find(
        (item) => item.id === workspaceId
      );
      const group = workspace?.groups.find((entry) => entry.id === groupId);
      if (!group?.items.some((item) => item.id === itemId)) return false;

      return commit({
        ...current,
        workspaces: current.workspaces.map((item) =>
          item.id === workspaceId
            ? {
                ...item,
                groups: item.groups.map((entry) =>
                  entry.id === groupId
                    ? {
                        ...entry,
                        items: entry.items.filter((site) => site.id !== itemId),
                      }
                    : entry
                ),
              }
            : item
        ),
      });
    },

    moveItem: (
      workspaceId,
      sourceGroupId,
      targetGroupId,
      activeItemId,
      overItemId
    ) => {
      const current = get().data;
      const workspace = current.workspaces.find(
        (item) => item.id === workspaceId
      );
      if (!workspace) return false;
      const sourceGroup = workspace.groups.find(
        (group) => group.id === sourceGroupId
      );
      const targetGroup = workspace.groups.find(
        (group) => group.id === targetGroupId
      );
      const movingItem = sourceGroup?.items.find(
        (item) => item.id === activeItemId
      );
      if (!sourceGroup || !targetGroup || !movingItem) return false;

      if (sourceGroupId === targetGroupId) {
        if (activeItemId === overItemId) return true;
        const oldIndex = sourceGroup.items.findIndex(
          (item) => item.id === activeItemId
        );
        if (oldIndex === -1) return false;

        let items = sourceGroup.items;
        if (!overItemId) {
          if (oldIndex === items.length - 1) return true;
          items = arrayMove(items, oldIndex, items.length - 1);
        } else {
          const newIndex = items.findIndex((item) => item.id === overItemId);
          if (newIndex === -1) return false;
          items = arrayMove(items, oldIndex, newIndex);
        }

        return commit({
          ...current,
          workspaces: current.workspaces.map((item) =>
            item.id === workspaceId
              ? {
                  ...item,
                  groups: item.groups.map((group) =>
                    group.id === sourceGroupId ? { ...group, items } : group
                  ),
                }
              : item
          ),
        });
      }

      return commit({
        ...current,
        workspaces: current.workspaces.map((item) =>
          item.id === workspaceId
            ? {
                ...item,
                groups: item.groups.map((group) => {
                  if (group.id === sourceGroupId) {
                    return {
                      ...group,
                      items: group.items.filter(
                        (site) => site.id !== activeItemId
                      ),
                    };
                  }
                  if (group.id === targetGroupId) {
                    const targetItems = [...group.items];
                    const insertIndex = overItemId
                      ? targetItems.findIndex((site) => site.id === overItemId)
                      : -1;
                    if (insertIndex >= 0) {
                      targetItems.splice(insertIndex, 0, movingItem);
                    } else {
                      targetItems.push(movingItem);
                    }
                    return {
                      ...group,
                      collapsed: false,
                      items: targetItems,
                    };
                  }
                  return group;
                }),
              }
            : item
        ),
      });
    },

    restoreItem: (workspaceId, groupId, item, index) => {
      const current = get().data;
      const workspace = current.workspaces.find(
        (entry) => entry.id === workspaceId
      );
      const group = workspace?.groups.find((entry) => entry.id === groupId);
      if (!group || group.items.some((site) => site.id === item.id)) return false;

      return commit({
        ...current,
        workspaces: current.workspaces.map((entry) =>
          entry.id === workspaceId
            ? {
                ...entry,
                groups: entry.groups.map((entryGroup) => {
                  if (entryGroup.id !== groupId) return entryGroup;
                  const items = [...entryGroup.items];
                  const insertIndex = Math.max(
                    0,
                    Math.min(items.length, index)
                  );
                  items.splice(insertIndex, 0, item);
                  return { ...entryGroup, items };
                }),
              }
            : entry
        ),
      });
    },

    // --- Backup & Import ---
    importBackupData: (incoming, mode) => {
      if (mode === 'replace') {
        return commit(incoming);
      }

      const current = get().data;
      const mergedWorkspaces: Workspace[] = incoming.workspaces.map(
        (workspace) => ({
          ...workspace,
          id: createId('ws'),
          groups: workspace.groups.map((group) => ({
            ...group,
            id: createId('grp'),
            items: group.items.map((item) => ({
              ...item,
              id: createId('site'),
            })),
          })),
        })
      );

      return commit({
        ...current,
        workspaces: [...current.workspaces, ...mergedWorkspaces],
      });
    },

    importWorkspace: (workspace) => {
      const current = get().data;
      if (current.workspaces.some((item) => item.id === workspace.id)) {
        return false;
      }

      return commit({
        ...current,
        activeWorkspaceId: workspace.id,
        workspaces: [...current.workspaces, workspace],
      });
    },

    resetToDefaults: async () => {
      const previous = get().data;
      const fresh = createDefaultBookmarksData();
      localMutations += 1;

      if (persistTimer) {
        clearTimeout(persistTimer);
        persistTimer = null;
      }
      pending = { data: fresh, baseline: previous };
      set({ data: fresh, searchQuery: '' });
      rememberSelfCommit(fresh.commitId);

      return flushPersistence();
    },
  };
});
