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

// Chrome returns a successful globe image on cache misses. Compare only internal
// images against one local miss, without querying any bookmarked host.
let placeholder: Promise<string | null> | undefined;

function thumbnail(image: HTMLImageElement): string | null {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 12;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(image, 0, 0, 12, 12);
  return canvas.toDataURL();
}

async function readPlaceholder() {
  const src = getChromiumFaviconUrl('https://starthub.invalid/');
  if (!src) return null;
  const image = new Image();
  image.src = src;
  await image.decode();
  return thumbnail(image);
}

export async function isPlaceholder(image: HTMLImageElement): Promise<boolean> {
  try {
    placeholder ??= readPlaceholder();
    const reference = await placeholder;
    return !!reference && image.isConnected && reference === thumbnail(image);
  } catch {
    // A browser that prevents reading pixels can still display the cached icon.
    return false;
  }
}

// Local paths adapted from Simple Icons 13.21.0 (CC0). Match hosts exactly.
const bundledBrands = new Map([
  ['github.com', 'github'],
  ['notion.so', 'notion'],
  ['dash.cloudflare.com', 'cloudflare'],
  ['npmjs.com', 'npm'],
  ['gemini.google.com', 'googlegemini'],
  ['chatgpt.com', 'openai'],
  ['perplexity.ai', 'perplexity'],
  ['developer.mozilla.org', 'mdnwebdocs'],
  ['tradingview.com', 'tradingview'],
  ['youtube.com', 'youtube'],
  ['mail.google.com', 'gmail'],
]);

export function getBundledBrand(url: string) {
  try {
    const brand = bundledBrands.get(new URL(url).hostname.replace(/^www\./, ''));
    return brand ? `/brands/${brand}.svg` : null;
  } catch {
    return null;
  }
}
