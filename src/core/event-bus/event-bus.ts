import type { AppEventKey, AppEventMap, EventBus, EventHandler } from '../contracts/events';

export function createEventBus(): EventBus {
  const listeners = new Map<AppEventKey, Set<EventHandler<any>>>();

  return {
    emit<K extends AppEventKey>(event: K, payload: AppEventMap[K]): void {
      const handlers = listeners.get(event);
      if (!handlers) return;
      for (const handler of handlers) {
        try {
          handler(payload);
        } catch (error) {
          console.error(`[EventBus] Error in handler for "${String(event)}":`, error);
        }
      }
    },

    on<K extends AppEventKey>(event: K, handler: EventHandler<K>): () => void {
      let handlers = listeners.get(event);
      if (!handlers) {
        handlers = new Set();
        listeners.set(event, handlers);
      }
      handlers.add(handler);

      return () => {
        handlers?.delete(handler);
        if (handlers && handlers.size === 0) {
          listeners.delete(event);
        }
      };
    },
  };
}

export const appEventBus: EventBus = createEventBus();
