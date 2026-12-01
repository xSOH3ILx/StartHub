<div dir="rtl">

# StartHub

**افزونه صفحه شروع (Custom New Tab) سریع، ماژولار و شخصی‌سازی‌شده برای مرورگر — ساخته‌شده با معماری Micro-Kernel**

[![Release](https://img.shields.io/github/v/release/xSOH3ILx/StartHub?style=flat-square&color=2563eb)](https://github.com/xSOH3ILx/StartHub/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/xSOH3ILx/StartHub/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/xSOH3ILx/StartHub/actions/workflows/ci.yml)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-10b981?style=flat-square)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![WXT](https://img.shields.io/badge/Built%20with-WXT-8b5cf6?style=flat-square)](https://wxt.dev/)

</div>

---

<div dir="rtl">

## معرفی و ویژگی‌ها

**StartHub** صفحه New Tab مرورگر را به یک داشبورد تاریک (AMOLED)، سریع و کاملاً آفلاین تبدیل می‌کند و بر پایه معماری **Micro-Kernel / Plugin-Based** طراحی شده تا افزودن ویجت‌های جدید بدون تغییر در هسته و سایر ماژول‌ها انجام شود.

- **ساختار سه‌سطحی منظم:** مدیریت لینک‌ها در قالب **فضای کاری (Workspace) ← گروه (Group) ← سایت (Site)** با قابلیت تنظیم ۱ تا ۴ ستون و رنگ نشانگر برای هر گروه.
- **چهار تم استاندارد با کنتراست تاییدشده:** پشتیبانی از تم **روشن (Light)**، **تاریک (Dark)**، **آمولد (AMOLED)** و **خودکار (System)** با سوئیچ فوری و بدون پرش صفحه (Anti-FOUC).
- **تنظیمات عمومی یکپارچه:** کنترل سراسری نحوه باز شدن لینک‌ها (تنظیم هر سایت / همیشه تب جدید / همیشه همین تب)، حالت فشرده (Dense Mode)، نمایش/مخفی‌سازی دامنه، فوکوس خودکار جستجو و پاک‌سازی خودکار پس از باز کردن سایت.
- **جستجوی آنی سراسری (Command Bar):** باز کردن با کلید `/` یا `Ctrl+K` (پشتیبانی کامل از کیبورد فارسی)، اولویت‌دهی به کد میانبر اختصاصی (مثل `gh` + `Enter`) و جابه‌جایی با کلیدهای `↑` و `↓`.
- **سیستم آیکون سه‌لایه بدون آیکون شکسته:** آیکون سفارشی (لینک تصویر / آیکون خطی Lucide / Monogram) ← کش آفلاین مرورگر (`_favicon`) ← مونوگرام حروف اول با رنگ اختصاصی.
- **Drag & Drop روان:** مرتب‌سازی گروه‌ها و جابه‌جایی سایت‌ها درون یک گروه یا بین گروه‌ها با `@dnd-kit`.
- **بکاپ و بازیابی ایمن:** خروجی و ورودی JSON اعتبارسنجی‌شده با **Zod** در دو حالت **ادغام (Merge)** و **جایگزینی کامل (Replace)**.
- **ایمپورت از مرورگر:** خواندن درخت بوکمارک‌های فعلی مرورگر و تبدیل خودکار پوشه‌ها به یک Workspace جدید.
- **همگام‌سازی لحظه‌ای بین تب‌ها:** تغییرات در هر تب New Tab به‌صورت آنی در سایر تب‌های باز اعمال می‌شوند.
- **بررسی خودکار و دستی آپدیت از گیتهاب:** اطلاع‌رسانی نسخه جدید در خود برنامه (بدون نیاز به چک کردن دستی گیتهاب) همراه با لینک مستقیم دانلود و راهنمای آپدیت.

---

## استک فنی

| لایه | تکنولوژی |
| --- | --- |
| فریم‌ورک افزونه | **WXT** (Chrome Manifest V3 / Firefox MV2) + **Vite** |
| رابط کاربری | **React 19** + **TypeScript (Strict)** |
| استایل و تایپوگرافی | **Tailwind CSS v4** + فونت محلی **Vazirmatn** (تم تاریک AMOLED) |
| مدیریت وضعیت | **Zustand** (استور مستقل برای هر ماژول) |
| اعتبارسنجی داده | **Zod** (ذخیره‌سازی محلی، بکاپ JSON و API گیتهاب) |
| تعامل Drag & Drop | **`@dnd-kit/core`** + **`@dnd-kit/sortable`** |

---

## نصب از GitHub Releases (پیشنهادی برای کاربران)

نیازی به نصب Node.js یا بیلد گرفتن دستی ندارید؛ نسخه‌های آماده به‌صورت خودکار توسط **GitHub Actions** ساخته و منتشر می‌شوند.

### ۱. مرورگرهای مبتنی بر کرومیوم (Chrome / Brave / Edge)

1. به صفحه [Releases](https://github.com/xSOH3ILx/StartHub/releases/latest) بروید و فایل **`starthub-<version>-chrome.zip`** را دانلود کنید.
2. فایل زیپ را در یک مسیر دائمی و ثابت روی سیستم اکسترکت کنید (مثلاً `~/Extensions/StartHub` یا `C:\Extensions\StartHub`).
   > **نکته مهم:** این پوشه را بعداً جابه‌جا یا پاک نکنید؛ مرورگر افزونه را مستقیماً از همین مسیر می‌خواند و شناسه و داده‌های ذخیره‌شده به این مسیر گره خورده‌اند.
3. در مرورگر وارد آدرس `chrome://extensions` (یا `brave://extensions` / `edge://extensions`) شوید.
4. گزینه **Developer mode** را از گوشه بالای صفحه فعال کنید.
5. روی **Load unpacked** کلیک کرده و همان پوشه اکسترکت‌شده (پوشه‌ای که فایل `manifest.json` داخلش قرار دارد) را انتخاب کنید.

### ۲. مرورگر Firefox

1. از صفحه [Releases](https://github.com/xSOH3ILx/StartHub/releases/latest) فایل **`starthub-<version>-firefox.zip`** را دانلود کنید.
2. برای تست موقت می‌توانید از `about:debugging#/runtime/this-firefox` گزینه **Load Temporary Add-on** را بزنید و فایل زیپ یا `manifest.json` آن را انتخاب کنید.
   > **توجه:** نسخه Firefox در حالت عادی نیاز به امضای Mozilla (AMO) برای نصب دائمی دارد؛ در غیر این صورت برای بارگذاری موقت در هر نشست استفاده می‌شود.

---

## راهنمای دقیق آپدیت نسخه جدید (بدون از دست رفتن اطلاعات)

**StartHub** به‌صورت خودکار (هر ۱۲ ساعت یک‌بار) آخرین انتشار مخزن را از GitHub Releases بررسی می‌کند. همچنین هر زمان بخواهید می‌توانید از داخل برنامه روی دکمه **«بکاپ / ایمپورت» ← «بررسی آپدیت»** کلیک کنید.

در صورت انتشار نسخه جدید، یک بنر اطلاع‌رسانی در بالای صفحه نمایش داده می‌شود. برای آپدیت امن و بدون پاک شدن بوکمارک‌ها، دقیقاً طبق مراحل زیر عمل کنید:

1. **گرفتن بکاپ احتیاطی (توصیه‌شده):**
   در StartHub وارد بخش **«بکاپ / ایمپورت»** شوید و روی **«دانلود فایل بکاپ»** کلیک کنید تا یک نسخه JSON از تمام Workspaceها و لینک‌هایتان داشته باشید.
2. **دانلود فایل نسخه جدید:**
   روی دکمه **«دانلود نسخه جدید»** در بنر بالای صفحه (یا داخل پنجره بکاپ) کلیک کنید تا فایل `starthub-<version>-chrome.zip` از GitHub Releases دانلود شود.
3. **جایگزینی فایل‌ها در همان پوشه قبلی:**
   - **به هیچ وجه** افزونه را از `chrome://extensions` حذف (**Remove**) نکنید.
   - فایل زیپ جدید را **دقیقاً داخل همان پوشه قبلی** که قبلاً با `Load unpacked` انتخاب کرده بودید اکسترکت و فایل‌های قدیمی را **Replace / Overwrite** کنید.
   - *(نگه داشتن همان مسیر پوشه باعث می‌شود شناسه افزونه و تمام داده‌های `chrome.storage.local` دست‌نخورده باقی بمانند.)*
4. **بارگذاری مجدد افزونه:**
   در صفحه `chrome://extensions` روی آیکون **Reload (`↻`)** در کارت StartHub کلیک کنید. اکنون نسخه جدید فعال است و تمام بوکمارک‌های شما سر جای خود هستند.

> **اگر تصادفاً افزونه را Remove کردید یا پوشه جدیدی انتخاب کردید:** نگران نباشید؛ پس از بارگذاری نسخه جدید، وارد **«بکاپ / ایمپورت»** شوید و فایل بکاپ JSON مرحله ۱ را در حالت **«جایگزینی کامل»** ایمپورت کنید.

---

## توسعه و بیلد از سورس

### پیش‌نیازها
- **Node.js** نسخه ۲۰ به بالا (تست‌شده با `v24.22.3`)
- **pnpm** نسخه ۱۱ (یا نسخه سازگار)

### دستورات

```bash
# ۱. نصب وابستگی‌ها و آماده‌سازی تایپ‌های WXT
pnpm install

# ۲. اجرای محیط توسعه با Hot Reload (مرورگر تست باز می‌شود)
pnpm dev
# یا برای فایرفاکس:
pnpm dev:firefox

# ۳. بررسی سلامت تایپ‌های TypeScript
pnpm compile

# ۴. تولید بیلد نهایی (خروجی در .output/chrome-mv3)
pnpm build
# یا برای فایرفاکس:
pnpm build:firefox

# ۵. بسته‌بندی فایل‌های zip آماده انتشار (خروجی در .output/)
pnpm zip
pnpm zip:firefox
```

> **نکته برای کاربران لینوکس هنگام بیلد محلی:** پوشه `.output` به خاطر نقطه ابتدای نامش در پنجره‌های انتخاب فایل مخفی است؛ در پنجره **Load unpacked** کلید `Ctrl + H` (یا `Alt + .` در KDE) را بزنید یا مسیر `.output/chrome-mv3` را مستقیماً با `Ctrl + L` پیست کنید.

---

## انتشار خودکار نسخه جدید روی گیتهاب (برای نگهدارنده پروژه)

ورک‌فلوهای گیتهاب در مسیر `.github/workflows/` قرار دارند:
- [ci.yml](.github/workflows/ci.yml): با هر Push یا Pull Request روی شاخه `main`، دستورهای `pnpm compile`، `pnpm build` و `pnpm build:firefox` را اجرا می‌کند.
- [release.yml](.github/workflows/release.yml): با پوش شدن هر تگ با پیشوند `v` (یا اجرای دستی از تب Actions)، نسخه را با `package.json` تطبیق می‌دهد، `pnpm compile`، `pnpm zip` و `pnpm zip:firefox` را اجرا کرده و فایل‌های `.zip` را به همراه Release Notes در **GitHub Releases** منتشر می‌کند.

مراحل انتشار یک نسخه جدید:
1. مقدار `"version"` در `package.json` را آپدیت کنید (مثلاً به `"1.1.1"`).
2. تغییرات را کامیت و روی `main` پوش کنید.
3. تگ هم‌نام با نسخه را بسازید و پوش کنید:
   ```bash
   git tag v1.1.1
   git push origin v1.1.1
   ```
4. پس از اتمام اجرای Action (حدود ۱ دقیقه)، نسخه جدید به‌صورت خودکار در [GitHub Releases](https://github.com/xSOH3ILx/StartHub/releases) در دسترس کاربران قرار می‌گیرد و افزونه نصب‌شده در مرورگر کاربران نیز آن را تشخیص می‌دهد.

---

## معماری پروژه و توسعه ویجت‌های فاز ۲

```text
src/
├── core/                       # هسته Micro-Kernel (بدون وابستگی به ماژول‌ها)
│   ├── components/             # SlotRenderer، ModuleErrorBoundary و SettingsModal
│   ├── contracts/              # قراردادهای DashboardModule، EventBus و StorageAdapter
│   ├── event-bus/              # باس رویدادهای تایپ‌شده بین ماژول‌ها
│   ├── registry/               # ثبت، اعتبارسنجی کانفیگ و مدیریت چرخه حیات ماژول‌ها
│   ├── settings/               # مدیریت تنظیمات عمومی و موتور تم (Light/Dark/AMOLED/System)
│   └── storage/                # آداپتور WXT Storage با اعتبارسنجی Zod و Migration
├── entrypoints/
│   ├── background.ts           # Service Worker (آماده برای فاز ۲)
│   └── newtab/                 # صفحه اصلی New Tab و مانت کردن اسلات‌ها
├── modules/
│   ├── bookmarks/              # ماژول اصلی مدیریت بوکمارک‌ها (اسلات main)
│   └── updater/                # ماژول بررسی آپدیت GitHub Releases (اسلات header)
└── shared/                     # کامپوننت‌های UI مشترک و ابزارهای URL/ID
```

### نحوه افزودن ویجت جدید
1. یک پوشه جدید زیر `src/modules/<widget-name>/` ایجاد کنید.
2. قرارداد `DashboardModule` را از `src/core/contracts/module.ts` پیاده‌سازی کرده و اسلات مورد نظر (`header` | `main` | `sidebar` | `dock`) را مشخص کنید.
3. ماژول را در `src/entrypoints/newtab/main.tsx` با `moduleRegistry.register(...)` ثبت کنید.

---

## شفافیت دسترسی‌ها (Permissions)

| دسترسی | دلیل استفاده |
| --- | --- |
| `storage` و `unlimitedStorage` | ذخیره محلی بوکمارک‌ها، تنظیمات و کش وضعیت آپدیت بدون محدودیت حجم |
| `bookmarks` | خواندن بوکمارک‌های مرورگر فقط هنگام استفاده کاربر از گزینه «ایمپورت از مرورگر» |
| `favicon` | استفاده از کش آفلاین فاوآیکون در مرورگرهای کرومیوم (`/_favicon/`) |
| `https://api.github.com/*` | بررسی آخرین نسخه منتشرشده در GitHub Releases (بدون ارسال هیچ داده شخصی یا بوکمارک) |

</div>
