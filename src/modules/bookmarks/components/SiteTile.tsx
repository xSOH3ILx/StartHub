import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ExternalLink, GripVertical, Pencil, Trash2 } from 'lucide-react';
import { resolveOpenInNewTab, type LinkOpenBehavior } from '../../../core';
import { cn } from '../../../shared/utils/cn';
import { extractDomain } from '../../../shared/utils/url';
import type { BookmarkItem } from '../schema';
import { SiteFavicon } from './SiteFavicon';

interface SiteTileProps {
  item: BookmarkItem;
  groupId: string;
  showDomainSubtitle?: boolean;
  denseMode?: boolean;
  linkOpenBehavior?: LinkOpenBehavior;
  onEdit: (item: BookmarkItem, groupId: string) => void;
  onDelete: (item: BookmarkItem, groupId: string) => void;
  isOverlay?: boolean;
}

export const SiteTile: React.FC<SiteTileProps> = ({
  item,
  groupId,
  showDomainSubtitle = true,
  denseMode = false,
  linkOpenBehavior = 'site-default',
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

  const effectiveNewTab = resolveOpenInNewTab(
    item.openInNewTab,
    linkOpenBehavior
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group relative flex items-center gap-2 rounded-xl border border-border bg-surface-subtle transition-all duration-150 hover:border-border-strong hover:bg-surface-hover',
        denseMode ? 'p-2' : 'p-2.5',
        isDragging && 'opacity-35 ring-1 ring-accent-border',
        isOverlay && 'border-accent-border bg-surface-elevated shadow-2xl'
      )}
    >
      {/* Drag Handle — در موبایل و فوکوس کیبورد نیز در دسترس */}
      {!isOverlay && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="جابه‌جایی سایت"
          className="touch-none flex h-6 w-4 shrink-0 cursor-grab items-center justify-center rounded text-ink-faint opacity-60 transition sm:opacity-0 sm:group-hover:opacity-100 group-focus-within:opacity-100 hover:text-ink active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Main Clickable Link (1-click open) */}
      <a
        href={item.url}
        target={effectiveNewTab ? '_blank' : '_self'}
        rel={effectiveNewTab ? 'noopener noreferrer' : undefined}
        title={item.description ? `${item.title} — ${item.description}` : item.url}
        className="flex min-w-0 flex-1 items-center gap-2.5 focus:outline-none"
      >
        <SiteFavicon
          title={item.title}
          url={item.url}
          icon={item.icon}
          size={denseMode ? 'sm' : 'md'}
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
                className="shrink-0 rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] font-mono text-ink-muted"
              >
                {item.shortcut}
              </kbd>
            )}
            {effectiveNewTab && (
              <ExternalLink className="h-3 w-3 shrink-0 text-ink-faint" />
            )}
          </div>

          {showDomainSubtitle && (
            <p
              dir="ltr"
              className="mt-0.5 truncate text-right text-[11px] text-ink-muted"
            >
              {extractDomain(item.url)}
            </p>
          )}
        </div>
      </a>

      {/* Hover / Focus / Touch Actions */}
      {!isOverlay && (
        <div className="flex shrink-0 items-center gap-0.5 opacity-75 transition sm:opacity-0 sm:group-hover:opacity-100 group-focus-within:opacity-100">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onEdit(item, groupId);
            }}
            title="ویرایش"
            aria-label={`ویرایش ${item.title}`}
            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface hover:text-ink cursor-pointer"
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
            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-danger-bg-hover hover:text-danger-ink cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
