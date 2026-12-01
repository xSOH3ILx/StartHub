import {
  GitHubReleaseApiSchema,
  type CachedReleaseInfo,
} from './schema';
import {
  isFirefoxBrowser,
  normalizeVersion,
  pickBestReleaseAsset,
} from './version';

export type FetchLatestReleaseResult =
  | { kind: 'found'; release: CachedReleaseInfo }
  | { kind: 'no-release' };

const REQUEST_TIMEOUT_MS = 8000;

export async function fetchLatestGitHubRelease(
  owner: string,
  repo: string
): Promise<FetchLatestReleaseResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const endpoint = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
      },
      signal: controller.signal,
    });

    if (response.status === 404) {
      return { kind: 'no-release' };
    }

    if (response.status === 403 || response.status === 429) {
      throw new Error('محدودیت موقت API گیتهاب؛ کمی بعد دوباره تلاش کنید.');
    }

    if (!response.ok) {
      throw new Error(`خطا در ارتباط با گیتهاب (کد ${response.status}).`);
    }

    const rawJson: unknown = await response.json();
    const parsed = GitHubReleaseApiSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new Error('ساختار پاسخ GitHub Release معتبر نیست.');
    }

    const data = parsed.data;
    const version = normalizeVersion(data.tag_name);
    const bestAsset = pickBestReleaseAsset(data.assets, isFirefoxBrowser());
    const cleanBody = data.body?.trim();

    return {
      kind: 'found',
      release: {
        version,
        tagName: data.tag_name,
        htmlUrl: data.html_url,
        downloadUrl: bestAsset?.browser_download_url ?? data.html_url,
        assetName: bestAsset?.name,
        releaseNotes: cleanBody ? cleanBody.slice(0, 1500) : undefined,
        publishedAt: data.published_at ?? undefined,
      },
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('زمان انتظار ارتباط با گیتهاب به پایان رسید.');
    }
    throw err instanceof Error
      ? err
      : new Error('خطای ناشناخته هنگام بررسی آپدیت.');
  } finally {
    clearTimeout(timer);
  }
}
