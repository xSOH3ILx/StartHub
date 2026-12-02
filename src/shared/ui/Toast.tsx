import React from 'react';
import { create } from 'zustand';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '../utils/cn';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
  durationMs: number;
}

interface ToastState {
  toasts: ToastItem[];
  push: (message: string, tone?: ToastTone, action?: ToastAction) => void;
  dismiss: (id: string) => void;
}

const DEFAULT_DURATION_MS = 3500;
const ACTION_DURATION_MS = 6000;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (message, tone = 'info', action) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const durationMs = action ? ACTION_DURATION_MS : DEFAULT_DURATION_MS;

    set((state) => ({
      toasts: [
        ...state.toasts.slice(-3),
        { id, message, tone, action, durationMs },
      ],
    }));

    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((toastItem) => toastItem.id !== id),
      }));
    }, durationMs);
  },
  dismiss: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((toastItem) => toastItem.id !== id),
    })),
}));

export const toast = {
  success: (msg: string, action?: ToastAction) =>
    useToastStore.getState().push(msg, 'success', action),
  error: (msg: string, action?: ToastAction) =>
    useToastStore.getState().push(msg, 'error', action),
  info: (msg: string, action?: ToastAction) =>
    useToastStore.getState().push(msg, 'info', action),
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismiss } = useToastStore();

  return (
    <section
      aria-label="اعلان‌ها"
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-5 left-5 z-50 flex max-w-sm flex-col gap-2"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role={item.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium backdrop-blur-xl',
            item.tone === 'success' &&
              'border-success-border bg-success-bg text-success-ink',
            item.tone === 'error' &&
              'border-danger-border bg-danger-bg text-danger-ink',
            item.tone === 'info' &&
              'border-info-border bg-info-bg text-info-ink'
          )}
          style={{ boxShadow: 'var(--shadow-elevated)' }}
        >
          {item.tone === 'success' && (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-success-icon" />
          )}
          {item.tone === 'error' && (
            <AlertCircle className="h-4 w-4 shrink-0 text-danger-icon" />
          )}
          {item.tone === 'info' && (
            <Info className="h-4 w-4 shrink-0 text-info-icon" />
          )}
          <span className="flex-1 leading-relaxed">{item.message}</span>
          {item.action && (
            <button
              type="button"
              onClick={() => {
                item.action?.onClick();
                dismiss(item.id);
              }}
              className="shrink-0 rounded-md border border-border bg-surface/60 px-2 py-0.5 font-semibold transition hover:bg-surface cursor-pointer"
            >
              {item.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => dismiss(item.id)}
            aria-label="بستن اعلان"
            className="opacity-70 transition hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </section>
  );
};
