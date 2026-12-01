import React from 'react';
import {
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  GripVertical,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { getLucideIcon } from '../../../shared/ui/IconMap';
import { cn } from '../../../shared/utils/cn';
import type { Workspace } from '../schema';

interface WorkspaceTabPillProps {
  workspace: Workspace;
  isActive: boolean;
  canReorder?: boolean;
  canDelete?: boolean;
  isDraggingGroup?: boolean;
  isOverlay?: boolean;
  onSelect?: (id: string) => void;
  onEdit?: (ws: Workspace) => void;
  onDelete?: (ws: Workspace) => void;
}

export const WorkspaceTabPill: React.FC<WorkspaceTabPillProps> = ({
  workspace,
  isActive,
  canReorder = false,
  canDelete = false,
  isDraggingGroup = false,
  isOverlay = false,
  onSelect,
  onEdit,
  onDelete,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
    active,
  } = useSortable({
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
    transform: isSortingWorkspaces
      ? CSS.Translate.toString(transform)
      : undefined,
    transition,
  };

  const Icon = getLucideIcon(workspace.icon);
  const totalSites = workspace.groups.reduce(
    (sum, g) => sum + g.items.length,
    0
  );
  const tabPointerDown =
    !isOverlay && canReorder
      ? (listeners?.onPointerDown as
          | React.PointerEventHandler<HTMLButtonElement>
          | undefined)
      : undefined;

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={isOverlay ? undefined : style}
      className={cn(
        'group relative inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all select-none',
        isActive
          ? 'border-accent-border bg-accent-soft text-accent-ink shadow-sm'
          : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink',
        isDragging && 'opacity-35 ring-1 ring-accent-border',
        isOverlay &&
          'border-accent-border bg-surface-elevated text-ink shadow-xl ring-1 ring-accent-border',
        isGroupDropTarget &&
          !isOver &&
          'border-dashed border-accent-border/75 text-ink',
        isGroupDropTarget &&
          isOver &&
          'scale-[1.03] border-accent bg-accent-soft text-accent-ink ring-2 ring-accent/40'
      )}
    >
      {/* دستگیره جابه‌جایی تب با ماوس و صفحه‌کلید */}
      {!isOverlay && canReorder && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          title="کشیدن برای جابه‌جایی تب"
          aria-label={`جابه‌جایی تب ${workspace.name}`}
          className={cn(
            'touch-none flex h-5 w-4 shrink-0 cursor-grab items-center justify-center rounded transition active:cursor-grabbing',
            isActive
              ? 'text-accent-ink-muted hover:bg-accent-soft hover:text-accent-ink'
              : 'text-ink-faint opacity-55 group-hover:opacity-100 group-focus-within:opacity-100 hover:text-ink'
          )}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      )}

      {/* دکمه انتخاب تب (کشیدن با ماوس از روی بدنه تب نیز کار می‌کند) */}
      <button
        type="button"
        onClick={() => onSelect?.(workspace.id)}
        onPointerDown={tabPointerDown}
        title={workspace.description || undefined}
        className="inline-flex items-center gap-1.5 cursor-pointer focus:outline-none"
      >
        {workspace.accentColor && (
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: workspace.accentColor }}
          />
        )}
        <Icon
          className={cn(
            'h-3.5 w-3.5 shrink-0',
            isActive ? 'text-accent-ink-muted' : 'text-ink-faint'
          )}
        />
        <span>{workspace.name}</span>
        <span
          className={cn(
            'rounded-md px-1.5 py-0.5 text-[10px] font-mono',
            isActive
              ? 'bg-accent-soft text-accent-ink'
              : 'bg-surface-subtle text-ink-muted'
          )}
        >
          {totalSites}
        </span>
      </button>

      {/* دکمه‌های تنظیم و حذف تب */}
      {!isOverlay && (
        <div
          className={cn(
            'mr-0.5 flex items-center gap-0.5 border-r pr-1',
            isActive ? 'border-accent-border' : 'border-border'
          )}
        >
          <button
            type="button"
            onClick={() => onEdit?.(workspace)}
            title="تنظیمات و ویرایش تب"
            aria-label={`تنظیمات تب ${workspace.name}`}
            className={cn(
              'rounded p-0.5 transition cursor-pointer',
              isActive
                ? 'text-accent-ink-muted hover:bg-accent-soft hover:text-accent-ink'
                : 'text-ink-faint opacity-60 group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-surface-subtle hover:text-ink'
            )}
          >
            <SlidersHorizontal className="h-3 w-3" />
          </button>

          {isActive && canDelete && (
            <button
              type="button"
              onClick={() => onDelete?.(workspace)}
              title="حذف تب"
              aria-label={`حذف تب ${workspace.name}`}
              className="rounded p-0.5 text-accent-ink-muted transition hover:bg-danger-bg-hover hover:text-danger-ink cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

interface WorkspaceTabsProps {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  isDraggingGroup?: boolean;
  onSelect: (id: string) => void;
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
  onEdit,
  onDelete,
}) => {
  const sortableIds = workspaces.map((ws) => `workspace:${ws.id}`);
  const canReorder = workspaces.length > 1;
  const canDelete = workspaces.length > 1;

  return (
    <nav
      aria-label="فضاهای کاری"
      className="flex flex-wrap items-center gap-2 border-b border-border pb-3"
    >
      <SortableContext items={sortableIds} strategy={rectSortingStrategy}>
        {workspaces.map((ws) => (
          <WorkspaceTabPill
            key={ws.id}
            workspace={ws}
            isActive={ws.id === activeWorkspaceId}
            canReorder={canReorder}
            canDelete={canDelete}
            isDraggingGroup={isDraggingGroup}
            onSelect={onSelect}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </SortableContext>

      <button
        type="button"
        onClick={onAdd}
        title="افزودن تب (فضای کاری) جدید"
        className="inline-flex h-8 items-center gap-1 rounded-xl border border-dashed border-border px-2.5 text-xs text-ink-muted transition hover:border-border-strong hover:bg-surface-subtle hover:text-ink cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>تب جدید</span>
      </button>
    </nav>
  );
};
