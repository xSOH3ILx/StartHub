import { describe, expect, it, vi } from 'vitest';

vi.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      getManifest: () => ({ version: '1.3.0' }),
    },
  },
}));

import {
  compareSemver,
  getCurrentExtensionVersion,
  isNewerVersion,
  normalizeVersion,
  pickBestReleaseAsset,
} from './version';

describe('normalizeVersion', () => {
  it('strips a leading v', () => {
    expect(normalizeVersion('v1.3.0')).toBe('1.3.0');
  });
});

describe('getCurrentExtensionVersion', () => {
  it('reads the version from the extension manifest', () => {
    expect(getCurrentExtensionVersion()).toBe('1.3.0');
  });
});

describe('compareSemver', () => {
  it('compares numeric segments', () => {
    expect(compareSemver('1.2.3', '1.2.2')).toBe(1);
    expect(compareSemver('1.2.3', '1.3.0')).toBe(-1);
    expect(compareSemver('2.0.0', '1.99.99')).toBe(1);
  });

  it('treats a stable release as newer than a prerelease', () => {
    expect(compareSemver('1.2.3', '1.2.3-beta')).toBe(1);
    expect(compareSemver('1.2.3-beta', '1.2.3')).toBe(-1);
  });
});

describe('isNewerVersion', () => {
  it('normalizes tags before comparing', () => {
    expect(isNewerVersion('v1.3.0', '1.2.9')).toBe(true);
    expect(isNewerVersion('1.3.0', '1.3.0')).toBe(false);
  });
});

describe('pickBestReleaseAsset', () => {
  const assets = [
    {
      name: 'starthub-1.3.0-chrome.zip',
      browser_download_url: 'https://example.com/chrome.zip',
      size: 10,
    },
    {
      name: 'starthub-1.3.0-firefox.zip',
      browser_download_url: 'https://example.com/firefox.zip',
      size: 10,
    },
    {
      name: 'starthub-1.3.0-sources.zip',
      browser_download_url: 'https://example.com/sources.zip',
      size: 10,
    },
  ];

  it('selects the browser-specific zip and skips sources', () => {
    expect(pickBestReleaseAsset(assets, false)?.name).toContain('chrome');
    expect(pickBestReleaseAsset(assets, true)?.name).toContain('firefox');
  });

  it('returns undefined when no zip asset exists', () => {
    expect(
      pickBestReleaseAsset(
        [
          {
            name: 'notes.txt',
            browser_download_url: 'https://example.com/notes.txt',
            size: 1,
          },
        ],
        false
      )
    ).toBeUndefined();
  });
});
