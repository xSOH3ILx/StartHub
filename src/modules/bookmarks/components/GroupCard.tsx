import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ChevronDown,
  ChevronLeft,
  GripHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { cn } from '../../../shared/utils/cn';
import type { BookmarkGroup, BookmarkItem } from '../schema';
import { SiteTile } from './SiteTile';

const GRID_COLS_CLASS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
};

interface GroupCardProps {
  group: BookmarkGroup;
  showDomainSubtitle?: boolean;
  isOverlay?: boolean;
  onToggleCollapse: (groupId: string) => void;
  onAddSite: (groupId: string) => void;
  onEditGroup: (group: BookmarkGroup) => void;
  onDeleteGroup: (group: BookmarkGroup) => void;
  onEditSite: (item: BookmarkItem, groupId: string) => void;
  onDeleteSite: (item: BookmarkItem, groupId: string) => void;
}

export const GroupCard: React.FC<GroupCardProps> = ({
  group,
  showDomainSubtitle = true,
  isOverlay = false,
  onToggleCollapse,
  onAddSite,
  onEditGroup,
  onDeleteGroup,
  onEditSite,
  onDeleteSite,
}) => {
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
  };

  const itemSortableIds = group.items.map((item) => `item:${item.id}`);

  // گروه‌های ۳ و ۴ ستونه در چیدمان Bento تمام عرض می‌شوند تا سایت‌ها فشرده نشوند
  const spanFullWidth = group.columns >= 3;

  return (
    <section
      ref={setSortableRef}
      style={style}
      className={cn(
        'flex flex-col rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-4 backdrop-blur-md transition-all',
        spanFullWidth && 'lg:col-span-2',
        isDragging && 'opacity-35 ring-2 ring-blue-500/50',
        isOverlay && 'border-blue-500/60 bg-zinc-950 shadow-2xl shadow-black/90',
        isOver && 'border-blue-500/60 bg-blue-950/15'
      )}
    >
      {/* Group Header (وقتی گروه جمع شده باشد، رها کردن سایت روی آن هم پشتیبانی می‌شود) */}
      <div
        ref={group.collapsed ? setDropRef : undefined}
        className={cn(
          'flex items-center justify-between gap-2',
          !group.collapsed && 'mb-3'
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {!isOverlay && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label="جابه‌جایی گروه"
              className="cursor-grab rounded p-1 text-zinc-600 transition hover:bg-zinc-900 hover:text-zinc-300 active:cursor-grabbing"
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
            className="flex min-w-0 items-center gap-1.5 text-right cursor-pointer focus:outline-none"
          >
            <h2 className="truncate text-sm font-semibold text-zinc-100">
              {group.title}
            </h2>
            <span className="rounded-md bg-zinc-900 px-1.5 py-0.5 text-[10px] font-mono text-zinc-500">
              {group.items.length}
            </span>
            {group.collapsed ? (
              <ChevronLeft className="h-3.5 w-3.5 text-zinc-500" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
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
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-blue-400 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onEditGroup(group)}
              title="ویرایش گروه"
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-zinc-100 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteGroup(group)}
              title="حذف گروه"
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Group Content (Items Grid) */}
      {!group.collapsed && (
        <div ref={setDropRef} className="min-h-[60px]">
          {group.items.length === 0 ? (
            <button
              type="button"
              onClick={() => onAddSite(group.id)}
              className="flex h-16 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-800 text-xs text-zinc-500 transition hover:border-zinc-700 hover:bg-zinc-900/40 hover:text-zinc-300 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              سایتی اضافه کنید یا اینجا بکشید
            </button>
          ) : (
            <SortableContext
              items={itemSortableIds}
              strategy={rectSortingStrategy}
            >
              <div
                className={cn(
                  'grid gap-2',
                  GRID_COLS_CLASS[group.columns] ?? GRID_COLS_CLASS[2]
                )}
              >
                {group.items.map((item) => (
                  <SiteTile
                    key={item.id}
                    item={item}
                    groupId={group.id}
                    showDomainSubtitle={showDomainSubtitle}
                    onEdit={onEditSite}
                    onDelete={onDeleteSite}
                    isOverlay={isOverlay}
                  />
                ))}
              </div>
            </SortableContext>
          )}
        </div>
      )}
    </section>
  );
};
