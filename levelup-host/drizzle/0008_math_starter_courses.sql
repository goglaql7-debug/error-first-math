INSERT INTO courses (id,code,title,status) VALUES
  ('lu-start-ms', 'LU-START-MS', 'Matematika · Milliy sertifikat', 'active');
--> statement-breakpoint

INSERT INTO tariffs (id,course_id,title,price_uzs,status) VALUES
  ('lu-start-ms-tariff', 'lu-start-ms', 'Boshlang‘ich darslar', 0, 'active');
--> statement-breakpoint

INSERT INTO learning_plans (id,course_id,title,status) VALUES
  ('lu-start-ms-plan', 'lu-start-ms', 'Matematika · Milliy sertifikat · boshlang‘ich reja', 'active');
--> statement-breakpoint

INSERT INTO plan_sections (id,plan_id,title,position) VALUES
  ('lu-start-ms-plan-0', 'lu-start-ms-plan', 'Sonlar va algebra', 0);
--> statement-breakpoint

INSERT INTO plan_sections (id,plan_id,title,position) VALUES
  ('lu-start-ms-plan-1', 'lu-start-ms-plan', 'Funksiyalar va tenglamalar', 1);
--> statement-breakpoint

INSERT INTO plan_sections (id,plan_id,title,position) VALUES
  ('lu-start-ms-plan-2', 'lu-start-ms-plan', 'Geometriya va ehtimollik', 2);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-ms-1', 'lu-start-ms-plan-0', '1-dars. Kasrlar va nisbat', 'Kasrlarni qo‘shishda ulushlar bir xil kattalikda bo‘lishi kerak. Maxrajlar uchun umumiy karrali tanlang va har bir kasrning suratini ham, maxrajini ham bir xil songa ko‘paytiring.

Yechilgan misol
Idishning 1/3 qismi ertalab, 1/4 qismi kechqurun to‘ldirildi. Idishni 12 teng ulush deb olsak, 4 ulush va 3 ulush suv quyilgan. Jami 7/12 qismi to‘lgan.

O‘zingizni tekshiring
Qancha qismi bo‘sh? Butun idish 12/12 bo‘lsa, 12/12 − 7/12 = 5/12.', 1, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-ms-tariff', 'lu-start-ms-1');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-ms-1-test', 'lu-start-ms-1', 'Kasrlar va nisbat · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-ms-1-test-1', 'lu-start-ms-1-test', '2/3 + 1/6 nechaga teng?', '[{"key": "A", "text": "0"}, {"key": "B", "text": "1"}, {"key": "C", "text": "5/6"}, {"key": "D", "text": "2,5"}]', 'C', '2/3 = 4/6. Yana 1/6 qo‘shsak, 5/6 chiqadi.', 1),
  ('lu-start-ms-1-test-2', 'lu-start-ms-1-test', '48 ning 3/8 qismi qancha?', '[{"key": "A", "text": "6"}, {"key": "B", "text": "18"}, {"key": "C", "text": "16"}, {"key": "D", "text": "24"}]', 'B', 'Bir ulush 48 ÷ 8 = 6. Uch ulush 18.', 2),
  ('lu-start-ms-1-test-3', 'lu-start-ms-1-test', 'Qizil va ko‘k sharlar nisbati 2 : 3. Jami 35 shardan nechtasi ko‘k?', '[{"key": "A", "text": "14"}, {"key": "B", "text": "28"}, {"key": "C", "text": "21"}, {"key": "D", "text": "7"}]', 'C', '5 ulush 35 ta. Ko‘k sharlar 3 × 7 = 21 ta.', 3),
  ('lu-start-ms-1-test-4', 'lu-start-ms-1-test', '3/5 soni qaysi o‘nli kasrga teng?', '[{"key": "A", "text": "0,35"}, {"key": "B", "text": "0,53"}, {"key": "C", "text": "1,6"}, {"key": "D", "text": "0,6"}]', 'D', '3/5 = 6/10 = 0,6.', 4);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-ms-2', 'lu-start-ms-plan-0', '2-dars. Darajalar va ildizlar', 'Bir xil asosli darajalarni ko‘paytirishda daraja ko‘rsatkichlari qo‘shiladi. Kvadrat ildiz belgisi manfiy bo‘lmagan qiymatni bildiradi, shuning uchun √(a²) = |a|.

Yechilgan misol
2³ × 2⁴ = 2⁷ = 128. Tekshirish uchun ko‘paytuvchilarni yozing: uchta 2 yoniga yana to‘rtta 2 keladi.

O‘zingizni tekshiring
√((−5)²) = √25 = 5. Ichkarida manfiy son turgani ildiz natijasini manfiy qilmaydi.', 2, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-ms-tariff', 'lu-start-ms-2');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-ms-2-test', 'lu-start-ms-2', 'Darajalar va ildizlar · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-ms-2-test-1', 'lu-start-ms-2-test', '3² × 3³ nechaga teng?', '[{"key": "A", "text": "729"}, {"key": "B", "text": "243"}, {"key": "C", "text": "81"}, {"key": "D", "text": "27"}]', 'B', '3 ning darajasi 2 + 3 = 5. 3⁵ = 243.', 1),
  ('lu-start-ms-2-test-2', 'lu-start-ms-2-test', '√144 nechaga teng?', '[{"key": "A", "text": "72"}, {"key": "B", "text": "12"}, {"key": "C", "text": "14"}, {"key": "D", "text": "−12"}]', 'B', '12 × 12 = 144 va 12 musbat.', 2),
  ('lu-start-ms-2-test-3', 'lu-start-ms-2-test', '√((−8)²) nechaga teng?', '[{"key": "A", "text": "64"}, {"key": "B", "text": "−64"}, {"key": "C", "text": "−8"}, {"key": "D", "text": "8"}]', 'D', 'Ildiz osti 64. Uning arifmetik kvadrat ildizi 8.', 3),
  ('lu-start-ms-2-test-4', 'lu-start-ms-2-test', '(2³)² nechaga teng?', '[{"key": "A", "text": "32"}, {"key": "B", "text": "128"}, {"key": "C", "text": "16"}, {"key": "D", "text": "64"}]', 'D', 'Daraja darajaga ko‘tarilganda ko‘rsatkichlar ko‘payadi: 2⁶ = 64.', 4);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-ms-3', 'lu-start-ms-plan-1', '3-dars. Kvadrat tenglamani ko‘paytuvchilarga ajratish', 'x² + bx + c ni ajratish uchun yig‘indisi b, ko‘paytmasi c bo‘lgan ikki sonni izlang. Ko‘paytma nolga teng bo‘lsa, kamida bitta ko‘paytuvchi nol.

Yechilgan misol
x² − 7x + 12 = 0. −3 va −4 ning yig‘indisi −7, ko‘paytmasi 12. Demak, (x − 3)(x − 4) = 0. Javoblar 3 va 4.

O‘zingizni tekshiring
Ildizni asl tenglamaga qo‘ying. Masalan, 3² − 7 × 3 + 12 = 0.', 3, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-ms-tariff', 'lu-start-ms-3');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-ms-3-test', 'lu-start-ms-3', 'Kvadrat tenglamani ko‘paytuvchilarga ajratish · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-ms-3-test-1', 'lu-start-ms-3-test', 'x² − 5x + 6 = 0 ning ildizlari qaysi?', '[{"key": "A", "text": "−1 va −6"}, {"key": "B", "text": "2 va 3"}, {"key": "C", "text": "−2 va −3"}, {"key": "D", "text": "1 va 6"}]', 'B', '(x − 2)(x − 3) = 0.', 1),
  ('lu-start-ms-3-test-2', 'lu-start-ms-3-test', 'x² − 9 = 0 ning eng kichik ildizi qaysi?', '[{"key": "A", "text": "9"}, {"key": "B", "text": "3"}, {"key": "C", "text": "−9"}, {"key": "D", "text": "−3"}]', 'D', '(x − 3)(x + 3) = 0. Kichik ildiz −3.', 2),
  ('lu-start-ms-3-test-3', 'lu-start-ms-3-test', '(x + 2)(x − 5) = 0 ildizlarining yig‘indisi qancha?', '[{"key": "A", "text": "7"}, {"key": "B", "text": "3"}, {"key": "C", "text": "−3"}, {"key": "D", "text": "−7"}]', 'B', 'Ildizlar −2 va 5, yig‘indi 3.', 3),
  ('lu-start-ms-3-test-4', 'lu-start-ms-3-test', 'x² + 6x + 9 = 0 nechta turli haqiqiy ildizga ega?', '[{"key": "A", "text": "2"}, {"key": "B", "text": "3"}, {"key": "C", "text": "1"}, {"key": "D", "text": "0"}]', 'C', '(x + 3)² = 0. Faqat −3 mos keladi.', 4);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-ms-4', 'lu-start-ms-plan-1', '4-dars. Chiziqli funksiya va grafik', 'y = kx + b da b grafikning y o‘qini kesish balandligi. x bir birlik ortganda y ning o‘zgarishi k ga teng. Ikki nuqtadan k ni topishda y lar ayirmasini x lar ayirmasiga bo‘ling.

Yechilgan misol
Grafik (1; 5) va (4; 11) nuqtalardan o‘tadi. k = (11 − 5)/(4 − 1) = 2. Birinchi nuqtani qo‘ysak, 5 = 2 × 1 + b, bundan b = 3.

O‘zingizni tekshiring
Ikkinchi nuqta uchun y = 2 × 4 + 3 = 11. Demak, ikkala nuqta ham chiziqda.', 4, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-ms-tariff', 'lu-start-ms-4');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-ms-4-test', 'lu-start-ms-4', 'Chiziqli funksiya va grafik · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-ms-4-test-1', 'lu-start-ms-4-test', 'y = 3x − 4 da x = 5 bo‘lsa, y qancha?', '[{"key": "A", "text": "−1"}, {"key": "B", "text": "11"}, {"key": "C", "text": "15"}, {"key": "D", "text": "19"}]', 'B', '3 × 5 − 4 = 11.', 1),
  ('lu-start-ms-4-test-2', 'lu-start-ms-4-test', 'y = −2x + 7 grafigi y o‘qini qaysi balandlikda kesadi?', '[{"key": "A", "text": "−2"}, {"key": "B", "text": "7"}, {"key": "C", "text": "2"}, {"key": "D", "text": "−7"}]', 'B', 'y o‘qida x = 0, y = 7.', 2),
  ('lu-start-ms-4-test-3', 'lu-start-ms-4-test', '(2; 3) va (6; 11) orqali o‘tgan chiziqning k qiymati qancha?', '[{"key": "A", "text": "2"}, {"key": "B", "text": "4"}, {"key": "C", "text": "8"}, {"key": "D", "text": "1"}]', 'A', 'k = (11 − 3)/(6 − 2) = 2.', 3),
  ('lu-start-ms-4-test-4', 'lu-start-ms-4-test', 'y = −3x + 2 da x ikki birlik ortsa, y qanday o‘zgaradi?', '[{"key": "A", "text": "3 ga kamayadi"}, {"key": "B", "text": "6 ga ortadi"}, {"key": "C", "text": "6 ga kamayadi"}, {"key": "D", "text": "2 ga ortadi"}]', 'C', 'O‘zgarish −3 × 2 = −6.', 4);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-ms-5', 'lu-start-ms-plan-2', '5-dars. To‘g‘ri burchakli uchburchak', 'To‘g‘ri burchak qarshisidagi eng uzun tomon gipotenuza. Katetlar a va b, gipotenuza c bo‘lsa, a² + b² = c². Yuzani ikki katet ko‘paytmasining yarmi orqali toping.

Yechilgan misol
Narvon devordan 5 m uzoqlikda turib, 12 m balandlikka yetadi. Devor va yer tik: narvon uzunligi √(5² + 12²) = √169 = 13 m.

O‘zingizni tekshiring
Gipotenuza berilgan bo‘lsa, katet kvadratini ayirish orqali topasiz: 13² − 12² = 25.', 5, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-ms-tariff', 'lu-start-ms-5');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-ms-5-test', 'lu-start-ms-5', 'To‘g‘ri burchakli uchburchak · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-ms-5-test-1', 'lu-start-ms-5-test', 'Katetlar 6 va 8 sm. Gipotenuza necha sm?', '[{"key": "A", "text": "7"}, {"key": "B", "text": "10"}, {"key": "C", "text": "12"}, {"key": "D", "text": "14"}]', 'B', '√(36 + 64) = 10.', 1),
  ('lu-start-ms-5-test-2', 'lu-start-ms-5-test', 'Gipotenuza 17, katet 8. Ikkinchi katet qancha?', '[{"key": "A", "text": "25"}, {"key": "B", "text": "9"}, {"key": "C", "text": "13"}, {"key": "D", "text": "15"}]', 'D', '√(289 − 64) = 15.', 2),
  ('lu-start-ms-5-test-3', 'lu-start-ms-5-test', 'Katetlari 5 va 12 sm bo‘lgan uchburchak yuzi necha sm²?', '[{"key": "A", "text": "17"}, {"key": "B", "text": "60"}, {"key": "C", "text": "30"}, {"key": "D", "text": "34"}]', 'C', '5 × 12 ÷ 2 = 30.', 3),
  ('lu-start-ms-5-test-4', 'lu-start-ms-5-test', 'Tomonlari 3 va 4 sm bo‘lgan to‘g‘ri to‘rtburchak diagonali qancha?', '[{"key": "A", "text": "7 sm"}, {"key": "B", "text": "6 sm"}, {"key": "C", "text": "12 sm"}, {"key": "D", "text": "5 sm"}]', 'D', 'Diagonal katetlari 3 va 4 bo‘lgan uchburchakning gipotenuzasi.', 4);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-ms-6', 'lu-start-ms-plan-2', '6-dars. Ehtimollik va qarama-qarshi hodisa', 'Natijalar teng imkoniyatli bo‘lsa, qulay natijalar sonini barcha mumkin bo‘lgan natijalar soniga bo‘ling. Hodisa ro‘y bermasligi ehtimoli 1 − P ga teng.

Yechilgan misol
Xaltada 3 oq va 5 qora shar bor. Tasodifiy bitta shar olinsa, oq shar ehtimoli 3/8. Oq chiqmasligi ehtimoli 1 − 3/8 = 5/8.

O‘zingizni tekshiring
Ikkinchi shar olinishidan oldin birinchisi qaytariladimi? Qaytarilmasa, xaltadagi jami sharlar soni ham o‘zgaradi.', 6, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-ms-tariff', 'lu-start-ms-6');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-ms-6-test', 'lu-start-ms-6', 'Ehtimollik va qarama-qarshi hodisa · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-ms-6-test-1', 'lu-start-ms-6-test', 'Oddiy olti yoqli kubik tashlandi. Juft son tushish ehtimoli qancha?', '[{"key": "A", "text": "25%"}, {"key": "B", "text": "75%"}, {"key": "C", "text": "50%"}, {"key": "D", "text": "33%"}]', 'C', '2, 4, 6 qulay: 3/6 = 50%.', 1),
  ('lu-start-ms-6-test-2', 'lu-start-ms-6-test', 'Hodisa ehtimoli 0,35. Uning ro‘y bermaslik ehtimoli qancha?', '[{"key": "A", "text": "0,75"}, {"key": "B", "text": "0,65"}, {"key": "C", "text": "1,35"}, {"key": "D", "text": "0,35"}]', 'B', '1 − 0,35 = 0,65.', 2),
  ('lu-start-ms-6-test-3', 'lu-start-ms-6-test', '5 oq va 5 ko‘k shardan bitta oq shar olindi va qaytarilmadi. Keyingi sharning oq bo‘lish ehtimoli qaysi?', '[{"key": "A", "text": "10 tadan 5"}, {"key": "B", "text": "9 tadan 5"}, {"key": "C", "text": "9 tadan 4"}, {"key": "D", "text": "10 tadan 4"}]', 'C', 'Jami 9 ta, oq 4 ta qoldi.', 3),
  ('lu-start-ms-6-test-4', 'lu-start-ms-6-test', 'Ikki adolatli tanga mustaqil tashlandi. Ikkalasi ham gerb tushish ehtimoli qancha?', '[{"key": "A", "text": "25%"}, {"key": "B", "text": "100%"}, {"key": "C", "text": "75%"}, {"key": "D", "text": "50%"}]', 'A', '1/2 × 1/2 = 1/4.', 4);
--> statement-breakpoint

INSERT INTO courses (id,code,title,status) VALUES
  ('lu-start-sat', 'LU-START-SAT', 'SAT Math', 'active');
--> statement-breakpoint

INSERT INTO tariffs (id,course_id,title,price_uzs,status) VALUES
  ('lu-start-sat-tariff', 'lu-start-sat', 'Boshlang‘ich darslar', 0, 'active');
--> statement-breakpoint

INSERT INTO learning_plans (id,course_id,title,status) VALUES
  ('lu-start-sat-plan', 'lu-start-sat', 'SAT Math · boshlang‘ich reja', 'active');
--> statement-breakpoint

INSERT INTO plan_sections (id,plan_id,title,position) VALUES
  ('lu-start-sat-plan-0', 'lu-start-sat-plan', 'Algebra and Advanced Math', 0);
--> statement-breakpoint

INSERT INTO plan_sections (id,plan_id,title,position) VALUES
  ('lu-start-sat-plan-1', 'lu-start-sat-plan', 'Problem-Solving and Data Analysis', 1);
--> statement-breakpoint

INSERT INTO plan_sections (id,plan_id,title,position) VALUES
  ('lu-start-sat-plan-2', 'lu-start-sat-plan', 'Geometry and Trigonometry', 2);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-sat-1', 'lu-start-sat-plan-0', '1-dars. Linear equations · chiziqli model', 'Inglizcha “initial fee” boshlang‘ich to‘lovni, “per hour” esa har bir soat uchun to‘lovni bildiradi. Avval o‘zgaruvchini birlik bilan belgilang. So‘ng doimiy qismga o‘zgaruvchi xarajatni qo‘shing.

Yechilgan misol
A bike rental costs $8 plus $3 per hour. For how many hours can you rent it for $26? Model: 8 + 3h = 26. Avval 8 ni ayiramiz: 3h = 18. Demak, h = 6 soat.

O‘zingizni tekshiring
h = 0 bo‘lganda formula $8 beradi. Shu usul boshlang‘ich to‘lov bilan soatlik tarifni adashtirmaslikka yordam beradi.', 1, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-sat-tariff', 'lu-start-sat-1');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-sat-1-test', 'lu-start-sat-1', 'Linear equations · chiziqli model · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-sat-1-test-1', 'lu-start-sat-1-test', 'A gym charges $12 plus $4 per visit. What is the cost of 5 visits?', '[{"key": "A", "text": "$32"}, {"key": "B", "text": "$60"}, {"key": "C", "text": "$28"}, {"key": "D", "text": "$20"}]', 'A', '12 + 4 × 5 = 32.', 1),
  ('lu-start-sat-1-test-2', 'lu-start-sat-1-test', 'If 7x + 5 = 40, what is x?', '[{"key": "A", "text": "4"}, {"key": "B", "text": "6"}, {"key": "C", "text": "7"}, {"key": "D", "text": "5"}]', 'D', 'Subtract 5, then divide 35 by 7.', 2),
  ('lu-start-sat-1-test-3', 'lu-start-sat-1-test', 'In C = 25 + 2m, m is miles driven. What does 2 represent?', '[{"key": "A", "text": "Cost per mile"}, {"key": "B", "text": "Total cost"}, {"key": "C", "text": "Total miles"}, {"key": "D", "text": "Initial fee"}]', 'A', 'It multiplies the number of miles.', 3),
  ('lu-start-sat-1-test-4', 'lu-start-sat-1-test', 'A tank starts with 50 liters and loses 3 liters per minute. How many liters remain after 8 minutes?', '[{"key": "A", "text": "42"}, {"key": "B", "text": "74"}, {"key": "C", "text": "24"}, {"key": "D", "text": "26"}]', 'D', '50 − 3 × 8 = 26.', 4);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-sat-2', 'lu-start-sat-plan-0', '2-dars. Quadratics · parabola cho‘qqisi', 'y = a(x − h)² + k ko‘rinishida cho‘qqi (h, k) nuqtada. a musbat bo‘lsa, cho‘qqi eng past nuqta. a manfiy bo‘lsa, cho‘qqi eng yuqori nuqta.

Yechilgan misol
A ball’s height is H(t) = −(t − 3)² + 16. Kvadrat eng kichik qiymati 0 ni t = 3 da oladi. Shunda balandlik eng katta: 16. “When” so‘ralsa javob 3, “maximum height” so‘ralsa 16.

O‘zingizni tekshiring
(x + 2)² ni (x − (−2))² deb o‘qing. Cho‘qqining birinchi koordinatasi −2.', 2, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-sat-tariff', 'lu-start-sat-2');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-sat-2-test', 'lu-start-sat-2', 'Quadratics · parabola cho‘qqisi · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-sat-2-test-1', 'lu-start-sat-2-test', 'What is the minimum value of (x − 4)² + 7?', '[{"key": "A", "text": "7"}, {"key": "B", "text": "4"}, {"key": "C", "text": "−4"}, {"key": "D", "text": "−7"}]', 'A', 'The square is zero at x = 4.', 1),
  ('lu-start-sat-2-test-2', 'lu-start-sat-2-test', 'At what x-value does −(x + 2)² + 9 reach its maximum?', '[{"key": "A", "text": "−2"}, {"key": "B", "text": "9"}, {"key": "C", "text": "2"}, {"key": "D", "text": "−9"}]', 'A', 'x + 2 = 0 at x = −2.', 2),
  ('lu-start-sat-2-test-3', 'lu-start-sat-2-test', 'What is the y-intercept value of y = (x − 3)² − 4?', '[{"key": "A", "text": "5"}, {"key": "B", "text": "9"}, {"key": "C", "text": "−4"}, {"key": "D", "text": "13"}]', 'A', 'Set x = 0: 9 − 4 = 5.', 3),
  ('lu-start-sat-2-test-4', 'lu-start-sat-2-test', 'How many distinct x-intercepts does y = (x − 1)² + 2 have?', '[{"key": "A", "text": "3"}, {"key": "B", "text": "0"}, {"key": "C", "text": "2"}, {"key": "D", "text": "1"}]', 'B', 'The graph stays at or above 2.', 4);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-sat-3', 'lu-start-sat-plan-1', '3-dars. Percent change · foizli o‘zgarish', '“Increased by p%” ifodasi qiymatni 1 + p/100 ga ko‘paytirishni anglatadi. “Decreased by p%” uchun ko‘paytiruvchi 1 − p/100. Foizli o‘zgarishni hisoblashda ayirmani boshlang‘ich qiymatga bo‘ling.

Yechilgan misol
A $60 jacket is discounted by 20%, then taxed at 10%. Chegirmadan keyin 60 × 0.80 = 48. Soliq yangi narxga tushadi: 48 × 1.10 = $52.80.

O‘zingizni tekshiring
20% chegirma va 20% oshirish bir-birini qoplamaydi: 100 × 0.8 × 1.2 = 96.', 3, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-sat-tariff', 'lu-start-sat-3');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-sat-3-test', 'lu-start-sat-3', 'Percent change · foizli o‘zgarish · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-sat-3-test-1', 'lu-start-sat-3-test', 'A price rises from $40 to $50. What is the percent increase?', '[{"key": "A", "text": "25%"}, {"key": "B", "text": "125%"}, {"key": "C", "text": "20%"}, {"key": "D", "text": "10%"}]', 'A', 'The increase is 10; 10 ÷ 40 = 25%.', 1),
  ('lu-start-sat-3-test-2', 'lu-start-sat-3-test', 'After a 15% discount, what is the price of an $80 item?', '[{"key": "A", "text": "$12"}, {"key": "B", "text": "$92"}, {"key": "C", "text": "$68"}, {"key": "D", "text": "$65"}]', 'C', '80 × 0.85 = 68.', 2),
  ('lu-start-sat-3-test-3', 'lu-start-sat-3-test', 'After a 20% increase, a town has 720 residents. What was its original population?', '[{"key": "A", "text": "700"}, {"key": "B", "text": "600"}, {"key": "C", "text": "864"}, {"key": "D", "text": "576"}]', 'B', 'Divide 720 by 1.20.', 3),
  ('lu-start-sat-3-test-4', 'lu-start-sat-3-test', 'A quantity doubles. By what percent did it increase?', '[{"key": "A", "text": "200%"}, {"key": "B", "text": "100%"}, {"key": "C", "text": "0%"}, {"key": "D", "text": "50%"}]', 'B', 'The change equals the entire original quantity.', 4);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-sat-4', 'lu-start-sat-plan-1', '4-dars. Mean and median · ma’lumotlarni o‘qish', '“Mean” qiymatlar yig‘indisini ularning soniga bo‘lish orqali topiladi. “Median” uchun qiymatlarni tartiblang va o‘rtadagini oling. Qiymatlar soni juft bo‘lsa, o‘rtadagi ikkitasining o‘rtachasini oling.

Yechilgan misol
Four delivery times are 12, 8, 10, and 30 minutes. Tartib: 8, 10, 12, 30. Median (10 + 12)/2 = 11. Mean (8 + 10 + 12 + 30)/4 = 15. Uzoq davom etgan bitta yetkazish o‘rtachani yuqoriga tortdi.

O‘zingizni tekshiring
30 o‘rniga 50 yozilsa, o‘rtadagi ikki qiymat o‘zgarmaydi. Mean esa 20/4 = 5 minutga ortadi.', 4, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-sat-tariff', 'lu-start-sat-4');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-sat-4-test', 'lu-start-sat-4', 'Mean and median · ma’lumotlarni o‘qish · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-sat-4-test-1', 'lu-start-sat-4-test', 'What is the median of 9, 2, 6, 4, 20?', '[{"key": "A", "text": "9"}, {"key": "B", "text": "6"}, {"key": "C", "text": "8.2"}, {"key": "D", "text": "4"}]', 'B', 'Sorted: 2, 4, 6, 9, 20.', 1),
  ('lu-start-sat-4-test-2', 'lu-start-sat-4-test', 'Five scores have a mean of 12. What is their sum?', '[{"key": "A", "text": "7"}, {"key": "B", "text": "48"}, {"key": "C", "text": "60"}, {"key": "D", "text": "17"}]', 'C', 'Sum = mean × count = 12 × 5.', 2),
  ('lu-start-sat-4-test-3', 'lu-start-sat-4-test', 'What is the median of 2, 4, 8, 18?', '[{"key": "A", "text": "4"}, {"key": "B", "text": "6"}, {"key": "C", "text": "9"}, {"key": "D", "text": "8"}]', 'B', 'The middle values are 4 and 8. Their mean is 6.', 3),
  ('lu-start-sat-4-test-4', 'lu-start-sat-4-test', 'In 1, 3, 5, 7, 9, the 9 is replaced by 19. How does the mean change?', '[{"key": "A", "text": "It increases by 2"}, {"key": "B", "text": "It increases by 10"}, {"key": "C", "text": "It stays the same"}, {"key": "D", "text": "It decreases by 2"}]', 'A', 'The sum rises by 10 across 5 values.', 4);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-sat-5', 'lu-start-sat-plan-2', '5-dars. Circles · aylana va doira', '“Circumference” aylana uzunligi C = 2πr, “area” doira yuzi A = πr². Diametr radiusdan ikki baravar katta. Javob “in terms of π” so‘ralsa, π belgisini qoldiring.

Yechilgan misol
A circular sign has diameter 10 inches. Radius 5 dyuym. Uzunligi 2π × 5 = 10π dyuym. Yuzi π × 5² = 25π kvadrat dyuym.

O‘zingizni tekshiring
Radius uch baravar oshsa, uzunlik uch baravar, yuza esa to‘qqiz baravar oshadi.', 5, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-sat-tariff', 'lu-start-sat-5');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-sat-5-test', 'lu-start-sat-5', 'Circles · aylana va doira · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-sat-5-test-1', 'lu-start-sat-5-test', 'A circle has radius 4. What is its area?', '[{"key": "A", "text": "16π"}, {"key": "B", "text": "8π"}, {"key": "C", "text": "32π"}, {"key": "D", "text": "4π"}]', 'A', 'π × 4² = 16π.', 1),
  ('lu-start-sat-5-test-2', 'lu-start-sat-5-test', 'A circle has circumference 18π. What is its radius?', '[{"key": "A", "text": "36"}, {"key": "B", "text": "6"}, {"key": "C", "text": "18"}, {"key": "D", "text": "9"}]', 'D', 'Divide 18π by 2π.', 2),
  ('lu-start-sat-5-test-3', 'lu-start-sat-5-test', 'If the radius doubles, by what factor does the area increase?', '[{"key": "A", "text": "2"}, {"key": "B", "text": "8"}, {"key": "C", "text": "1"}, {"key": "D", "text": "4"}]', 'D', 'Area is proportional to the square of the radius.', 3),
  ('lu-start-sat-5-test-4', 'lu-start-sat-5-test', 'A semicircle has radius 6. What is its area?', '[{"key": "A", "text": "6π"}, {"key": "B", "text": "12π"}, {"key": "C", "text": "18π"}, {"key": "D", "text": "36π"}]', 'C', 'Half of π × 6² is 18π.', 4);
--> statement-breakpoint

INSERT INTO lessons (id,section_id,title,description,position,status) VALUES
  ('lu-start-sat-6', 'lu-start-sat-plan-2', '6-dars. Right-triangle trigonometry · tomonlar nisbati', 'O‘tkir burchakni avval belgilab oling. “Opposite” uning qarshisidagi katet, “adjacent” yondosh katet, “hypotenuse” esa gipotenuza. sin = qarshi/gipotenuza, cos = yondosh/gipotenuza, tan = qarshi/yondosh.

Yechilgan misol
In a right triangle, the side opposite angle A is 5, the adjacent leg is 12, and the hypotenuse is 13. Shu A burchagi uchun sin A = 5/13, cos A = 12/13, tan A = 5/12.

O‘zingizni tekshiring
Ikkinchi o‘tkir burchakka o‘tsangiz, katetlarning vazifasi almashadi. Gipotenuza o‘sha tomonligicha qoladi.', 6, 'published');
--> statement-breakpoint

INSERT INTO tariff_lessons (tariff_id,lesson_id) VALUES
  ('lu-start-sat-tariff', 'lu-start-sat-6');
--> statement-breakpoint

INSERT INTO quizzes (id,lesson_id,title,status) VALUES
  ('lu-start-sat-6-test', 'lu-start-sat-6', 'Right-triangle trigonometry · tomonlar nisbati · 4 savol', 'published');
--> statement-breakpoint

INSERT INTO questions (id,quiz_id,prompt,options_json,answer_key,explanation,position) VALUES
  ('lu-start-sat-6-test-1', 'lu-start-sat-6-test', 'For angle B, the opposite side is 6 and the hypotenuse is 10. What is sin B?', '[{"key": "A", "text": "0.75"}, {"key": "B", "text": "1.6"}, {"key": "C", "text": "0.8"}, {"key": "D", "text": "0.6"}]', 'D', '6 ÷ 10 = 0.6.', 1),
  ('lu-start-sat-6-test-2', 'lu-start-sat-6-test', 'For angle A, the adjacent leg is 8 and the opposite leg is 6. What is tan A?', '[{"key": "A", "text": "0.75"}, {"key": "B", "text": "0.6"}, {"key": "C", "text": "0.8"}, {"key": "D", "text": "1.25"}]', 'A', 'Divide opposite by adjacent: 6 ÷ 8 = 0.75.', 2),
  ('lu-start-sat-6-test-3', 'lu-start-sat-6-test', 'In a right triangle, cos A = 0.8 and the hypotenuse is 15. What is the adjacent leg?', '[{"key": "A", "text": "12"}, {"key": "B", "text": "18.75"}, {"key": "C", "text": "3"}, {"key": "D", "text": "9"}]', 'A', 'Adjacent = 0.8 × 15 = 12.', 3),
  ('lu-start-sat-6-test-4', 'lu-start-sat-6-test', 'Angles A and B are the acute angles of a right triangle. If sin A = 0.3, what is cos B?', '[{"key": "A", "text": "0.3"}, {"key": "B", "text": "1.3"}, {"key": "C", "text": "0.7"}, {"key": "D", "text": "0.09"}]', 'A', 'The side opposite A is adjacent to B, with the same hypotenuse.', 4);