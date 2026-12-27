import React, { useEffect, useId, useState } from 'react';
import { useAppSettingsStore } from '../../../core';
import { Button } from '../../../shared/ui/Button';
import { AVAILABLE_ICON_NAMES, getLucideIcon } from '../../../shared/ui/IconMap';
import { Input } from '../../../shared/ui/Input';
import { Modal } from '../../../shared/ui/Modal';
import { cn } from '../../../shared/utils/cn';
import { isValidHttpUrl, normalizeUrl } from '../../../shared/utils/url';
import type { BookmarkGroup, BookmarkItem, SiteIcon } from '../schema';
import type { SiteDraftInput } from '../store';

const MONOGRAM_COLORS = [
  '#2563eb',
  '#0284c7',
  '#10b981',
  '#8b5cf6',
  '#ec4899',
  '#f59e0b',
  '#ef4444',
  '#52525b',
];

interface SiteModalProps {
  open: boolean;
  onClose: () => void;
  groups: BookmarkGroup[];
  initialGroupId: string;
  editingItem?: BookmarkItem | null;
  onSubmit: (targetGroupId: string, draft: SiteDraftInput) => Promise<boolean>;
}

export const SiteModal: React.FC<SiteModalProps> = ({
  open,
  onClose,
  groups,
  initialGroupId,
  editingItem,
  onSubmit,
}) => {
  const groupSelectId = useId();
  const linkOpenBehavior = useAppSettingsStore((s) => s.settings.linkOpenBehavior);

  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [groupId, setGroupId] = useState(initialGroupId);
  const [description, setDescription] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [shortcut, setShortcut] = useState('');
  const [openInNewTab, setOpenInNewTab] = useState(false);

  const [iconType, setIconType] = useState<SiteIcon['type']>('auto');
  const [iconUrl, setIconUrl] = useState('');
  const [lucideName, setLucideName] = useState('Globe');
  const [monogramColor, setMonogramColor] = useState('#2563eb');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const defaultGroupId = initialGroupId || groups[0]?.id || '';

  useEffect(() => {
    if (!open) return;
    setError('');
    setGroupId(defaultGroupId);

    if (editingItem) {
      setTitle(editingItem.title);
      setUrl(editingItem.url);
      setDescription(editingItem.description ?? '');
      setTagsText(editingItem.tags.join(', '));
      setShortcut(editingItem.shortcut ?? '');
      setOpenInNewTab(editingItem.openInNewTab);
      setIconType(editingItem.icon.type);
      setIconUrl(editingItem.icon.type === 'url' ? editingItem.icon.src : '');
      setLucideName(editingItem.icon.type === 'lucide' ? editingItem.icon.name : 'Globe');
      setMonogramColor(
        editingItem.icon.type === 'monogram' && editingItem.icon.bgColor
          ? editingItem.icon.bgColor
          : '#2563eb'
      );
    } else {
      setTitle('');
      setUrl('');
      setDescription('');
      setTagsText('');
      setShortcut('');
      setOpenInNewTab(false);
      setIconType('auto');
      setIconUrl('');
      setLucideName('Globe');
      setMonogramColor('#2563eb');
    }
  }, [open, editingItem, defaultGroupId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const cleanTitle = title.trim();
    const normalized = normalizeUrl(url);

    if (!cleanTitle) {
      setError('عنوان سایت الزامی است.');
      return;
    }
    if (cleanTitle.length > 80) {
      setError('عنوان سایت نباید بیش از ۸۰ کاراکتر باشد.');
      return;
    }
    if (!isValidHttpUrl(normalized)) {
      setError('آدرس URL معتبر نیست (فقط http/https مجاز است، مثال: https://github.com).');
      return;
    }
    if (!groupId || !groups.some((g) => g.id === groupId)) {
      setError('لطفاً یک گروه معتبر انتخاب کنید.');
      return;
    }

    let icon: SiteIcon = { type: 'auto' };
    if (iconType === 'url') {
      const normalizedIcon = normalizeUrl(iconUrl);
      if (!isValidHttpUrl(normalizedIcon)) {
        setError('لینک آیکون سفارشی معتبر نیست.');
        return;
      }
      icon = { type: 'url', src: normalizedIcon };
    } else if (iconType === 'lucide') {
      icon = { type: 'lucide', name: lucideName };
    } else if (iconType === 'monogram') {
      icon = { type: 'monogram', bgColor: monogramColor };
    }

    const tags = tagsText
      .split(/[,،]/)
      .map((t) => t.trim().slice(0, 30))
      .filter(Boolean)
      .slice(0, 20);

    setSubmitting(true);
    try {
      const accepted = await onSubmit(groupId, {
        title: cleanTitle,
        url: normalized,
        description: description.trim().slice(0, 160) || undefined,
        icon,
        tags,
        shortcut: shortcut.trim().slice(0, 10) || undefined,
        openInNewTab,
      });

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
      title={editingItem ? 'ویرایش سایت' : 'افزودن سایت جدید'}
      description="سایت در فضای کاری فعلی ذخیره و بلافاصله در دسترس قرار می‌گیرد."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="عنوان سایت"
            placeholder="مثلاً GitHub"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />

          <div className="space-y-1.5">
            <label htmlFor={groupSelectId} className="block text-xs font-medium text-ink-secondary">
              گروه
            </label>
            <select
              id={groupSelectId}
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="h-[38px] w-full rounded-xl border border-border bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              {groups.map((grp) => (
                <option key={grp.id} value={grp.id}>
                  {grp.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Input
          label="آدرس اینترنتی (URL)"
          dir="ltr"
          placeholder="https://github.com یا localhost:3000"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="کد میانبر جستجو (اختیاری)"
            dir="ltr"
            placeholder="مثلاً gh"
            maxLength={10}
            value={shortcut}
            onChange={(e) => setShortcut(e.target.value)}
          />
          <Input
            label="برچسب‌ها (با ویرگول جدا کنید)"
            placeholder="git, code, tools"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
          />
        </div>

        <Input
          label="توضیح کوتاه (اختیاری)"
          placeholder="نمایش در Tooltip و جستجو"
          maxLength={160}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        {/* Icon Mode Selector */}
        <div className="space-y-2 rounded-xl border border-border bg-surface-subtle/60 p-3">
          <span className="block text-xs font-medium text-ink-secondary">حالت آیکون</span>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ['auto', 'خودکار'],
                ['lucide', 'آیکون خطی'],
                ['url', 'لینک عکس'],
                ['monogram', 'حروف اول'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setIconType(mode)}
                className={cn(
                  'rounded-lg border py-1.5 text-xs font-medium transition cursor-pointer',
                  iconType === mode
                    ? 'border-accent-border bg-accent-soft text-accent-ink'
                    : 'border-border bg-surface text-ink-muted hover:text-ink'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {iconType === 'url' && (
            <>
              <Input
                aria-label="نشانی تصویر آیکون"
                dir="ltr"
                placeholder="https://example.com/icon.png"
                value={iconUrl}
                onChange={(e) => setIconUrl(e.target.value)}
              />
              <p className="text-xs leading-6 text-ink-muted">
                مرورگر تصویر را از این نشانی دریافت می‌کند. برای استفادهٔ آفلاین، آیکون خطی یا حروف
                اول را انتخاب کنید.
              </p>
            </>
          )}

          {iconType === 'lucide' && (
            <div className="grid max-h-32 grid-cols-6 gap-1.5 overflow-y-auto pt-1">
              {AVAILABLE_ICON_NAMES.map((name) => {
                const IconComp = getLucideIcon(name);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setLucideName(name)}
                    title={name}
                    className={cn(
                      'flex h-9 items-center justify-center rounded-lg border transition cursor-pointer',
                      lucideName === name
                        ? 'border-accent-border bg-accent-soft text-accent-ink'
                        : 'border-border bg-surface text-ink-muted hover:text-ink'
                    )}
                  >
                    <IconComp className="h-4 w-4" />
                  </button>
                );
              })}
            </div>
          )}

          {iconType === 'monogram' && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {MONOGRAM_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setMonogramColor(hex)}
                  aria-label={`رنگ ${hex}`}
                  className={cn(
                    'h-7 w-7 rounded-full transition cursor-pointer',
                    monogramColor === hex &&
                      'ring-2 ring-ink ring-offset-2 ring-offset-surface-elevated'
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label className="flex items-center gap-2.5 text-xs text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={openInNewTab}
              onChange={(e) => setOpenInNewTab(e.target.checked)}
              className="h-4 w-4 rounded border-border-strong bg-surface accent-accent"
            />
            باز شدن سایت در تب جدید (به جای همین تب)
          </label>
          {linkOpenBehavior !== 'site-default' && (
            <p className="text-[11px] text-ink-muted pr-6">
              توجه: تنظیم عمومی برنامه الان روی «
              {linkOpenBehavior === 'always-new-tab' ? 'همیشه در تب جدید' : 'همیشه در همین تب'}» است
              و اولویت دارد.
            </p>
          )}
        </div>

        {error && (
          <p className="rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-xs text-danger-ink">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            انصراف
          </Button>
          <Button variant="primary" type="submit" disabled={submitting}>
            {editingItem ? 'ذخیره تغییرات' : 'افزودن سایت'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
