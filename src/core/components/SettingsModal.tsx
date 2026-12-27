import React, { useMemo } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Monitor,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Waves,
} from 'lucide-react';
import { Button } from '../../shared/ui/Button';
import { Input } from '../../shared/ui/Input';
import { Modal } from '../../shared/ui/Modal';
import { toast } from '../../shared/ui/Toast';
import { cn } from '../../shared/utils/cn';
import { useModulePreferencesStore } from '../preferences/store';
import { moduleRegistry } from '../registry/module-registry';
import {
  resolveOpenInNewTab,
  type LinkOpenBehavior,
  type ThemeMode,
} from '../settings/schema';
import { useAppSettingsStore } from '../settings/store';
import { getSystemPreferredTheme } from '../settings/theme';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const SLOT_LABELS: Record<string, string> = {
  header: 'هدر',
  main: 'بدنه اصلی',
  sidebar: 'ستون کنار',
  dock: 'داک پایین',
};

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  hint: string;
  Icon: typeof Sun;
}> = [
  {
    id: 'glass',
    label: 'شیشه‌ای',
    hint: 'موج‌های رنگی',
    Icon: Waves,
  },
  {
    id: 'system',
    label: 'خودکار',
    hint: 'هماهنگ با سیستم‌عامل',
    Icon: Monitor,
  },
  {
    id: 'light',
    label: 'روشن',
    hint: 'خوانایی بالا در روز',
    Icon: Sun,
  },
  {
    id: 'dark',
    label: 'تاریک',
    hint: 'تیره استاندارد',
    Icon: Moon,
  },
  {
    id: 'amoled',
    label: 'آمولد',
    hint: 'مشکی خالص OLED',
    Icon: Sparkles,
  },
];

const LINK_BEHAVIOR_OPTIONS: Array<{
  id: LinkOpenBehavior;
  label: string;
  description: string;
}> = [
  {
    id: 'site-default',
    label: 'بر اساس تنظیم هر سایت',
    description: 'هر سایت مطابق گزینه‌ای که هنگام ساخت یا ویرایش انتخاب شده باز می‌شود.',
  },
  {
    id: 'always-new-tab',
    label: 'همیشه در تب جدید',
    description: 'تمام لینک‌ها و نتایج جستجو در تب جدید باز می‌شوند و صفحه شروع باز می‌ماند.',
  },
  {
    id: 'always-same-tab',
    label: 'همیشه در همین تب',
    description: 'تمام لینک‌ها مستقیماً جایگزین همین تب می‌شوند.',
  },
];

function ThemePreviewSwatch({ mode }: { mode: ThemeMode }) {
  if (mode === 'glass') {
    return <div className="h-10 w-full rounded-lg border border-border bg-[#0b1c42] bg-cover bg-center" style={{ backgroundImage: 'url(/waves.webp)' }} />;
  }
  if (mode === 'system') {
    return (
      <div className="relative h-10 w-full overflow-hidden rounded-lg border border-border flex">
        <div className="w-1/2 bg-[#f2f5f9] p-1.5">
          <div className="h-full rounded bg-white border border-[#d8e0eb] p-1 space-y-1">
            <div className="h-1.5 w-5 rounded-full bg-[#2563eb]" />
            <div className="h-1 w-7 rounded-full bg-[#334155]/40" />
          </div>
        </div>
        <div className="w-1/2 bg-[#0b0e14] p-1.5">
          <div className="h-full rounded bg-[#131722] border border-[#272e3f] p-1 space-y-1">
            <div className="h-1.5 w-5 rounded-full bg-[#3b82f6]" />
            <div className="h-1 w-7 rounded-full bg-[#cbd5e1]/40" />
          </div>
        </div>
      </div>
    );
  }

  const palette =
    mode === 'light'
      ? {
          bg: 'bg-[#f2f5f9]',
          card: 'bg-white border-[#d8e0eb]',
          accent: 'bg-[#2563eb]',
          line: 'bg-[#334155]/35',
        }
      : mode === 'dark'
        ? {
            bg: 'bg-[#0b0e14]',
            card: 'bg-[#131722] border-[#272e3f]',
            accent: 'bg-[#3b82f6]',
            line: 'bg-[#cbd5e1]/35',
          }
        : {
            bg: 'bg-black',
            card: 'bg-[#0b0b0f] border-[#23232b]',
            accent: 'bg-[#3b82f6]',
            line: 'bg-[#d4d4d8]/35',
          };

  return (
    <div
      className={cn(
        'h-10 w-full rounded-lg border border-border p-1.5',
        palette.bg
      )}
    >
      <div
        className={cn(
          'h-full rounded border p-1.5 flex items-center justify-between gap-2',
          palette.card
        )}
      >
        <div className="space-y-1">
          <div className={cn('h-1.5 w-7 rounded-full', palette.accent)} />
          <div className={cn('h-1 w-10 rounded-full', palette.line)} />
        </div>
        <div className={cn('h-3.5 w-3.5 rounded', palette.line)} />
      </div>
    </div>
  );
}

interface SwitchRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const SwitchRow: React.FC<SwitchRowProps> = ({
  label,
  description,
  checked,
  onChange,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-surface-subtle/60 px-3.5 py-2.5 text-right transition hover:border-border-strong hover:bg-surface-subtle cursor-pointer"
  >
    <div className="min-w-0">
      <div className="text-xs font-medium text-ink">{label}</div>
      <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
        {description}
      </p>
    </div>

    <span
      aria-hidden="true"
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors',
        checked
          ? 'border-accent bg-accent'
          : 'border-border-strong bg-surface'
      )}
    >
      <span
        className={cn(
          'inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform',
          checked ? '-translate-x-[18px]' : '-translate-x-0.5'
        )}
      />
    </span>
  </button>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
}) => {
  const { settings, isLoaded, updateSettings, resetSettings } =
    useAppSettingsStore();
  const preferences = useModulePreferencesStore((state) => state.preferences);
  const modulesLoaded = useModulePreferencesStore((state) => state.isLoaded);
  const modules = useMemo(() => {
    return moduleRegistry.getAll().slice().sort((a, b) => {
      const orderA =
        preferences.modules[a.id]?.order ?? a.defaultOrder;
      const orderB =
        preferences.modules[b.id]?.order ?? b.defaultOrder;
      return orderA - orderB;
    });
  }, [preferences]);

  const systemNowLabel =
    getSystemPreferredTheme() === 'dark' ? 'تاریک' : 'روشن';

  const sampleWillOpenNewTab = resolveOpenInNewTab(
    false,
    settings.linkOpenBehavior
  );

  const moveModule = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= modules.length) return;

    const orderedIds = modules.map((mod) => mod.id);
    const [moved] = orderedIds.splice(index, 1);
    if (!moved) return;
    orderedIds.splice(target, 0, moved);
    useModulePreferencesStore.getState().reorderModules(orderedIds);
  };

  if (!isLoaded || !modulesLoaded) {
    return (
      <Modal
        open={open}
        onClose={onClose}
        title="تنظیمات عمومی"
        maxWidthClass="max-w-xl"
      >
        <p className="py-6 text-center text-xs text-ink-muted">
          در حال بارگذاری تنظیمات...
        </p>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="تنظیمات عمومی"
      description="ظاهر، رفتار باز شدن لینک‌ها و نحوه نمایش داشبورد را شخصی‌سازی کنید."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-6">
        {/* Theme Selector */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-ink">تم و ظاهر برنامه</h3>
            {settings.theme === 'system' && (
              <span className="text-[11px] text-ink-muted">
                تم فعلی سیستم: {systemNowLabel}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {THEME_OPTIONS.map(({ id, label, hint, Icon }) => {
              const selected = settings.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateSettings({ theme: id })}
                  aria-pressed={selected}
                  className={cn(
                    'flex min-w-0 flex-col gap-2 rounded-xl border p-2 text-right transition cursor-pointer',
                    selected
                      ? 'border-accent-border bg-accent-soft ring-1 ring-accent-border'
                      : 'border-border bg-surface-subtle/50 hover:border-border-strong hover:bg-surface-subtle'
                  )}
                >
                  <ThemePreviewSwatch mode={id} />
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Icon
                        className={cn(
                          'h-3.5 w-3.5 shrink-0',
                          selected ? 'text-accent-ink-muted' : 'text-ink-muted'
                        )}
                      />
                      <span
                        className={cn(
                          'truncate text-xs font-medium',
                          selected ? 'text-accent-ink' : 'text-ink'
                        )}
                      >
                        {label}
                      </span>
                    </div>
                    {selected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-accent-ink-muted" />
                    )}
                  </div>
                  <span className="text-[10px] leading-snug text-ink-muted">
                    {hint}
                  </span>
                </button>
              );
            })}
          </div>
          {settings.theme === 'glass' && (
            <div className="space-y-3 rounded-xl border border-border p-3 text-xs">
              <fieldset className="flex gap-2">
                <legend className="mb-2 font-semibold">پس‌زمینه</legend>
                {([['waves', 'موج‌ها'], ['dusk', 'شفق'], ['plain', 'ساده']] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={settings.wallpaper === id}
                    className="min-h-10 flex-1 cursor-pointer rounded-lg border border-border hover:bg-surface-hover aria-pressed:border-accent-ink-muted aria-pressed:bg-accent-soft"
                    onClick={() => updateSettings({ wallpaper: id })}
                  >
                    {label}
                  </button>
                ))}
              </fieldset>
              <label className="flex flex-wrap items-center gap-3">
                شفافیت کارت‌ها
                <input
                  dir="ltr"
                  type="range"
                  className="min-w-20 flex-1 accent-accent-ink-muted"
                  min={5}
                  max={35}
                  step={1}
                  value={100 - settings.glassOpacity}
                  onChange={(event) => updateSettings({ glassOpacity: 100 - event.currentTarget.valueAsNumber })}
                />
                <span className="tabular-nums">{(100 - settings.glassOpacity).toLocaleString('fa-IR')}٪</span>
              </label>
              {settings.wallpaper !== 'plain' && (
                <fieldset>
                  <legend className="mb-2 font-semibold">حرکت نور روی پس‌زمینه</legend>
                  <div className="flex gap-2">
                    {([['off', 'خاموش'], ['once', 'یک‌بار'], ['loop', 'پیوسته']] as const).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={settings.wallpaperMotion === id}
                        className="min-h-10 flex-1 cursor-pointer rounded-lg border border-border hover:bg-surface-hover aria-pressed:border-accent-ink-muted aria-pressed:bg-accent-soft"
                        onClick={() => updateSettings({ wallpaperMotion: id })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs leading-5 text-ink-muted">
                    {window.matchMedia('(prefers-reduced-motion: reduce)').matches
                      ? 'کاهش حرکت در سیستم فعال است و پس‌زمینه ثابت می‌ماند.'
                      : settings.wallpaperMotion === 'loop'
                        ? 'حرکت پیوسته مصرف پردازنده را افزایش می‌دهد. در تب پنهان، حرکت متوقف می‌شود.'
                        : 'در حالت یک‌بار، نور پس از باز شدن تب یک بار از روی تصویر می‌گذرد.'}
                  </p>
                </fieldset>
              )}
            </div>
          )}
        </section>

        {/* Link Opening Behavior */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <ExternalLink className="h-3.5 w-3.5 text-ink-muted" />
              نحوه باز شدن سایت‌ها و نتایج جستجو
            </h3>
            <span className="text-[11px] text-ink-muted">
              پیش‌فرض فعلی: {sampleWillOpenNewTab ? 'تب جدید' : 'همین تب / تنظیم سایت'}
            </span>
          </div>

          <div className="space-y-2">
            {LINK_BEHAVIOR_OPTIONS.map((opt) => {
              const selected = settings.linkOpenBehavior === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateSettings({ linkOpenBehavior: opt.id })}
                  aria-pressed={selected}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-right transition cursor-pointer',
                    selected
                      ? 'border-accent-border bg-accent-soft'
                      : 'border-border bg-surface-subtle/50 hover:border-border-strong hover:bg-surface-subtle'
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                      selected
                        ? 'border-accent bg-accent text-white'
                        : 'border-border-strong bg-surface'
                    )}
                  >
                    {selected && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className={cn(
                        'text-xs font-medium',
                        selected ? 'text-accent-ink' : 'text-ink'
                      )}
                    >
                      {opt.label}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
                      {opt.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Display & Search Toggles */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-ink">نمایش و جستجو</h3>

          <SwitchRow
            label="نمایش دامنه زیر عنوان سایت"
            description="آدرس دامنه (مثلاً github.com) زیر نام هر سایت نمایش داده شود."
            checked={settings.showDomainSubtitle}
            onChange={(val) => updateSettings({ showDomainSubtitle: val })}
          />

          <SwitchRow
            label="حالت فشرده (Dense Mode)"
            description="کاهش فاصله‌های داخلی کارت‌ها و کاشی‌ها برای نمایش تعداد بیشتری لینک."
            checked={settings.denseMode}
            onChange={(val) => updateSettings({ denseMode: val })}
          />

          <SwitchRow
            label="فوکوس خودکار نوار جستجو"
            description="با باز شدن هر تب جدید، نشانگر تایپ آماده جستجو در StartHub باشد."
            checked={settings.autoFocusSearch}
            onChange={(val) => updateSettings({ autoFocusSearch: val })}
          />

          <SwitchRow
            label="پاک شدن جستجو پس از باز کردن در تب جدید"
            description="وقتی نتیجه‌ای در تب جدید باز می‌شود، متن جستجو به طور خودکار پاک شود."
            checked={settings.clearSearchOnOpen}
            onChange={(val) => updateSettings({ clearSearchOnOpen: val })}
          />
        </section>

        {/* Modules */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-ink">ماژول‌ها</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                if (await useModulePreferencesStore.getState().reset()) {
                  toast.info('چیدمان و تنظیمات ماژول‌ها بازنشانی شد.');
                }
              }}
            >
              بازنشانی چیدمان
            </Button>
          </div>
          <p className="text-[11px] leading-relaxed text-ink-muted">
            فعال بودن و ترتیب نمایش ماژول‌ها در صفحه شروع را مدیریت کنید.
          </p>

          <div className="space-y-2">
            {modules.map((mod, index) => {
              const preference = preferences.modules[mod.id];
              const enabled = preference?.enabled ?? mod.defaultEnabled;
              const parsed = mod.configSchema.safeParse({
                ...mod.defaultConfig,
                ...(preference?.config ?? {}),
              });
              const configValues = (
                parsed.success ? parsed.data : mod.defaultConfig
              ) as Record<string, unknown>;

              return (
                <div
                  key={mod.id}
                  className="rounded-xl border border-border bg-surface-subtle/60 p-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-xs font-medium text-ink">
                          {mod.name}
                        </span>
                        <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-[10px] font-mono text-ink-muted">
                          v{mod.version}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-ink-muted">
                        جایگاه: {SLOT_LABELS[mod.slot] ?? mod.slot}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-label={`انتقال ${mod.name} به بالا`}
                        disabled={index === 0}
                        onClick={() => moveModule(index, -1)}
                        className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface hover:text-ink disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`انتقال ${mod.name} به پایین`}
                        disabled={index === modules.length - 1}
                        onClick={() => moveModule(index, 1)}
                        className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface hover:text-ink disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={`فعال بودن ${mod.name}`}
                        onClick={() =>
                          useModulePreferencesStore
                            .getState()
                            .setEnabled(mod.id, !enabled)
                        }
                        className={cn(
                          'relative mr-1 inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer',
                          enabled
                            ? 'border-accent bg-accent'
                            : 'border-border-strong bg-surface'
                        )}
                      >
                        <span
                          className={cn(
                            'inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform',
                            enabled ? '-translate-x-[18px]' : '-translate-x-0.5'
                          )}
                        />
                      </button>
                    </div>
                  </div>

                  {enabled && mod.configFields?.length ? (
                    <div className="mt-3 space-y-2 border-t border-border pt-2.5">
                      {mod.configFields.map((field) => {
                        if (field.kind === 'boolean') {
                          return (
                            <SwitchRow
                              key={field.key}
                              label={field.label}
                              description={field.description ?? ''}
                              checked={Boolean(configValues[field.key])}
                              onChange={(value) =>
                                useModulePreferencesStore
                                  .getState()
                                  .updateConfig(mod, {
                                    [field.key]: value,
                                  })
                              }
                            />
                          );
                        }

                        const numeric = Number(configValues[field.key]);

                        return (
                          <Input
                            key={field.key}
                            type="number"
                            label={field.label}
                            hint={field.description}
                            min={field.min}
                            max={field.max}
                            value={Number.isFinite(numeric) ? numeric : ''}
                            onChange={(event) => {
                              const next = Number(event.target.value);
                              if (Number.isFinite(next)) {
                                useModulePreferencesStore
                                  .getState()
                                  .updateConfig(mod, {
                                    [field.key]: next,
                                  });
                              }
                            }}
                          />
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border pt-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              if (await resetSettings()) {
                toast.info('تنظیمات عمومی به حالت پیش‌فرض بازنشانی شد.');
              }
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            بازنشانی تنظیمات
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            بستن
          </Button>
        </div>
      </div>
    </Modal>
  );
};
