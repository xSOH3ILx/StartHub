import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ExternalLink, GripVertical, Pencil, Trash2 } from 'lucide-react';
import { cn } from '../../../shared/utils/cn';
import { extractDomain } from '../../../shared/utils/url';
import type { BookmarkItem } from '../schema';
import { SiteFavicon } from './SiteFavicon';

interface SiteTileProps {
  item: BookmarkItem;
  groupId: string;
  showDomainSubtitle?: boolean;
  onEdit: (item: BookmarkItem, groupId: string) => void;
  onDelete: (item: BookmarkItem, groupId: string) => void;
  isOverlay?: boolean;
}

export const SiteTile: React.FC<SiteTileProps> = ({
  item,
  groupId,
  showDomainSubtitle = true,
  onEdit,
  onDelete,
  isOverlay = false,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `item:${item.id}`,
    disabled: isOverlay,
    data: {
      type: 'item',
      itemId: item.id,
      groupId,
    },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group relative flex items-center gap-2 rounded-xl border border-zinc-800/75 bg-zinc-900/45 p-2.5 transition-all duration-150 hover:border-zinc-700 hover:bg-zinc-900/90',
        isDragging && 'opacity-35 ring-1 ring-blue-500/50',
        isOverlay && 'border-blue-500/60 bg-zinc-900 shadow-2xl shadow-black/90'
      )}
    >
      {/* Drag Handle — در موبایل و فوکوس کیبورد نیز در دسترس */}
      {!isOverlay && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="جابه‌جایی سایت"
          className="flex h-6 w-4 shrink-0 cursor-grab items-center justify-center rounded text-zinc-600 opacity-50 transition sm:opacity-0 sm:group-hover:opacity-100 group-focus-within:opacity-100 hover:text-zinc-300 active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Main Clickable Link (1-click open) */}
      <a
        href={item.url}
        target={item.openInNewTab ? '_blank' : '_self'}
        rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
        title={item.description ? `${item.title} — ${item.description}` : item.url}
        className="flex min-w-0 flex-1 items-center gap-3 focus:outline-none"
      >
        <SiteFavicon title={item.title} url={item.url} icon={item.icon} />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-medium text-zinc-100 group-hover:text-white">
              {item.title}
            </span>
            {item.shortcut && (
              <kbd
                dir="ltr"
                className="shrink-0 rounded bg-zinc-800/90 px-1.5 py-0.5 text-[10px] font-mono text-zinc-400"
              >
                {item.shortcut}
              </kbd>
            )}
            {item.openInNewTab && (
              <ExternalLink className="h-3 w-3 shrink-0 text-zinc-600" />
            )}
          </div>

          {showDomainSubtitle && (
            <p
              dir="ltr"
              className="mt-0.5 truncate text-right text-[11px] text-zinc-500"
            >
              {extractDomain(item.url)}
            </p>
          )}
        </div>
      </a>

      {/* Hover / Focus / Touch Actions */}
      {!isOverlay && (
        <div className="flex shrink-0 items-center gap-0.5 opacity-70 transition sm:opacity-0 sm:group-hover:opacity-100 group-focus-within:opacity-100">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onEdit(item, groupId);
            }}
            title="ویرایش"
            aria-label={`ویرایش ${item.title}`}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDelete(item, groupId);
            }}
            title="حذف"
            aria-label={`حذف ${item.title}`}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
