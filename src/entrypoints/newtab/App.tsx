import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Bookmark, Settings } from 'lucide-react';
import {
  appEventBus,
  SlotRenderer,
  useModulePreferencesStore,
  useAppSettingsStore,
  type ModuleContext,
} from '../../core';
import { bookmarksModule } from '../../modules/bookmarks';
import { Button } from '../../shared/ui/Button';
import { LoadingModal } from '../../shared/ui/Modal';
import { ToastContainer } from '../../shared/ui/Toast';

const SettingsModal = lazy(() =>
  import('../../core/components/SettingsModal').then((module) => ({
    default: module.SettingsModal,
  }))
);

const formatToday = () => new Intl.DateTimeFormat('fa-IR', { dateStyle: 'full' }).format(new Date());

function Today() {
  const [date, setDate] = useState(formatToday);

  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      setDate(formatToday());
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(refresh, midnight.getTime() - Date.now());
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return <time className="text-center font-sans text-base font-semibold text-ink sm:text-lg">{date}</time>;
}

function GlassBackdrop() {
  const [painted, setPainted] = useState(false);
  const wallpaper = useAppSettingsStore((state) => state.settings.wallpaper);
  const motion = useAppSettingsStore((state) => state.settings.wallpaperMotion);
  const opacity = useAppSettingsStore((state) => state.settings.glassOpacity);

  // Defer image decoding until the dashboard has had a chance to paint.
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setPainted(true));
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--glass-opacity', `${opacity}%`);
    return () => { root.style.removeProperty('--glass-opacity'); };
  }, [opacity]);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => root.toggleAttribute('data-paused', document.hidden);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      root.removeAttribute('data-paused');
    };
  }, []);

  if (!painted || wallpaper === 'plain') return null;

  return (
    <div aria-hidden="true" className="glass-backdrop" data-wallpaper={wallpaper} data-motion={motion}>
      {wallpaper === 'waves' && <img src="/waves.webp" alt="" decoding="async" fetchPriority="low" />}
    </div>
  );
}

export const App: React.FC = () => {
  const glass = useAppSettingsStore((state) => state.resolvedTheme === 'glass' && state.isLoaded);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const bookmarksDisabled = useModulePreferencesStore(
    (state) => state.isLoaded && !state.isEnabled(bookmarksModule)
  );

  const context = useMemo<ModuleContext>(() => ({ eventBus: appEventBus }), []);

  useEffect(() => {
    return appEventBus.on('settings:open-requested', () => {
      setSettingsOpen(true);
    });
  }, []);

  return (
    <div className="relative min-h-screen bg-canvas font-sans text-ink">
      {glass && <GlassBackdrop />}
      <main className="relative flex min-h-dvh w-full flex-col gap-5 px-3 pb-8 sm:px-4 lg:gap-6 lg:px-6">
        <header className="grid min-h-17 grid-cols-[1fr_auto_1fr] items-center gap-1 border-b border-border lg:min-h-20">
          <h1 className="flex min-w-0 items-center gap-2.5 text-xl font-bold tracking-tight">
            <img src="/icon/128.png" width="36" height="36" alt="" />
            <bdi className="max-sm:sr-only">StartHub</bdi>
          </h1>
          <Today />
          <Button
            variant="ghost"
            className="min-h-11 justify-self-end max-sm:w-11 max-sm:justify-center max-sm:px-0"
            onClick={() => setSettingsOpen(true)}
            aria-label="تنظیمات عمومی"
          >
            <Settings aria-hidden="true" className="size-4" />
            <span className="max-sm:sr-only">تنظیمات</span>
          </Button>
        </header>
        {/* اسلات هدر (اعلان آپدیت و ویجت‌های بالای صفحه) */}
        <SlotRenderer slot="header" context={context} className="space-y-4 empty:hidden" />

        {/* بدنه اصلی + سایدبار اختیاری فاز ۲ */}
        <div className="flex flex-col gap-6 lg:flex-row">
          <div className="min-w-0 flex-1">
            <SlotRenderer slot="main" context={context} className="space-y-6" />
            {bookmarksDisabled && (
              <section className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border px-6 py-14 text-center">
                <Bookmark aria-hidden="true" className="size-6 text-accent-ink-muted" />
                <h2 className="text-sm font-semibold">بوکمارک‌ها غیرفعال‌اند</h2>
                <Button
                  variant="primary"
                  onClick={() => {
                    useModulePreferencesStore.getState().setEnabled(bookmarksModule.id, true);
                  }}
                >
                  فعال‌کردن بوکمارک‌ها
                </Button>
              </section>
            )}
          </div>
          <SlotRenderer
            slot="sidebar"
            context={context}
            className="w-full shrink-0 space-y-4 lg:w-80"
          />
        </div>

        {/* اسلات داک پایین (آماده برای ویجت‌های سریع فاز ۲) */}
        <SlotRenderer slot="dock" context={context} className="pt-2" />
      </main>

      {settingsOpen && (
        <Suspense
          fallback={<LoadingModal title="تنظیمات عمومی" onClose={() => setSettingsOpen(false)} />}
        >
          <SettingsModal open onClose={() => setSettingsOpen(false)} />
        </Suspense>
      )}

      <ToastContainer />
    </div>
  );
};
