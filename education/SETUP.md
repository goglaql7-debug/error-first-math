# Ishga tushirish — faqat bepul rejada

Bu loyiha hozir education-department-mvp branch’ida ishlab chiqilmoqda. Asosiy main sayti o‘zgartirilmagan. Cloudflare accountga kirish yoki resurs yaratish bu branchdan avtomatik bajarilmaydi; quyidagi hisob sozlamalari egasining Cloudflare panelida qilinadi.

## Bepul infratuzilma

- Cloudflare Pages — veb interfeys va API Functions.
- D1 Free — hisoblar, kurslar, tariflar, guruhlar va natijalar.
- R2 Free — dars videolari; bucket ommaga ochilmaydi.

Joriy rasmiy limitlar: Workers Free kuniga 100 000 so‘rov; D1 Free har bazaga 500 MB, account bo‘yicha 5 GB, kuniga 5 mln qator o‘qish va 100 ming qator yozish. R2 Free oyiga 10 GB-month saqlash, 1 mln Class A va 10 mln Class B amali; egress bepul. Bu limitlar o‘zgarishi mumkin. Ishga tushirishdan oldin rasmiy tarif sahifalarini tekshiring.

Ilova video yuklashni har fayl uchun 50 MB va jami saqlangan video uchun 9.5 GB’da to‘xtatadi. R2 amallari ham oylik bepul limitga yetmasdan bloklanadi. Bepul kvota tugasa, tegishli amal ishlamaydi; pullik tarifni avtomatik yoqish yo‘q.

## Cloudflare Pages sozlash

1. Cloudflare Dashboard’dan GitHub’dagi goglaql7-debug/error-first-math repozitoriyasini Pages’ga ulang.
2. Branch sifatida education-department-mvp ni tanlang.
3. Root directory education; build command bo‘sh; output directory . bo‘lsin.
4. D1’da error-first-math-education nomli baza yarating. Pages Functions’da binding nomini DB qilib ulang.
5. R2’da error-first-math-education-media bucketini yarating va Pages Functions’da MEDIA nomi bilan private binding qo‘shing. Public access yoki r2.dev ni yoqmang.
6. wrangler.toml.example nusxasini wrangler.toml qilib, D1 database_id ni Cloudflare bergan ID bilan to‘ldiring. Hech qanday secret qo‘shmang.
7. D1 migratsiyalarini ketma-ket qo‘llang: migrations/0001_education.sql dan 0005_free_usage_guards.sql gacha. CLI ishlatilsa, npx wrangler d1 migrations apply error-first-math-education --remote buyrug‘i Cloudflare accountga login talab qiladi.
8. Pages project settings’da BOOTSTRAP_SECRET nomli secret yarating. Kamida 32 belgili tasodifiy qiymatdan foydalaning; uni GitHub’ga yoki chatga yozmang.
9. Pages deploy tugagach, saytni ochib “Birinchi rahbarni sozlash” orqali rahbar hisobini yarating. Birinchi login’dan keyin parolni almashtiring. Rahbar ochilgach, BOOTSTRAP_SECRET’ni Pages settings’dan o‘chirib tashlang.

Telegram Mini App hozirgi GitHub Pages manzilidan yangi Pages domeniga o‘tkazilishi kerak bo‘ladi. Deploy manzili tayyor bo‘lgach BotFather’da Web App URL yangilanadi.

## Hozirgi qamrov

Branch’da login/sessiya, rollar, hisoblar, kurs va tariflar, o‘quv reja, darslarga tarif ruxsati, guruhlar, video yuklash/ko‘rish, testlar va 70% natija darvozasi bor. O‘qituvchi guruh ekranida davomat, dars jadvali, vazifalar va baholash ham qo‘shilgan; o‘quvchi ekranida kurslar, testlar va vazifalar bor. Reyting, sertifikat, daraja yakuni va sifat nazorati kabi keyingi ERP bo‘limlari hali bu scope’ga kiritilmagan. Tizim deploy qilinmagan va ishga tushirishdan oldin tekshiruvlar bajarilishi kerak.
