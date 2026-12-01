import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import type { ModuleComponentProps } from '../../../core/contracts/module';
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
import { WorkspaceTabs } from './WorkspaceTabs';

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
  | null;

export const BookmarksModuleView: React.FC<
  ModuleComponentProps<BookmarksModuleConfig>
> = ({ context, config }) => {
  const {
    data,
    isLoaded,
    searchQuery,
    setSearchQuery,
    setActiveWorkspace,
    addWorkspace,
    updateWorkspace,
    deleteWorkspace,
    addGroup,
    updateGroup,
    deleteGroup,
    toggleGroupCollapse,
    reorderGroups,
    addItem,
    updateItem,
    deleteItem,
    moveItem,
    importBackupData,
    importWorkspace,
    resetToDefaults,
  } = useBookmarksStore();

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

  /**
   * الگوریتم Collision آگاه از نوع (Type-Aware):
   * - هنگام کشیدن Group، فقط سایر Groupها هدف قرار می‌گیرند (آیتم‌های داخلی تکان نمی‌خورند)
   * - هنگام کشیدن Site، ابتدا آیتم‌ها و سپس Dropzone گروه‌ها بررسی می‌شوند
   */
  const collisionDetection = useCallback<CollisionDetection>((args) => {
    const activeType = args.active.data.current?.type;

    if (activeType === 'group') {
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

      // اولویت با قرارگیری دقیق اشاره‌گر روی آیتم یا Dropzone
      const pointerHits = pointerWithin({
        ...args,
        droppableContainers: itemAndDropzoneContainers,
      });

      if (pointerHits.length > 0) {
        // اگر اشاره‌گر همزمان روی یک آیتم و Dropzone گروهش باشد، آیتم اولویت دارد
        const itemHit = pointerHits.find(
          (hit) => hit.data?.droppableContainer?.data.current?.type === 'item'
        );
        return itemHit ? [itemHit] : [pointerHits[0]];
      }

      return closestCorners({
        ...args,
        droppableContainers: itemAndDropzoneContainers,
      });
    }

    return closestCorners(args);
  }, []);

  const activeWorkspace = useMemo(
    () =>
      data.workspaces.find((w) => w.id === data.activeWorkspaceId) ??
      data.workspaces[0],
    [data.workspaces, data.activeWorkspaceId]
  );

  // جستجوی آنی سراسری بین تمام فضاهای کاری (با اولویت کد میانبر دقیق)
  const searchResults = useMemo<SearchResultEntry[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const results: SearchResultEntry[] = [];
    for (const ws of data.workspaces) {
      for (const grp of ws.groups) {
        for (const item of grp.items) {
          let score = 0;
          const shortcut = item.shortcut?.toLowerCase() ?? '';
          const title = item.title.toLowerCase();
          const url = item.url.toLowerCase();
          const desc = item.description?.toLowerCase() ?? '';
          const tags = item.tags.map((t) => t.toLowerCase());

          if (shortcut === q) score += 100;
          else if (shortcut.startsWith(q)) score += 60;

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
  }, [data.workspaces, searchQuery]);

  // ریست کردن ایندکس انتخاب جستجو با تغییر عبارت
  useEffect(() => {
    setSelectedSearchIdx(0);
  }, [searchQuery]);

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
    if (selected.openInNewTab) {
      window.open(selected.url, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = selected.url;
    }
  };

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
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDrag(null);
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current;
    const overData = over.data.current;
    if (!activeData || !overData) return;

    if (activeData.type === 'group') {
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
      setSiteModalGroupId(createdGroupId);
    } else {
      setSiteModalGroupId(groupId ?? activeWorkspace.groups[0].id);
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
    deleteItem(activeWorkspace.id, groupId, item.id);
    toast.info(`«${item.title}» حذف شد.`);
  };

  const handleDeleteGroup = (group: BookmarkGroup) => {
    if (group.items.length === 0) {
      deleteGroup(activeWorkspace.id, group.id);
      toast.info(`گروه «${group.title}» حذف شد.`);
      return;
    }

    setConfirmDialog({
      title: 'حذف گروه',
      message: `گروه «${group.title}» شامل ${group.items.length} سایت است. با حذف گروه، تمام سایت‌های داخل آن نیز حذف می‌شوند.`,
      onConfirm: () => {
        deleteGroup(activeWorkspace.id, group.id);
        toast.info(`گروه «${group.title}» حذف شد.`);
      },
    });
  };

  const handleDeleteWorkspace = (ws: Workspace) => {
    const totalSites = ws.groups.reduce((sum, g) => sum + g.items.length, 0);
    setConfirmDialog({
      title: 'حذف فضای کاری',
      message: `فضای کاری «${ws.name}» (${ws.groups.length} گروه و ${totalSites} سایت) برای همیشه حذف شود؟`,
      onConfirm: () => {
        deleteWorkspace(ws.id);
        toast.info(`فضای کاری «${ws.name}» حذف شد.`);
      },
    });
  };

  if (!isLoaded) {
    return <div className="min-h-[60vh]" />;
  }

  const isSearching = searchQuery.trim().length > 0;
  const groupSortableIds = activeWorkspace.groups.map((g) => `group:${g.id}`);

  return (
    <div className="space-y-5">
      {/* Top Search & Action Bar */}
      <CommandBar
        query={searchQuery}
        onQueryChange={setSearchQuery}
        onEnterSubmit={handleOpenSelectedSearchResult}
        onNavigateResults={handleNavigateSearchResults}
        onAddSite={() => openAddSiteModal()}
        onAddGroup={() => {
          setEditingGroup(null);
          setGroupModalOpen(true);
        }}
        onOpenBackup={() => setBackupModalOpen(true)}
        eventBus={context.eventBus}
      />

      {/* Workspace Tabs */}
      {!isSearching && (
        <WorkspaceTabs
          workspaces={data.workspaces}
          activeWorkspaceId={activeWorkspace.id}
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
      )}

      {/* Search Results View OR Bento Grid View */}
      {isSearching ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
            <span>
              {searchResults.length} نتیجه برای «{searchQuery}»
            </span>
            {searchResults.length > 0 && (
              <span>
                با کلیدهای{' '}
                <kbd className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-zinc-300">
                  ↑↓
                </kbd>{' '}
                انتخاب و با{' '}
                <kbd className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-zinc-300">
                  Enter
                </kbd>{' '}
                باز کنید
              </span>
            )}
          </div>

          {searchResults.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-900 bg-zinc-950/60 py-14 text-center">
              <SearchX className="h-8 w-8 text-zinc-600" />
              <p className="mt-3 text-sm text-zinc-400">
                هیچ سایتی مطابق با جستجوی شما پیدا نشد.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {searchResults.map(({ item, groupTitle, workspaceName }, idx) => (
                <a
                  key={item.id}
                  href={item.url}
                  target={item.openInNewTab ? '_blank' : '_self'}
                  rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
                  onMouseEnter={() => setSelectedSearchIdx(idx)}
                  className={
                    idx === selectedSearchIdx
                      ? 'flex items-center gap-3 rounded-xl border border-blue-500/60 bg-blue-950/25 p-3 ring-1 ring-blue-500/30 transition'
                      : 'flex items-center gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/80 p-3 transition hover:border-zinc-700 hover:bg-zinc-900/80'
                  }
                >
                  <SiteFavicon
                    title={item.title}
                    url={item.url}
                    icon={item.icon}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {item.title}
                      </span>
                      {item.shortcut && (
                        <kbd
                          dir="ltr"
                          className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-mono text-zinc-300"
                        >
                          {item.shortcut}
                        </kbd>
                      )}
                      {item.openInNewTab && (
                        <ExternalLink className="h-3 w-3 text-zinc-500" />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-500">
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
              ))}
            </div>
          )}
        </section>
      ) : activeWorkspace.groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/50 py-16 text-center">
          <p className="text-sm text-zinc-400">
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
        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          onDragStart={handleDragStart}
          onDragCancel={() => setActiveDrag(null)}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={groupSortableIds}
            strategy={rectSortingStrategy}
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {activeWorkspace.groups.map((group) => (
                <GroupCard
                  key={group.id}
                  group={group}
                  showDomainSubtitle={config.showDomainSubtitle}
                  onToggleCollapse={(gid) =>
                    toggleGroupCollapse(activeWorkspace.id, gid)
                  }
                  onAddSite={(gid) => openAddSiteModal(gid)}
                  onEditGroup={(grp) => {
                    setEditingGroup(grp);
                    setGroupModalOpen(true);
                  }}
                  onDeleteGroup={handleDeleteGroup}
                  onEditSite={openEditSiteModal}
                  onDeleteSite={handleDeleteSite}
                />
              ))}
            </div>
          </SortableContext>

          <DragOverlay>
            {activeDrag?.type === 'item' ? (
              <SiteTile
                item={activeDrag.item}
                groupId={activeDrag.groupId}
                showDomainSubtitle={config.showDomainSubtitle}
                onEdit={() => {}}
                onDelete={() => {}}
                isOverlay
              />
            ) : activeDrag?.type === 'group' ? (
              <GroupCard
                group={activeDrag.group}
                showDomainSubtitle={config.showDomainSubtitle}
                isOverlay
                onToggleCollapse={() => {}}
                onAddSite={() => {}}
                onEditGroup={() => {}}
                onDeleteGroup={() => {}}
                onEditSite={() => {}}
                onDeleteSite={() => {}}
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
            updateItem(
              activeWorkspace.id,
              editingSite.groupId,
              targetGroupId,
              editingSite.item.id,
              draft
            );
            toast.success('تغییرات سایت ذخیره شد.');
          } else {
            addItem(activeWorkspace.id, targetGroupId, draft);
            toast.success(`«${draft.title}» اضافه شد.`);
          }
        }}
      />

      <GroupModal
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        editingGroup={editingGroup}
        onSubmit={(draft) => {
          if (editingGroup) {
            updateGroup(activeWorkspace.id, editingGroup.id, draft);
            toast.success('گروه به‌روزرسانی شد.');
          } else {
            addGroup(activeWorkspace.id, draft);
            toast.success(`گروه «${draft.title}» ساخته شد.`);
          }
        }}
      />

      <WorkspaceModal
        open={wsModalOpen}
        onClose={() => setWsModalOpen(false)}
        editingWorkspace={editingWs}
        onSubmit={(draft) => {
          if (editingWs) {
            updateWorkspace(editingWs.id, draft);
            toast.success('فضای کاری به‌روزرسانی شد.');
          } else {
            addWorkspace(draft);
            toast.success(`فضای کاری «${draft.name}» ساخته شد.`);
          }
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
