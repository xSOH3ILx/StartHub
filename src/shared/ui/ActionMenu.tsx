import { useEffect, useId, useRef, useState } from 'react';
import { Ellipsis, type LucideIcon } from 'lucide-react';
import { cn } from '../utils/cn';

export interface MenuAction {
  id: string;
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
}

interface ActionMenuProps {
  label: string;
  actions: MenuAction[];
  size?: 'compact' | 'regular';
  icon?: LucideIcon;
}

export function ActionMenu({ label, actions, size = 'regular', icon: Icon = Ellipsis }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLFieldSetElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector('button')?.focus();

    const rootElement = root.current;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    const closeOnFocusExit = (event: FocusEvent) => {
      if (!rootElement?.contains(event.relatedTarget as Node | null)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePress);
    rootElement?.addEventListener('keydown', closeOnEscape);
    rootElement?.addEventListener('focusout', closeOnFocusExit);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress);
      rootElement?.removeEventListener('keydown', closeOnEscape);
      rootElement?.removeEventListener('focusout', closeOnFocusExit);
    };
  }, [open]);

  const closeAndFocusTrigger = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          'inline-flex cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink-muted',
          size === 'compact' ? 'size-9' : 'size-11',
          open && 'bg-surface-hover text-ink'
        )}
      >
        <Icon aria-hidden="true" className="size-4" />
      </button>
      {open && (
        <fieldset
          id={panelId}
          ref={panel}
          aria-label={label}
          className="absolute end-0 top-full z-30 mt-1 max-h-60 w-52 overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated p-1.5 shadow-lg"
        >
          {actions.map(({ id, label: actionLabel, icon: ActionIcon, onSelect, danger }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                closeAndFocusTrigger();
                onSelect();
              }}
              className={cn(
                'flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-start text-sm transition-colors',
                'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink-muted',
                danger
                  ? 'text-danger-ink hover:bg-danger-bg-hover'
                  : 'text-ink-secondary hover:bg-surface-hover hover:text-ink'
              )}
            >
              <ActionIcon aria-hidden="true" className="size-4 shrink-0" />
              <span className="min-w-0 wrap-anywhere">{actionLabel}</span>
            </button>
          ))}
        </fieldset>
      )}
    </div>
  );
}
