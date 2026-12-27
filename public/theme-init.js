(() => {
  let resolved;
  try {
    const pref = localStorage.getItem('starthub:theme-pref') || 'glass';
    resolved = pref;
    if (pref === 'system') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
    if (resolved !== 'light' && resolved !== 'dark' && resolved !== 'amoled' && resolved !== 'glass') {
      resolved = 'glass';
    }
  } catch {
    resolved = 'glass';
  }
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.style.colorScheme =
    resolved === 'light' ? 'light' : 'dark';
})();
