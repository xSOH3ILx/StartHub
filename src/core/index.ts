export type {
  AppEventKey,
  AppEventMap,
  EventBus,
  EventHandler,
  UpdateCheckStatusPayload,
} from './contracts/events';
export type { StorageAdapter } from './contracts/storage';
export type {
  DashboardModule,
  ModuleComponentProps,
  ModuleContext,
  ModuleSlot,
} from './contracts/module';
export { appEventBus, createEventBus } from './event-bus/event-bus';
export { moduleRegistry } from './registry/module-registry';
export { createWxtStorageAdapter } from './storage/wxt-storage.adapter';
export { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
export { SlotRenderer } from './components/SlotRenderer';
