import React, { useId, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { rectSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowRightLeft,
  ChevronDown,
  ChevronLeft,
  GripHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { LinkOpenBehavior } from '../../../core';
import { ActionMenu, type MenuAction } from '../../../shared/ui/ActionMenu';
import { cn } from '../../../shared/utils/cn';
import type { BookmarkGroup, BookmarkItem, Workspace } from '../schema';
import { SiteTile } from './SiteTile';

const SITE_BATCH = 48;

const GRID_COLS_CLASS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 @min-[26rem]:grid-cols-2',
  3: 'grid-cols-1 @min-[26rem]:grid-cols-2 @min-[42rem]:grid-cols-3',
  4: 'grid-cols-1 @min-[26rem]:grid-cols-2 @min-[42rem]:grid-cols-3 @min-[56rem]:grid-cols-4',
};

interface GroupCardProps {
  group: BookmarkGroup;
  workspaceColumns?: number;
  listView?: boolean;
  otherWorkspaces?: Workspace[];
  showDomainSubtitle?: boolean;
  denseMode?: boolean;
  linkOpenBehavior?: LinkOpenBehavior;
  isOverlay?: boolean;
  onToggleCollapse: (groupId: string) => void;
  onAddSite: (groupId: string) => void;
  onEditGroup: (group: BookmarkGroup) => void;
  onDeleteGroup: (group: BookmarkGroup) => void;
  onMoveGroupToWorkspace?: (groupId: string, targetWorkspaceId: string) => void;
  onEditSite: (item: BookmarkItem, groupId: string) => void;
  onDeleteSite: (item: BookmarkItem, groupId: string) => void;
}

export const GroupCard: React.FC<GroupCardProps> = ({
  group,
  workspaceColumns = 2,
  listView = false,
  otherWorkspaces = [],
  showDomainSubtitle = true,
  denseMode = false,
  linkOpenBehavior = 'site-default',
  isOverlay = false,
  onToggleCollapse,
  onAddSite,
  onEditGroup,
  onDeleteGroup,
  onMoveGroupToWorkspace,
  onEditSite,
  onDeleteSite,
}) => {
  const contentId = useId();

  const {
    attributes,
    listeners,
    setNodeRef: setSortableRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `group:${group.id}`,
    disabled: isOverlay,
    data: {
      type: 'group',
      groupId: group.id,
      collapsed: group.collapsed,
    },
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `dropzone:${group.id}`,
    disabled: isOverlay,
    data: {
      type: 'group-dropzone',
      groupId: group.id,
    },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    boxShadow: isOverlay ? 'var(--shadow-elevated)' : undefined,
  };

  // Only register rendered drag targets. Global search always sees every site.
  const [limit, setLimit] = useState(SITE_BATCH);
  // Reveal a newly appended or dropped site even when the previous tail was hidden.
  const [revealedId, setRevealedId] = useState<string>();
  const previousItems = React.useRef(group.items);
  React.useEffect(() => {
    const before = previousItems.current;
    previousItems.current = group.items;
    const tail = group.items.at(-1);
    if (!isOverlay && tail && group.items.length > limit && before.at(-1)?.id !== tail.id &&
        (before.length < group.items.length || before.slice(0, limit).some((item) => item.id === tail.id))) {
      setRevealedId(tail.id);
    }
  }, [group.items, limit, isOverlay]);
  const items = group.collapsed ? [] : group.items.slice(0, isOverlay ? 4 : limit);
  const tail = group.items.at(-1);
  const revealed = !isOverlay && tail && tail.id === revealedId && limit < group.items.length
    ? tail : undefined;
  const hiddenCount = group.items.length - items.length - (revealed ? 1 : 0);
  const itemSortableIds = items.map((item) => `item:${item.id}`);
  if (revealed) itemSortableIds.push(`item:${revealed.id}`);

  // گروه‌های ۳ و ۴ ستونه در چیدمان چندستونه فضای کاری تمام عرض می‌شوند تا سایت‌ها فشرده نشوند
  const spanClass =
    group.columns >= 3
      ? workspaceColumns >= 3
        ? 'md:col-span-2 2xl:col-span-3'
        : workspaceColumns === 2
          ? 'md:col-span-2'
          : ''
      : '';

  const groupActions: MenuAction[] = [
    {
      id: 'edit',
      label: 'ویرایش گروه',
      icon: Pencil,
      onSelect: () => onEditGroup(group),
    },
    ...otherWorkspaces.map(
      (workspace): MenuAction => ({
        id: workspace.id,
        label: `انتقال به «${workspace.name}»`,
        icon: ArrowRightLeft,
        onSelect: () => onMoveGroupToWorkspace?.(group.id, workspace.id),
      })
    ),
    {
      id: 'delete',
      label: 'حذف گروه',
      icon: Trash2,
      danger: true,
      onSelect: () => onDeleteGroup(group),
    },
  ];

  const renderGrid = (sites: BookmarkGroup['items']) => (
    <div
      className={cn(
        'grid',
        denseMode ? 'gap-1' : 'gap-1.5',
        listView
          ? 'grid-cols-1 show-actions'
          : (GRID_COLS_CLASS[group.columns] ?? GRID_COLS_CLASS[2])
      )}
    >
      {sites.map((item) => (
        <SiteTile
          key={item.id}
          item={item}
          groupId={group.id}
          showDomainSubtitle={showDomainSubtitle}
          denseMode={denseMode}
          linkOpenBehavior={linkOpenBehavior}
          onEdit={onEditSite}
          onDelete={onDeleteSite}
          isOverlay={isOverlay}
        />
      ))}
    </div>
  );

  return (
    <section
      ref={setSortableRef}
      style={style}
      className={cn(
        'glass-panel @container flex min-w-0 flex-col scroll-mt-5 rounded-2xl border border-border bg-surface transition-colors focus-within:z-20 motion-reduce:transition-none',
        denseMode ? 'p-2.5 sm:p-3' : 'p-3 sm:p-4',
        spanClass,
        isDragging && 'opacity-35 ring-2 ring-accent-border',
        isOverlay && 'border-accent-border bg-surface-elevated',
        isOver && 'border-accent-border bg-accent-soft'
      )}
    >
      <div
        ref={group.collapsed ? setDropRef : undefined}
        className={cn(
          'flex min-w-0 items-center gap-2',
          !group.collapsed && 'mb-2 border-b border-border pb-2'
        )}
      >
        {!isOverlay && (
          <button
            type="button"
            {...attributes}
            {...listeners}
            title="کشیدن برای مرتب‌سازی یا انتقال به فضای کاری دیگر"
            aria-label={`جابه‌جایی گروه ${group.title}`}
            className="flex h-10 w-7 shrink-0 touch-none cursor-grab items-center justify-center rounded-md text-ink-faint transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink-muted active:cursor-grabbing"
          >
            <GripHorizontal aria-hidden="true" className="size-4" />
          </button>
        )}

        <h2 className="min-w-0 flex-1 text-base font-[650] text-ink">
          <button
            type="button"
            onClick={() => onToggleCollapse(group.id)}
            aria-expanded={!group.collapsed}
            aria-controls={group.collapsed ? undefined : contentId}
            className="flex min-h-10 min-w-0 max-w-full cursor-pointer items-center gap-1.5 rounded-md text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink-muted"
          >
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full bg-accent"
              style={group.accentColor ? { backgroundColor: group.accentColor } : undefined}
            />
            <bdi className="line-clamp-2 min-w-0 wrap-anywhere">{group.title}</bdi>
            <span className="rounded px-1 text-[11px] font-medium tabular-nums text-ink-muted">
              {group.items.length.toLocaleString('fa-IR')}
            </span>
            {group.collapsed ? (
              <ChevronLeft aria-hidden="true" className="size-3.5 shrink-0 text-ink-muted" />
            ) : (
              <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-ink-muted" />
            )}
          </button>
        </h2>

        {!isOverlay && (
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => onAddSite(group.id)}
              aria-label={`افزودن سایت به ${group.title}`}
              title="افزودن سایت به گروه"
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-hover hover:text-accent-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink-muted"
            >
              <Plus aria-hidden="true" className="size-4" />
            </button>
            <ActionMenu label={`مدیریت گروه ${group.title}`} actions={groupActions} />
          </div>
        )}
      </div>

      {/* Group Content (Items Grid) */}
      {!group.collapsed && (
        <div id={contentId} ref={setDropRef} className="min-h-[60px]">
          {group.items.length === 0 ? (
            <button
              type="button"
              onClick={() => onAddSite(group.id)}
              className="flex h-16 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border text-xs text-ink-muted transition hover:border-border-strong hover:bg-surface-subtle hover:text-ink cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              سایتی اضافه کنید یا اینجا بکشید
            </button>
          ) : isOverlay ? (
            renderGrid(items)
          ) : (
            <SortableContext items={itemSortableIds} strategy={rectSortingStrategy}>
              {renderGrid(items)}
              {hiddenCount > 0 && (
                <div className="mt-2 flex items-center justify-evenly gap-2">
                  <button
                    type="button"
                    className="min-h-11 px-2 cursor-pointer rounded-lg text-sm text-accent-ink-muted hover:bg-surface-hover"
                    onClick={() => setLimit((current) => current + SITE_BATCH)}
                  >
                    نمایش {Math.min(hiddenCount, SITE_BATCH).toLocaleString('fa-IR')}{' '}
                    سایت دیگر
                  </button>
                  {hiddenCount > SITE_BATCH && (
                    <button
                      type="button"
                      className="min-h-11 cursor-pointer rounded-lg px-2 text-sm text-ink-muted hover:bg-surface-hover"
                      onClick={() => setLimit(group.items.length)}
                    >
                      نمایش همه
                    </button>
                  )}
                </div>
              )}
              {revealed && renderGrid([revealed])}
            </SortableContext>
          )}
        </div>
      )}
    </section>
  );
};
