import { defineConfig, type WxtViteConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  srcDir: 'src',
  publicDir: 'public',
  modulesDir: 'wxt-modules',
  modules: ['@wxt-dev/module-react'],
  vite: () =>
    ({
      plugins: [tailwindcss()],
    }) as WxtViteConfig,
  manifest: ({ browser }) => {
    const basePermissions = ['storage', 'unlimitedStorage', 'alarms'];

    return {
      name: 'StartHub',
      description: 'صفحه شروع ماژولار، سریع و شخصی‌سازی‌شده مرورگر',
      icons: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
        128: 'icon/128.png',
      },
      permissions:
        browser === 'firefox'
          ? basePermissions
          : [...basePermissions, 'favicon'],
      // فقط هنگام «ایمپورت از مرورگر» و با اجازه کاربر درخواست می‌شود
      optional_permissions: ['bookmarks'],
      host_permissions: ['https://api.github.com/*'],
      ...(browser === 'firefox'
        ? {
            browser_specific_settings: {
              gecko: {
                id: 'starthub@xSOH3ILx.github.io',
              },
            },
          }
        : {}),
    };
  },
});
