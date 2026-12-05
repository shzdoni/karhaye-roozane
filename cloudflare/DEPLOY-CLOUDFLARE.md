# ☁️ راهنمای استقرار رایگان روی Cloudflare (Pages + Workers + D1)

این پروژه اکنون **آماده‌ی اجرا روی پلن رایگان Cloudflare** است و تمام قابلیت‌هایی که در Firebase نیاز به پلن پولی Blaze داشتند (از جمله ضدتقلب سروری امتیاز، حذف آبشاری حساب و پاک‌سازی ساعتی اتاق‌ها) در Cloudflare **کاملاً رایگان** کار می‌کنند.

---

## 🔒 آیا اطلاعات کاربران روی گوشی‌شان از بین می‌رود؟

1. **اگر روی همین آدرس فعلی (GitHub Pages یا APK) آپدیت کنید:**
   - **خیر، هیچ اطلاعاتی از بین نمی‌رود!** همه‌ی کلیدهای `localStorage` (`dailyTasksApp_v1`، `kr_theme`، `kr_accent`، `dailyTasksApp_social`) و `IndexedDB` (`krmirror`، `krsync`) دقیقاً دست‌نخورده حفظ شده‌اند.
2. **اگر آدرس سایت را به دامنه‌ی جدید کلودفلر (`*.pages.dev` یا دامنه‌ی اختصاصی) تغییر دهید:**
   - مرورگرها به‌دلیل امنیت، حافظه‌ی هر دامنه را جدا نگه می‌دارند. بنابراین کاربر روی آدرس قدیمی هیچ داده‌ای از دست نمی‌دهد، و برای آوردن اطلاعاتش به آدرس جدید کافی است در «پروفایل ← پشتیبان و انتقال» دکمه‌ی **ذخیره پشتیبان** را بزند و در آدرس جدید **بازیابی پشتیبان** را انتخاب کند (۱۰۰٪ کارها، عادت‌ها، گربه، سکه‌ها، XP، تقویم و یادداشت‌ها منتقل می‌شوند).

---

## 🚀 مراحل راه‌اندازی رایگان (حدود ۵ دقیقه)

### پیش‌نیاز
نصب Wrangler CLI (ابزار رسمی Cloudflare):
```bash
npm install -g wrangler
wrangler login
```

### ۱. ساخت دیتابیس رایگان D1 (SQLite)
در پوشه‌ی `cloudflare/`:
```bash
cd cloudflare
wrangler d1 create karhaye-roozane-db
```
خروجی این دستور یک `database_id` می‌دهد. آن را داخل فایل `cloudflare/wrangler.toml` به‌جای `REPLACE_WITH_YOUR_D1_DATABASE_ID` قرار دهید.

### ۲. ساخت جدول‌های دیتابیس
```bash
wrangler d1 execute karhaye-roozane-db --remote --file=schema.sql
```

### ۳. تنظیم کلید امنیتی JWT و استقرار Worker
```bash
wrangler secret put JWT_SECRET
# یک رشته‌ی تصادفی طولانی (حداقل ۳۲ کاراکتر) وارد کنید

wrangler deploy
```
پس از اتمام، کلودفلر آدرس Worker را می‌دهد (مثلاً `https://karhaye-roozane-api.YOURNAME.workers.dev`).

### ۴. استقرار فرانت‌اند روی Cloudflare Pages (رایگان و نامحدود)
در ریشه‌ی `repo-publish/`:
```bash
wrangler pages deploy . --project-name=karhaye-roozane
```
سپس در پنل Cloudflare Pages:
- اگر آدرس Worker جدا است، کافی است قبل از `cf-adapter.js` در `index.html` یک خط تنظیم اضافه کنید:
  `<script>window.KR_CF_API = "https://karhaye-roozane-api.YOURNAME.workers.dev";</script>`
- یا در Cloudflare Dashboard یک Route روی دامنه‌ی خودتان برای `/api/*` به Worker `karhaye-roozane-api` وصل کنید (در این حالت نیازی به هیچ تنظیم اضافه‌ای در `index.html` نیست و به‌صورت خودکار فعال می‌شود).
