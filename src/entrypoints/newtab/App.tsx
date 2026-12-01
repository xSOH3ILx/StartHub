import React, { useMemo } from 'react';
import { appEventBus, SlotRenderer, type ModuleContext } from '../../core';
import { ToastContainer } from '../../shared/ui/Toast';

export const App: React.FC = () => {
  const context = useMemo<ModuleContext>(
    () => ({ eventBus: appEventBus }),
    []
  );

  return (
    <div className="relative min-h-screen bg-black text-zinc-100">
      {/* نور محیطی بسیار ملایم برای عمق بصری بدون شکستن کنتراست AMOLED */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,_rgba(59,130,246,0.09),_transparent_70%)]"
      />

      <main className="relative mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        {/* اسلات هدر (آماده برای ویجت ساعت/تقویم/آب‌وهوا در فاز ۲) */}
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

      <ToastContainer />
    </div>
  );
};
