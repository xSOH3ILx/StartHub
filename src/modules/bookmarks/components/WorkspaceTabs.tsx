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
      className="flex flex-wrap items-center gap-2 border-b border-zinc-900 pb-3"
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
                ? 'border-blue-500/40 bg-blue-500/12 text-blue-100 shadow-sm shadow-blue-950/30'
                : 'border-zinc-800/80 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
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
                  isActive ? 'text-blue-400' : 'text-zinc-500'
                )}
              />
              <span>{ws.name}</span>
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[10px] font-mono',
                  isActive
                    ? 'bg-blue-500/20 text-blue-200'
                    : 'bg-zinc-900 text-zinc-500'
                )}
              >
                {totalSites}
              </span>
            </button>

            {/* دکمه‌های ویرایش و حذف روی فضای کاری فعال */}
            {isActive && (
              <div className="mr-1 flex items-center gap-0.5 border-r border-blue-500/20 pr-1.5">
                <button
                  type="button"
                  onClick={() => onEdit(ws)}
                  title="ویرایش فضای کاری"
                  className="rounded p-0.5 text-blue-300/70 transition hover:bg-blue-500/20 hover:text-blue-100 cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                {workspaces.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDelete(ws)}
                    title="حذف فضای کاری"
                    className="rounded p-0.5 text-blue-300/70 transition hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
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
        className="inline-flex h-8 items-center gap-1 rounded-xl border border-dashed border-zinc-800 px-2.5 text-xs text-zinc-500 transition hover:border-zinc-600 hover:bg-zinc-900/60 hover:text-zinc-200 cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>فضای جدید</span>
      </button>
    </nav>
  );
};
