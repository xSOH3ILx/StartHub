(function () {
  try {
    var pref = localStorage.getItem('starthub:theme-pref') || 'amoled';
    var resolved = pref;
    if (pref === 'system') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
    if (resolved !== 'light' && resolved !== 'dark' && resolved !== 'amoled') {
      resolved = 'amoled';
    }
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.style.colorScheme =
      resolved === 'light' ? 'light' : 'dark';
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'amoled');
    document.documentElement.style.colorScheme = 'dark';
  }
})();
