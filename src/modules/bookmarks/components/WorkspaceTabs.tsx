import React, { useEffect, useRef } from 'react';
import { rectSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { DatabaseBackup, GripVertical, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { ActionMenu, type MenuAction } from '../../../shared/ui/ActionMenu';
import { Button } from '../../../shared/ui/Button';
import { getLucideIcon } from '../../../shared/ui/IconMap';
import { cn } from '../../../shared/utils/cn';
import type { Workspace } from '../schema';

interface WorkspaceTabPillProps {
  workspace: Workspace;
  isActive: boolean;
  canReorder?: boolean;
  isDraggingGroup?: boolean;
  isOverlay?: boolean;
  onSelect?: (id: string) => void;
}

export const WorkspaceTabPill: React.FC<WorkspaceTabPillProps> = ({
  workspace,
  isActive,
  canReorder = false,
  isDraggingGroup = false,
  isOverlay = false,
  onSelect,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver, active } =
    useSortable({
      id: `workspace:${workspace.id}`,
      disabled: isOverlay,
      data: {
        type: 'workspace',
        workspaceId: workspace.id,
      },
    });

  const isSortingWorkspaces = active?.data.current?.type === 'workspace';
  const isGroupDropTarget = isDraggingGroup && !isActive;

  const style: React.CSSProperties = {
    transform: isSortingWorkspaces ? CSS.Translate.toString(transform) : undefined,
    transition,
  };

  const Icon = getLucideIcon(workspace.icon);
  const totalSites = workspace.groups.reduce((sum, g) => sum + g.items.length, 0);
  const tabPointerDown =
    !isOverlay && canReorder
      ? (listeners?.onPointerDown as React.PointerEventHandler<HTMLButtonElement> | undefined)
      : undefined;

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={isOverlay ? undefined : style}
      className={cn(
        'relative inline-flex shrink-0 lg:w-full items-center rounded-xl border text-[13px] font-medium transition-colors select-none sm:text-sm',
        isActive
          ? 'border-aqua-splash-focus/55 bg-aqua-splash-soft text-ink'
          : 'border-transparent bg-transparent text-ink-secondary hover:bg-surface-hover hover:text-ink',
        isDragging && 'opacity-35 ring-1 ring-accent-border',
        isOverlay &&
          'border-accent-border bg-surface-elevated text-ink shadow-xl ring-1 ring-accent-border',
        isGroupDropTarget && !isOver && 'border-dashed border-accent-border/75 text-ink',
        isGroupDropTarget &&
          isOver &&
          'scale-[1.03] border-accent bg-accent-soft text-accent-ink ring-2 ring-accent/40'
      )}
    >
      {/* دستگیره جابه‌جایی فضای کاری با ماوس و صفحه‌کلید */}
      {!isOverlay && canReorder && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="کشیدن برای جابه‌جایی فضای کاری"
          aria-label={`جابه‌جایی فضای کاری ${workspace.name}`}
          className={cn(
            'touch-none flex h-10 w-7 shrink-0 cursor-grab items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 active:cursor-grabbing',
            isActive
              ? 'text-aqua-splash-focus hover:bg-aqua-splash-soft focus-visible:outline-aqua-splash-focus'
              : 'text-ink-faint hover:text-ink focus-visible:outline-accent-ink-muted'
          )}
        >
          <GripVertical aria-hidden="true" className="size-3.5" />
        </button>
      )}

      {/* دکمه انتخاب فضای کاری (کشیدن با ماوس از روی بدنه فضای کاری نیز کار می‌کند) */}
      <button
        type="button"
        onClick={() => onSelect?.(workspace.id)}
        onPointerDown={tabPointerDown}
        title={workspace.description || workspace.name}
        aria-current={isActive ? 'true' : undefined}
        className={cn(
          'inline-flex min-w-0 flex-1 min-h-11 cursor-pointer items-center gap-2.5 rounded-lg pe-2.5 focus-visible:outline-2 focus-visible:-outline-offset-2',
          isActive
            ? 'focus-visible:outline-aqua-splash-focus'
            : 'focus-visible:outline-accent-ink-muted',
          (!canReorder || isOverlay) && 'ps-2.5'
        )}
      >
        {workspace.accentColor && (
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: workspace.accentColor }}
          />
        )}
        <Icon
          className={cn('size-4 shrink-0', isActive ? 'text-aqua-splash-focus' : 'text-ink-faint')}
        />
        <bdi className="max-w-36 truncate sm:max-w-52 lg:me-auto">{workspace.name}</bdi>
        <span
          className={cn(
            'hidden rounded-md px-1 py-0.5 text-[11px] tabular-nums sm:inline',
            isActive ? 'bg-aqua-splash-soft text-ink-secondary' : 'bg-surface-subtle text-ink-muted'
          )}
        >
          {totalSites.toLocaleString('fa-IR')}
        </span>
      </button>
    </div>
  );
};

interface WorkspaceTabsProps {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  isDraggingGroup?: boolean;
  onSelect: (id: string) => void;
  onOpenBackup: () => void;
  onAdd: () => void;
  onEdit: (ws: Workspace) => void;
  onDelete: (ws: Workspace) => void;
}

export const WorkspaceTabs: React.FC<WorkspaceTabsProps> = ({
  workspaces,
  activeWorkspaceId,
  isDraggingGroup = false,
  onSelect,
  onAdd,
  onOpenBackup,
  onEdit,
  onDelete,
}) => {
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = track.current;
    const active = container?.querySelector<HTMLElement>('[aria-current]');
    if (!activeWorkspaceId || !container || !active) return;
    const rect = active.getBoundingClientRect();
    const bounds = container.getBoundingClientRect();
    if (
      rect.left < bounds.left ||
      rect.right > bounds.right ||
      rect.top < bounds.top ||
      rect.bottom > bounds.bottom
    ) {
      active.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }, [activeWorkspaceId]);

  const sortableIds = workspaces.map((ws) => `workspace:${ws.id}`);
  const canReorder = workspaces.length > 1;
  const activeWorkspace = workspaces.find((workspace) => workspace.id === activeWorkspaceId);
  const managementActions: MenuAction[] = [];
  if (activeWorkspace) {
    managementActions.push({
      id: 'edit',
      label: 'ویرایش فضای کاری',
      icon: SlidersHorizontal,
      onSelect: () => onEdit(activeWorkspace),
    });
    if (canReorder) {
      managementActions.push({
        id: 'delete',
        label: 'حذف فضای کاری',
        icon: Trash2,
        onSelect: () => onDelete(activeWorkspace),
        danger: true,
      });
    }
  }

  return (
    <nav
      aria-label="فضاهای کاری"
      className="flex min-w-0 flex-wrap items-center gap-1 sm:flex-nowrap border-b border-border pb-2 lg:sticky lg:top-5 lg:max-h-[calc(100dvh-2.5rem)] lg:flex-col lg:items-stretch lg:gap-3 lg:border-b-0 lg:border-e lg:pe-5"
    >
      <div
        ref={track}
        className="flex min-h-0 min-w-0 order-last basis-full sm:order-none sm:flex-1 items-center gap-1.5 overflow-x-auto lg:flex-auto lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto"
      >
        <SortableContext items={sortableIds} strategy={rectSortingStrategy}>
          {workspaces.map((ws) => (
            <WorkspaceTabPill
              key={ws.id}
              workspace={ws}
              isActive={ws.id === activeWorkspaceId}
              canReorder={canReorder}
              isDraggingGroup={isDraggingGroup}
              onSelect={onSelect}
            />
          ))}
        </SortableContext>
      </div>

      <div className="flex grow sm:grow-0 shrink-0 items-center gap-0.5 lg:order-first">
        <h2 className="flex-1 text-sm font-semibold text-ink-secondary sm:hidden lg:block">
          فضاهای کاری
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={onAdd}
          aria-label="فضای کاری جدید"
          title="فضای کاری جدید"
          className="size-11"
        >
          <Plus aria-hidden="true" className="size-4" />
        </Button>
        {activeWorkspace && (
          <ActionMenu
            label={`مدیریت فضای کاری ${activeWorkspace.name}`}
            icon={SlidersHorizontal}
            actions={managementActions}
          />
        )}
      </div>
      <Button
        variant="ghost"
        title="پشتیبان‌گیری و درون‌ریزی"
        aria-label="پشتیبان‌گیری و درون‌ریزی"
        onClick={onOpenBackup}
        className="size-11 shrink-0 justify-center px-0 lg:mt-3 lg:w-full lg:justify-start lg:px-3"
      >
        <DatabaseBackup aria-hidden="true" className="size-4" />
        <span className="hidden lg:inline">پشتیبان‌گیری و درون‌ریزی</span>
      </Button>
    </nav>
  );
};
