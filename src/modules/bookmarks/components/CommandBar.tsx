import React, { useEffect, useRef } from 'react';
import { FolderPlus, Plus, Search, X } from 'lucide-react';
import type { EventBus } from '../../../core/contracts/events';
import { Button } from '../../../shared/ui/Button';

interface CommandBarProps {
  query: string;
  autoFocusSearch?: boolean;
  onQueryChange: (q: string) => void;
  onEnterSubmit: () => void;
  onNavigateResults: (direction: 'up' | 'down') => void;
  onAddSite: () => void;
  onAddGroup: () => void;
  resultsCount?: number;
  activeResultId?: string;
  eventBus: EventBus;
}

export const CommandBar: React.FC<CommandBarProps> = ({
  query,
  autoFocusSearch = false,
  onQueryChange,
  onEnterSubmit,
  onNavigateResults,
  onAddSite,
  onAddGroup,
  resultsCount = 0,
  activeResultId,
  eventBus,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocusSearch && !document.querySelector('[role="dialog"]')) {
      inputRef.current?.focus();
    }
  }, [autoFocusSearch]);

  useEffect(() => {
    const focusSearch = () => {
      inputRef.current?.focus();
      inputRef.current?.select();
    };

    const unsubEvent = eventBus.on('search:focus-requested', focusSearch);

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) {
        return;
      }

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
    <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
      {/* Search Input */}
      <div className="relative min-w-0 flex-1">
        <input
          ref={inputRef}
          type="text"
          dir="auto"
          role="combobox"
          aria-expanded={resultsCount > 0}
          aria-controls={resultsCount > 0 ? 'search-results' : undefined}
          aria-autocomplete="list"
          aria-activedescendant={activeResultId}
          aria-label="جستجوی سایت‌ها"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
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
          placeholder="جستجو در همهٔ فضاها"
          className="glass-panel peer h-12 w-full rounded-xl border border-border-strong bg-surface px-12 text-right text-base text-ink placeholder:text-ink-muted focus:outline-2 focus:outline-offset-1 focus:outline-aqua-splash-focus"
        />
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted transition-colors peer-focus:text-aqua-splash-focus motion-reduce:transition-none"
        />

        <div className="absolute end-1.5 top-1/2 flex w-10 -translate-y-1/2 items-center justify-center">
          {query ? (
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                inputRef.current?.focus();
              }}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-accent-ink-muted"
              aria-label="پاک کردن جستجو"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd
              dir="ltr"
              className="inline-flex items-center rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 text-sm font-mono text-ink-muted"
            >
              /
            </kbd>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          variant="primary"
          className="flex-1 justify-center whitespace-nowrap sm:flex-none min-h-12 border-aqua-splash-focus/55 bg-aqua-splash text-aqua-splash-ink shadow-none transition-colors hover:bg-aqua-splash-hover focus-visible:ring-aqua-splash-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas motion-reduce:transition-none"
          onClick={onAddSite}
        >
          <Plus aria-hidden="true" className="size-4" />
          افزودن سایت
        </Button>
        <Button
          className="glass-panel min-h-12 flex-1 justify-center whitespace-nowrap bg-surface sm:flex-none"
          onClick={onAddGroup}
        >
          <FolderPlus aria-hidden="true" className="size-4" />
          افزودن گروه
        </Button>
      </div>
    </header>
  );
};
