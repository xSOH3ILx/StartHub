import type { DashboardModule, ModuleContext, ModuleSlot } from '../contracts/module';

class ModuleRegistry {
  private modules = new Map<string, DashboardModule<any>>();
  private validatedConfigs = new Map<string, unknown>();
  private initialized = new Set<string>();

  register<TConfig>(mod: DashboardModule<TConfig>): void {
    if (this.modules.has(mod.id)) {
      console.warn(`[ModuleRegistry] Module "${mod.id}" is already registered. Skipping.`);
      return;
    }

    const parsedConfig = mod.configSchema.safeParse(mod.defaultConfig);
    if (!parsedConfig.success) {
      throw new Error(
        `[ModuleRegistry] Invalid defaultConfig for module "${mod.id}": ${parsedConfig.error.message}`
      );
    }

    this.modules.set(mod.id, mod);
    this.validatedConfigs.set(mod.id, parsedConfig.data);
  }

  getById(id: string): DashboardModule<any> | undefined {
    return this.modules.get(id);
  }

  getConfig<TConfig = Record<string, unknown>>(id: string): TConfig | undefined {
    return this.validatedConfigs.get(id) as TConfig | undefined;
  }

  getBySlot(slot: ModuleSlot): DashboardModule<any>[] {
    return Array.from(this.modules.values())
      .filter((mod) => mod.slot === slot && mod.defaultEnabled)
      .sort((a, b) => a.defaultOrder - b.defaultOrder);
  }

  getAll(): DashboardModule<any>[] {
    return Array.from(this.modules.values());
  }

  async initAll(context: ModuleContext): Promise<void> {
    const tasks = Array.from(this.modules.values()).map(async (mod) => {
      if (this.initialized.has(mod.id)) return;
      if (mod.onInit) {
        try {
          await mod.onInit(context);
        } catch (error) {
          console.error(`[ModuleRegistry] Failed to init "${mod.id}":`, error);
          context.eventBus.emit('module:error', {
            moduleId: mod.id,
            message:
              error instanceof Error
                ? error.message
                : 'خطای ناشناخته در بارگذاری ماژول',
          });
        }
      }
      this.initialized.add(mod.id);
    });
    await Promise.allSettled(tasks);
  }

  async destroyAll(): Promise<void> {
    const tasks = Array.from(this.modules.values()).map(async (mod) => {
      if (!this.initialized.has(mod.id)) return;
      try {
        await mod.onDestroy?.();
      } catch (error) {
        console.error(`[ModuleRegistry] Failed to destroy "${mod.id}":`, error);
      } finally {
        this.initialized.delete(mod.id);
      }
    });
    await Promise.allSettled(tasks);
  }
}

export const moduleRegistry = new ModuleRegistry();
