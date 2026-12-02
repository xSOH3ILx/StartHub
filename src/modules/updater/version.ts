import { browser } from 'wxt/browser';
import type { GitHubReleaseAsset } from './schema';

// منبع واحد نسخه، manifest مرورگر است؛ این مقدار فقط در محیط تست/غیرافزونه‌ای
// استفاده می‌شود و نباید با package.json هم‌گام نگه داشته شود.
const UNKNOWN_VERSION = '0.0.0';

/**
 * استخراج نسخه فعلی افزونه از مانیفست مرورگر
 */
export function getCurrentExtensionVersion(): string {
  try {
    const version = browser?.runtime?.getManifest?.().version;
    return version ? normalizeVersion(version) : UNKNOWN_VERSION;
  } catch {
    return UNKNOWN_VERSION;
  }
}

export function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '');
}

function parseSemverParts(raw: string): [number, number, number] | null {
  const clean = normalizeVersion(raw).split(/[-+]/)[0];
  const segments = clean.split('.');
  if (segments.length === 0 || segments.length > 3) return null;

  const nums = [0, 0, 0];
  for (let i = 0; i < segments.length; i++) {
    if (!/^\d+$/.test(segments[i])) return null;
    nums[i] = Number(segments[i]);
  }
  return [nums[0], nums[1], nums[2]];
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  if (!pa || !pb) return 0;

  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }

  // اگر نسخه پایه برابر باشد، نسخه پایدار از پیش‌انتشار (alpha/beta) جدیدتر است
  const aHasPre = normalizeVersion(a).includes('-');
  const bHasPre = normalizeVersion(b).includes('-');
  if (!aHasPre && bHasPre) return 1;
  if (aHasPre && !bHasPre) return -1;
  return 0;
}

export function isNewerVersion(candidate: string, current: string): boolean {
  return compareSemver(candidate, current) > 0;
}

export function isFirefoxBrowser(): boolean {
  return import.meta.env.BROWSER === 'firefox';
}

/**
 * انتخاب مناسب‌ترین فایل zip متناسب با مرورگر فعلی از دارایی‌های Release
 */
export function pickBestReleaseAsset(
  assets: GitHubReleaseAsset[],
  isFirefox: boolean
): GitHubReleaseAsset | undefined {
  const zipAssets = assets.filter(
    (a) =>
      a.name.toLowerCase().endsWith('.zip') &&
      !a.name.toLowerCase().includes('-sources.')
  );
  if (zipAssets.length === 0) return undefined;

  const targetHint = isFirefox ? 'firefox' : 'chrome';
  return (
    zipAssets.find((a) => a.name.toLowerCase().includes(targetHint)) ??
    zipAssets[0]
  );
}
