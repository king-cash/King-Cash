# تشغيل الإشعارات – King Cash (خطوات لمرة واحدة)

## 1) ارفع الملفات
ارفع على الاستضافة **في نفس مكان index.html** (لازم HTTPS):
`index.html` · `sw.js` · `manifest.webmanifest` · `icon-192.png` · `icon-512.png` · `icon-maskable-512.png` · `apple-touch-icon.png`

## 2) شغّل ملف SQL
Supabase → SQL Editor → الصق محتوى `11_push_notifications.sql` → Run.
(ولو لسه ما شغّلتش `10_password_recovery.sql` شغّله كمان.)

## 3) انشر دالة الإرسال `send-push`
Supabase → Edge Functions → Deploy a new function → اسمها بالظبط: `send-push`
→ الصق محتوى `supabase-function-send-push/index.ts` → Deploy.
(اترك خيار Verify JWT شغّال.)

## 4) ضيف مفاتيح VAPID (Secrets)
Supabase → Edge Functions → Secrets → Add:

| الاسم | القيمة |
|---|---|
| `VAPID_PUBLIC_KEY`  | `BCzREDS-88AKNU9NBsRXGJqNPqo5YHiWpbC14lpGGK19VPcgN0Wwepu6tgr2Cw2lL0Y8Wcd-wX9_t8G-2NEJ-eU` |
| `VAPID_PRIVATE_KEY` | `6f2m5iKjbR0zz2YEgR31zt54F7hifHZ5tpG7BOpxPNo` |
| `VAPID_SUBJECT`     | `mailto:بريدك@example.com` |

⚠️ المفتاح الخاص (PRIVATE) سرّي: لا تضعه في index.html ولا تشاركه مع أحد.
(المفتاح العام موجود فعلاً داخل index.html.)

## 5) جرّب
سجّل دخول بحساب لاعب ← اضغط "تفعيل" ← من الداش بورد > 🔔 الإشعارات ابعت إشعار تجريبي.
