import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ExternalLink, GripVertical, Pencil, Trash2 } from 'lucide-react';
import { ActionMenu } from '../../../shared/ui/ActionMenu';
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
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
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

  const effectiveNewTab = resolveOpenInNewTab(item.openInNewTab, linkOpenBehavior);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group relative flex min-w-0 items-center gap-0 rounded-xl border border-transparent transition-colors hover:border-border/65 hover:bg-surface-hover/60 focus-within:z-10 focus-within:border-border/65 motion-reduce:transition-none',
        denseMode ? 'px-1.5 py-1' : 'px-1 py-1.5',
        isDragging && 'opacity-35 ring-1 ring-accent-border',
        isOverlay && 'border-accent-border bg-surface-elevated shadow-2xl'
      )}
    >
      <a
        href={item.url}
        target={effectiveNewTab ? '_blank' : '_self'}
        rel={effectiveNewTab ? 'noopener noreferrer' : undefined}
        title={item.description ? `${item.title} — ${item.description}` : item.url}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-1 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink-muted"
      >
        <SiteFavicon
          title={item.title}
          url={item.url}
          icon={item.icon}
          size={denseMode ? 'sm' : 'md'}
        />

        <div className="site-info min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span dir="auto" className="truncate text-sm font-semibold text-ink">
              {item.title}
            </span>
            {effectiveNewTab && <ExternalLink className="h-3 w-3 shrink-0 text-ink-faint" />}
          </div>

          {(showDomainSubtitle || item.shortcut) && (
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
              {showDomainSubtitle && (
                <span dir="ltr" className="truncate text-[11px] text-ink-muted">
                  {extractDomain(item.url)}
                </span>
              )}
              {item.shortcut && (
                <kbd
                  dir="ltr"
                  className="max-w-16 shrink-0 truncate rounded border border-border px-1 font-mono text-[10px] text-ink-muted"
                >
                  {item.shortcut}
                </kbd>
              )}
            </div>
          )}
        </div>
      </a>

      {!isOverlay && (
        <div className="site-actions flex shrink-0 items-center">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`جابه‌جایی ${item.title}`}
            className="flex h-9 w-6 touch-none cursor-grab items-center justify-center rounded-md text-ink-faint hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink-muted active:cursor-grabbing"
          >
            <GripVertical aria-hidden="true" className="size-3.5" />
          </button>
          <ActionMenu
            label={`مدیریت ${item.title}`}
            size="compact"
            actions={[
              {
                id: 'edit',
                label: 'ویرایش سایت',
                icon: Pencil,
                onSelect: () => onEdit(item, groupId),
              },
              {
                id: 'delete',
                label: 'حذف سایت',
                icon: Trash2,
                danger: true,
                onSelect: () => onDelete(item, groupId),
              },
            ]}
          />
        </div>
      )}
    </div>
  );
};
