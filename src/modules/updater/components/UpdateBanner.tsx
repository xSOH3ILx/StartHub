import React, { useState } from 'react';
import {
  ArrowUpCircle,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  X,
} from 'lucide-react';
import type { ModuleComponentProps } from '../../../core/contracts/module';
import type { UpdaterModuleConfig } from '../schema';
import { useUpdaterStore } from '../store';
import { isNewerVersion } from '../version';

export const UpdateBanner: React.FC<
  ModuleComponentProps<UpdaterModuleConfig>
> = ({ context }) => {
  const { storage, isHydrated, currentVersion, dismissCurrentUpdate } =
    useUpdaterStore();
  const [showNotes, setShowNotes] = useState(false);

  if (!isHydrated || !storage.latestRelease) {
    return null;
  }

  const release = storage.latestRelease;
  const hasUpdate = isNewerVersion(release.version, currentVersion);
  const isDismissed = storage.dismissedVersion === release.version;

  if (!hasUpdate || isDismissed) {
    return null;
  }

  return (
    <aside
      aria-label="اعلان نسخه جدید"
      className="rounded-2xl border border-accent-border bg-accent-soft px-4 py-3 backdrop-blur-md"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-accent-border bg-surface text-accent-ink-muted">
            <ArrowUpCircle className="h-4 w-4" />
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-ink">
                نسخه جدید StartHub منتشر شد
              </span>
              <span
                dir="ltr"
                className="rounded-md border border-accent-border bg-surface px-1.5 py-0.5 text-[11px] font-mono text-accent-ink"
              >
                v{currentVersion} → v{release.version}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-ink-muted">
              برای آپدیت بدون پاک شدن بوکمارک‌ها: بکاپ JSON بگیرید، فایل زیپ را روی همان پوشه قبلی افزونه اکسترکت کنید و در{' '}
              <code
                dir="ltr"
                className="rounded border border-border bg-surface px-1 py-0.5 text-ink-secondary"
              >
                chrome://extensions
              </code>{' '}
              دکمه Reload را بزنید.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {release.releaseNotes && (
            <button
              type="button"
              onClick={() => setShowNotes((prev) => !prev)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs text-ink-secondary transition hover:border-border-strong hover:text-ink cursor-pointer"
            >
              تغییرات
              {showNotes ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}

          <a
            href={release.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs text-ink-secondary transition hover:border-border-strong hover:text-ink"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            گیتهاب
          </a>

          <a
            href={release.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-accent-border bg-accent px-3 text-xs font-medium text-white shadow-sm transition hover:bg-accent-hover"
          >
            <Download className="h-3.5 w-3.5" />
            دانلود نسخه جدید
          </a>

          <button
            type="button"
            onClick={() => void dismissCurrentUpdate(context.eventBus)}
            title="نادیده گرفتن این نسخه"
            aria-label="بستن اعلان آپدیت"
            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showNotes && release.releaseNotes && (
        <pre
          dir="auto"
          className="mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl border border-border bg-surface p-3 text-[11px] leading-relaxed text-ink-secondary font-sans"
        >
          {release.releaseNotes}
        </pre>
      )}
    </aside>
  );
};
