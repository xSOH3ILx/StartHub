import React, { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Download, ExternalLink, RefreshCw, RotateCcw, Upload } from 'lucide-react';
import type { EventBus } from '../../../core/contracts/events';
import type { UpdateCheckStatusPayload } from '../../updater/events';
import { Button } from '../../../shared/ui/Button';
import { Modal } from '../../../shared/ui/Modal';
import { toast } from '../../../shared/ui/Toast';
import type { BookmarksStoreData, Workspace } from '../schema';
import { exportBookmarksBackup, parseBookmarksBackup } from '../services/backup.service';
import { readBrowserBookmarksAsWorkspace } from '../services/browser-import.service';

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
  data: BookmarksStoreData;
  eventBus: EventBus;
  onImportBackup: (incoming: BookmarksStoreData, mode: 'replace' | 'merge') => Promise<boolean>;
  onImportBrowserWorkspace: (workspace: Workspace) => Promise<boolean>;
  onResetDefaults: () => Promise<boolean>;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  open,
  onClose,
  data,
  eventBus,
  onImportBackup,
  onImportBrowserWorkspace,
  onResetDefaults,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('merge');
  const [pending, setPending] = useState<{
    data: BookmarksStoreData;
    name: string;
    remoteIcons: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [importingBrowser, setImportingBrowser] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckStatusPayload | null>(null);

  useEffect(() => {
    const unsub = eventBus.on('updater:status-changed', (payload) => {
      setUpdateInfo(payload);
    });
    if (open) {
      eventBus.emit('updater:sync-requested', undefined);
    }
    return unsub;
  }, [eventBus, open]);

  const handleExport = () => {
    try {
      exportBookmarksBackup(data);
      toast.success('فایل بکاپ JSON با موفقیت دانلود شد.');
    } catch {
      toast.error('خطا در تولید فایل بکاپ.');
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseBookmarksBackup(text);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      let remoteIcons = 0;
      for (const workspace of result.data.workspaces) {
        for (const group of workspace.groups) {
          for (const item of group.items) {
            if (item.icon.type === 'url') remoteIcons++;
          }
        }
      }
      setPending({ data: result.data, name: file.name, remoteIcons });
    } catch {
      toast.error('خواندن فایل انتخاب‌شده ناموفق بود.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const confirmImport = async () => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      if (!(await onImportBackup(pending.data, importMode))) return;
      toast.success(
        importMode === 'replace' ? 'بوکمارک‌ها جایگزین شدند.' : 'فضاهای کاری اضافه شدند.'
      );
      onClose();
    } catch {
      toast.error('بازیابی انجام نشد. دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  };

  const handleBrowserImport = async () => {
    setImportingBrowser(true);
    try {
      const existingNames = data.workspaces.map((w) => w.name);
      const summary = await readBrowserBookmarksAsWorkspace(existingNames);
      if (summary.totalItems === 0) {
        toast.info('بوکمارک معتبری در مرورگر پیدا نشد.');
        return;
      }
      if (!(await onImportBrowserWorkspace(summary.workspace))) return;

      const skippedNote =
        summary.skippedItems > 0 ? ` (${summary.skippedItems} لینک غیرمعتبر رد شد)` : '';
      toast.success(
        `${summary.totalItems} سایت در ${summary.totalGroups} گروه ایمپورت شد${skippedNote}.`
      );
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در خواندن بوکمارک‌های مرورگر.');
    } finally {
      setImportingBrowser(false);
    }
  };

  const handleReset = async () => {
    try {
      if (!(await onResetDefaults())) return;
      setConfirmReset(false);
      toast.info('بوکمارک‌ها به حالت پیش‌فرض بازنشانی شد.');
      onClose();
    } catch {
      toast.error('بازنشانی داده‌ها ناموفق بود.');
    }
  };

  if (pending) {
    return (
      <Modal
        key="review"
        open={open}
        title="تأیید بازیابی"
        onClose={() => {
          if (!busy) setPending(null);
        }}
      >
        <div className="space-y-4 text-sm leading-7">
          <p>
            فایل <bdi className="wrap-anywhere">{pending.name}</bdi> شامل{' '}
            {pending.data.workspaces.length.toLocaleString('fa-IR')} فضای کاری است.
          </p>
          {importMode === 'replace' ? (
            <p className="text-danger-icon">
              همهٔ بوکمارک‌های فعلی حذف می‌شوند و محتوای فایل جای آن‌ها را می‌گیرد.
            </p>
          ) : (
            <p>فضاهای کاری فایل به بوکمارک‌های فعلی اضافه می‌شوند.</p>
          )}
          {pending.remoteIcons > 0 && (
            <p>
              {pending.remoteIcons.toLocaleString('fa-IR')} آیکون از نشانی خارجی بارگذاری می‌شود. فقط
              فایل مورد اعتماد را بازیابی کنید.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button disabled={busy} onClick={() => setPending(null)}>
              لغو
            </Button>
            <Button
              disabled={busy}
              variant={importMode === 'replace' ? 'danger' : 'primary'}
              onClick={confirmImport}
            >
              {importMode === 'replace' ? 'حذف و جایگزینی' : 'تأیید ادغام'}
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        setConfirmReset(false);
        onClose();
      }}
      title="پشتیبان‌گیری و درون‌ریزی"
      description="پیش از بازیابی، فایل بررسی می‌شود و می‌توانید تغییرات را تأیید یا لغو کنید."
    >
      <div className="space-y-4">
        {/* Export Section */}
        <div className="rounded-xl border border-border bg-surface-subtle/60 p-4">
          <h3 className="text-sm font-semibold text-ink">ذخیرهٔ نسخهٔ پشتیبان</h3>
          <p className="mt-1 text-xs text-ink-muted">
            تمام فضاهای کاری، گروه‌ها و سایت‌ها در یک فایل استاندارد JSON ذخیره می‌شوند.
          </p>
          <div className="mt-3">
            <Button variant="primary" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" />
              دانلود فایل بکاپ
            </Button>
          </div>
        </div>

        {/* Import JSON Section */}
        <div className="rounded-xl border border-border bg-surface-subtle/60 p-4">
          <h3 className="text-sm font-semibold text-ink">بازیابی از فایل JSON</h3>
          <div className="mt-2.5 flex items-center gap-4 text-xs text-ink-secondary">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="importMode"
                checked={importMode === 'merge'}
                onChange={() => setImportMode('merge')}
                className="accent-accent"
              />
              ادغام با فعلی‌ها
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="importMode"
                checked={importMode === 'replace'}
                onChange={() => setImportMode('replace')}
                className="accent-accent"
              />
              جایگزینی کامل
            </label>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileSelected}
            className="hidden"
          />

          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              انتخاب فایل JSON
            </Button>
          </div>
        </div>

        {/* Browser Bookmarks Import */}
        <div className="rounded-xl border border-border bg-surface-subtle/60 p-4">
          <h3 className="text-sm font-semibold text-ink">ایمپورت از بوکمارک‌های مرورگر</h3>
          <p className="mt-1 text-xs text-ink-muted">
            پوشه‌های بوکمارک فعلی مرورگر شما را خوانده و در یک فضای کاری جدید اضافه می‌کند.
          </p>
          <div className="mt-3">
            <Button
              variant="secondary"
              size="sm"
              disabled={importingBrowser}
              onClick={handleBrowserImport}
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              {importingBrowser ? 'در حال خواندن...' : 'ایمپورت از مرورگر'}
            </Button>
          </div>
        </div>

        {/* App Version & Update Check */}
        <div className="rounded-xl border border-border bg-surface-subtle/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-ink">نسخه StartHub و بررسی آپدیت</h3>
                {updateInfo?.currentVersion && (
                  <span
                    dir="ltr"
                    className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-[11px] font-mono text-ink-secondary"
                  >
                    v{updateInfo.currentVersion}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                {updateInfo?.status === 'checking'
                  ? 'در حال بررسی آخرین نسخه در گیتهاب...'
                  : updateInfo?.status === 'available' && updateInfo.latestVersion
                    ? `نسخه جدید v${updateInfo.latestVersion} روی گیتهاب منتشر شده است.`
                    : updateInfo?.status === 'error'
                      ? (updateInfo.errorMessage ?? 'خطا در بررسی آپدیت.')
                      : updateInfo?.status === 'up-to-date'
                        ? 'شما از آخرین نسخه منتشرشده استفاده می‌کنید.'
                        : 'بررسی خودکار انتشارهای جدید از مخزن گیتهاب.'}
              </p>
              {updateInfo?.lastCheckedAt && (
                <p className="mt-1 text-[11px] text-ink-faint">
                  آخرین بررسی: {new Date(updateInfo.lastCheckedAt).toLocaleString('fa-IR')}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={updateInfo?.status === 'checking'}
                onClick={() => eventBus.emit('updater:check-requested', undefined)}
              >
                <RefreshCw
                  className={
                    updateInfo?.status === 'checking' ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'
                  }
                />
                {updateInfo?.status === 'checking' ? 'در حال بررسی...' : 'بررسی آپدیت'}
              </Button>

              {updateInfo?.status === 'available' && updateInfo.downloadUrl && (
                <a
                  href={updateInfo.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-accent-border bg-accent px-3 text-xs font-medium text-white transition hover:bg-accent-hover"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  دانلود v{updateInfo.latestVersion}
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Danger Zone */}
        <div className="rounded-xl border border-danger-border bg-danger-bg p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-danger-ink">بازنشانی به حالت اولیه</h3>
              <p className="mt-0.5 text-[11px] text-danger-ink/80">
                همه لینک‌های فعلی پاک شده و دیتای نمونه جایگزین می‌شود.
              </p>
            </div>
            {!confirmReset ? (
              <Button variant="danger" size="sm" onClick={() => setConfirmReset(true)}>
                <RotateCcw className="h-3.5 w-3.5" />
                بازنشانی
              </Button>
            ) : (
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                  لغو
                </Button>
                <Button variant="danger" size="sm" onClick={handleReset}>
                  تأیید قطعی
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
