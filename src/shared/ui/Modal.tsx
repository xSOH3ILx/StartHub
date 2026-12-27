import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '../utils/cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

interface ModalStackEntry {
  id: symbol;
  close: () => void;
}

const modalStack: ModalStackEntry[] = [];
let previousBodyOverflow = '';

function handleGlobalEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  const top = modalStack[modalStack.length - 1];
  if (!top) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  top.close();
}

function pushModal(entry: ModalStackEntry): void {
  if (modalStack.length === 0) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleGlobalEscape);
  }
  modalStack.push(entry);
}

function popModal(id: symbol): void {
  const index = modalStack.findIndex((entry) => entry.id === id);
  if (index === -1) return;
  modalStack.splice(index, 1);

  if (modalStack.length === 0) {
    document.body.style.overflow = previousBodyOverflow;
    window.removeEventListener('keydown', handleGlobalEscape);
  }
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'textarea:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (element) => element.offsetParent !== null
  );
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  description,
  maxWidthClass = 'max-w-lg',
  children,
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const modalId = Symbol('modal');
    pushModal({ id: modalId, close: () => onCloseRef.current() });

    const dialog = dialogRef.current;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    if (dialog && !dialog.contains(document.activeElement)) {
      const [firstFocusable] = getFocusableElements(dialog);
      (firstFocusable ?? dialog).focus();
    }

    const handleTabKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !dialog) return;
      if (modalStack[modalStack.length - 1]?.id !== modalId) return;

      const focusable = getFocusableElements(dialog);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    dialog?.addEventListener('keydown', handleTabKey);

    return () => {
      dialog?.removeEventListener('keydown', handleTabKey);
      popModal(modalId);
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-backdrop backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Dialog Box */}
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={cn(
          'relative z-10 w-full rounded-2xl border border-border-strong bg-surface-elevated backdrop-blur-xl focus:outline-none',
          maxWidthClass
        )}
        style={{ boxShadow: 'var(--shadow-elevated)' }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-ink">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-0.5 text-xs text-ink-muted">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-subtle hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[78vh] overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
};

export function LoadingModal({ title, onClose }: Pick<ModalProps, 'title' | 'onClose'>) {
  return (
    <Modal open onClose={onClose} title={title} maxWidthClass="max-w-sm">
      <p role="status" className="py-2 text-sm text-ink-muted">
        در حال بارگذاری…
      </p>
    </Modal>
  );
}
