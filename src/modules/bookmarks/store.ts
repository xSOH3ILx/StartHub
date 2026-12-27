import { create } from 'zustand';
import { arrayMove } from '@dnd-kit/sortable';
import { appEventBus } from '../../core/event-bus/event-bus';
import { toast } from '../../shared/ui/Toast';
import { createId } from '../../shared/utils/id';
import { createDefaultBookmarksData } from './defaults';
import { bookmarksRepository } from './repository';
import {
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
  setSearchQuery: (query: string) => void;

  // Workspace Actions
  setActiveWorkspace: (workspaceId: string) => Promise<boolean>;
  addWorkspace: (input: WorkspaceDraftInput) => Promise<string | null>;
  updateWorkspace: (
    expected: Workspace,
    input: WorkspaceDraftInput,
    targetIndex?: number
  ) => Promise<boolean>;
  deleteWorkspace: (expected: Workspace) => Promise<boolean>;
  reorderWorkspaces: (activeWorkspaceId: string, overWorkspaceId: string) => Promise<boolean>;

  // Group Actions
  addGroup: (workspaceId: string, input: GroupDraftInput) => Promise<string | null>;
  updateGroup: (
    workspaceId: string,
    expected: BookmarkGroup,
    input: GroupDraftInput,
    targetWorkspaceId?: string
  ) => Promise<boolean>;
  deleteGroup: (workspaceId: string, expected: BookmarkGroup) => Promise<boolean>;
  toggleGroupCollapse: (workspaceId: string, groupId: string) => Promise<boolean>;
  reorderGroups: (
    workspaceId: string,
    activeGroupId: string,
    overGroupId: string
  ) => Promise<boolean>;
  moveGroupToWorkspace: (
    sourceWorkspaceId: string,
    targetWorkspaceId: string,
    groupId: string
  ) => Promise<boolean>;

  // Site Item Actions
  addItem: (
    workspaceId: string,
    groupId: string,
    input: SiteDraftInput
  ) => Promise<string | null>;
  updateItem: (
    workspaceId: string,
    sourceGroupId: string,
    targetGroupId: string,
    expected: BookmarkItem,
    input: SiteDraftInput
  ) => Promise<boolean>;
  deleteItem: (workspaceId: string, groupId: string, expected: BookmarkItem) => Promise<boolean>;
  moveItem: (
    workspaceId: string,
    sourceGroupId: string,
    targetGroupId: string,
    activeItemId: string,
    overItemId?: string
  ) => Promise<boolean>;
  restoreItem: (
    workspaceId: string,
    groupId: string,
    item: BookmarkItem,
    index: number
  ) => Promise<boolean>;

  // Backup & Import Actions
  importBackupData: (
    incoming: BookmarksStoreData,
    mode: 'replace' | 'merge'
  ) => Promise<boolean>;
  importWorkspace: (workspace: Workspace) => Promise<boolean>;
  resetToDefaults: () => Promise<boolean>;
}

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

// Compare the schema-normalized snapshot the user saw with the locked read.
// Metadata edits can coexist with child edits. Deletes must match the entire subtree.
function unchanged(expected: Workspace | BookmarkGroup | BookmarkItem, current: unknown, metadataOnly = false) {
  const filter = metadataOnly
    ? (key: string, value: unknown) => key === 'groups' || key === 'items' || key === 'collapsed' ? undefined : value
    : undefined;
  return JSON.stringify(expected, filter) === JSON.stringify(current, filter);
}

type BookmarkChange = (current: BookmarksStoreData) => BookmarksStoreData | null;

async function withBookmarkLock<T>(callback: () => Promise<T>): Promise<T> {
  return navigator.locks.request(bookmarksRepository.key, callback);
}

export const createBookmarksStore = () => create<BookmarksState>((set, get) => {
  const publish = (data: BookmarksStoreData) => {
    if (!get().isLoaded || get().data.commitId !== data.commitId) {
      set({ data, isLoaded: true });
    }
  };

  const commit = async (change: BookmarkChange, replace = false): Promise<boolean> => {
    if (!navigator.locks) {
      toast.error('برای ذخیرهٔ امن بوکمارک‌ها مرورگر را به نسخه‌ای با پشتیبانی از Web Locks ارتقا دهید.');
      return false;
    }
    try {
      return await withBookmarkLock(async () => {
        // Keep the read, change and write together across all open extension tabs.
        const current = replace ? get().data : await bookmarksRepository.get({ strict: true });
        const next = change(current);
        if (!next) {
          publish(current);
          toast.error('تغییر اعمال نشد. اطلاعات فعلی را بررسی کنید و دوباره پنجره را باز کنید.');
          return false;
        }
        if (next === current) {
          publish(current);
          return true;
        }

        const saved = await bookmarksRepository.set(
          touch(sanitizeStoreData(next), createId('commit'))
        );
        publish(saved);
        return true;
      });
    } catch (error) {
      console.error('[BookmarksStore] Persist error:', error);
      toast.error('ذخیره‌سازی در حافظه مرورگر ناموفق بود. دوباره تلاش کنید.');
      return false;
    }
  };

  return {
    data: createDefaultBookmarksData(),
    isLoaded: false,
    searchQuery: '',

    hydrate: async () => {
      let active = true;
      let refreshQueued = false;
      const unsubscribe = bookmarksRepository.subscribe((fresh) => {
        if (fresh.commitId === get().data.commitId || refreshQueued) return;
        if (!navigator.locks) {
          publish(fresh);
          return;
        }

        refreshQueued = true;
        // A delayed change event can describe an older write. Read the latest
        // snapshot while holding the same lock as the writers.
        void withBookmarkLock(async () => {
          refreshQueued = false;
          if (!active) return;
          const latest = await bookmarksRepository.get({ strict: true });
          if (active) publish(latest);
        }).catch((error) => {
          refreshQueued = false;
          console.error('[BookmarksStore] Refresh error:', error);
        });
      });

      const load = async () => publish(await bookmarksRepository.get());
      try {
        if (navigator.locks) await withBookmarkLock(load);
        else await load();
      } catch (error) {
        unsubscribe();
        throw error;
      }

      return () => {
        active = false;
        unsubscribe();
      };
    },

    setSearchQuery: (query) => {
      set({ searchQuery: query });
      appEventBus.emit('search:query-changed', { query });
    },

    // --- Workspaces ---
    setActiveWorkspace: async (workspaceId) => {
      const ok = await commit((current) => {
        if (!current.workspaces.some((workspace) => workspace.id === workspaceId)) {
          return null;
        }
        if (current.activeWorkspaceId === workspaceId) return current;

        return { ...current, activeWorkspaceId: workspaceId };
      });
      if (ok) appEventBus.emit('workspace:changed', { workspaceId });
      return ok;
    },

    addWorkspace: async (input) => {
      const id = createId('ws');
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


      const ok = await commit((current) => ({
        ...current,
        activeWorkspaceId: id,
        workspaces: [...current.workspaces, newWorkspace],
      }));
      return ok ? id : null;
    },

    updateWorkspace: (expected, input, targetIndex) => commit((current) => {
      const workspaceId = expected.id;
      if (!unchanged(expected, current.workspaces.find((ws) => ws.id === workspaceId), true)) return null;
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

      if (!next || targetIndex === undefined) return next;
      const oldIndex = current.workspaces.findIndex((workspace) => workspace.id === workspaceId);
      const clampedTarget = Math.max(0, Math.min(next.workspaces.length - 1, targetIndex));
      return { ...next, workspaces: arrayMove(next.workspaces, oldIndex, clampedTarget) };
    }),

    deleteWorkspace: (expected) => commit((current) => {
      const workspaceId = expected.id;
      if (current.workspaces.length <= 1) return null;
      if (!unchanged(expected, current.workspaces.find((ws) => ws.id === workspaceId))) return null;

      const remaining = current.workspaces.filter(
        (workspace) => workspace.id !== workspaceId
      );
      const nextActive =
        current.activeWorkspaceId === workspaceId
          ? (remaining[0]?.id ?? current.activeWorkspaceId)
          : current.activeWorkspaceId;

      return {
        ...current,
        activeWorkspaceId: nextActive,
        workspaces: remaining,
      };
    }),

    reorderWorkspaces: (activeWorkspaceId, overWorkspaceId) => commit((current) => {
      if (activeWorkspaceId === overWorkspaceId) return current;
      const oldIndex = current.workspaces.findIndex(
        (workspace) => workspace.id === activeWorkspaceId
      );
      const newIndex = current.workspaces.findIndex(
        (workspace) => workspace.id === overWorkspaceId
      );
      if (oldIndex === -1 || newIndex === -1) return null;

      return {
        ...current,
        workspaces: arrayMove(current.workspaces, oldIndex, newIndex),
      };
    }),


    // --- Groups ---
    addGroup: async (workspaceId, input) => {
      const id = createId('grp');
      const newGroup: BookmarkGroup = {
        id,
        title: input.title.trim().slice(0, 60),
        accentColor: input.accentColor ?? '#3b82f6',
        columns: Math.min(4, Math.max(1, input.columns)),
        collapsed: false,
        items: [],
      };


      const ok = await commit((current) =>
        mapWorkspace(current, workspaceId, (workspace) => ({
          ...workspace,
          groups: [...workspace.groups, newGroup],
        }))
      );
      return ok ? id : null;
    },

    updateGroup: (sourceWorkspaceId, expected, input, targetWorkspaceId) => commit((current) => {
      const groupId = expected.id;
      const destWorkspaceId = targetWorkspaceId ?? sourceWorkspaceId;
      if (!current.workspaces.some((workspace) => workspace.id === destWorkspaceId)) {
        return null;
      }

      const sourceWorkspace = current.workspaces.find(
        (workspace) => workspace.id === sourceWorkspaceId
      );
      const existingGroup = sourceWorkspace?.groups.find(
        (group) => group.id === groupId
      );
      if (!existingGroup || !unchanged(expected, existingGroup, true)) return null;

      const updatedGroup: BookmarkGroup = {
        ...existingGroup,
        title: input.title.trim().slice(0, 60),
        accentColor: input.accentColor,
        columns: Math.min(4, Math.max(1, input.columns)),
      };

      if (destWorkspaceId === sourceWorkspaceId) {
        return {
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
        };
      }

      return {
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
      };
    }),

    deleteGroup: (workspaceId, expected) => commit((current) => {
      const groupId = expected.id;
      const workspace = current.workspaces.find(
        (item) => item.id === workspaceId
      );
      if (!unchanged(expected, workspace?.groups.find((group) => group.id === groupId))) return null;

      return {
        ...current,
        workspaces: current.workspaces.map((item) =>
          item.id === workspaceId
            ? {
                ...item,
                groups: item.groups.filter((group) => group.id !== groupId),
              }
            : item
        ),
      };
    }),

    toggleGroupCollapse: (workspaceId, groupId) => commit((current) => {
      const workspace = current.workspaces.find(
        (item) => item.id === workspaceId
      );
      if (!workspace?.groups.some((group) => group.id === groupId)) return null;

      return {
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
      };
    }),

    reorderGroups: (workspaceId, activeGroupId, overGroupId) => commit((current) => {
      if (activeGroupId === overGroupId) return current;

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

      if (!next) return null;
      const before = current.workspaces.find(
        (workspace) => workspace.id === workspaceId
      );
      const after = next.workspaces.find(
        (workspace) => workspace.id === workspaceId
      );
      if (before === after) return null;

      return next;
    }),

    moveGroupToWorkspace: (sourceWorkspaceId, targetWorkspaceId, groupId) => commit((current) => {
      if (sourceWorkspaceId === targetWorkspaceId) return null;

      const sourceWorkspace = current.workspaces.find(
        (workspace) => workspace.id === sourceWorkspaceId
      );
      const targetExists = current.workspaces.some(
        (workspace) => workspace.id === targetWorkspaceId
      );
      const movingGroup = sourceWorkspace?.groups.find(
        (group) => group.id === groupId
      );
      if (!movingGroup || !targetExists) return null;

      return {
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
      };
    }),

    // --- Site Items ---
    addItem: async (workspaceId, groupId, input) => {
      const id = createId('site');
      const now = new Date().toISOString();
      const newItem: BookmarkItem = {
        id,
        ...siteFields(input),
        createdAt: now,
        updatedAt: now,
      };


      const ok = await commit((current) => {
        const workspace = current.workspaces.find((entry) => entry.id === workspaceId);
        if (!workspace?.groups.some((group) => group.id === groupId)) return null;

        return mapWorkspace(current, workspaceId, (entry) => ({
          ...entry,
          groups: entry.groups.map((group) =>
            group.id === groupId
              ? { ...group, collapsed: false, items: [...group.items, newItem] }
              : group
          ),
        }));
      });
      return ok ? id : null;
    },

    updateItem: (workspaceId, sourceGroupId, targetGroupId, expected, input) => commit((current) => {
      const itemId = expected.id;
      const workspace = current.workspaces.find(
        (item) => item.id === workspaceId
      );
      const sourceGroup = workspace?.groups.find(
        (group) => group.id === sourceGroupId
      );
      const existingItem = sourceGroup?.items.find((item) => item.id === itemId);
      if (!workspace || !existingItem || !unchanged(expected, existingItem)) return null;
      if (!workspace.groups.some((group) => group.id === targetGroupId)) {
        return null;
      }

      const updatedItem: BookmarkItem = {
        ...existingItem,
        ...siteFields(input),
        updatedAt: new Date().toISOString(),
      };

      if (sourceGroupId === targetGroupId) {
        return {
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
        };
      }

      return {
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
      };
    }),

    deleteItem: (workspaceId, groupId, expected) => commit((current) => {
      const itemId = expected.id;
      const workspace = current.workspaces.find(
        (item) => item.id === workspaceId
      );
      const group = workspace?.groups.find((entry) => entry.id === groupId);
      if (!unchanged(expected, group?.items.find((item) => item.id === itemId))) return null;

      return {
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
      };
    }),

    moveItem: (
      workspaceId,
      sourceGroupId,
      targetGroupId,
      activeItemId,
      overItemId
    ) => commit((current) => {
      const workspace = current.workspaces.find(
        (item) => item.id === workspaceId
      );
      if (!workspace) return null;
      const sourceGroup = workspace.groups.find(
        (group) => group.id === sourceGroupId
      );
      const targetGroup = workspace.groups.find(
        (group) => group.id === targetGroupId
      );
      const movingItem = sourceGroup?.items.find(
        (item) => item.id === activeItemId
      );
      if (!sourceGroup || !targetGroup || !movingItem) return null;

      if (sourceGroupId === targetGroupId) {
        if (activeItemId === overItemId) return current;
        const oldIndex = sourceGroup.items.findIndex(
          (item) => item.id === activeItemId
        );
        if (oldIndex === -1) return null;

        let items = sourceGroup.items;
        if (!overItemId) {
          if (oldIndex === items.length - 1) return current;
          items = arrayMove(items, oldIndex, items.length - 1);
        } else {
          const newIndex = items.findIndex((item) => item.id === overItemId);
          if (newIndex === -1) return null;
          items = arrayMove(items, oldIndex, newIndex);
        }

        return {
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
        };
      }

      return {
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
      };
    }),

    restoreItem: (workspaceId, groupId, item, index) => commit((current) => {
      const workspace = current.workspaces.find(
        (entry) => entry.id === workspaceId
      );
      const group = workspace?.groups.find((entry) => entry.id === groupId);
      if (!group || group.items.some((site) => site.id === item.id)) return null;

      return {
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
      };
    }),

    // --- Backup & Import ---
    importBackupData: (incoming, mode) => {
      if (mode === 'replace') return commit(() => incoming, true);

      const mergedWorkspaces = incoming.workspaces.map((workspace) => ({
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
      }));

      return commit((current) => ({
        ...current,
        workspaces: [...current.workspaces, ...mergedWorkspaces],
      }));
    },

    importWorkspace: (workspace) => commit((current) => {
      if (current.workspaces.some((item) => item.id === workspace.id)) {
        return null;
      }

      return {
        ...current,
        activeWorkspaceId: workspace.id,
        workspaces: [...current.workspaces, workspace],
      };
    }),

    resetToDefaults: async () => {
      const ok = await commit(createDefaultBookmarksData, true);
      if (ok) set({ searchQuery: '' });
      return ok;
    },
  };
});

export const useBookmarksStore = createBookmarksStore();
