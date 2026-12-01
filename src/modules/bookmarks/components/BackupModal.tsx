import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  Download,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { Button } from '../../../shared/ui/Button';
import { Modal } from '../../../shared/ui/Modal';
import { toast } from '../../../shared/ui/Toast';
import type { BookmarksStoreData, Workspace } from '../schema';
import {
  exportBookmarksBackup,
  parseBookmarksBackup,
} from '../services/backup.service';
import { readBrowserBookmarksAsWorkspace } from '../services/browser-import.service';

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
  data: BookmarksStoreData;
  onImportBackup: (incoming: BookmarksStoreData, mode: 'replace' | 'merge') => void;
  onImportBrowserWorkspace: (workspace: Workspace) => void;
  onResetDefaults: () => Promise<void>;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  open,
  onClose,
  data,
  onImportBackup,
  onImportBrowserWorkspace,
  onResetDefaults,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('merge');
  const [importingBrowser, setImportingBrowser] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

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
      onImportBackup(result.data, importMode);
      toast.success(
        importMode === 'replace'
          ? 'داده‌های بکاپ با موفقیت جایگزین شدند.'
          : 'فضاهای کاری فایل بکاپ با موفقیت ادغام شدند.'
      );
      onClose();
    } catch {
      toast.error('خواندن فایل انتخاب‌شده ناموفق بود.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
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
      onImportBrowserWorkspace(summary.workspace);
      const skippedNote =
        summary.skippedItems > 0
          ? ` (${summary.skippedItems} لینک غیرمعتبر رد شد)`
          : '';
      toast.success(
        `${summary.totalItems} سایت در ${summary.totalGroups} گروه ایمپورت شد${skippedNote}.`
      );
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'خطا در خواندن بوکمارک‌های مرورگر.'
      );
    } finally {
      setImportingBrowser(false);
    }
  };

  const handleReset = async () => {
    await onResetDefaults();
    setConfirmReset(false);
    toast.info('تنظیمات به حالت پیش‌فرض بازنشانی شد.');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setConfirmReset(false);
        onClose();
      }}
      title="بکاپ، بازیابی و ایمپورت"
      description="تمام فایل‌های ورودی پیش از اعمال با Zod اعتبارسنجی می‌شوند."
    >
      <div className="space-y-4">
        {/* Export Section */}
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/35 p-4">
          <h3 className="text-sm font-semibold text-zinc-100">
            خروجی بکاپ (Export JSON)
          </h3>
          <p className="mt-1 text-xs text-zinc-400">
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
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/35 p-4">
          <h3 className="text-sm font-semibold text-zinc-100">
            بازیابی از فایل (Import JSON)
          </h3>
          <div className="mt-2.5 flex items-center gap-4 text-xs text-zinc-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="importMode"
                checked={importMode === 'merge'}
                onChange={() => setImportMode('merge')}
                className="accent-blue-600"
              />
              ادغام با فعلی‌ها
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="importMode"
                checked={importMode === 'replace'}
                onChange={() => setImportMode('replace')}
                className="accent-blue-600"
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
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              انتخاب فایل JSON
            </Button>
          </div>
        </div>

        {/* Browser Bookmarks Import */}
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/35 p-4">
          <h3 className="text-sm font-semibold text-zinc-100">
            ایمپورت از بوکمارک‌های مرورگر
          </h3>
          <p className="mt-1 text-xs text-zinc-400">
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

        {/* Danger Zone */}
        <div className="rounded-xl border border-red-500/20 bg-red-950/10 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-red-300">
                بازنشانی به حالت اولیه
              </h3>
              <p className="mt-0.5 text-[11px] text-red-300/70">
                همه لینک‌های فعلی پاک شده و دیتای نمونه جایگزین می‌شود.
              </p>
            </div>
            {!confirmReset ? (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                بازنشانی
              </Button>
            ) : (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmReset(false)}
                >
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
