import { z } from 'zod';

export const BOOKMARKS_SCHEMA_VERSION = 1 as const;

export const SiteIconSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('auto') }),
  z.object({ type: z.literal('lucide'), name: z.string().min(1) }),
  z.object({
    type: z.literal('url'),
    src: z
      .string()
      .trim()
      .url()
      .refine((val) => /^https?:\/\//i.test(val), 'آدرس آیکون باید http یا https باشد.'),
  }),
  z.object({
    type: z.literal('monogram'),
    bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  }),
]);

export const BookmarkItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(80),
  url: z
    .string()
    .trim()
    .url()
    .refine(
      (val) => /^https?:\/\//i.test(val),
      'فقط پروتکل‌های http و https مجاز هستند.'
    ),
  description: z.string().trim().max(160).optional(),
  icon: SiteIconSchema.default({ type: 'auto' }),
  tags: z.array(z.string().trim().min(1).max(30)).max(20).default([]),
  shortcut: z.string().trim().max(10).optional(),
  openInNewTab: z.boolean().default(false),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const BookmarkGroupSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(60),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  columns: z.number().int().min(1).max(4).default(2),
  collapsed: z.boolean().default(false),
  items: z.array(BookmarkItemSchema).default([]),
});

export const WorkspaceDensitySchema = z.enum(['inherit', 'normal', 'dense']);
export const WorkspaceDomainVisibilitySchema = z.enum(['inherit', 'show', 'hide']);

export const WorkspaceSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(40),
  description: z.string().trim().max(120).optional(),
  icon: z.string().min(1).default('LayoutGrid'),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  columns: z.number().int().min(1).max(3).default(2),
  density: WorkspaceDensitySchema.default('inherit'),
  domainSubtitle: WorkspaceDomainVisibilitySchema.default('inherit'),
  groups: z.array(BookmarkGroupSchema).default([]),
});

export const BookmarksStoreSchema = z
  .object({
    schemaVersion: z.literal(BOOKMARKS_SCHEMA_VERSION),
    activeWorkspaceId: z.string().min(1),
    workspaces: z.array(WorkspaceSchema).min(1),
    /** شناسه یکتای هر تغییر؛ برای همگام‌سازی بین تب‌ها و rollback دقیق */
    commitId: z.string().min(1).default('legacy'),
    updatedAt: z.string().datetime(),
  })
  .superRefine((data, ctx) => {
    const wsIds = new Set<string>();
    const groupIds = new Set<string>();
    const itemIds = new Set<string>();

    for (let wIdx = 0; wIdx < data.workspaces.length; wIdx++) {
      const ws = data.workspaces[wIdx];
      if (wsIds.has(ws.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['workspaces', wIdx, 'id'],
          message: `شناسه فضای کاری تکراری است: ${ws.id}`,
        });
      }
      wsIds.add(ws.id);

      for (let gIdx = 0; gIdx < ws.groups.length; gIdx++) {
        const grp = ws.groups[gIdx];
        if (groupIds.has(grp.id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['workspaces', wIdx, 'groups', gIdx, 'id'],
            message: `شناسه گروه تکراری است: ${grp.id}`,
          });
        }
        groupIds.add(grp.id);

        for (let iIdx = 0; iIdx < grp.items.length; iIdx++) {
          const item = grp.items[iIdx];
          if (itemIds.has(item.id)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['workspaces', wIdx, 'groups', gIdx, 'items', iIdx, 'id'],
              message: `شناسه سایت تکراری است: ${item.id}`,
            });
          }
          itemIds.add(item.id);
        }
      }
    }

    if (!wsIds.has(data.activeWorkspaceId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['activeWorkspaceId'],
        message: 'شناسه فضای کاری فعال در لیست فضاهای کاری وجود ندارد.',
      });
    }
  });

export const BookmarksBackupSchema = z.object({
  app: z.enum(['starthub', 'personal-startpage']),
  module: z.literal('core.bookmarks'),
  exportedAt: z.string().datetime(),
  payload: BookmarksStoreSchema,
});

/**
 * تنظیمات نمایش (دامنه/تراکم) در تنظیمات عمومی برنامه اعمال می‌شوند؛
 * این ماژول فعلاً config اختصاصی ندارد.
 */
export const BookmarksModuleConfigSchema = z.object({});

export type SiteIcon = z.infer<typeof SiteIconSchema>;
export type BookmarkItem = z.infer<typeof BookmarkItemSchema>;
export type BookmarkGroup = z.infer<typeof BookmarkGroupSchema>;
export type WorkspaceDensity = z.infer<typeof WorkspaceDensitySchema>;
export type WorkspaceDomainVisibility = z.infer<typeof WorkspaceDomainVisibilitySchema>;
export type Workspace = z.infer<typeof WorkspaceSchema>;
export type BookmarksStoreData = z.infer<typeof BookmarksStoreSchema>;
export type BookmarksBackupFile = z.infer<typeof BookmarksBackupSchema>;
export type BookmarksModuleConfig = z.infer<typeof BookmarksModuleConfigSchema>;
