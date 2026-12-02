# UI Refactor - Menyularni guruhlash

## Yangi menyu tuzilmasi

### Rahbar (leader)
- **Asosiy**: Bosh sahifa
- **O‘quv kontenti**: O‘quv reja, Kurslar, Videolar, Testlar
- **Odamlar**: O‘quvchilar, Kuratorlar, Guruhlar
- **Monitoring**: Davomat, O‘qituvchi reytingi, O‘quvchi reytingi, Daraja aniqlash

### O‘qituvchi (teacher)
- **Asosiy**: Bosh sahifa, Mening guruhlarim
- **Kontent**: Videolar, Testlar
- **Reyting**: O‘qituvchi reytingi

### O‘quvchi (student)
- **Asosiy**: Bosh sahifa, Mening kurslarim, Vazifalar, Xatolar ustida ishlash
- **Boshqa**: Daraja aniqlash, O‘quvchi reytingi

## Kod o‘zgarishi

Eski `navs` o‘rniga `roleNav` ishlatiladi. Sidebar rendering yangilandi.

Keyingi qadamda to‘liq index.html yangilanadi.
