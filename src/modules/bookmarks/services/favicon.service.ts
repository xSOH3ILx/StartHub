/**
 * لایه دوم استراتژی Favicon سه‌لایه:
 * استفاده از کش داخلی کرومیوم (Manifest V3 favicon API) که کاملاً آفلاین و آنی است.
 * در فایرفاکس یا محیط غیرافزونه null برمی‌گرداند تا لایه سوم (Monogram) فعال شود.
 */
export function getChromiumFaviconUrl(pageUrl: string, size = 64): string | null {
  try {
    const isFirefox =
      typeof navigator !== 'undefined' &&
      navigator.userAgent.toLowerCase().includes('firefox');

    if (isFirefox) {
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
 * Fallback اختیاری برای فایرفاکس: خواندن مستقیم favicon دامنه با تایم‌اوت مرورگر
 * اگر شکست بخورد، کامپوننت SiteFavicon به صورت خودکار Monogram نمایش می‌دهد.
 */
export function getDomainFaviconFallback(pageUrl: string): string | null {
  try {
    const parsed = new URL(pageUrl);
    return `${parsed.origin}/favicon.ico`;
  } catch {
    return null;
  }
}
