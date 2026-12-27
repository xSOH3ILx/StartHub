import type { ResolvedTheme, ThemeMode } from './schema';

const THEME_CACHE_KEY = 'starthub:theme-pref';

export function getSystemPreferredTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function resolveTheme(pref: ThemeMode): ResolvedTheme {
  if (pref === 'system') {
    return getSystemPreferredTheme();
  }
  return pref;
}

export function readCachedThemePref(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_CACHE_KEY);
    if (raw === 'system' || raw === 'light' || raw === 'dark' || raw === 'amoled' || raw === 'glass') {
      return raw;
    }
  } catch {
    // ignore storage restriction
  }
  return 'glass';
}

export function applyThemeToDom(pref: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(pref);

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.style.colorScheme =
      resolved === 'light' ? 'light' : 'dark';
  }

  try {
    localStorage.setItem(THEME_CACHE_KEY, pref);
  } catch {
    // ignore
  }

  return resolved;
}

export function subscribeSystemThemeChange(
  onChange: () => void
): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return () => {};
  }
  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}
