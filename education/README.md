# Error-First Math — O‘quv bo‘limi

Bu papka to‘liq o‘quv platformasining birinchi bosqichi uchun. Avval faqat O‘quv bo‘limi quriladi; Moliya, Sotuv va HR keyingi bosqichlarga qoldiriladi. Error-First — alohida, ixtiyoriy o‘quv moduli.

## Qurilish tamoyillari

- Rahbar, o‘qituvchi va o‘quvchi uchun alohida menyu va ruxsatlar.
- Kompyuter, telefon brauzeri va Telegram Mini App’da mos ishlash.
- Har bir o‘quvchiga alohida login; kurs va tarifga kirish huquqi serverda tekshiriladi.
- O‘quvchi qayta yozilganda yangi enrollment davri ochiladi; eski natijalar saqlanadi.
- Video va fayllar ilova serverida emas, alohida media omborida saqlanadi.
- Bepul rejalar chegarasidan oshadigan pullik resurslar ishlatilmaydi; foydalanish chegarasiga yetganda video yuklash to‘xtatiladi.

## Bepul infratuzilma rejasi

- Cloudflare Pages: responsive frontend.
- Cloudflare Pages Functions / Workers: autentifikatsiya va API.
- Cloudflare D1: o‘quvchilar, kurslar, tariflar, guruhlar va natijalar.
- Cloudflare R2: video va dars fayllari, faqat server ruxsat bergan foydalanuvchilarga.

Joriy bepul limitlar sabab bu MVP va dastlabki foydalanish uchun. D1 Free limitlari: 500 MB har baza, 5 GB jami hisob, kuniga 5 mln qator o‘qish va 100 ming qator yozish. R2 bepul kiritmasi oyiga 10 GB saqlash, 1 mln Class A va 10 mln Class B so‘rovidan iborat; internetga chiqish (egress) bepul. Limitlarni boshqarish kerak, ayniqsa video hajmi bo‘yicha. Limitlar yangilanishi mumkin, ishga tushirishdan oldin rasmiy sahifadan yana tekshiriladi.

## Rollar va birinchi funksiyalar

### Rahbar
- O‘quvchilar va xodimlar hisoblarini ochish, bloklash va tiklash.
- Kurslar, tariflar, o‘quv rejalar va materiallarni boshqarish.
- Guruhlar va o‘qituvchilarni biriktirish.
- Davomat, vazifa, baho va rivojlanish hisobotlari.

### O‘qituvchi
- Faqat biriktirilgan guruh va o‘quvchilarni ko‘rish.
- Dars, video, test va vazifalarni yuritish.
- Davomat va o‘quvchi natijalarini kiritish.

### O‘quvchi
- O‘ziga biriktirilgan faol tarif va kurslarni ko‘rish.
- Dars, video, test va vazifalardan foydalanish.
- O‘z natijalari va o‘qish tarixini ko‘rish.

## Ma’lumotlar modeli

Migrations papkasidagi 0001_education.sql o‘quv bo‘limining birinchi ma’lumotlar tuzilmasi. Parolning o‘zi bazada saqlanmaydi; faqat xavfsiz xesh saqlanadi. Rahbar uchun dastlabki hisobni yaratish alohida bir martalik sozlama orqali qilinadi, repoga parol yoki token kiritilmaydi.
