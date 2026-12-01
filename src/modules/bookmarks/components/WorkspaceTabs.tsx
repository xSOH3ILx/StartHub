import React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { getLucideIcon } from '../../../shared/ui/IconMap';
import { cn } from '../../../shared/utils/cn';
import type { Workspace } from '../schema';

interface WorkspaceTabsProps {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onEdit: (ws: Workspace) => void;
  onDelete: (ws: Workspace) => void;
}

export const WorkspaceTabs: React.FC<WorkspaceTabsProps> = ({
  workspaces,
  activeWorkspaceId,
  onSelect,
  onAdd,
  onEdit,
  onDelete,
}) => {
  return (
    <nav
      aria-label="فضاهای کاری"
      className="flex flex-wrap items-center gap-2 border-b border-border pb-3"
    >
      {workspaces.map((ws) => {
        const Icon = getLucideIcon(ws.icon);
        const isActive = ws.id === activeWorkspaceId;
        const totalSites = ws.groups.reduce((sum, g) => sum + g.items.length, 0);

        return (
          <div
            key={ws.id}
            className={cn(
              'group relative inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all',
              isActive
                ? 'border-accent-border bg-accent-soft text-accent-ink shadow-sm'
                : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
            )}
          >
            <button
              type="button"
              onClick={() => onSelect(ws.id)}
              className="inline-flex items-center gap-2 cursor-pointer focus:outline-none"
            >
              <Icon
                className={cn(
                  'h-3.5 w-3.5',
                  isActive ? 'text-accent-ink-muted' : 'text-ink-faint'
                )}
              />
              <span>{ws.name}</span>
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

            {/* دکمه‌های ویرایش و حذف روی فضای کاری فعال */}
            {isActive && (
              <div className="mr-1 flex items-center gap-0.5 border-r border-accent-border pr-1.5">
                <button
                  type="button"
                  onClick={() => onEdit(ws)}
                  title="ویرایش فضای کاری"
                  aria-label={`ویرایش ${ws.name}`}
                  className="rounded p-0.5 text-accent-ink-muted transition hover:bg-accent-soft hover:text-accent-ink cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                {workspaces.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDelete(ws)}
                    title="حذف فضای کاری"
                    aria-label={`حذف ${ws.name}`}
                    className="rounded p-0.5 text-accent-ink-muted transition hover:bg-danger-bg-hover hover:text-danger-ink cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={onAdd}
        title="افزودن فضای کاری جدید"
        className="inline-flex h-8 items-center gap-1 rounded-xl border border-dashed border-border px-2.5 text-xs text-ink-muted transition hover:border-border-strong hover:bg-surface-subtle hover:text-ink cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>فضای جدید</span>
      </button>
    </nav>
  );
};
