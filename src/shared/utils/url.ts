const LOCAL_HOST_PATTERN =
  /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?(\/|$)/i;

/**
 * تشخیص می‌دهد آیا رشته یک پروتکل صریح (غیر از host:port) دارد یا خیر
 */
function hasExplicitScheme(value: string): boolean {
  // مواردی مثل localhost:3000 یا 127.0.0.1:8080 یا example.com:8443 پروتکل نیستند
  if (/^[a-zA-Z0-9.-]+:\d+(\/|$)/.test(value)) {
    return false;
  }
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(value);
}

/**
 * اگر کاربر آدرس را بدون پروتکل وارد کرد:
 * - برای localhost و IPهای داخلی http:// اضافه می‌کند
 * - برای دامنه‌های عمومی https:// اضافه می‌کند
 * - اگر پروتکل غیرمجاز مثل javascript: یا file: وارد شده باشد، آن را دست‌کاری نمی‌کند تا در اعتبارسنجی رد شود
 */
export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (hasExplicitScheme(trimmed)) {
    return trimmed;
  }

  if (LOCAL_HOST_PATTERN.test(trimmed)) {
    return `http://${trimmed}`;
  }

  return `https://${trimmed}`;
}

export function isValidHttpUrl(raw: string): boolean {
  const normalized = normalizeUrl(raw);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    // جلوگیری از ورودی‌های بی‌معنا مثل "http://abc" به جز localhost و IPv4/IPv6
    const host = parsed.hostname;
    if (
      host !== 'localhost' &&
      !host.includes('.') &&
      !host.includes(':')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function extractDomain(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./i, '');
    return parsed.port ? `${host}:${parsed.port}` : host;
  } catch {
    return url;
  }
}

const PERSIAN_OR_ARABIC_CHAR = /[\u0600-\u06FF]/;

/**
 * استخراج امن حروف اول با پشتیبانی از Unicode/Emoji و جلوگیری از چسبیدن غیرطبیعی حروف فارسی
 */
export function getInitials(title: string): string {
  const clean = title.trim();
  if (!clean) return '?';

  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const first = Array.from(words[0])[0] ?? '';
    const second = Array.from(words[1])[0] ?? '';
    const isRtl =
      PERSIAN_OR_ARABIC_CHAR.test(first) || PERSIAN_OR_ARABIC_CHAR.test(second);
    return isRtl ? `${first} ${second}` : `${first}${second}`.toUpperCase();
  }

  const chars = Array.from(clean);
  if (PERSIAN_OR_ARABIC_CHAR.test(chars[0] ?? '')) {
    return chars[0] ?? '?';
  }
  return chars.slice(0, 2).join('').toUpperCase();
}

const MONOGRAM_PALETTE = [
  '#2563eb',
  '#0284c7',
  '#0d9488',
  '#059669',
  '#4f46e5',
  '#7c3aed',
  '#c026d3',
  '#e11d48',
  '#d97706',
  '#475569',
];

export function generateMonogramColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return MONOGRAM_PALETTE[Math.abs(hash) % MONOGRAM_PALETTE.length];
}
