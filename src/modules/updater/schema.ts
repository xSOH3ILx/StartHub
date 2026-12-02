import { z } from 'zod';

export const UPDATER_SCHEMA_VERSION = 1 as const;

export const GitHubReleaseAssetSchema = z.object({
  name: z.string().min(1),
  browser_download_url: z
    .string()
    .url()
    .refine((val) => /^https:\/\//i.test(val), 'لینک دانلود باید HTTPS باشد.'),
  size: z.number().nonnegative(),
});

export const GitHubReleaseApiSchema = z.object({
  tag_name: z.string().min(1),
  name: z.string().nullable().optional(),
  html_url: z
    .string()
    .url()
    .refine((val) => /^https:\/\//i.test(val), 'لینک انتشار باید HTTPS باشد.'),
  body: z.string().nullable().optional(),
  published_at: z.string().nullable().optional(),
  assets: z.array(GitHubReleaseAssetSchema).default([]),
});

export const CachedReleaseInfoSchema = z.object({
  version: z.string().min(1),
  tagName: z.string().min(1),
  htmlUrl: z.string().url(),
  downloadUrl: z.string().url(),
  assetName: z.string().optional(),
  releaseNotes: z.string().optional(),
  publishedAt: z.string().optional(),
});

export const UpdaterStorageSchema = z.object({
  schemaVersion: z.literal(UPDATER_SCHEMA_VERSION),
  lastCheckedAt: z.string().datetime().optional(),
  dismissedVersion: z.string().optional(),
  latestRelease: CachedReleaseInfoSchema.optional(),
});

export const UpdaterModuleConfigSchema = z.object({
  repoOwner: z.string().min(1).default('xSOH3ILx'),
  repoName: z.string().min(1).default('StartHub'),
  checkIntervalHours: z.number().int().min(1).max(168).default(12),
  autoCheckEnabled: z.boolean().default(true),
});

export type GitHubReleaseAsset = z.infer<typeof GitHubReleaseAssetSchema>;
export type CachedReleaseInfo = z.infer<typeof CachedReleaseInfoSchema>;
export type UpdaterStorageData = z.infer<typeof UpdaterStorageSchema>;
export type UpdaterModuleConfig = z.infer<typeof UpdaterModuleConfigSchema>;

export const DEFAULT_UPDATER_CONFIG: UpdaterModuleConfig = {
  repoOwner: 'xSOH3ILx',
  repoName: 'StartHub',
  checkIntervalHours: 12,
  autoCheckEnabled: true,
};
