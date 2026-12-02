import { browser } from 'wxt/browser';
import { modulePreferencesRepository } from '../core/preferences/repository';
import { fetchLatestGitHubRelease } from '../modules/updater/github-release.service';
import { updaterRepository } from '../modules/updater/repository';
import {
  DEFAULT_UPDATER_CONFIG,
  UpdaterModuleConfigSchema,
  type CachedReleaseInfo,
  type UpdaterModuleConfig,
} from '../modules/updater/schema';
import { getCurrentExtensionVersion } from '../modules/updater/version';

const UPDATE_ALARM = 'starthub:update-check';
const WAKE_INTERVAL_MINUTES = 60;

async function readUpdaterConfig(): Promise<UpdaterModuleConfig | null> {
  const preferences = await modulePreferencesRepository.get();
  const preference = preferences.modules['core.updater'];

  if (preference?.enabled === false) return null;

  const parsed = UpdaterModuleConfigSchema.safeParse({
    ...DEFAULT_UPDATER_CONFIG,
    ...(preference?.config ?? {}),
  });

  return parsed.success ? parsed.data : DEFAULT_UPDATER_CONFIG;
}

async function runUpdateCheck(): Promise<void> {
  const config = await readUpdaterConfig();
  if (!config?.autoCheckEnabled) return;

  const stored = await updaterRepository.get();
  const lastChecked = stored.lastCheckedAt
    ? Date.parse(stored.lastCheckedAt)
    : Number.NaN;
  const intervalMs = config.checkIntervalHours * 60 * 60 * 1000;

  if (
    Number.isFinite(lastChecked) &&
    Date.now() - lastChecked < intervalMs
  ) {
    return;
  }

  try {
    const result = await fetchLatestGitHubRelease(
      config.repoOwner,
      config.repoName
    );
    const now = new Date().toISOString();

    if (result.kind === 'no-release') {
      await updaterRepository.set({
        schemaVersion: stored.schemaVersion,
        lastCheckedAt: now,
      });
      return;
    }

    const release: CachedReleaseInfo = result.release;
    await updaterRepository.set({
      schemaVersion: stored.schemaVersion,
      lastCheckedAt: now,
      latestRelease: release,
      dismissedVersion:
        stored.dismissedVersion === release.version
          ? stored.dismissedVersion
          : undefined,
    });
  } catch (error) {
    // بررسی بعدی طبق بازه تنظیم‌شده انجام می‌شود؛ خطای شبکه را در لاگ نگه می‌داریم
    console.warn('[StartHub] Background update check failed:', error);
  }
}

async function ensureUpdateAlarm(): Promise<void> {
  const existing = await browser.alarms.get(UPDATE_ALARM);
  if (existing) return;

  browser.alarms.create(UPDATE_ALARM, {
    delayInMinutes: 1,
    periodInMinutes: WAKE_INTERVAL_MINUTES,
  });
}

export default defineBackground(() => {
  void ensureUpdateAlarm();

  browser.runtime.onInstalled.addListener(() => {
    void ensureUpdateAlarm();
  });

  browser.runtime.onStartup.addListener(() => {
    void ensureUpdateAlarm();
  });

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name !== UPDATE_ALARM) return;

    // اگر نسخه فعلی نسبت به آخرین انتشار جدیدتر باشد یا بررسی لازم نباشد،
    // runUpdateCheck خودش بازه و تنظیمات را کنترل می‌کند.
    void runUpdateCheck().then(() => {
      console.info(
        `[StartHub] Periodic update check finished for v${getCurrentExtensionVersion()}.`
      );
    });
  });
});
