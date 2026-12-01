import React from 'react';
import type { ModuleContext, ModuleSlot } from '../contracts/module';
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
  const modules = moduleRegistry.getBySlot(slot);

  if (modules.length === 0) {
    return null;
  }

  return (
    <div data-slot={slot} className={className}>
      {modules.map((mod) => {
        const Component = mod.Component;
        const resolvedConfig =
          moduleRegistry.getConfig(mod.id) ?? mod.defaultConfig;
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
