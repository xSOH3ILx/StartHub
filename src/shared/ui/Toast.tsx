import React from 'react';
import { create } from 'zustand';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '../utils/cn';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastState {
  toasts: ToastItem[];
  push: (message: string, tone?: ToastTone) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (message, tone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { id, message, tone }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 3500);
  },
  dismiss: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  success: (msg: string) => useToastStore.getState().push(msg, 'success'),
  error: (msg: string) => useToastStore.getState().push(msg, 'error'),
  info: (msg: string) => useToastStore.getState().push(msg, 'info'),
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismiss } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 left-5 z-50 flex flex-col gap-2 max-w-sm">
      {toasts.map((item) => (
        <div
          key={item.id}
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
    </div>
  );
};
