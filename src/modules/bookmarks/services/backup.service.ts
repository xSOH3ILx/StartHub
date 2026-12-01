import {
  BookmarksBackupSchema,
  type BookmarksBackupFile,
  type BookmarksStoreData,
} from '../schema';

export function exportBookmarksBackup(data: BookmarksStoreData): void {
  const backup: BookmarksBackupFile = {
    app: 'starthub',
    module: 'core.bookmarks',
    exportedAt: new Date().toISOString(),
    payload: data,
  };

  // اطمینان از صحت فایل قبل از دانلود
  const validated = BookmarksBackupSchema.parse(backup);
  const jsonString = JSON.stringify(validated, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  const dateStamp = new Date().toISOString().slice(0, 10);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = `starthub-bookmarks-${dateStamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export type ParseBackupResult =
  | { ok: true; data: BookmarksStoreData }
  | { ok: false; error: string };

export function parseBookmarksBackup(jsonText: string): ParseBackupResult {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: 'فایل انتخاب‌شده JSON معتبر نیست.',
    };
  }

  const parsed = BookmarksBackupSchema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const pathStr = firstIssue?.path.join('.') || 'root';
    return {
      ok: false,
      error: `ساختار فایل بکاپ نامعتبر است (${pathStr}: ${firstIssue?.message ?? 'خطای اسکیم'}).`,
    };
  }

  return {
    ok: true,
    data: parsed.data.payload,
  };
}
