import React, { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button';
import { Input } from '../../../shared/ui/Input';
import { Modal } from '../../../shared/ui/Modal';
import { cn } from '../../../shared/utils/cn';
import type { BookmarkGroup } from '../schema';
import type { GroupDraftInput } from '../store';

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

interface GroupModalProps {
  open: boolean;
  onClose: () => void;
  editingGroup?: BookmarkGroup | null;
  onSubmit: (draft: GroupDraftInput) => void;
}

export const GroupModal: React.FC<GroupModalProps> = ({
  open,
  onClose,
  editingGroup,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [columns, setColumns] = useState(2);
  const [accentColor, setAccentColor] = useState('#3b82f6');
  const [error, setError] = useState('');

  const editingGroupId = editingGroup?.id ?? null;

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingGroup) {
      setTitle(editingGroup.title);
      setColumns(editingGroup.columns);
      setAccentColor(editingGroup.accentColor ?? '#3b82f6');
    } else {
      setTitle('');
      setColumns(2);
      setAccentColor('#3b82f6');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingGroupId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('نام گروه الزامی است.');
      return;
    }
    onSubmit({ title: cleanTitle.slice(0, 60), columns, accentColor });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingGroup ? 'ویرایش گروه' : 'ایجاد گروه جدید'}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="عنوان گروه"
          placeholder="مثلاً ابزارهای سرور"
          maxLength={60}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={error}
          autoFocus
        />

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-ink-secondary">
            تعداد ستون سایت‌ها داخل کارت
          </span>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setColumns(col)}
                className={cn(
                  'rounded-xl border py-2 text-xs font-medium transition cursor-pointer',
                  columns === col
                    ? 'border-accent-border bg-accent-soft text-accent-ink'
                    : 'border-border bg-surface text-ink-muted hover:text-ink'
                )}
              >
                {col} ستون
              </button>
            ))}
          </div>
          <p className="text-[11px] text-ink-muted">
            گروه‌های ۳ و ۴ ستونه به صورت تمام‌عرض در صفحه نمایش داده می‌شوند.
          </p>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-ink-secondary">
            رنگ نشانگر گروه
          </span>
          <div className="flex flex-wrap gap-2.5">
            {ACCENT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setAccentColor(hex)}
                aria-label={`رنگ ${hex}`}
                className={cn(
                  'h-7 w-7 rounded-full transition cursor-pointer',
                  accentColor === hex &&
                    'ring-2 ring-ink ring-offset-2 ring-offset-surface-elevated'
                )}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            انصراف
          </Button>
          <Button variant="primary" type="submit">
            {editingGroup ? 'ذخیره' : 'ساخت گروه'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
