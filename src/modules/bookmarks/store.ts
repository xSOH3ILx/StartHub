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
  setSearchQuery: (query: string) => void;

  // Workspace Actions
  setActiveWorkspace: (workspaceId: string) => void;
  addWorkspace: (input: WorkspaceDraftInput) => string;
  updateWorkspace: (workspaceId: string, input: WorkspaceDraftInput) => void;
  deleteWorkspace: (workspaceId: string) => void;
  reorderWorkspaces: (activeWorkspaceId: string, overWorkspaceId: string) => void;
  moveWorkspaceToIndex: (workspaceId: string, targetIndex: number) => void;

  // Group Actions
  addGroup: (workspaceId: string, input: GroupDraftInput) => string;
  updateGroup: (
    workspaceId: string,
    groupId: string,
    input: GroupDraftInput,
    targetWorkspaceId?: string
  ) => void;
  deleteGroup: (workspaceId: string, groupId: string) => void;
  toggleGroupCollapse: (workspaceId: string, groupId: string) => void;
  reorderGroups: (workspaceId: string, activeGroupId: string, overGroupId: string) => void;
  moveGroupToWorkspace: (
    sourceWorkspaceId: string,
    targetWorkspaceId: string,
    groupId: string
  ) => void;

  // Site Item Actions
  addItem: (workspaceId: string, groupId: string, input: SiteDraftInput) => string;
  updateItem: (
    workspaceId: string,
    sourceGroupId: string,
    targetGroupId: string,
    itemId: string,
    input: SiteDraftInput
  ) => void;
  deleteItem: (workspaceId: string, groupId: string, itemId: string) => void;
  moveItem: (
    workspaceId: string,
    sourceGroupId: string,
    targetGroupId: string,
    activeItemId: string,
    overItemId?: string
  ) => void;

  // Backup & Import Actions
  importBackupData: (incoming: BookmarksStoreData, mode: 'replace' | 'merge') => void;
  importWorkspace: (workspace: Workspace) => void;
  resetToDefaults: () => Promise<void>;
}

/**
 * صف نوشتن ترتیبی برای جلوگیری از Race Condition در تغییرات سریع متوالی
 */
let writeQueue: Promise<void> = Promise.resolve();

function sanitizeStoreData(raw: BookmarksStoreData): BookmarksStoreData {
  const validActiveId = raw.workspaces.some((w) => w.id === raw.activeWorkspaceId)
    ? raw.activeWorkspaceId
    : raw.workspaces[0].id;
  return {
    ...raw,
    activeWorkspaceId: validActiveId,
  };
}

function touch(data: BookmarksStoreData): BookmarksStoreData {
  return {
    ...data,
    updatedAt: new Date().toISOString(),
  };
}

export const useBookmarksStore = create<BookmarksState>((set, get) => {
  const commit = (nextRaw: BookmarksStoreData): boolean => {
    const previous = get().data;
    const candidate = touch(sanitizeStoreData(nextRaw));
    const parsed = BookmarksStoreSchema.safeParse(candidate);

    if (!parsed.success) {
      console.error('[BookmarksStore] Validation rejected state mutation:', parsed.error);
      toast.error('خطای اعتبارسنجی داده؛ تغییرات ذخیره نشد.');
      return false;
    }

    const validated = parsed.data;
    set({ data: validated });

    writeQueue = writeQueue
      .catch(() => {})
      .then(async () => {
        try {
          await bookmarksRepository.set(validated);
        } catch (err) {
          console.error('[BookmarksStore] Persist error:', err);
          // بازگردانی وضعیت قبلی فقط اگر تغییر جدیدتری جایگزین نشده باشد
          if (get().data.updatedAt === validated.updatedAt) {
            set({ data: previous });
          }
          toast.error('ذخیره‌سازی در حافظه مرورگر ناموفق بود.');
        }
      });

    return true;
  };

  return {
    data: createDefaultBookmarksData(),
    isLoaded: false,
    searchQuery: '',

    hydrate: async () => {
      const stored = sanitizeStoreData(await bookmarksRepository.get());
      set({ data: stored, isLoaded: true });

      // همگام‌سازی لحظه‌ای بین تب‌های باز
      const unsubscribe = bookmarksRepository.subscribe((fresh) => {
        const currentUpdated = get().data.updatedAt;
        if (fresh.updatedAt !== currentUpdated) {
          set({ data: sanitizeStoreData(fresh), isLoaded: true });
        }
      });

      return unsubscribe;
    },

    setSearchQuery: (query) => {
      set({ searchQuery: query });
      appEventBus.emit('search:query-changed', { query });
    },

    // --- Workspaces ---
    setActiveWorkspace: (workspaceId) => {
      const current = get().data;
      if (current.activeWorkspaceId === workspaceId) return;
      if (!current.workspaces.some((w) => w.id === workspaceId)) return;

      if (commit({ ...current, activeWorkspaceId: workspaceId })) {
        appEventBus.emit('workspace:changed', { workspaceId });
      }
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

      commit({
        ...current,
        activeWorkspaceId: id,
        workspaces: [...current.workspaces, newWorkspace],
      });
      return id;
    },

    updateWorkspace: (workspaceId, input) => {
      const current = get().data;
      commit({
        ...current,
        workspaces: current.workspaces.map((ws) =>
          ws.id === workspaceId
            ? {
                ...ws,
                name: input.name.trim().slice(0, 40),
                description: input.description?.trim().slice(0, 120) || undefined,
                icon: input.icon || ws.icon,
                accentColor: input.accentColor || undefined,
                columns: Math.min(3, Math.max(1, input.columns ?? ws.columns)),
                density: input.density ?? ws.density,
                domainSubtitle: input.domainSubtitle ?? ws.domainSubtitle,
              }
            : ws
        ),
      });
    },

    deleteWorkspace: (workspaceId) => {
      const current = get().data;
      if (current.workspaces.length <= 1) return;

      const remaining = current.workspaces.filter((ws) => ws.id !== workspaceId);
      const nextActive =
        current.activeWorkspaceId === workspaceId
          ? remaining[0].id
          : current.activeWorkspaceId;

      commit({
        ...current,
        activeWorkspaceId: nextActive,
        workspaces: remaining,
      });
    },

    reorderWorkspaces: (activeWorkspaceId, overWorkspaceId) => {
      if (activeWorkspaceId === overWorkspaceId) return;
      const current = get().data;
      const oldIndex = current.workspaces.findIndex((w) => w.id === activeWorkspaceId);
      const newIndex = current.workspaces.findIndex((w) => w.id === overWorkspaceId);
      if (oldIndex === -1 || newIndex === -1) return;

      commit({
        ...current,
        workspaces: arrayMove(current.workspaces, oldIndex, newIndex),
      });
    },

    moveWorkspaceToIndex: (workspaceId, targetIndex) => {
      const current = get().data;
      const oldIndex = current.workspaces.findIndex((w) => w.id === workspaceId);
      if (oldIndex === -1) return;
      const clampedTarget = Math.max(0, Math.min(current.workspaces.length - 1, targetIndex));
      if (oldIndex === clampedTarget) return;

      commit({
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

      commit({
        ...current,
        workspaces: current.workspaces.map((ws) =>
          ws.id === workspaceId
            ? { ...ws, groups: [...ws.groups, newGroup] }
            : ws
        ),
      });
      return id;
    },

    updateGroup: (sourceWorkspaceId, groupId, input, targetWorkspaceId) => {
      const current = get().data;
      const destWorkspaceId =
        targetWorkspaceId &&
        current.workspaces.some((w) => w.id === targetWorkspaceId)
          ? targetWorkspaceId
          : sourceWorkspaceId;

      const sourceWorkspace = current.workspaces.find(
        (w) => w.id === sourceWorkspaceId
      );
      const existingGroup = sourceWorkspace?.groups.find((g) => g.id === groupId);
      if (!existingGroup) return;

      const updatedGroup: BookmarkGroup = {
        ...existingGroup,
        title: input.title.trim().slice(0, 60),
        accentColor: input.accentColor,
        columns: Math.min(4, Math.max(1, input.columns)),
      };

      if (destWorkspaceId === sourceWorkspaceId) {
        commit({
          ...current,
          workspaces: current.workspaces.map((ws) =>
            ws.id === sourceWorkspaceId
              ? {
                  ...ws,
                  groups: ws.groups.map((grp) =>
                    grp.id === groupId ? updatedGroup : grp
                  ),
                }
              : ws
          ),
        });
        return;
      }

      commit({
        ...current,
        workspaces: current.workspaces.map((ws) => {
          if (ws.id === sourceWorkspaceId) {
            return {
              ...ws,
              groups: ws.groups.filter((grp) => grp.id !== groupId),
            };
          }
          if (ws.id === destWorkspaceId) {
            return {
              ...ws,
              groups: [...ws.groups, updatedGroup],
            };
          }
          return ws;
        }),
      });
    },

    deleteGroup: (workspaceId, groupId) => {
      const current = get().data;
      commit({
        ...current,
        workspaces: current.workspaces.map((ws) =>
          ws.id === workspaceId
            ? { ...ws, groups: ws.groups.filter((g) => g.id !== groupId) }
            : ws
        ),
      });
    },

    toggleGroupCollapse: (workspaceId, groupId) => {
      const current = get().data;
      commit({
        ...current,
        workspaces: current.workspaces.map((ws) =>
          ws.id === workspaceId
            ? {
                ...ws,
                groups: ws.groups.map((grp) =>
                  grp.id === groupId ? { ...grp, collapsed: !grp.collapsed } : grp
                ),
              }
            : ws
        ),
      });
    },

    reorderGroups: (workspaceId, activeGroupId, overGroupId) => {
      if (activeGroupId === overGroupId) return;
      const current = get().data;

      commit({
        ...current,
        workspaces: current.workspaces.map((ws) => {
          if (ws.id !== workspaceId) return ws;
          const oldIndex = ws.groups.findIndex((g) => g.id === activeGroupId);
          const newIndex = ws.groups.findIndex((g) => g.id === overGroupId);
          if (oldIndex === -1 || newIndex === -1) return ws;
          return { ...ws, groups: arrayMove(ws.groups, oldIndex, newIndex) };
        }),
      });
    },

    moveGroupToWorkspace: (sourceWorkspaceId, targetWorkspaceId, groupId) => {
      if (sourceWorkspaceId === targetWorkspaceId) return;
      const current = get().data;

      const sourceWorkspace = current.workspaces.find(
        (w) => w.id === sourceWorkspaceId
      );
      const targetExists = current.workspaces.some(
        (w) => w.id === targetWorkspaceId
      );
      const movingGroup = sourceWorkspace?.groups.find((g) => g.id === groupId);
      if (!movingGroup || !targetExists) return;

      commit({
        ...current,
        workspaces: current.workspaces.map((ws) => {
          if (ws.id === sourceWorkspaceId) {
            return {
              ...ws,
              groups: ws.groups.filter((g) => g.id !== groupId),
            };
          }
          if (ws.id === targetWorkspaceId) {
            return {
              ...ws,
              groups: [...ws.groups, movingGroup],
            };
          }
          return ws;
        }),
      });
    },

    // --- Site Items ---
    addItem: (workspaceId, groupId, input) => {
      const id = createId('site');
      const now = new Date().toISOString();
      const newItem: BookmarkItem = {
        id,
        title: input.title.trim().slice(0, 80),
        url: input.url.trim(),
        description: input.description?.trim().slice(0, 160) || undefined,
        icon: input.icon,
        tags: input.tags.map((t) => t.trim().slice(0, 30)).filter(Boolean).slice(0, 20),
        shortcut: input.shortcut?.trim().slice(0, 10) || undefined,
        openInNewTab: input.openInNewTab,
        createdAt: now,
        updatedAt: now,
      };

      const current = get().data;
      commit({
        ...current,
        workspaces: current.workspaces.map((ws) =>
          ws.id === workspaceId
            ? {
                ...ws,
                groups: ws.groups.map((grp) =>
                  grp.id === groupId
                    ? { ...grp, collapsed: false, items: [...grp.items, newItem] }
                    : grp
                ),
              }
            : ws
        ),
      });
      return id;
    },

    updateItem: (workspaceId, sourceGroupId, targetGroupId, itemId, input) => {
      const current = get().data;
      const now = new Date().toISOString();

      commit({
        ...current,
        workspaces: current.workspaces.map((ws) => {
          if (ws.id !== workspaceId) return ws;

          const sourceGroup = ws.groups.find((g) => g.id === sourceGroupId);
          const existingItem = sourceGroup?.items.find((i) => i.id === itemId);
          if (!existingItem) return ws;

          const updatedItem: BookmarkItem = {
            ...existingItem,
            title: input.title.trim().slice(0, 80),
            url: input.url.trim(),
            description: input.description?.trim().slice(0, 160) || undefined,
            icon: input.icon,
            tags: input.tags
              .map((t) => t.trim().slice(0, 30))
              .filter(Boolean)
              .slice(0, 20),
            shortcut: input.shortcut?.trim().slice(0, 10) || undefined,
            openInNewTab: input.openInNewTab,
            updatedAt: now,
          };

          if (sourceGroupId === targetGroupId) {
            return {
              ...ws,
              groups: ws.groups.map((grp) =>
                grp.id === sourceGroupId
                  ? {
                      ...grp,
                      items: grp.items.map((item) =>
                        item.id === itemId ? updatedItem : item
                      ),
                    }
                  : grp
              ),
            };
          }

          return {
            ...ws,
            groups: ws.groups.map((grp) => {
              if (grp.id === sourceGroupId) {
                return { ...grp, items: grp.items.filter((i) => i.id !== itemId) };
              }
              if (grp.id === targetGroupId) {
                return {
                  ...grp,
                  collapsed: false,
                  items: [...grp.items, updatedItem],
                };
              }
              return grp;
            }),
          };
        }),
      });
    },

    deleteItem: (workspaceId, groupId, itemId) => {
      const current = get().data;
      commit({
        ...current,
        workspaces: current.workspaces.map((ws) =>
          ws.id === workspaceId
            ? {
                ...ws,
                groups: ws.groups.map((grp) =>
                  grp.id === groupId
                    ? { ...grp, items: grp.items.filter((i) => i.id !== itemId) }
                    : grp
                ),
              }
            : ws
        ),
      });
    },

    moveItem: (workspaceId, sourceGroupId, targetGroupId, activeItemId, overItemId) => {
      const current = get().data;

      commit({
        ...current,
        workspaces: current.workspaces.map((ws) => {
          if (ws.id !== workspaceId) return ws;

          if (sourceGroupId === targetGroupId) {
            if (activeItemId === overItemId) return ws;
            return {
              ...ws,
              groups: ws.groups.map((grp) => {
                if (grp.id !== sourceGroupId) return grp;
                const oldIndex = grp.items.findIndex((i) => i.id === activeItemId);
                if (oldIndex === -1) return grp;
                if (!overItemId) {
                  if (oldIndex === grp.items.length - 1) return grp;
                  return {
                    ...grp,
                    items: arrayMove(grp.items, oldIndex, grp.items.length - 1),
                  };
                }
                const newIndex = grp.items.findIndex((i) => i.id === overItemId);
                if (newIndex === -1) return grp;
                return { ...grp, items: arrayMove(grp.items, oldIndex, newIndex) };
              }),
            };
          }

          const sourceGroup = ws.groups.find((g) => g.id === sourceGroupId);
          const movingItem = sourceGroup?.items.find((i) => i.id === activeItemId);
          if (!movingItem) return ws;

          return {
            ...ws,
            groups: ws.groups.map((grp) => {
              if (grp.id === sourceGroupId) {
                return {
                  ...grp,
                  items: grp.items.filter((i) => i.id !== activeItemId),
                };
              }
              if (grp.id === targetGroupId) {
                const targetItems = [...grp.items];
                const insertIdx = overItemId
                  ? targetItems.findIndex((i) => i.id === overItemId)
                  : -1;
                if (insertIdx >= 0) {
                  targetItems.splice(insertIdx, 0, movingItem);
                } else {
                  targetItems.push(movingItem);
                }
                return { ...grp, collapsed: false, items: targetItems };
              }
              return grp;
            }),
          };
        }),
      });
    },

    // --- Backup & Import ---
    importBackupData: (incoming, mode) => {
      if (mode === 'replace') {
        commit(incoming);
        return;
      }

      const current = get().data;
      const mergedWorkspaces: Workspace[] = incoming.workspaces.map((ws) => ({
        ...ws,
        id: createId('ws'),
        groups: ws.groups.map((grp) => ({
          ...grp,
          id: createId('grp'),
          items: grp.items.map((item) => ({
            ...item,
            id: createId('site'),
          })),
        })),
      }));

      commit({
        ...current,
        workspaces: [...current.workspaces, ...mergedWorkspaces],
      });
    },

    importWorkspace: (workspace) => {
      const current = get().data;
      commit({
        ...current,
        activeWorkspaceId: workspace.id,
        workspaces: [...current.workspaces, workspace],
      });
    },

    resetToDefaults: async () => {
      const fresh = createDefaultBookmarksData();
      set({ data: fresh, searchQuery: '' });
      writeQueue = writeQueue
        .catch(() => {})
        .then(async () => {
          await bookmarksRepository.set(fresh);
        });
      await writeQueue;
    },
  };
});
