import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { ExternalLink, FolderPlus, SearchX } from 'lucide-react';
import {
  resolveOpenInNewTab,
  useAppSettingsStore,
  type ModuleComponentProps,
} from '../../../core';
import { Button } from '../../../shared/ui/Button';
import { ConfirmModal } from '../../../shared/ui/ConfirmModal';
import { toast } from '../../../shared/ui/Toast';
import { extractDomain } from '../../../shared/utils/url';
import type {
  BookmarkGroup,
  BookmarkItem,
  BookmarksModuleConfig,
  Workspace,
} from '../schema';
import { exportBookmarksBackup } from '../services/backup.service';
import { useBookmarksStore } from '../store';
import { BackupModal } from './BackupModal';
import { CommandBar } from './CommandBar';
import { GroupCard } from './GroupCard';
import { GroupModal } from './GroupModal';
import { SiteFavicon } from './SiteFavicon';
import { SiteModal } from './SiteModal';
import { SiteTile } from './SiteTile';
import { WorkspaceModal } from './WorkspaceModal';
import { WorkspaceTabPill, WorkspaceTabs } from './WorkspaceTabs';

interface SearchResultEntry {
  item: BookmarkItem;
  groupTitle: string;
  workspaceName: string;
  score: number;
}

type ConfirmDialogState = {
  title: string;
  message: string;
  onConfirm: () => void;
} | null;

type ActiveDragPayload =
  | { type: 'item'; item: BookmarkItem; groupId: string }
  | { type: 'group'; group: BookmarkGroup }
  | { type: 'workspace'; workspace: Workspace }
  | null;

function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .trim();
}

export const BookmarksModuleView: React.FC<
  ModuleComponentProps<BookmarksModuleConfig>
> = ({ context }) => {
  const {
    data,
    isLoaded,
    searchQuery,
    setSearchQuery,
    setActiveWorkspace,
    addWorkspace,
    updateWorkspace,
    deleteWorkspace,
    reorderWorkspaces,
    moveWorkspaceToIndex,
    addGroup,
    updateGroup,
    deleteGroup,
    toggleGroupCollapse,
    reorderGroups,
    moveGroupToWorkspace,
    addItem,
    updateItem,
    deleteItem,
    moveItem,
    restoreItem,
    importBackupData,
    importWorkspace,
    resetToDefaults,
  } = useBookmarksStore();

  const { settings } = useAppSettingsStore();
  const baseShowDomain = settings.showDomainSubtitle;
  const baseDenseMode = settings.denseMode;

  // Modal States
  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [siteModalGroupId, setSiteModalGroupId] = useState('');
  const [editingSite, setEditingSite] = useState<{
    item: BookmarkItem;
    groupId: string;
  } | null>(null);

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<BookmarkGroup | null>(null);

  const [wsModalOpen, setWsModalOpen] = useState(false);
  const [editingWs, setEditingWs] = useState<Workspace | null>(null);

  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>(null);

  // Search keyboard selection index
  const [selectedSearchIdx, setSelectedSearchIdx] = useState(0);
  const searchResultRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  // Active drag state for DragOverlay (both item & group)
  const [activeDrag, setActiveDrag] = useState<ActiveDragPayload>(null);

  // گوش دادن به رویداد EventBus برای خروجی بکاپ از ماژول‌های آینده فاز ۲
  useEffect(() => {
    return context.eventBus.on('backup:export-requested', () => {
      try {
        exportBookmarksBackup(useBookmarksStore.getState().data);
        toast.success('فایل بکاپ JSON با موفقیت دانلود شد.');
      } catch {
        toast.error('خطا در تولید فایل بکاپ.');
      }
    });
  }, [context.eventBus]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const activeWorkspace = useMemo(
    () =>
      data.workspaces.find((w) => w.id === data.activeWorkspaceId) ??
      data.workspaces[0],
    [data.workspaces, data.activeWorkspaceId]
  );

  const otherWorkspaces = useMemo(
    () => data.workspaces.filter((w) => w.id !== activeWorkspace.id),
    [data.workspaces, activeWorkspace.id]
  );

  const effectiveShowDomain =
    activeWorkspace.domainSubtitle === 'show'
      ? true
      : activeWorkspace.domainSubtitle === 'hide'
        ? false
        : baseShowDomain;

  const effectiveDenseMode =
    activeWorkspace.density === 'dense'
      ? true
      : activeWorkspace.density === 'normal'
        ? false
        : baseDenseMode;

  /**
   * الگوریتم Collision آگاه از نوع (Type-Aware)
   */
  const collisionDetection = useCallback<CollisionDetection>(
    (args) => {
      const activeType = args.active.data.current?.type;

      if (activeType === 'workspace') {
        const workspaceContainers = args.droppableContainers.filter(
          (c) => c.data.current?.type === 'workspace'
        );
        return closestCorners({
          ...args,
          droppableContainers: workspaceContainers,
        });
      }

      if (activeType === 'group') {
        const otherWorkspaceContainers = args.droppableContainers.filter(
          (c) =>
            c.data.current?.type === 'workspace' &&
            c.data.current?.workspaceId !== activeWorkspace.id
        );
        const workspaceHits = pointerWithin({
          ...args,
          droppableContainers: otherWorkspaceContainers,
        });
        if (workspaceHits.length > 0) {
          return [workspaceHits[0]];
        }

        const groupContainers = args.droppableContainers.filter(
          (c) => c.data.current?.type === 'group'
        );
        return closestCorners({ ...args, droppableContainers: groupContainers });
      }

      if (activeType === 'item') {
        const itemAndDropzoneContainers = args.droppableContainers.filter(
          (c) =>
            c.data.current?.type === 'item' ||
            c.data.current?.type === 'group-dropzone'
        );

        const pointerHits = pointerWithin({
          ...args,
          droppableContainers: itemAndDropzoneContainers,
        });

        if (pointerHits.length > 0) {
          const containerTypeById = new Map(
            itemAndDropzoneContainers.map((c) => [c.id, c.data.current?.type])
          );
          const itemHit = pointerHits.find(
            (hit) => containerTypeById.get(hit.id) === 'item'
          );
          return itemHit ? [itemHit] : [pointerHits[0]];
        }

        return closestCorners({
          ...args,
          droppableContainers: itemAndDropzoneContainers,
        });
      }

      return closestCorners(args);
    },
    [activeWorkspace.id]
  );

  // جستجوی آنی سراسری بین تمام فضاهای کاری (با اولویت مطلق کد میانبر دقیق)
  const normalizedSearchQuery = normalizeSearchText(searchQuery);
  const searchResults = useMemo<SearchResultEntry[]>(() => {
    const q = normalizedSearchQuery;
    if (!q) return [];

    const results: SearchResultEntry[] = [];
    for (const ws of data.workspaces) {
      for (const grp of ws.groups) {
        for (const item of grp.items) {
          let score = 0;
          const shortcut = item.shortcut
            ? normalizeSearchText(item.shortcut)
            : '';
          const title = normalizeSearchText(item.title);
          const url = item.url.toLowerCase();
          const desc = item.description
            ? normalizeSearchText(item.description)
            : '';
          const tags = item.tags.map((t) => normalizeSearchText(t));

          if (shortcut === q) score += 1000;
          else if (shortcut.startsWith(q)) score += 120;

          if (title.startsWith(q)) score += 50;
          else if (title.includes(q)) score += 30;

          if (tags.some((t) => t.includes(q))) score += 25;
          if (url.includes(q)) score += 15;
          if (desc.includes(q)) score += 10;

          if (score > 0) {
            results.push({
              item,
              groupTitle: grp.title,
              workspaceName: ws.name,
              score,
            });
          }
        }
      }
    }

    return results.sort((a, b) => b.score - a.score);
  }, [data.workspaces, normalizedSearchQuery]);

  // اسکرول خودکار نتیجه انتخاب‌شده با کیبورد به داخل دید
  useEffect(() => {
    const el = searchResultRefs.current[selectedSearchIdx];
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedSearchIdx]);

  const handleSearchQueryChange = (value: string) => {
    setSearchQuery(value);
    setSelectedSearchIdx(0);
  };

  const handleNavigateSearchResults = (direction: 'up' | 'down') => {
    if (searchResults.length === 0) return;
    setSelectedSearchIdx((prev) => {
      if (direction === 'down') {
        return (prev + 1) % searchResults.length;
      }
      return (prev - 1 + searchResults.length) % searchResults.length;
    });
  };

  const handleOpenSelectedSearchResult = () => {
    const selected =
      searchResults[selectedSearchIdx]?.item ?? searchResults[0]?.item;
    if (!selected) return;

    const openNewTab = resolveOpenInNewTab(
      selected.openInNewTab,
      settings.linkOpenBehavior
    );

    if (openNewTab) {
      window.open(selected.url, '_blank', 'noopener,noreferrer');
      if (settings.clearSearchOnOpen) {
        handleSearchQueryChange('');
      }
    } else {
      window.location.href = selected.url;
    }
  };

  const handleMoveGroupToWorkspace = useCallback(
    (groupId: string, targetWorkspaceId: string) => {
      if (targetWorkspaceId === activeWorkspace.id) return;
      const movingGroup = activeWorkspace.groups.find((g) => g.id === groupId);
      const targetWs = data.workspaces.find((w) => w.id === targetWorkspaceId);
      if (!movingGroup || !targetWs) return;

      if (moveGroupToWorkspace(activeWorkspace.id, targetWorkspaceId, groupId)) {
        toast.success(
          `دسته «${movingGroup.title}» به تب «${targetWs.name}» منتقل شد.`
        );
      }
    },
    [
      activeWorkspace.id,
      activeWorkspace.groups,
      data.workspaces,
      moveGroupToWorkspace,
    ]
  );

  // Drag & Drop Handlers
  const handleDragStart = (event: DragStartEvent) => {
    const activeData = event.active.data.current;
    if (activeData?.type === 'item') {
      const grp = activeWorkspace.groups.find(
        (g) => g.id === activeData.groupId
      );
      const found = grp?.items.find((i) => i.id === activeData.itemId);
      if (found) {
        setActiveDrag({ type: 'item', item: found, groupId: activeData.groupId });
      }
    } else if (activeData?.type === 'group') {
      const foundGroup = activeWorkspace.groups.find(
        (g) => g.id === activeData.groupId
      );
      if (foundGroup) {
        setActiveDrag({ type: 'group', group: foundGroup });
      }
    } else if (activeData?.type === 'workspace') {
      const foundWs = data.workspaces.find(
        (w) => w.id === activeData.workspaceId
      );
      if (foundWs) {
        setActiveDrag({ type: 'workspace', workspace: foundWs });
      }
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDrag(null);
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current;
    const overData = over.data.current;
    if (!activeData || !overData) return;

    if (activeData.type === 'workspace') {
      const targetWorkspaceId = overData.workspaceId as string | undefined;
      if (targetWorkspaceId && targetWorkspaceId !== activeData.workspaceId) {
        reorderWorkspaces(activeData.workspaceId, targetWorkspaceId);
      }
      return;
    }

    if (activeData.type === 'group') {
      if (overData.type === 'workspace') {
        const targetWorkspaceId = overData.workspaceId as string | undefined;
        if (targetWorkspaceId) {
          handleMoveGroupToWorkspace(
            activeData.groupId as string,
            targetWorkspaceId
          );
        }
        return;
      }

      const targetGroupId = overData.groupId as string | undefined;
      if (targetGroupId && targetGroupId !== activeData.groupId) {
        reorderGroups(activeWorkspace.id, activeData.groupId, targetGroupId);
      }
      return;
    }

    if (activeData.type === 'item') {
      const sourceGroupId = activeData.groupId as string;
      const targetGroupId = overData.groupId as string | undefined;
      if (!targetGroupId) return;

      const overItemId =
        overData.type === 'item' ? (overData.itemId as string) : undefined;

      moveItem(
        activeWorkspace.id,
        sourceGroupId,
        targetGroupId,
        activeData.itemId,
        overItemId
      );
    }
  };

  // Site Modal Triggers
  const openAddSiteModal = (groupId?: string) => {
    if (activeWorkspace.groups.length === 0) {
      const createdGroupId = addGroup(activeWorkspace.id, {
        title: 'سایت‌های پرکاربرد',
        accentColor: '#3b82f6',
        columns: 2,
      });
      if (!createdGroupId) return;
      setSiteModalGroupId(createdGroupId);
    } else {
      setSiteModalGroupId(groupId ?? activeWorkspace.groups[0]?.id ?? '');
    }
    setEditingSite(null);
    setSiteModalOpen(true);
  };

  const openEditSiteModal = (item: BookmarkItem, groupId: string) => {
    setEditingSite({ item, groupId });
    setSiteModalGroupId(groupId);
    setSiteModalOpen(true);
  };

  const handleDeleteSite = (item: BookmarkItem, groupId: string) => {
    const group = activeWorkspace.groups.find((entry) => entry.id === groupId);
    const index = group?.items.findIndex((entry) => entry.id === item.id) ?? -1;
    const workspaceId = activeWorkspace.id;

    if (!deleteItem(workspaceId, groupId, item.id)) return;

    toast.info(`«${item.title}» حذف شد.`, {
      label: 'بازگردانی',
      onClick: () => {
        if (restoreItem(workspaceId, groupId, item, Math.max(0, index))) {
          toast.success(`«${item.title}» بازگردانده شد.`);
        }
      },
    });
  };

  const handleDeleteGroup = (group: BookmarkGroup) => {
    if (group.items.length === 0) {
      if (deleteGroup(activeWorkspace.id, group.id)) {
        toast.info(`گروه «${group.title}» حذف شد.`);
      }
      return;
    }

    setConfirmDialog({
      title: 'حذف گروه',
      message: `گروه «${group.title}» شامل ${group.items.length} سایت است. با حذف گروه، تمام سایت‌های داخل آن نیز حذف می‌شوند.`,
      onConfirm: () => {
        if (deleteGroup(activeWorkspace.id, group.id)) {
          toast.info(`گروه «${group.title}» حذف شد.`);
        }
      },
    });
  };

  const handleDeleteWorkspace = (ws: Workspace) => {
    const totalSites = ws.groups.reduce((sum, g) => sum + g.items.length, 0);
    setConfirmDialog({
      title: 'حذف فضای کاری',
      message: `فضای کاری «${ws.name}» (${ws.groups.length} گروه و ${totalSites} سایت) برای همیشه حذف شود؟`,
      onConfirm: () => {
        if (deleteWorkspace(ws.id)) {
          toast.info(`فضای کاری «${ws.name}» حذف شد.`);
        }
      },
    });
  };

  if (!isLoaded) {
    return <div className="min-h-[60vh]" />;
  }

  const isSearching = searchQuery.trim().length > 0;
  const groupSortableIds = activeWorkspace.groups.map((g) => `group:${g.id}`);
  const workspaceColumns = activeWorkspace.columns ?? 2;
  const groupsGridClass =
    workspaceColumns === 1
      ? 'grid grid-cols-1'
      : workspaceColumns === 3
        ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
        : 'grid grid-cols-1 lg:grid-cols-2';
  const editingWsIndex = editingWs
    ? Math.max(
        0,
        data.workspaces.findIndex((w) => w.id === editingWs.id)
      )
    : 0;

  return (
    <div className="space-y-5">
      {/* Top Search & Action Bar */}
      <CommandBar
        query={searchQuery}
        autoFocusSearch={settings.autoFocusSearch}
        onQueryChange={handleSearchQueryChange}
        onEnterSubmit={handleOpenSelectedSearchResult}
        onNavigateResults={handleNavigateSearchResults}
        onAddSite={() => openAddSiteModal()}
        onAddGroup={() => {
          setEditingGroup(null);
          setGroupModalOpen(true);
        }}
        onOpenBackup={() => setBackupModalOpen(true)}
        onOpenSettings={() =>
          context.eventBus.emit('settings:open-requested', undefined)
        }
        resultsCount={searchResults.length}
        activeResultId={
          searchResults[selectedSearchIdx]
            ? `search-result-${searchResults[selectedSearchIdx].item.id}`
            : undefined
        }
        eventBus={context.eventBus}
      />

      {/* Search Results View OR Workspaces + Bento Grid View */}
      {isSearching ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span>
              {searchResults.length} نتیجه برای «{searchQuery}»
            </span>
            {searchResults.length > 0 && (
              <span>
                با کلیدهای{' '}
                <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-ink-secondary">
                  ↑↓
                </kbd>{' '}
                انتخاب و با{' '}
                <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-ink-secondary">
                  Enter
                </kbd>{' '}
                باز کنید
              </span>
            )}
          </div>

          {searchResults.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface py-14 text-center">
              <SearchX className="h-8 w-8 text-ink-faint" />
              <p className="mt-3 text-sm text-ink-muted">
                هیچ سایتی مطابق با جستجوی شما پیدا نشد.
              </p>
            </div>
          ) : (
            <div
              id="search-results"
              role="listbox"
              aria-label="نتایج جستجو"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {searchResults.map(({ item, groupTitle, workspaceName }, idx) => {
                const effectiveNewTab = resolveOpenInNewTab(
                  item.openInNewTab,
                  settings.linkOpenBehavior
                );

                return (
                  <a
                    key={item.id}
                    id={`search-result-${item.id}`}
                    role="option"
                    aria-selected={idx === selectedSearchIdx}
                    ref={(el) => {
                      searchResultRefs.current[idx] = el;
                    }}
                    href={item.url}
                    target={effectiveNewTab ? '_blank' : '_self'}
                    rel={effectiveNewTab ? 'noopener noreferrer' : undefined}
                    onMouseEnter={() => setSelectedSearchIdx(idx)}
                    onClick={() => {
                      if (effectiveNewTab && settings.clearSearchOnOpen) {
                        handleSearchQueryChange('');
                      }
                    }}
                    className={
                      idx === selectedSearchIdx
                        ? 'flex items-center gap-3 rounded-xl border border-accent-border bg-accent-soft p-3 ring-1 ring-accent-border transition'
                        : 'flex items-center gap-3 rounded-xl border border-border bg-surface p-3 transition hover:border-border-strong hover:bg-surface-hover'
                    }
                    style={{ boxShadow: 'var(--shadow-card)' }}
                  >
                    <SiteFavicon
                      title={item.title}
                      url={item.url}
                      icon={item.icon}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          dir="auto"
                          className="truncate text-sm font-medium text-ink"
                        >
                          {item.title}
                        </span>
                        {item.shortcut && (
                          <kbd
                            dir="ltr"
                            className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 text-[10px] font-mono text-ink-secondary"
                          >
                            {item.shortcut}
                          </kbd>
                        )}
                        {effectiveNewTab && (
                          <ExternalLink className="h-3 w-3 shrink-0 text-ink-faint" />
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-muted">
                        <span className="truncate">
                          {workspaceName} / {groupTitle}
                        </span>
                        <span>•</span>
                        <span dir="ltr" className="truncate">
                          {extractDomain(item.url)}
                        </span>
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          onDragStart={handleDragStart}
          onDragCancel={() => setActiveDrag(null)}
          onDragEnd={handleDragEnd}
        >
          {/* Workspace Tabs */}
          <div className="space-y-2.5">
            <WorkspaceTabs
              workspaces={data.workspaces}
              activeWorkspaceId={activeWorkspace.id}
              isDraggingGroup={activeDrag?.type === 'group'}
              onSelect={setActiveWorkspace}
              onAdd={() => {
                setEditingWs(null);
                setWsModalOpen(true);
              }}
              onEdit={(ws) => {
                setEditingWs(ws);
                setWsModalOpen(true);
              }}
              onDelete={handleDeleteWorkspace}
            />

            {activeWorkspace.description && (
              <p className="text-xs text-ink-muted">
                {activeWorkspace.description}
              </p>
            )}
          </div>

          {activeWorkspace.groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface py-16 text-center">
              <p className="text-sm text-ink-muted">
                هنوز هیچ گروهی در فضای «{activeWorkspace.name}» ندارید.
              </p>
              <Button
                variant="primary"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setEditingGroup(null);
                  setGroupModalOpen(true);
                }}
              >
                <FolderPlus className="h-3.5 w-3.5" />
                ساخت اولین گروه
              </Button>
            </div>
          ) : (
            <SortableContext
              items={groupSortableIds}
              strategy={rectSortingStrategy}
            >
              <div
                className={`${groupsGridClass} ${effectiveDenseMode ? 'gap-3' : 'gap-4'}`}
              >
                {activeWorkspace.groups.map((group) => (
                  <GroupCard
                    key={group.id}
                    group={group}
                    workspaceColumns={workspaceColumns}
                    otherWorkspaces={otherWorkspaces}
                    showDomainSubtitle={effectiveShowDomain}
                    denseMode={effectiveDenseMode}
                    linkOpenBehavior={settings.linkOpenBehavior}
                    onToggleCollapse={(gid) =>
                      toggleGroupCollapse(activeWorkspace.id, gid)
                    }
                    onAddSite={(gid) => openAddSiteModal(gid)}
                    onEditGroup={(grp) => {
                      setEditingGroup(grp);
                      setGroupModalOpen(true);
                    }}
                    onDeleteGroup={handleDeleteGroup}
                    onMoveGroupToWorkspace={handleMoveGroupToWorkspace}
                    onEditSite={openEditSiteModal}
                    onDeleteSite={handleDeleteSite}
                  />
                ))}
              </div>
            </SortableContext>
          )}

          <DragOverlay>
            {activeDrag?.type === 'item' ? (
              <SiteTile
                item={activeDrag.item}
                groupId={activeDrag.groupId}
                showDomainSubtitle={effectiveShowDomain}
                denseMode={effectiveDenseMode}
                linkOpenBehavior={settings.linkOpenBehavior}
                onEdit={() => {}}
                onDelete={() => {}}
                isOverlay
              />
            ) : activeDrag?.type === 'group' ? (
              <GroupCard
                group={activeDrag.group}
                workspaceColumns={workspaceColumns}
                showDomainSubtitle={effectiveShowDomain}
                denseMode={effectiveDenseMode}
                linkOpenBehavior={settings.linkOpenBehavior}
                isOverlay
                onToggleCollapse={() => {}}
                onAddSite={() => {}}
                onEditGroup={() => {}}
                onDeleteGroup={() => {}}
                onEditSite={() => {}}
                onDeleteSite={() => {}}
              />
            ) : activeDrag?.type === 'workspace' ? (
              <WorkspaceTabPill
                workspace={activeDrag.workspace}
                isActive={activeDrag.workspace.id === activeWorkspace.id}
                isOverlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* Modals */}
      <SiteModal
        open={siteModalOpen}
        onClose={() => setSiteModalOpen(false)}
        groups={activeWorkspace.groups}
        initialGroupId={siteModalGroupId}
        editingItem={editingSite?.item ?? null}
        onSubmit={(targetGroupId, draft) => {
          if (editingSite) {
            const updated = updateItem(
              activeWorkspace.id,
              editingSite.groupId,
              targetGroupId,
              editingSite.item.id,
              draft
            );
            if (updated) toast.success('تغییرات سایت ذخیره شد.');
            return updated;
          }

          const added = addItem(activeWorkspace.id, targetGroupId, draft);
          if (added) toast.success(`«${draft.title}» اضافه شد.`);
          return added !== null;
        }}
      />

      <GroupModal
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        editingGroup={editingGroup}
        workspaces={data.workspaces}
        currentWorkspaceId={activeWorkspace.id}
        onSubmit={(draft, targetWorkspaceId) => {
          const destWorkspaceId = targetWorkspaceId || activeWorkspace.id;
          const destWs = data.workspaces.find((w) => w.id === destWorkspaceId);

          if (editingGroup) {
            const updated = updateGroup(
              activeWorkspace.id,
              editingGroup.id,
              draft,
              destWorkspaceId
            );
            if (!updated) return false;

            if (destWorkspaceId !== activeWorkspace.id && destWs) {
              toast.success(
                `دسته «${draft.title}» به تب «${destWs.name}» منتقل و ذخیره شد.`
              );
            } else {
              toast.success('گروه به‌روزرسانی شد.');
            }
            return true;
          }

          const created = addGroup(destWorkspaceId, draft);
          if (!created) return false;

          if (destWorkspaceId !== activeWorkspace.id && destWs) {
            toast.success(
              `گروه «${draft.title}» در تب «${destWs.name}» ساخته شد.`
            );
          } else {
            toast.success(`گروه «${draft.title}» ساخته شد.`);
          }
          return true;
        }}
      />

      <WorkspaceModal
        open={wsModalOpen}
        onClose={() => setWsModalOpen(false)}
        editingWorkspace={editingWs}
        currentIndex={editingWsIndex}
        totalWorkspaces={data.workspaces.length}
        onSubmit={(draft, targetIndex) => {
          if (editingWs) {
            if (!updateWorkspace(editingWs.id, draft)) return false;
            if (targetIndex !== undefined && targetIndex !== editingWsIndex) {
              if (!moveWorkspaceToIndex(editingWs.id, targetIndex)) return false;
            }
            toast.success('تنظیمات تب ذخیره شد.');
            return true;
          }

          const created = addWorkspace(draft);
          if (!created) return false;
          toast.success(`تب «${draft.name}» ساخته شد.`);
          return true;
        }}
      />

      <BackupModal
        open={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        data={data}
        eventBus={context.eventBus}
        onImportBackup={importBackupData}
        onImportBrowserWorkspace={importWorkspace}
        onResetDefaults={resetToDefaults}
      />

      <ConfirmModal
        open={confirmDialog !== null}
        onClose={() => setConfirmDialog(null)}
        onConfirm={() => confirmDialog?.onConfirm()}
        title={confirmDialog?.title ?? ''}
        message={confirmDialog?.message ?? ''}
      />
    </div>
  );
};
