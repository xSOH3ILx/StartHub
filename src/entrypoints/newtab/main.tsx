import React from 'react';
import ReactDOM from 'react-dom/client';
import { appEventBus, moduleRegistry } from '../../core';
import { bookmarksModule } from '../../modules/bookmarks';
import { updaterModule } from '../../modules/updater';
import { App } from './App';
import './style.css';

// ۱. ثبت ماژول‌های فاز ۱ (در فاز ۲ ویجت‌های جدید فقط همینجا ثبت می‌شوند)
moduleRegistry.register(updaterModule);
moduleRegistry.register(bookmarksModule);

// ۲. راه‌اندازی چرخه حیات ماژول‌ها بدون مسدود کردن رندر اولیه
void moduleRegistry.initAll({ eventBus: appEventBus });

// پاکسازی منابع و اشتراک‌ها هنگام بسته شدن تب
window.addEventListener('pagehide', () => {
  void moduleRegistry.destroyAll();
});

// ۳. رندر آنی صفحه شروع
const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
