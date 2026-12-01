import React, { useEffect, useRef } from 'react';
import {
  DatabaseBackup,
  FolderPlus,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { EventBus } from '../../../core/contracts/events';
import { Button } from '../../../shared/ui/Button';

interface CommandBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  onEnterSubmit: () => void;
  onNavigateResults: (direction: 'up' | 'down') => void;
  onAddSite: () => void;
  onAddGroup: () => void;
  onOpenBackup: () => void;
  eventBus: EventBus;
}

export const CommandBar: React.FC<CommandBarProps> = ({
  query,
  onQueryChange,
  onEnterSubmit,
  onNavigateResults,
  onAddSite,
  onAddGroup,
  onOpenBackup,
  eventBus,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focusSearch = () => {
      inputRef.current?.focus();
      inputRef.current?.select();
    };

    const unsubEvent = eventBus.on('search:focus-requested', focusSearch);

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      // استفاده از e.code باعث می‌شود Ctrl+K حتی در حالت کیبورد فارسی نیز کار کند
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault();
        focusSearch();
        return;
      }

      // کلید / (فیزیکی Slash) وقتی داخل فیلد متنی نیستیم
      if (
        (e.key === '/' || e.code === 'Slash') &&
        !e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !isTypingField
      ) {
        e.preventDefault();
        focusSearch();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      unsubEvent();
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [eventBus]);

  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Search Input */}
      <div className="relative flex-1 max-w-xl">
        <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && query.trim()) {
              e.preventDefault();
              onNavigateResults('down');
            } else if (e.key === 'ArrowUp' && query.trim()) {
              e.preventDefault();
              onNavigateResults('up');
            } else if (e.key === 'Enter' && query.trim()) {
              e.preventDefault();
              onEnterSubmit();
            } else if (e.key === 'Escape') {
              onQueryChange('');
              inputRef.current?.blur();
            }
          }}
          placeholder="جستجوی سریع سایت، تگ یا میانبر (مثلاً gh)..."
          className="h-10 w-full rounded-xl border border-zinc-800/90 bg-zinc-950/90 pr-10 pl-20 text-sm text-zinc-100 placeholder:text-zinc-500 transition focus:border-blue-500/70 focus:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />

        <div className="absolute left-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
          {query ? (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
              aria-label="پاک کردن جستجو"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd
              dir="ltr"
              className="hidden sm:inline-flex items-center rounded-md border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[10px] font-mono text-zinc-500"
            >
              /
            </kbd>
          )}
        </div>
      </div>

      {/* Primary Action Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        <Button variant="primary" size="sm" onClick={onAddSite}>
          <Plus className="h-3.5 w-3.5" />
          سایت جدید
        </Button>

        <Button variant="secondary" size="sm" onClick={onAddGroup}>
          <FolderPlus className="h-3.5 w-3.5" />
          گروه جدید
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenBackup}
          title="بکاپ JSON و ایمپورت از مرورگر"
        >
          <DatabaseBackup className="h-3.5 w-3.5" />
          <span className="hidden md:inline">بکاپ / ایمپورت</span>
        </Button>
      </div>
    </header>
  );
};
