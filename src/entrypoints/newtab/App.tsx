import React, { useEffect, useMemo, useState } from 'react';
import {
  appEventBus,
  SettingsModal,
  SlotRenderer,
  type ModuleContext,
} from '../../core';
import { ToastContainer } from '../../shared/ui/Toast';

export const App: React.FC = () => {
  const [settingsOpen, setSettingsOpen] = useState(false);

  const context = useMemo<ModuleContext>(
    () => ({ eventBus: appEventBus }),
    []
  );

  useEffect(() => {
    return appEventBus.on('settings:open-requested', () => {
      setSettingsOpen(true);
    });
  }, []);

  return (
    <div className="relative min-h-screen bg-canvas text-ink">
      {/* نور محیطی ملایم منطبق با تم فعال (روشن، تاریک یا آمولد) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-72"
        style={{
          background:
            'radial-gradient(ellipse at top, var(--ambient-glow), transparent 70%)',
        }}
      />

      <main className="relative mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        {/* اسلات هدر (اعلان آپدیت و ویجت‌های بالای صفحه) */}
        <SlotRenderer slot="header" context={context} className="space-y-4" />

        {/* بدنه اصلی + سایدبار اختیاری فاز ۲ */}
        <div className="flex flex-col gap-6 lg:flex-row">
          <div className="min-w-0 flex-1">
            <SlotRenderer slot="main" context={context} className="space-y-6" />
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

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <ToastContainer />
    </div>
  );
};
