import React from 'react';
import type { ModuleContext, ModuleSlot } from '../contracts/module';
import { useModulePreferencesStore } from '../preferences/store';
import { moduleRegistry } from '../registry/module-registry';
import { ModuleErrorBoundary } from './ModuleErrorBoundary';

interface SlotRendererProps {
  slot: ModuleSlot;
  context: ModuleContext;
  className?: string;
}

export const SlotRenderer: React.FC<SlotRendererProps> = ({
  slot,
  context,
  className,
}) => {
  const { isEnabled, getOrder, getConfig } = useModulePreferencesStore();
  const modules = moduleRegistry
    .getBySlot(slot)
    .filter((mod) => isEnabled(mod))
    .sort((a, b) => getOrder(a) - getOrder(b));

  if (modules.length === 0) {
    return null;
  }

  return (
    <div data-slot={slot} className={className}>
      {modules.map((mod) => {
        const Component = mod.Component;
        const resolvedConfig = getConfig(mod) ?? mod.defaultConfig;
        return (
          <ModuleErrorBoundary
            key={mod.id}
            moduleId={mod.id}
            moduleName={mod.name}
            eventBus={context.eventBus}
          >
            <Component context={context} config={resolvedConfig} />
          </ModuleErrorBoundary>
        );
      })}
    </div>
  );
};
