import React, { useEffect, useId, useRef, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from '@dnd-kit/sortable';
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
import { getLucideIcon } from '../../../shared/ui/IconMap';
import { cn } from '../../../shared/utils/cn';
import type { BookmarkGroup, BookmarkItem, Workspace } from '../schema';
import { SiteTile } from './SiteTile';

const GRID_COLS_CLASS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
};

interface GroupCardProps {
  group: BookmarkGroup;
  workspaceColumns?: number;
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
  const [moveMenuOpen, setMoveMenuOpen] = useState(false);
  const moveMenuRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    if (!moveMenuOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        moveMenuRef.current &&
        !moveMenuRef.current.contains(e.target as Node)
      ) {
        setMoveMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMoveMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [moveMenuOpen]);

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    boxShadow: isOverlay ? 'var(--shadow-elevated)' : 'var(--shadow-card)',
  };

  const itemSortableIds = group.items.map((item) => `item:${item.id}`);

  // گروه‌های ۳ و ۴ ستونه در چیدمان چندستونه تب تمام عرض می‌شوند تا سایت‌ها فشرده نشوند
  const spanClass =
    group.columns >= 3
      ? workspaceColumns >= 3
        ? 'md:col-span-2 xl:col-span-3'
        : workspaceColumns === 2
          ? 'lg:col-span-2'
          : ''
      : '';

  const showMenu = moveMenuOpen && !isDragging && !isOverlay;

  const itemsGrid = (
    <div
      className={cn(
        'grid',
        denseMode ? 'gap-1.5' : 'gap-2',
        GRID_COLS_CLASS[group.columns] ?? GRID_COLS_CLASS[2]
      )}
    >
      {group.items.map((item) => (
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
        'flex flex-col rounded-2xl border border-border bg-surface backdrop-blur-md transition-all',
        denseMode ? 'p-3' : 'p-4',
        spanClass,
        showMenu && 'relative z-30',
        isDragging && 'opacity-35 ring-2 ring-accent-border',
        isOverlay && 'border-accent-border bg-surface-elevated',
        isOver && 'border-accent-border bg-accent-soft'
      )}
    >
      {/* Group Header */}
      <div
        ref={group.collapsed ? setDropRef : undefined}
        className={cn(
          'flex items-center justify-between gap-2',
          !group.collapsed && (denseMode ? 'mb-2.5' : 'mb-3')
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {!isOverlay && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              title="کشیدن برای مرتب‌سازی یا انتقال به تب دیگر"
              aria-label="جابه‌جایی گروه"
              className="touch-none cursor-grab rounded p-1 text-ink-faint transition hover:bg-surface-subtle hover:text-ink active:cursor-grabbing"
            >
              <GripHorizontal className="h-4 w-4" />
            </button>
          )}

          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: group.accentColor || '#3b82f6' }}
          />

          <button
            type="button"
            onClick={() => onToggleCollapse(group.id)}
            aria-expanded={!group.collapsed}
            aria-controls={group.collapsed ? undefined : contentId}
            className="flex min-w-0 items-center gap-1.5 text-right cursor-pointer focus:outline-none"
          >
            <h2 className="truncate text-sm font-semibold text-ink">
              {group.title}
            </h2>
            <span className="rounded-md bg-surface-subtle px-1.5 py-0.5 text-[10px] font-mono text-ink-muted">
              {group.items.length}
            </span>
            {group.collapsed ? (
              <ChevronLeft className="h-3.5 w-3.5 text-ink-muted" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
            )}
          </button>
        </div>

        {/* Group Actions */}
        {!isOverlay && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onAddSite(group.id)}
              title="افزودن سایت به این گروه"
              aria-label={`افزودن سایت به ${group.title}`}
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-subtle hover:text-accent-ink-muted cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>

            {otherWorkspaces.length > 0 && onMoveGroupToWorkspace && (
              <div ref={moveMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMoveMenuOpen((prev) => !prev)}
                  title="انتقال دسته به تب دیگر"
                  aria-label={`انتقال ${group.title} به تب دیگر`}
                  aria-expanded={showMenu}
                  aria-haspopup="menu"
                  className={cn(
                    'rounded-lg p-1.5 transition cursor-pointer',
                    showMenu
                      ? 'bg-accent-soft text-accent-ink'
                      : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                  )}
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                </button>

                {showMenu && (
                  <div
                    role="menu"
                    aria-label="انتخاب تب مقصد"
                    className="absolute left-0 top-full z-40 mt-1.5 w-52 rounded-xl border border-border-strong bg-surface-elevated p-1.5 backdrop-blur-xl"
                    style={{ boxShadow: 'var(--shadow-elevated)' }}
                  >
                    <div className="px-2 py-1 text-[11px] font-medium text-ink-muted">
                      انتقال دسته به تب...
                    </div>
                    <div className="max-h-56 space-y-0.5 overflow-y-auto">
                      {otherWorkspaces.map((ws) => {
                        const WsIcon = getLucideIcon(ws.icon);
                        return (
                          <button
                            key={ws.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMoveMenuOpen(false);
                              onMoveGroupToWorkspace(group.id, ws.id);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-right text-xs text-ink-secondary transition hover:bg-surface-hover hover:text-ink cursor-pointer"
                          >
                            {ws.accentColor && (
                              <span
                                aria-hidden="true"
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: ws.accentColor }}
                              />
                            )}
                            <WsIcon className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                            <span className="min-w-0 flex-1 truncate">
                              {ws.name}
                            </span>
                            <span className="text-[10px] font-mono text-ink-faint">
                              {ws.groups.length}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => onEditGroup(group)}
              title="ویرایش گروه"
              aria-label={`ویرایش ${group.title}`}
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-subtle hover:text-ink cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteGroup(group)}
              title="حذف گروه"
              aria-label={`حذف ${group.title}`}
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-danger-bg-hover hover:text-danger-ink cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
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
            itemsGrid
          ) : (
            <SortableContext
              items={itemSortableIds}
              strategy={rectSortingStrategy}
            >
              {itemsGrid}
            </SortableContext>
          )}
        </div>
      )}
    </section>
  );
};
