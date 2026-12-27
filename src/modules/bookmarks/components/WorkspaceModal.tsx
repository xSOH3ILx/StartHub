import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '../../../shared/ui/Button';
import { AVAILABLE_ICON_NAMES, getLucideIcon } from '../../../shared/ui/IconMap';
import { Input } from '../../../shared/ui/Input';
import { Modal } from '../../../shared/ui/Modal';
import { cn } from '../../../shared/utils/cn';
import type {
  Workspace,
  WorkspaceDensity,
  WorkspaceDomainVisibility,
} from '../schema';
import type { WorkspaceDraftInput } from '../store';

const ACCENT_COLORS = [
  '#3b82f6',
  '#8b5cf6',
  '#10b981',
  '#f59e0b',
  '#06b6d4',
  '#ec4899',
  '#ef4444',
  '#71717a',
];

const COLUMN_OPTIONS = [
  { value: 1, label: '۱ ستون', hint: 'تمام‌عرض' },
  { value: 2, label: '۲ ستون', hint: 'متعادل (پیش‌فرض)' },
  { value: 3, label: '۳ ستون', hint: 'عریض و فشرده' },
];

const DENSITY_OPTIONS: Array<{ value: WorkspaceDensity; label: string }> = [
  { value: 'inherit', label: 'پیش‌فرض برنامه' },
  { value: 'normal', label: 'عادی' },
  { value: 'dense', label: 'فشرده' },
];

const DOMAIN_OPTIONS: Array<{
  value: WorkspaceDomainVisibility;
  label: string;
}> = [
  { value: 'inherit', label: 'پیش‌فرض برنامه' },
  { value: 'show', label: 'نمایش دامنه' },
  { value: 'hide', label: 'مخفی' },
];

interface WorkspaceModalProps {
  open: boolean;
  onClose: () => void;
  editingWorkspace?: Workspace | null;
  currentIndex?: number;
  totalWorkspaces?: number;
  onSubmit: (draft: WorkspaceDraftInput, targetIndex?: number) => Promise<boolean>;
}

export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({
  open,
  onClose,
  editingWorkspace,
  currentIndex = 0,
  totalWorkspaces = 1,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('LayoutGrid');
  const [accentColor, setAccentColor] = useState<string | undefined>(undefined);
  const [columns, setColumns] = useState(2);
  const [density, setDensity] = useState<WorkspaceDensity>('inherit');
  const [domainSubtitle, setDomainSubtitle] =
    useState<WorkspaceDomainVisibility>('inherit');
  const [positionIdx, setPositionIdx] = useState(0);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingWorkspace) {
      setName(editingWorkspace.name);
      setDescription(editingWorkspace.description ?? '');
      setIcon(editingWorkspace.icon);
      setAccentColor(editingWorkspace.accentColor);
      setColumns(editingWorkspace.columns ?? 2);
      setDensity(editingWorkspace.density ?? 'inherit');
      setDomainSubtitle(editingWorkspace.domainSubtitle ?? 'inherit');
      setPositionIdx(currentIndex);
    } else {
      setName('');
      setDescription('');
      setIcon('LayoutGrid');
      setAccentColor(undefined);
      setColumns(2);
      setDensity('inherit');
      setDomainSubtitle('inherit');
      setPositionIdx(0);
    }
  }, [open, editingWorkspace, currentIndex]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const cleanName = name.trim();
    if (!cleanName) {
      setError('نام فضای کاری الزامی است.');
      return;
    }

    setSubmitting(true);
    try {
      const accepted = await onSubmit(
        {
          name: cleanName.slice(0, 40),
          description: description.trim().slice(0, 120) || undefined,
          icon,
          accentColor,
          columns,
          density,
          domainSubtitle,
        },
        editingWorkspace ? positionIdx : undefined
      );

      if (accepted) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={editingWorkspace ? 'تنظیمات و ویرایش فضای کاری' : 'ایجاد فضای کاری جدید'}
      description="ظاهر، چیدمان گروه‌ها و رفتار نمایش این فضای کاری را شخصی‌سازی کنید."
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="نام فضای کاری"
            placeholder="مثلاً پروژه‌ها یا ترید"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={error}
            autoFocus
          />

          <Input
            label="توضیح کوتاه (اختیاری)"
            placeholder="نمایش زیر نام فضای کاری"
            maxLength={120}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* ترتیب در فهرست فضاهای کاری */}
        {editingWorkspace && totalWorkspaces > 1 && (
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-ink-secondary">
              ترتیب در فهرست فضاهای کاری
            </span>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-subtle/60 px-3 py-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={positionIdx <= 0}
                onClick={() => setPositionIdx((p) => Math.max(0, p - 1))}
              >
                <ArrowRight className="h-3.5 w-3.5" />
                به راست
              </Button>

              <span className="text-xs font-medium text-ink-secondary">
                جایگاه {positionIdx + 1} از {totalWorkspaces}
              </span>

              <Button
                variant="secondary"
                size="sm"
                disabled={positionIdx >= totalWorkspaces - 1}
                onClick={() =>
                  setPositionIdx((p) => Math.min(totalWorkspaces - 1, p + 1))
                }
              >
                به چپ
                <ArrowLeft className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}

        {/* چیدمان ستون گروه‌ها */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-ink-secondary">
            چیدمان ستون گروه‌ها در صفحه
          </span>
          <div className="grid grid-cols-3 gap-2">
            {COLUMN_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setColumns(opt.value)}
                className={cn(
                  'flex flex-col items-center rounded-xl border px-2 py-2 text-center transition cursor-pointer',
                  columns === opt.value
                    ? 'border-accent-border bg-accent-soft text-accent-ink'
                    : 'border-border bg-surface text-ink-muted hover:text-ink'
                )}
              >
                <span className="text-xs font-medium">{opt.label}</span>
                <span className="mt-0.5 text-[10px] opacity-80">{opt.hint}</span>
              </button>
            ))}
          </div>
        </div>

        {/* تنظیمات نمایش اختصاصی فضای کاری */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-ink-secondary">
              فاصله‌گذاری (تراکم)
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface-subtle/60 p-1">
              {DENSITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDensity(opt.value)}
                  className={cn(
                    'rounded-lg px-1.5 py-1.5 text-[11px] font-medium transition cursor-pointer',
                    density === opt.value
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-ink-secondary">
              زیرنویس دامنه سایت‌ها
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface-subtle/60 p-1">
              {DOMAIN_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDomainSubtitle(opt.value)}
                  className={cn(
                    'rounded-lg px-1.5 py-1.5 text-[11px] font-medium transition cursor-pointer',
                    domainSubtitle === opt.value
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* رنگ نشانگر فضای کاری */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-ink-secondary">
            رنگ نشانگر فضای کاری
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAccentColor(undefined)}
              className={cn(
                'rounded-lg border px-2.5 py-1 text-[11px] transition cursor-pointer',
                !accentColor
                  ? 'border-accent-border bg-accent-soft text-accent-ink'
                  : 'border-border bg-surface text-ink-muted hover:text-ink'
              )}
            >
              بدون رنگ
            </button>

            {ACCENT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setAccentColor(hex)}
                aria-label={`رنگ ${hex}`}
                className={cn(
                  'h-6 w-6 rounded-full transition cursor-pointer',
                  accentColor === hex &&
                    'ring-2 ring-ink ring-offset-2 ring-offset-surface-elevated'
                )}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        {/* آیکون فضای کاری */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-ink-secondary">
            آیکون
          </span>
          <div className="grid max-h-36 grid-cols-6 gap-1.5 overflow-y-auto rounded-xl border border-border bg-surface-subtle/60 p-2 sm:grid-cols-8">
            {AVAILABLE_ICON_NAMES.map((iconName) => {
              const IconComp = getLucideIcon(iconName);
              return (
                <button
                  key={iconName}
                  type="button"
                  onClick={() => setIcon(iconName)}
                  title={iconName}
                  className={cn(
                    'flex h-8 items-center justify-center rounded-lg border transition cursor-pointer',
                    icon === iconName
                      ? 'border-accent-border bg-accent-soft text-accent-ink'
                      : 'border-border bg-surface text-ink-muted hover:text-ink'
                  )}
                >
                  <IconComp className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            انصراف
          </Button>
          <Button variant="primary" type="submit" disabled={submitting}>
            {editingWorkspace ? 'ذخیره تنظیمات' : 'ایجاد فضای کاری جدید'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
