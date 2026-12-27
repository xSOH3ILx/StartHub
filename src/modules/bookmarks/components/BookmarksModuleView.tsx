import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { ExternalLink, FolderPlus, LayoutGrid, List, SearchX } from 'lucide-react';
import { resolveOpenInNewTab, useAppSettingsStore, type ModuleComponentProps } from '../../../core';
import { Button } from '../../../shared/ui/Button';
import { ConfirmModal } from '../../../shared/ui/ConfirmModal';
import { LoadingModal } from '../../../shared/ui/Modal';
import { toast } from '../../../shared/ui/Toast';
import { extractDomain } from '../../../shared/utils/url';
import type { BookmarkGroup, BookmarkItem, BookmarksModuleConfig, Workspace } from '../schema';
import { createBookmarkSearch, normalizeSearchText } from '../services/search.service';
import { useBookmarksStore } from '../store';
import { CommandBar } from './CommandBar';
import { GroupCard } from './GroupCard';
import { SiteFavicon } from './SiteFavicon';
import { SiteTile } from './SiteTile';
import { WorkspaceTabPill, WorkspaceTabs } from './WorkspaceTabs';

const SiteModal = lazy(() =>
  import('./SiteModal').then((module) => ({ default: module.SiteModal }))
);

const GroupModal = lazy(() =>
  import('./GroupModal').then((module) => ({ default: module.GroupModal }))
);

const WorkspaceModal = lazy(() =>
  import('./WorkspaceModal').then((module) => ({
    default: module.WorkspaceModal,
  }))
);

const BackupModal = lazy(() =>
  import('./BackupModal').then((module) => ({ default: module.BackupModal }))
);

const SEARCH_PAGE_SIZE = 50;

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

export const BookmarksModuleView: React.FC<ModuleComponentProps<BookmarksModuleConfig>> = ({
  context,
}) => {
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

  const linkOpenBehavior = useAppSettingsStore((state) => state.settings.linkOpenBehavior);
  const clearSearchOnOpen = useAppSettingsStore((state) => state.settings.clearSearchOnOpen);
  const autoFocusSearch = useAppSettingsStore((state) => state.settings.autoFocusSearch);
  const baseShowDomain = useAppSettingsStore((state) => state.settings.showDomainSubtitle);
  const baseDenseMode = useAppSettingsStore((state) => state.settings.denseMode);

  // Modal States
  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [siteWorkspaceId, setSiteWorkspaceId] = useState('');
  const [siteModalGroupId, setSiteModalGroupId] = useState('');
  const [editingSite, setEditingSite] = useState<{
    item: BookmarkItem;
    groupId: string;
  } | null>(null);

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupWorkspaceId, setGroupWorkspaceId] = useState('');
  const [editingGroup, setEditingGroup] = useState<BookmarkGroup | null>(null);

  const [wsModalOpen, setWsModalOpen] = useState(false);
  const [editingWorkspace, setEditingWorkspace] = useState<{
    workspace: Workspace;
    index: number;
  } | null>(null);

  const [listView, setListView] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>(null);

  // Search keyboard selection index
  const [selectedSearchIdx, setSelectedSearchIdx] = useState(0);
  const selectedSearchResultRef = useRef<HTMLAnchorElement>(null);

  // Active drag state for DragOverlay (both item & group)
  const [activeDrag, setActiveDrag] = useState<ActiveDragPayload>(null);

  // گوش دادن به رویداد EventBus برای خروجی بکاپ از ماژول‌های آینده فاز ۲
  useEffect(() => {
    return context.eventBus.on('backup:export-requested', async () => {
      try {
        const { exportBookmarksBackup } = await import('../services/backup.service');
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
    () => data.workspaces.find((w) => w.id === data.activeWorkspaceId) ?? data.workspaces[0],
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
        return closestCorners({
          ...args,
          droppableContainers: groupContainers,
        });
      }

      if (activeType === 'item') {
        const itemAndDropzoneContainers = args.droppableContainers.filter(
          (c) => c.data.current?.type === 'item' || c.data.current?.type === 'group-dropzone'
        );

        const pointerHits = pointerWithin({
          ...args,
          droppableContainers: itemAndDropzoneContainers,
        });

        if (pointerHits.length > 0) {
          const containerTypeById = new Map(
            itemAndDropzoneContainers.map((c) => [c.id, c.data.current?.type])
          );
          const itemHit = pointerHits.find((hit) => containerTypeById.get(hit.id) === 'item');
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

  const normalizedSearchQuery = normalizeSearchText(searchQuery);
  const isSearching = normalizedSearchQuery.length > 0;
  const search = useMemo(() => createBookmarkSearch(data.workspaces), [data.workspaces]);
  const searchResults = useMemo(
    () => search(normalizedSearchQuery),
    [search, normalizedSearchQuery]
  );
  const selectedIndex = Math.min(selectedSearchIdx, Math.max(0, searchResults.length - 1));
  const selectedResult = searchResults[selectedIndex];
  const pageStart = Math.floor(selectedIndex / SEARCH_PAGE_SIZE) * SEARCH_PAGE_SIZE;
  const pageEnd = Math.min(pageStart + SEARCH_PAGE_SIZE, searchResults.length);
  const visibleResults = searchResults.slice(pageStart, pageEnd);

  useEffect(() => {
    if (selectedResult) {
      selectedSearchResultRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedResult]);

  const handleSearchQueryChange = (value: string) => {
    setSearchQuery(value);
    setSelectedSearchIdx(0);
  };

  const handleNavigateSearchResults = (direction: 'up' | 'down') => {
    if (searchResults.length === 0) return;
    const step = direction === 'up' ? -1 : 1;
    setSelectedSearchIdx((prev) => {
      const current = Math.min(prev, searchResults.length - 1);
      return (current + step + searchResults.length) % searchResults.length;
    });
  };

  const selectSearchPage = (start: number) => {
    setSelectedSearchIdx(start);
    context.eventBus.emit('search:focus-requested', undefined);
  };

  const handleOpenSelectedSearchResult = () => {
    const selected = selectedResult?.item;
    if (!selected) return;

    const openNewTab = resolveOpenInNewTab(selected.openInNewTab, linkOpenBehavior);

    if (openNewTab) {
      window.open(selected.url, '_blank', 'noopener,noreferrer');
      if (clearSearchOnOpen) {
        handleSearchQueryChange('');
      }
    } else {
      window.location.href = selected.url;
    }
  };

  const handleMoveGroupToWorkspace = useCallback(
    async (groupId: string, targetWorkspaceId: string) => {
      if (targetWorkspaceId === activeWorkspace.id) return;
      const movingGroup = activeWorkspace.groups.find((g) => g.id === groupId);
      const targetWs = data.workspaces.find((w) => w.id === targetWorkspaceId);
      if (!movingGroup || !targetWs) return;

      if (await moveGroupToWorkspace(activeWorkspace.id, targetWorkspaceId, groupId)) {
        toast.success(`گروه «${movingGroup.title}» به فضای کاری «${targetWs.name}» منتقل شد.`);
      }
    },
    [activeWorkspace.id, activeWorkspace.groups, data.workspaces, moveGroupToWorkspace]
  );

  // Drag & Drop Handlers
  const handleDragStart = (event: DragStartEvent) => {
    const activeData = event.active.data.current;
    if (activeData?.type === 'item') {
      const grp = activeWorkspace.groups.find((g) => g.id === activeData.groupId);
      const found = grp?.items.find((i) => i.id === activeData.itemId);
      if (found) {
        setActiveDrag({
          type: 'item',
          item: found,
          groupId: activeData.groupId,
        });
      }
    } else if (activeData?.type === 'group') {
      const foundGroup = activeWorkspace.groups.find((g) => g.id === activeData.groupId);
      if (foundGroup) {
        setActiveDrag({ type: 'group', group: foundGroup });
      }
    } else if (activeData?.type === 'workspace') {
      const foundWs = data.workspaces.find((w) => w.id === activeData.workspaceId);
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
        void reorderWorkspaces(activeData.workspaceId, targetWorkspaceId);
      }
      return;
    }

    if (activeData.type === 'group') {
      if (overData.type === 'workspace') {
        const targetWorkspaceId = overData.workspaceId as string | undefined;
        if (targetWorkspaceId) {
          void handleMoveGroupToWorkspace(activeData.groupId as string, targetWorkspaceId);
        }
        return;
      }

      const targetGroupId = overData.groupId as string | undefined;
      if (targetGroupId && targetGroupId !== activeData.groupId) {
        void reorderGroups(activeWorkspace.id, activeData.groupId, targetGroupId);
      }
      return;
    }

    if (activeData.type === 'item') {
      const sourceGroupId = activeData.groupId as string;
      const targetGroupId = overData.groupId as string | undefined;
      if (!targetGroupId) return;

      const overItemId = overData.type === 'item' ? (overData.itemId as string) : undefined;

      void moveItem(
        activeWorkspace.id,
        sourceGroupId,
        targetGroupId,
        activeData.itemId,
        overItemId
      );
    }
  };

  // Site Modal Triggers
  const openAddSiteModal = async (groupId?: string) => {
    const workspaceId = activeWorkspace.id;
    if (activeWorkspace.groups.length === 0) {
      const createdGroupId = await addGroup(workspaceId, {
        title: 'سایت‌های پرکاربرد',
        accentColor: '#3b82f6',
        columns: 2,
      });
      if (!createdGroupId) return;
      setSiteModalGroupId(createdGroupId);
    } else {
      setSiteModalGroupId(groupId ?? activeWorkspace.groups[0]?.id ?? '');
    }
    setSiteWorkspaceId(workspaceId);
    setEditingSite(null);
    setSiteModalOpen(true);
  };

  const openEditSiteModal = (item: BookmarkItem, groupId: string) => {
    setSiteWorkspaceId(activeWorkspace.id);
    setEditingSite({ item, groupId });
    setSiteModalGroupId(groupId);
    setSiteModalOpen(true);
  };

  const handleDeleteSite = async (item: BookmarkItem, groupId: string) => {
    const group = activeWorkspace.groups.find((entry) => entry.id === groupId);
    const index = group?.items.findIndex((entry) => entry.id === item.id) ?? -1;
    const workspaceId = activeWorkspace.id;

    if (!(await deleteItem(workspaceId, groupId, item))) return;

    toast.info(`«${item.title}» حذف شد.`, {
      label: 'بازگردانی',
      onClick: async () => {
        if (await restoreItem(workspaceId, groupId, item, Math.max(0, index))) {
          toast.success(`«${item.title}» بازگردانده شد.`);
        }
      },
    });
  };

  const handleDeleteGroup = async (group: BookmarkGroup) => {
    if (group.items.length === 0) {
      if (await deleteGroup(activeWorkspace.id, group)) {
        toast.info(`گروه «${group.title}» حذف شد.`);
      }
      return;
    }

    setConfirmDialog({
      title: 'حذف گروه',
      message: `گروه «${group.title}» شامل ${group.items.length} سایت است. با حذف گروه، تمام سایت‌های داخل آن نیز حذف می‌شوند.`,
      onConfirm: async () => {
        if (await deleteGroup(activeWorkspace.id, group)) {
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
      onConfirm: async () => {
        if (await deleteWorkspace(ws)) {
          toast.info(`فضای کاری «${ws.name}» حذف شد.`);
        }
      },
    });
  };

  if (!isLoaded) {
    return <div className="min-h-[60vh]" />;
  }

  const openAddGroup = () => {
    setGroupWorkspaceId(activeWorkspace.id);
    setEditingGroup(null);
    setGroupModalOpen(true);
  };

  const groupSortableIds = activeWorkspace.groups.map((g) => `group:${g.id}`);
  const workspaceColumns = activeWorkspace.columns;
  const groupsGridClass =
    workspaceColumns === 1
      ? 'grid grid-cols-1'
      : workspaceColumns === 3
        ? 'grid items-start grid-cols-1 md:grid-cols-2 2xl:grid-cols-3'
        : 'grid items-start grid-cols-1 md:grid-cols-2';

  return (
    <div className="space-y-5">
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragCancel={() => setActiveDrag(null)}
        onDragEnd={handleDragEnd}
      >
        <div className="grid items-start gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-10">
          <WorkspaceTabs
            workspaces={data.workspaces}
            activeWorkspaceId={activeWorkspace.id}
            isDraggingGroup={activeDrag?.type === 'group'}
            onSelect={(id) => {
              if (isSearching) handleSearchQueryChange('');
              void setActiveWorkspace(id);
              window.scrollTo({ top: 0 });
            }}
            onOpenBackup={() => setBackupModalOpen(true)}
            onAdd={() => {
              setEditingWorkspace(null);
              setWsModalOpen(true);
            }}
            onEdit={(ws) => {
              setEditingWorkspace({
                workspace: ws,
                index: data.workspaces.findIndex((workspace) => workspace.id === ws.id),
              });
              setWsModalOpen(true);
            }}
            onDelete={handleDeleteWorkspace}
          />

          <div className="min-w-0 space-y-5">
            {/* Top Search & Action Bar */}
            <CommandBar
              query={searchQuery}
              autoFocusSearch={autoFocusSearch}
              onQueryChange={handleSearchQueryChange}
              onEnterSubmit={handleOpenSelectedSearchResult}
              onNavigateResults={handleNavigateSearchResults}
              onAddSite={() => openAddSiteModal()}
              onAddGroup={openAddGroup}
              resultsCount={searchResults.length}
              activeResultId={
                selectedResult ? `search-result-${selectedResult.item.id}` : undefined
              }
              eventBus={context.eventBus}
            />

            {/* Search Results View OR Workspaces + Bento Grid View */}
            {isSearching ? (
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <p role="status" className="min-w-0 wrap-anywhere">
                    {searchResults.length} نتیجه برای «<bdi>{searchQuery}</bdi>»
                  </p>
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
                    className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3"
                  >
                    {visibleResults.map(({ item, groupTitle, workspaceName }, indexOnPage) => {
                      const index = pageStart + indexOnPage;
                      const selected = index === selectedIndex;
                      const effectiveNewTab = resolveOpenInNewTab(
                        item.openInNewTab,
                        linkOpenBehavior
                      );

                      return (
                        <a
                          key={item.id}
                          id={`search-result-${item.id}`}
                          role="option"
                          aria-selected={selected}
                          aria-posinset={index + 1}
                          aria-setsize={searchResults.length}
                          ref={selected ? selectedSearchResultRef : undefined}
                          tabIndex={-1}
                          href={item.url}
                          target={effectiveNewTab ? '_blank' : '_self'}
                          rel={effectiveNewTab ? 'noopener noreferrer' : undefined}
                          onClick={() => {
                            if (effectiveNewTab && clearSearchOnOpen) {
                              handleSearchQueryChange('');
                            }
                          }}
                          className={
                            selected
                              ? 'flex items-center gap-3 rounded-xl border border-accent-border bg-accent-soft p-3 ring-1 ring-accent-border transition'
                              : 'flex items-center gap-3 rounded-xl border border-border bg-surface p-3 transition hover:border-border-strong hover:bg-surface-hover'
                          }
                          style={{ boxShadow: 'var(--shadow-card)' }}
                        >
                          <SiteFavicon title={item.title} url={item.url} icon={item.icon} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span dir="auto" className="truncate text-sm font-medium text-ink">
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
                {searchResults.length > SEARCH_PAGE_SIZE && (
                  <nav
                    aria-label="صفحه‌های نتایج جستجو"
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="text-xs text-ink-muted">
                      نمایش {pageStart + 1} تا {pageEnd} از {searchResults.length}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={pageStart === 0}
                        onClick={() => selectSearchPage(pageStart - SEARCH_PAGE_SIZE)}
                      >
                        نتایج قبلی
                      </Button>
                      <Button
                        size="sm"
                        disabled={pageEnd === searchResults.length}
                        onClick={() => selectSearchPage(pageEnd)}
                      >
                        نتایج بعدی
                      </Button>
                    </div>
                  </nav>
                )}
              </section>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-2xl font-bold leading-relaxed wrap-anywhere">
                      <bdi>{activeWorkspace.name}</bdi>
                    </h2>
                    {activeWorkspace.description && (
                      <p className="text-sm text-ink-muted wrap-anywhere">
                        {activeWorkspace.description}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1">
                    {(
                      [
                        ['نمای شبکه‌ای', LayoutGrid, false],
                        ['نمای فهرست', List, true],
                      ] as const
                    ).map(([label, Icon, list]) => (
                      <Button
                        key={label}
                        size="icon"
                        variant={listView === list ? 'secondary' : 'ghost'}
                        aria-label={label}
                        title={label}
                        aria-pressed={listView === list}
                        className="size-10"
                        onClick={() => setListView(list)}
                      >
                        <Icon aria-hidden="true" className="size-4" />
                      </Button>
                    ))}
                  </div>
                </div>
                {activeWorkspace.groups.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface py-16 text-center">
                    <p className="text-sm text-ink-muted">
                      هنوز هیچ گروهی در فضای «{activeWorkspace.name}» ندارید.
                    </p>
                    <Button variant="primary" size="sm" className="mt-4" onClick={openAddGroup}>
                      <FolderPlus className="h-3.5 w-3.5" />
                      ساخت اولین گروه
                    </Button>
                  </div>
                ) : (
                  <SortableContext items={groupSortableIds} strategy={rectSortingStrategy}>
                    <div
                      className={`${listView ? 'grid grid-cols-1' : groupsGridClass} ${effectiveDenseMode ? 'gap-3' : 'gap-4'}`}
                    >
                      {activeWorkspace.groups.map((group) => (
                        <GroupCard
                          key={group.id}
                          group={group}
                          workspaceColumns={listView ? 1 : workspaceColumns}
                          listView={listView}
                          otherWorkspaces={otherWorkspaces}
                          showDomainSubtitle={effectiveShowDomain}
                          denseMode={effectiveDenseMode}
                          linkOpenBehavior={linkOpenBehavior}
                          onToggleCollapse={(gid) => toggleGroupCollapse(activeWorkspace.id, gid)}
                          onAddSite={(gid) => openAddSiteModal(gid)}
                          onEditGroup={(grp) => {
                            setGroupWorkspaceId(activeWorkspace.id);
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
              </>
            )}
          </div>
        </div>
        <DragOverlay>
          {activeDrag?.type === 'item' ? (
            <SiteTile
              item={activeDrag.item}
              groupId={activeDrag.groupId}
              showDomainSubtitle={effectiveShowDomain}
              denseMode={effectiveDenseMode}
              linkOpenBehavior={linkOpenBehavior}
              onEdit={() => {}}
              onDelete={() => {}}
              isOverlay
            />
          ) : activeDrag?.type === 'group' ? (
            <GroupCard
              group={activeDrag.group}
              workspaceColumns={listView ? 1 : workspaceColumns}
              listView={listView}
              showDomainSubtitle={effectiveShowDomain}
              denseMode={effectiveDenseMode}
              linkOpenBehavior={linkOpenBehavior}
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

      <Suspense
        fallback={
          <LoadingModal
            title={
              siteModalOpen
                ? 'سایت'
                : groupModalOpen
                  ? 'گروه'
                  : wsModalOpen
                    ? 'فضای کاری'
                    : 'پشتیبان‌گیری و درون‌ریزی'
            }
            onClose={() => {
              setSiteModalOpen(false);
              setGroupModalOpen(false);
              setWsModalOpen(false);
              setBackupModalOpen(false);
            }}
          />
        }
      >
        {siteModalOpen && (
          <SiteModal
            open
            onClose={() => setSiteModalOpen(false)}
            groups={data.workspaces.find((ws) => ws.id === siteWorkspaceId)?.groups ?? []}
            initialGroupId={siteModalGroupId}
            editingItem={editingSite?.item ?? null}
            onSubmit={async (targetGroupId, draft) => {
              if (editingSite) {
                const updated = await updateItem(
                  siteWorkspaceId,
                  editingSite.groupId,
                  targetGroupId,
                  editingSite.item,
                  draft
                );
                if (updated) toast.success('تغییرات سایت ذخیره شد.');
                return updated;
              }

              const added = await addItem(siteWorkspaceId, targetGroupId, draft);
              if (added) toast.success(`«${draft.title}» اضافه شد.`);
              return added !== null;
            }}
          />
        )}
        {groupModalOpen && (
          <GroupModal
            open
            onClose={() => setGroupModalOpen(false)}
            editingGroup={editingGroup}
            workspaces={data.workspaces}
            currentWorkspaceId={groupWorkspaceId}
            onSubmit={async (draft, targetWorkspaceId) => {
              const destWorkspaceId = targetWorkspaceId || groupWorkspaceId;
              const destWs = data.workspaces.find((w) => w.id === destWorkspaceId);

              if (editingGroup) {
                const updated = await updateGroup(
                  groupWorkspaceId,
                  editingGroup,
                  draft,
                  destWorkspaceId
                );
                if (!updated) return false;

                if (destWorkspaceId !== groupWorkspaceId && destWs) {
                  toast.success(`گروه «${draft.title}» به فضای کاری «${destWs.name}» منتقل و ذخیره شد.`);
                } else {
                  toast.success('گروه به‌روزرسانی شد.');
                }
                return true;
              }

              const created = await addGroup(destWorkspaceId, draft);
              if (!created) return false;

              if (destWorkspaceId !== groupWorkspaceId && destWs) {
                toast.success(`گروه «${draft.title}» در فضای کاری «${destWs.name}» ساخته شد.`);
              } else {
                toast.success(`گروه «${draft.title}» ساخته شد.`);
              }
              return true;
            }}
          />
        )}
        {wsModalOpen && (
          <WorkspaceModal
            open
            onClose={() => setWsModalOpen(false)}
            editingWorkspace={editingWorkspace?.workspace}
            currentIndex={editingWorkspace?.index}
            totalWorkspaces={data.workspaces.length}
            onSubmit={async (draft, targetIndex) => {
              if (editingWorkspace) {
                const newIndex = targetIndex === editingWorkspace.index ? undefined : targetIndex;
                if (!(await updateWorkspace(editingWorkspace.workspace, draft, newIndex)))
                  return false;
                toast.success('تنظیمات فضای کاری ذخیره شد.');
                return true;
              }

              const created = await addWorkspace(draft);
              if (!created) return false;
              toast.success(`فضای کاری «${draft.name}» ساخته شد.`);
              return true;
            }}
          />
        )}
        {backupModalOpen && (
          <BackupModal
            open
            onClose={() => setBackupModalOpen(false)}
            data={data}
            eventBus={context.eventBus}
            onImportBackup={importBackupData}
            onImportBrowserWorkspace={importWorkspace}
            onResetDefaults={resetToDefaults}
          />
        )}
      </Suspense>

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
