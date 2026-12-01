import type { ComponentType } from 'react';
import type { z } from 'zod';
import type { EventBus } from './events';

/**
 * جایگاه‌های استاندارد صفحه شروع.
 * فاز ۱ از اسلات main استفاده می‌کند؛ فاز ۲ از header، sidebar و dock.
 */
export type ModuleSlot = 'header' | 'main' | 'sidebar' | 'dock';

export interface ModuleContext {
  eventBus: EventBus;
}

export interface ModuleComponentProps<TConfig = Record<string, unknown>> {
  context: ModuleContext;
  config: TConfig;
}

export interface DashboardModule<TConfig = Record<string, unknown>> {
  /** شناسه یکتای ماژول، مثلاً core.bookmarks یا widget.clock */
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly slot: ModuleSlot;
  readonly defaultEnabled: boolean;
  readonly defaultOrder: number;

  /** اسکیم تنظیمات اختصاصی ماژول برای اعتبارسنجی */
  readonly configSchema: z.ZodType<TConfig, z.ZodTypeDef, unknown>;
  readonly defaultConfig: TConfig;

  /** کامپوننت اصلی رندر ماژول */
  readonly Component: ComponentType<ModuleComponentProps<TConfig>>;

  /** قلاب‌های چرخه حیات (اختیاری) */
  onInit?(context: ModuleContext): Promise<void> | void;
  onDestroy?(): Promise<void> | void;
}
