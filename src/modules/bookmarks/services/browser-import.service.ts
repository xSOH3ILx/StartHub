import { browser } from 'wxt/browser';
import { createId } from '../../../shared/utils/id';
import {
  BookmarkItemSchema,
  type BookmarkGroup,
  type BookmarkItem,
  type Workspace,
} from '../schema';

interface BookmarkTreeNodeLike {
  id: string;
  title?: string;
  url?: string;
  children?: BookmarkTreeNodeLike[];
}

const ACCENT_CYCLE = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#06b6d4', '#ec4899'];

export interface BrowserImportSummary {
  workspace: Workspace;
  totalGroups: number;
  totalItems: number;
  skippedItems: number;
}

/**
 * خواندن بوکمارک‌های فعلی مرورگر و تبدیل ساختار پوشه‌ها به یک Workspace تمیز
 * هر لینک قبل از ورود با Zod اعتبارسنجی می‌شود تا یک لینک خراب کل ایمپورت را متوقف نکند.
 */
async function ensureBookmarksPermission(): Promise<void> {
  const permissions = browser?.permissions;
  if (!permissions?.request) return;

  // درخواست مستقیم (بدون awaits قبلی) تا user gesture مرورگر حفظ شود؛
  // اگر دسترسی قبلاً داده شده باشد، بدون پنجره اضافه true برمی‌گردد.
  const granted = await permissions.request({ permissions: ['bookmarks'] });
  if (!granted) {
    throw new Error(
      'برای ایمپورت، اجازه دسترسی به بوکمارک‌های مرورگر لازم است.'
    );
  }
}

export async function readBrowserBookmarksAsWorkspace(
  existingWorkspaceNames: string[] = []
): Promise<BrowserImportSummary> {
  await ensureBookmarksPermission();

  if (!browser?.bookmarks?.getTree) {
    throw new Error('دسترسی به بوکمارک‌های مرورگر در این محیط فعال نیست.');
  }

  const tree = (await browser.bookmarks.getTree()) as BookmarkTreeNodeLike[];
  const now = new Date().toISOString();
  const groups: BookmarkGroup[] = [];
  const seenUrls = new Set<string>();
  let skippedItems = 0;

  function collectFolder(node: BookmarkTreeNodeLike, fallbackTitle: string) {
    const children = node.children ?? [];
    const directItems: BookmarkItem[] = [];

    for (const child of children) {
      if (!child.url) continue;

      const cleanUrl = child.url.trim();
      if (!/^https?:\/\//i.test(cleanUrl)) {
        skippedItems++;
        continue;
      }

      if (seenUrls.has(cleanUrl)) continue;
      seenUrls.add(cleanUrl);

      const candidate = {
        id: createId('site'),
        title: (child.title || cleanUrl).trim().slice(0, 80) || 'بدون عنوان',
        url: cleanUrl,
        icon: { type: 'auto' as const },
        tags: ['imported'],
        openInNewTab: false,
        createdAt: now,
        updatedAt: now,
      };

      const validated = BookmarkItemSchema.safeParse(candidate);
      if (validated.success) {
        directItems.push(validated.data);
      } else {
        skippedItems++;
      }
    }

    if (directItems.length > 0) {
      const groupTitle =
        (node.title || fallbackTitle).trim().slice(0, 60) || 'بوکمارک‌ها';
      groups.push({
        id: createId('grp'),
        title: groupTitle,
        accentColor: ACCENT_CYCLE[groups.length % ACCENT_CYCLE.length],
        columns: 2,
        collapsed: false,
        items: directItems,
      });
    }

    for (const child of children) {
      if (child.children && child.children.length > 0) {
        collectFolder(child, child.title || fallbackTitle);
      }
    }
  }

  for (const root of tree) {
    collectFolder(root, 'بوکمارک‌های مرورگر');
  }

  const totalItems = groups.reduce((acc, g) => acc + g.items.length, 0);

  // جلوگیری از نام تکراری در صورت ایمپورت مجدد
  const baseName = 'بوکمارک‌های مرورگر';
  let workspaceName = baseName;
  if (existingWorkspaceNames.includes(baseName)) {
    let suffix = 2;
    while (existingWorkspaceNames.includes(`${baseName} (${suffix})`)) {
      suffix++;
    }
    workspaceName = `${baseName} (${suffix})`.slice(0, 40);
  }

  const workspace: Workspace = {
    id: createId('ws'),
    name: workspaceName,
    icon: 'Bookmark',
    columns: 2,
    density: 'inherit',
    domainSubtitle: 'inherit',
    groups,
  };

  return {
    workspace,
    totalGroups: groups.length,
    totalItems,
    skippedItems,
  };
}
