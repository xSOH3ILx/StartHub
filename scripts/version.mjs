#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const PACKAGE_JSON_PATH = path.join(ROOT_DIR, 'package.json');
const UPDATER_VERSION_PATH = path.join(
  ROOT_DIR,
  'src/modules/updater/version.ts'
);
const CHANGELOG_PATH = path.join(ROOT_DIR, 'CHANGELOG.md');

const VALID_MODES = new Set([
  'auto',
  'major',
  'minor',
  'patch',
  'prerelease',
]);

const CONVENTIONAL_RE =
  /^(?<type>[a-zA-Z]+)(?:\((?<scope>[^)]+)\))?(?<breaking>!)?:\s*(?<desc>.+)$/;

/**
 * اجرای امن دستورات git بدون شل و با برگرداندن خروجی متنی تمیز
 */
function git(args, options = {}) {
  return execFileSync('git', args, {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    stdio: options.inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'],
  })?.trim?.() ?? '';
}

function tryGit(args) {
  try {
    return git(args);
  } catch {
    return null;
  }
}

/**
 * تجزیه استاندارد نسخه SemVer 2.0.0
 */
function parseSemver(raw) {
  const clean = String(raw).trim().replace(/^v/i, '');
  const match = clean.match(
    /^(\d+)\.(\d+)\.(\d+)(?:-([a-zA-Z0-9-]+)\.(\d+))?$/
  );
  if (!match) {
    throw new Error(`فرمت نسخه معتبر SemVer نیست: "${raw}"`);
  }

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    preId: match[4] ?? null,
    preNum: match[5] !== undefined ? Number(match[5]) : null,
  };
}

function formatSemver(v) {
  const base = `${v.major}.${v.minor}.${v.patch}`;
  if (v.preId !== null && v.preNum !== null) {
    return `${base}-${v.preId}.${v.preNum}`;
  }
  return base;
}

function incrementSemver(currentRaw, bumpType, preId = 'beta') {
  const cur = parseSemver(currentRaw);

  if (bumpType === 'major') {
    return formatSemver({
      major: cur.major + 1,
      minor: 0,
      patch: 0,
      preId: null,
      preNum: null,
    });
  }

  if (bumpType === 'minor') {
    return formatSemver({
      major: cur.major,
      minor: cur.minor + 1,
      patch: 0,
      preId: null,
      preNum: null,
    });
  }

  if (bumpType === 'patch') {
    // اگر نسخه فعلی پیش‌انتشار است، ارتقا به نسخه پایدار همان پایه
    if (cur.preId !== null) {
      return formatSemver({
        major: cur.major,
        minor: cur.minor,
        patch: cur.patch,
        preId: null,
        preNum: null,
      });
    }
    return formatSemver({
      major: cur.major,
      minor: cur.minor,
      patch: cur.patch + 1,
      preId: null,
      preNum: null,
    });
  }

  if (bumpType === 'prerelease') {
    if (cur.preId === preId && cur.preNum !== null) {
      return formatSemver({
        ...cur,
        preNum: cur.preNum + 1,
      });
    }
    return formatSemver({
      major: cur.major,
      minor: cur.minor,
      patch: cur.preId !== null ? cur.patch : cur.patch + 1,
      preId,
      preNum: 0,
    });
  }

  throw new Error(`نوع افزایش نسخه نامعتبر است: "${bumpType}"`);
}

function getLatestSemverTag() {
  const described = tryGit([
    'describe',
    '--tags',
    '--abbrev=0',
    '--match',
    'v[0-9]*.[0-9]*.[0-9]*',
  ]);
  if (described) return described;

  const listed = tryGit([
    'tag',
    '--list',
    'v[0-9]*.[0-9]*.[0-9]*',
    '--sort=-v:refname',
  ]);
  if (!listed) return null;
  return listed.split('\n').find(Boolean) ?? null;
}

function getCommitsSince(tag) {
  const range = tag ? `${tag}..HEAD` : 'HEAD';
  const raw = tryGit([
    'log',
    range,
    '--no-merges',
    '--format=%H%x1f%s%x1f%b%x1e',
  ]);
  if (!raw) return [];

  return raw
    .split('\x1e')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [hash = '', subject = '', body = ''] = entry.split('\x1f');
      return {
        hash: hash.trim(),
        shortHash: hash.trim().slice(0, 7),
        subject: subject.trim(),
        body: body.trim(),
      };
    })
    .filter((c) => !/^chore\(release\):/i.test(c.subject));
}

function classifyCommit(commit) {
  const match = commit.subject.match(CONVENTIONAL_RE);
  const hasBreakingBody = /^BREAKING[ -]CHANGE:/m.test(commit.body);

  if (match?.groups) {
    const type = match.groups.type.toLowerCase();
    const scope = match.groups.scope?.trim() || null;
    const isBreaking = Boolean(match.groups.breaking) || hasBreakingBody;
    const description = match.groups.desc.trim();

    return {
      ...commit,
      type,
      scope,
      isBreaking,
      description,
    };
  }

  return {
    ...commit,
    type: 'other',
    scope: null,
    isBreaking: hasBreakingBody,
    description: commit.subject,
  };
}

function detectAutoBump(classifiedCommits) {
  if (classifiedCommits.length === 0) {
    return {
      bump: null,
      reason: 'هیچ کامیت جدیدی از آخرین تگ نسخه ثبت نشده است.',
    };
  }

  const breakingCount = classifiedCommits.filter((c) => c.isBreaking).length;
  if (breakingCount > 0) {
    return {
      bump: 'major',
      reason: `تغییر ناسازگار (Breaking Change) در ${breakingCount} کامیت شناسایی شد.`,
    };
  }

  const featCount = classifiedCommits.filter((c) => c.type === 'feat').length;
  if (featCount > 0) {
    return {
      bump: 'minor',
      reason: `${featCount} قابلیت جدید (feat) از آخرین نسخه اضافه شده است.`,
    };
  }

  return {
    bump: 'patch',
    reason: `${classifiedCommits.length} کامیت اصلاحی/نگهداری (fix/docs/chore) شناسایی شد.`,
  };
}

function getRepoHttpUrl() {
  const remote = tryGit(['remote', 'get-url', 'origin']);
  if (!remote) return null;

  if (remote.startsWith('git@github.com:')) {
    return (
      'https://github.com/' +
      remote.slice('git@github.com:'.length).replace(/\.git$/i, '')
    );
  }
  if (/^https?:\/\//i.test(remote)) {
    return remote.replace(/\.git$/i, '');
  }
  return null;
}

function buildReleaseNotesSection({
  nextVersion,
  prevTag,
  classifiedCommits,
  repoUrl,
}) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const nextTag = `v${nextVersion}`;
  const heading =
    repoUrl && prevTag
      ? `## [${nextTag}](${repoUrl}/compare/${prevTag}...${nextTag}) (${dateStr})`
      : repoUrl
        ? `## [${nextTag}](${repoUrl}/releases/tag/${nextTag}) (${dateStr})`
        : `## ${nextTag} (${dateStr})`;

  const breaking = classifiedCommits.filter((c) => c.isBreaking);
  const features = classifiedCommits.filter(
    (c) => !c.isBreaking && c.type === 'feat'
  );
  const fixes = classifiedCommits.filter(
    (c) =>
      !c.isBreaking &&
      (c.type === 'fix' || c.type === 'perf' || c.type === 'refactor')
  );
  const maintenance = classifiedCommits.filter(
    (c) =>
      !c.isBreaking &&
      c.type !== 'feat' &&
      c.type !== 'fix' &&
      c.type !== 'perf' &&
      c.type !== 'refactor'
  );

  const formatLine = (c) => {
    const scopePrefix = c.scope ? `**${c.scope}:** ` : '';
    const hashRef = repoUrl
      ? `([${c.shortHash}](${repoUrl}/commit/${c.hash}))`
      : `(${c.shortHash})`;
    return `- ${scopePrefix}${c.description} ${hashRef}`;
  };

  const parts = [heading, ''];

  if (breaking.length > 0) {
    parts.push('### تغییرات ناسازگار (Breaking Changes)', '');
    parts.push(...breaking.map(formatLine), '');
  }
  if (features.length > 0) {
    parts.push('### قابلیت‌های جدید (Features)', '');
    parts.push(...features.map(formatLine), '');
  }
  if (fixes.length > 0) {
    parts.push('### رفع باگ و بهبودها (Fixes & Improvements)', '');
    parts.push(...fixes.map(formatLine), '');
  }
  if (maintenance.length > 0) {
    parts.push('### مستندات و نگهداری (Docs & Maintenance)', '');
    parts.push(...maintenance.map(formatLine), '');
  }
  if (classifiedCommits.length === 0) {
    parts.push('- انتشار نسخه نگهداری و همگام‌سازی', '');
  }

  return parts.join('\n').trimEnd();
}

function updateChangelogFile(sectionContent, nextVersion) {
  const header =
    '# تاریخچه نسخه‌ها (Changelog)\n\nتمامی تغییرات مهم پروژه StartHub مطابق استاندارد [Semantic Versioning](https://semver.org/) و [Conventional Commits](https://www.conventionalcommits.org/) در این فایل ثبت می‌شوند.\n';

  if (!fs.existsSync(CHANGELOG_PATH)) {
    fs.writeFileSync(
      CHANGELOG_PATH,
      `${header}\n${sectionContent}\n`,
      'utf8'
    );
    return;
  }

  const existing = fs.readFileSync(CHANGELOG_PATH, 'utf8');
  if (existing.includes(`## [v${nextVersion}]`) || existing.includes(`## v${nextVersion} `)) {
    return;
  }

  const firstReleaseIdx = existing.search(/^## /m);
  if (firstReleaseIdx === -1) {
    fs.writeFileSync(
      CHANGELOG_PATH,
      `${existing.trimEnd()}\n\n${sectionContent}\n`,
      'utf8'
    );
    return;
  }

  const before = existing.slice(0, firstReleaseIdx).trimEnd();
  const after = existing.slice(firstReleaseIdx).trimStart();
  fs.writeFileSync(
    CHANGELOG_PATH,
    `${before}\n\n${sectionContent}\n\n${after}`,
    'utf8'
  );
}

function extractChangelogSection(tag) {
  if (!fs.existsSync(CHANGELOG_PATH)) return null;
  const normalizedTag = tag.startsWith('v') ? tag : `v${tag}`;
  const content = fs.readFileSync(CHANGELOG_PATH, 'utf8');
  const lines = content.split('\n');

  let startIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (
      lines[i].startsWith(`## [${normalizedTag}]`) ||
      lines[i].startsWith(`## ${normalizedTag} `) ||
      lines[i].trim() === `## ${normalizedTag}`
    ) {
      startIdx = i;
      break;
    }
  }
  if (startIdx === -1) return null;

  let endIdx = lines.length;
  for (let i = startIdx + 1; i < lines.length; i++) {
    if (/^## /.test(lines[i])) {
      endIdx = i;
      break;
    }
  }

  return lines.slice(startIdx, endIdx).join('\n').trim();
}

function updatePackageJsonVersion(nextVersion) {
  const raw = fs.readFileSync(PACKAGE_JSON_PATH, 'utf8');
  const pkg = JSON.parse(raw);
  pkg.version = nextVersion;
  fs.writeFileSync(
    PACKAGE_JSON_PATH,
    `${JSON.stringify(pkg, null, 2)}\n`,
    'utf8'
  );
}

function updateFallbackVersion(nextVersion) {
  if (!fs.existsSync(UPDATER_VERSION_PATH)) return false;
  const content = fs.readFileSync(UPDATER_VERSION_PATH, 'utf8');
  const nextContent = content.replace(
    /const FALLBACK_VERSION = '[^']+';/,
    `const FALLBACK_VERSION = '${nextVersion}';`
  );
  if (nextContent !== content) {
    fs.writeFileSync(UPDATER_VERSION_PATH, nextContent, 'utf8');
    return true;
  }
  return false;
}

function parseArgs(argv) {
  const options = {
    mode: 'auto',
    dryRun: false,
    commit: false,
    tag: false,
    push: false,
    allowDirty: false,
    allowEmpty: false,
    noChangelog: false,
    json: false,
    preId: 'beta',
    writeNotesPath: null,
    extractNotesTag: null,
  };

  for (const arg of argv) {
    if (VALID_MODES.has(arg)) {
      options.mode = arg;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--commit') {
      options.commit = true;
    } else if (arg === '--tag') {
      options.tag = true;
    } else if (arg === '--push') {
      options.push = true;
    } else if (arg === '--allow-dirty') {
      options.allowDirty = true;
    } else if (arg === '--allow-empty') {
      options.allowEmpty = true;
    } else if (arg === '--no-changelog') {
      options.noChangelog = true;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg.startsWith('--preid=')) {
      options.preId = arg.slice('--preid='.length).trim() || 'beta';
    } else if (arg.startsWith('--write-notes=')) {
      options.writeNotesPath = arg.slice('--write-notes='.length).trim();
    } else if (arg.startsWith('--extract-notes=')) {
      options.extractNotesTag = arg.slice('--extract-notes='.length).trim();
    } else if (arg === '--help' || arg === '-h') {
      console.log(`
شمارنده استاندارد نسخه StartHub (SemVer 2.0.0 + Conventional Commits)

استفاده:
  node scripts/version.mjs [auto|major|minor|patch|prerelease] [گزینه‌ها]

گزینه‌ها:
  --dry-run             نمایش محاسبه نسخه بعدی بدون تغییر فایل‌ها
  --commit              ثبت کامیت انتشار (chore(release): vX.Y.Z)
  --tag                 ساخت تگ گیت (vX.Y.Z)
  --push                ارسال شاخه فعلی و تگ به origin
  --allow-dirty         نادیده‌گرفتن تغییرات ثبت‌نشده هنگام کامیت
  --allow-empty         اجازه انتشار حتی بدون کامیت جدید پس از آخرین تگ
  --no-changelog        عدم به‌روزرسانی فایل CHANGELOG.md
  --preid=<name>        نام پیش‌انتشار (پیش‌فرض: beta)
  --write-notes=<path>  ذخیره یادداشت انتشار نسخه جدید در فایل مشخص‌شده
  --json                خروجی ساخت‌یافته JSON
`);
      process.exit(0);
    } else {
      throw new Error(`آرگومان ناشناخته: "${arg}"`);
    }
  }

  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.extractNotesTag) {
    const extracted = extractChangelogSection(options.extractNotesTag);
    if (extracted) {
      if (options.writeNotesPath) {
        fs.writeFileSync(
          path.resolve(ROOT_DIR, options.writeNotesPath),
          `${extracted}\n`,
          'utf8'
        );
      } else {
        console.log(extracted);
      }
    }
    return;
  }

  const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON_PATH, 'utf8'));
  const currentVersion = pkg.version;
  parseSemver(currentVersion);

  const latestTag = getLatestSemverTag();
  const commits = getCommitsSince(latestTag);
  const classified = commits.map(classifyCommit);

  let resolvedBump = options.mode;
  let bumpReason = `انتخاب دستی (${options.mode})`;

  if (options.mode === 'auto') {
    const detected = detectAutoBump(classified);
    if (!detected.bump) {
      if (!options.allowEmpty) {
        if (options.json) {
          console.log(
            JSON.stringify({
              changed: false,
              currentVersion,
              latestTag,
              commitsCount: 0,
              reason: detected.reason,
            })
          );
        } else {
          console.log(`نسخه فعلی: v${currentVersion}`);
          console.log(detected.reason);
        }
        process.exit(0);
      }
      resolvedBump = 'patch';
      bumpReason = 'اجرای اجباری patch با وجود نبود کامیت جدید (--allow-empty)';
    } else {
      resolvedBump = detected.bump;
      bumpReason = detected.reason;
    }
  }

  const nextVersion = incrementSemver(
    currentVersion,
    resolvedBump,
    options.preId
  );
  const nextTag = `v${nextVersion}`;
  const repoUrl = getRepoHttpUrl();

  const existingTag = tryGit(['rev-parse', '-q', '--verify', `refs/tags/${nextTag}`]);
  if (existingTag && !options.dryRun) {
    throw new Error(`تگ ${nextTag} از قبل در مخزن وجود دارد.`);
  }

  if ((options.commit || options.tag) && !options.dryRun && !options.allowDirty) {
    const dirty = git(['status', '--porcelain']);
    if (dirty) {
      throw new Error(
        'مخزن دارای تغییرات ثبت‌نشده است. ابتدا تغییرات را کامیت کنید یا از --allow-dirty استفاده کنید.'
      );
    }
  }

  const releaseSection = buildReleaseNotesSection({
    nextVersion,
    prevTag: latestTag,
    classifiedCommits: classified,
    repoUrl,
  });

  if (options.writeNotesPath) {
    fs.writeFileSync(
      path.resolve(ROOT_DIR, options.writeNotesPath),
      `${releaseSection}\n`,
      'utf8'
    );
  }

  if (!options.dryRun) {
    updatePackageJsonVersion(nextVersion);
    const updatedFallback = updateFallbackVersion(nextVersion);
    if (!options.noChangelog) {
      updateChangelogFile(releaseSection, nextVersion);
    }

    if (options.commit) {
      const filesToStage = ['package.json'];
      if (updatedFallback) {
        filesToStage.push('src/modules/updater/version.ts');
      }
      if (!options.noChangelog && fs.existsSync(CHANGELOG_PATH)) {
        filesToStage.push('CHANGELOG.md');
      }
      git(['add', ...filesToStage]);
      git(['commit', '-m', `chore(release): ${nextTag}`]);
    }

    if (options.tag) {
      git(['tag', '-a', nextTag, '-m', `Release ${nextTag}`]);
    }

    if (options.push) {
      const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
      if (options.commit) {
        git(['push', 'origin', branch], { inherit: true });
      }
      if (options.tag) {
        git(['push', 'origin', nextTag], { inherit: true });
      }
    }
  }

  const summary = {
    changed: true,
    dryRun: options.dryRun,
    currentVersion,
    nextVersion,
    nextTag,
    latestTag,
    bump: resolvedBump,
    reason: bumpReason,
    commitsCount: classified.length,
  };

  if (options.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(
      options.dryRun
        ? '--- پیش‌نمایش شمارنده نسخه (Dry Run) ---'
        : '--- نسخه جدید با موفقیت شمارش و اعمال شد ---'
    );
    console.log(`آخرین تگ:       ${latestTag ?? '(ندارد)'}`);
    console.log(`نسخه فعلی:      v${currentVersion}`);
    console.log(`کامیت‌های جدید: ${classified.length}`);
    console.log(`نوع افزایش:     ${resolvedBump} — ${bumpReason}`);
    console.log(`نسخه بعدی:      ${nextTag}`);
  }
}

try {
  main();
} catch (err) {
  console.error(
    `[version] خطا: ${err instanceof Error ? err.message : String(err)}`
  );
  process.exit(1);
}
