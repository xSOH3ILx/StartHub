/**
 * لایه دوم استراتژی Favicon سه‌لایه:
 * استفاده از کش داخلی کرومیوم (Manifest V3 favicon API) که کاملاً آفلاین و آنی است.
 * در فایرفاکس یا محیط غیرافزونه null برمی‌گرداند تا لایه سوم (Monogram) فعال شود.
 */
export function getChromiumFaviconUrl(pageUrl: string, size = 64): string | null {
  try {
    if (import.meta.env.BROWSER === 'firefox') {
      return null;
    }

    const chromeRuntime = (
      globalThis as unknown as {
        chrome?: { runtime?: { getURL?: (path: string) => string } };
      }
    ).chrome?.runtime;

    if (!chromeRuntime?.getURL) {
      return null;
    }

    const faviconBase = chromeRuntime.getURL('/_favicon/');
    const url = new URL(faviconBase);
    url.searchParams.set('pageUrl', pageUrl);
    url.searchParams.set('size', String(size));
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * به‌صورت عمدی fallback شبکه‌ای وجود ندارد: درخواست به دامنه‌ی هر بوکمارک
 * لیست سایت‌های کاربر را به آن دامنه‌ها لو می‌داد. در مرورگرهایی که
 * favicon API ندارند، Monogram محلی نمایش داده می‌شود.
 */
