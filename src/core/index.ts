export type {
  AppEventKey,
  AppEventMap,
  EventBus,
  EventHandler,
} from './contracts/events';
export type { StorageAdapter } from './contracts/storage';
export type {
  DashboardModule,
  ModuleComponentProps,
  ModuleConfigField,
  ModuleContext,
  ModuleSlot,
} from './contracts/module';
export { useModulePreferencesStore } from './preferences/store';
export { appEventBus, createEventBus } from './event-bus/event-bus';
export { moduleRegistry } from './registry/module-registry';
export { createWxtStorageAdapter } from './storage/wxt-storage.adapter';
export { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
export { SettingsModal } from './components/SettingsModal';
export { SlotRenderer } from './components/SlotRenderer';
export {
  resolveOpenInNewTab,
  type AppSettingsData,
  type LinkOpenBehavior,
  type ResolvedTheme,
  type ThemeMode,
} from './settings/schema';
export { useAppSettingsStore, type AppSettingsPatch } from './settings/store';
