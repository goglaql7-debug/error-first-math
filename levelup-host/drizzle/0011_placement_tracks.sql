ALTER TABLE placement_questions ADD COLUMN track TEXT NOT NULL DEFAULT 'legacy';
--> statement-breakpoint
ALTER TABLE placement_results ADD COLUMN track TEXT NOT NULL DEFAULT 'legacy';
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-01','348 + 275 = ?','623','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-02','900 − 467 = ?','433','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-03','24 × 15 = ?','360','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-04','864 ÷ 12 = ?','72','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-05','6 + 4 × 7 = ?','34','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-06','(18 − 6) ÷ 3 + 5 = ?','9','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-07','7² − 3² = ?','40','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-08','−8 + 13 = ?','5','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-09','3 − (−7) = ?','10','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-10','−4 × (−6) = ?','24','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-11','3,75 + 1,8 = ?','5.55','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-12','5 − 2,46 = ?','2.54','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-13','0,6 × 0,4 = ?','0.24','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-14','4,8 ÷ 0,6 = ?','8','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-15','2,7 metr necha santimetr?','270','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-16','Bir soat-u 45 daqiqa jami necha daqiqa?','105','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-17','36 va 48 ning eng katta umumiy bo‘luvchisi nechaga teng?','12','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-18','6 va 8 ning eng kichik umumiy karralisi nechaga teng?','24','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-19','47 ni 6 ga bo‘lgandagi qoldiqni toping.','5','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-20','60 ning 3/5 qismi nechaga teng?','36','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-21','1/2 + 1/4 ni o‘nli kasrda yozing.','0.75','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-22','5/6 − 1/3 ni o‘nli kasrda yozing.','0.5','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-23','0,35 necha foiz?','35','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-24','240 ning 15 foizi qancha?','36','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-25','80 000 so‘mlik sumka 25% arzonlashdi. Yangi narxi necha so‘m?','60000','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-26','Bir sonning 20 foizi 18. Sonni toping.','90','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-27','Qizil va ko‘k sharlar nisbati 3:5. Jami 40 shar bo‘lsa, nechtasi ko‘k?','25','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-28','4 daftar 18 000 so‘m. Shu narxda 6 daftar necha so‘m?','27000','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-29','Mashina 3 soatda 210 km yurdi. O‘rtacha tezligi necha km/soat?','70','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-30','8, 11 va 17 sonlarining arifmetik o‘rtachasini toping.','12','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-31','3, 5, 7, 12, 14 sonlarining medianasini toping.','7','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-32','x + 14 = 31. x ni toping.','17','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-33','5x − 7 = 28. x ni toping.','7','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-34','3(x + 2) = 27. x ni toping.','7','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-35','a = −2 bo‘lsa, a² − 3a ni hisoblang.','10','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-36','Ketma-ketlik har safar 7 taga ortadi: 4, 11, 18, … Oltinchi hadni toping.','39','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-37','Tomonlari 8 va 13 sm bo‘lgan to‘g‘ri to‘rtburchakning perimetri necha sm?','42','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-38','Perimetri 36 sm bo‘lgan kvadratning yuzi necha sm²?','81','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-39','Uchburchakning asosi 12 sm, unga tushirilgan balandligi 5 sm. Yuzi necha sm²?','30','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-40','Uchburchakning ikkita burchagi 48° va 67°. Uchinchi burchagi necha gradus?','65','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-41','Qirralari 2, 3 va 7 sm bo‘lgan to‘g‘ri burchakli qutining hajmi necha sm³?','42','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-42','Qopda 3 oq va 7 qora shar bor. Tasodifan olingan shar oq bo‘lish ehtimoli necha foiz?','30','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-43','Narx avval 20% oshdi, keyin yangi narx 20% kamaydi. Dastlabki 100 000 so‘mdan necha so‘m qoldi?','96000','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-44','Ota va o‘g‘il yoshlarining yig‘indisi 48. Ota o‘g‘lidan 3 baravar katta. O‘g‘il necha yoshda?','12','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('basic-45','Bakning 3/4 qismida 45 litr suv bor. Bakni to‘ldirish uchun yana necha litr kerak?','15','basic');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-01','2⁵ × 2³ ÷ 2⁴ ni hisoblang.','16','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-02','√144 + √81 ni toping.','21','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-03','|−7| − |3 − 8| ni hisoblang.','2','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-04','x = 5 bo‘lganda (x² − 9)/(x − 3) ni hisoblang.','8','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-05','4x − 3 = 2x + 11 tenglamani yeching.','7','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-06','5 − 2x > −4 tengsizlikning eng katta butun yechimini toping.','4','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-07','x² − 7x + 10 = 0 tenglamaning katta ildizini toping.','5','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-08','3x² − 12x + 9 = 0 ildizlarining yig‘indisini toping.','4','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-09','2x² + 3x − 5 = 0 tenglamaning diskriminantini toping.','49','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-10','x + y = 9 va 2x − y = 3 bo‘lsa, x ni toping.','4','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-11','|2x − 3| = 7 tenglama ildizlarining ko‘paytmasini toping.','-10','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-12','√(x + 5) = 4 tenglamani yeching.','11','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-13','3 ning (x − 1)-darajasi 81 ga teng. x ni toping.','5','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-14','log₂(32) + log₃(9) ni hisoblang.','7','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-15','Arifmetik progressiyada a₁ = 7, d = −2. a₉ ni toping.','-9','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-16','1 dan 29 gacha bo‘lgan toq sonlar yig‘indisini toping.','225','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-17','Geometrik progressiyada b₁ = 3, q = 2. Dastlabki 5 had yig‘indisini toping.','93','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-18','f(x) = 2x² − x. f(−3) ni toping.','21','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-19','f(x) = 3x + 1 va g(x) = x². g(f(2)) ni toping.','49','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-20','y = x² − 6x + 14 funksiyaning eng kichik qiymatini toping.','5','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-21','√(12 − 3x) ifoda aniqlangan eng katta haqiqiy x ni toping.','4','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-22','(−1; 2) va (3; 10) orqali o‘tgan chiziqning burchak koeffitsiyentini toping.','2','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-23','(−2; 1) va (4; 9) nuqtalar orasidagi masofani toping.','10','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-24','(3; −2) va (4; 5) vektorlarning skalyar ko‘paytmasini toping.','2','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-25','O‘tkir α burchak uchun sin α = 3/5. 10 cos α ni toping.','8','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-26','2 sin 30° + 4 cos 60° ni hisoblang.','3','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-27','[0°; 360°] oraliqda sin x = 1/2 tenglamaning nechta yechimi bor?','2','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-28','Katetlari 9 va 12 sm bo‘lgan uchburchak gipotenuzasi necha sm?','15','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-29','Tomonlari 5, 5 va 6 sm bo‘lgan uchburchak yuzi necha sm²?','12','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-30','O‘xshash uchburchaklar mos tomonlarining nisbati 2:3. Kichigining yuzi 20 bo‘lsa, kattasining yuzini toping.','45','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-31','Radiusi 6 sm bo‘lgan aylananing 120° li yoyi uzunligi kπ sm. k ni toping.','4','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-32','Trapetsiyaning asoslari 8 va 14 sm, balandligi 5 sm. Yuzi necha sm²?','55','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-33','Silindr radiusi 3 sm, balandligi 7 sm. Hajmi kπ sm³ bo‘lsa, k ni toping.','63','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-34','Muntazam ko‘pburchakning tashqi burchagi 24°. Tomonlari sonini toping.','15','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-35','7 nafar o‘quvchidan 2 nafar vakilni necha usulda tanlash mumkin?','21','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-36','1, 2, 3, 4 raqamlaridan raqamlar takrorlanmasdan nechta uch xonali son tuziladi?','24','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-37','Ikkita odil kubik tashlanadi. Yig‘indi 7 bo‘ladigan tartibli natijalar soni nechta?','6','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-38','Guruhda 18 kishi ingliz, 14 kishi rus tilini biladi, 6 kishi ikkalasini ham biladi. Kamida bittasini biladiganlar nechta?','26','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-39','f(x) = x³ − 4x bo‘lsa, f′(2) ni toping.','8','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-40','y = x² grafigiga x = 3 da o‘tkazilgan urinmaning y o‘qi bilan kesishish ordinatasini toping.','-9','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-41','0 dan 3 gacha (2x + 1) funksiyaning aniq integralini hisoblang.','12','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-42','x² − 2ax + 16 = 0 yagona haqiqiy ildizga ega. a ning musbat qiymatini toping.','4','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-43','1/(x − 1) + 1/(x + 1) = 3/4 tenglamaning musbat ildizini toping.','3','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-44','x + y = 12 bo‘lgan haqiqiy sonlar uchun xy ning eng katta qiymatini toping.','36','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('milliy-45','y = 4x − x² parabolasi va x o‘qi orasidagi chegaralangan soha yuzini 3 ga ko‘paytiring.','32','milliy');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-01','A taxi charges $4 plus $2 per mile. What is the fare in dollars for 7 miles?','18','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-02','If 3x + 8 = 29, what is x?','7','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-03','A class has 30 students. If 40% ride the bus, how many ride the bus?','12','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-04','A recipe uses 3 cups of flour for 8 servings. How many cups are needed for 20 servings?','7.5','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-05','The line y = 5x − 12 crosses the y-axis at (0, b). What is b?','-12','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-06','A cyclist travels 54 kilometers in 2.25 hours. What is the average speed in kilometers per hour?','24','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-07','If f(x) = 4 − 3x, what is f(−2)?','10','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-08','What is the mean of 6, 8, 9, and 13?','9','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-09','The angles of a triangle measure x°, 2x°, and 3x°. What is x?','30','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-10','Sales increased from 80 units to 100 units. What was the percent increase?','25','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-11','An item costs $60 after a 25% discount. What was its original price in dollars?','80','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-12','A line passes through (2, 3) and (6, 15). What is its slope?','3','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-13','If 2x + y = 13 and x − y = 2, what is y?','3','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-14','A gym charges $20 to join and $8 per visit. With a budget of $75, what is the maximum whole number of visits?','6','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-15','If 4(x − 2) = 2(x + 5), what is x?','9','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-16','The data set 3, 6, 8, 12, k has a mean of 8. What is k?','11','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-17','A bag contains 5 red and 15 blue tiles. What is the probability of drawing a red tile, as a decimal?','0.25','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-18','A random sample of 80 students includes 28 who bike to school. Using this sample, how many of the school''s 600 students are estimated to bike?','210','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-19','For a scatterplot, the line of best fit is y = 1.6x + 12. What value of y does it predict when x = 20?','44','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-20','A rectangle has perimeter 54 inches and width 9 inches. What is its area in square inches?','162','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-21','If x² − 11x + 24 = 0, what is the smaller solution?','3','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-22','A population starts at 500 and grows by 10% each year. What is the population after 2 years?','605','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-23','A machine loses 20% of its value each year. What decimal multiplier represents one year of depreciation?','0.8','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-24','In the model h(t) = −5t² + 20t + 2, what is the maximum height?','22','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-25','A circle has equation (x − 4)² + (y + 1)² = 49. What is its diameter?','14','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-26','A right triangle has hypotenuse 17 and one leg 8. What is the length of the other leg?','15','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-27','Two similar rectangles have widths 4 and 10. If the smaller rectangle''s area is 24, what is the larger rectangle''s area?','150','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-28','A cylinder has volume 100π and radius 5. What is its height?','4','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-29','A square has area 72. Its diagonal has length d. What is d?','12','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-30','Line A has slope 2/3. What is the slope of a line perpendicular to A? Give a decimal.','-1.5','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-31','The system y = 3x + 4 and y = ax − 7 has no solution. What is a?','3','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-32','If (x − 2)(x + k) = x² + 5x − 14 for every x, what is k?','7','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-33','The equation x² + bx + 36 = 0 has exactly one real solution. What is the positive value of b?','12','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-34','A parabola has zeros 2 and 8 and passes through (0, 32). What is its y-value at x = 5?','-18','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-35','If g(x) = 2x − 1 and f(x) = x² + 3, what is f(g(4))?','52','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-36','A container holds 3 liters of a 20% salt solution. How many liters of water must be added to obtain a 12% salt solution? Assume volumes add.','2','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-37','A line passes through (−2, 7) and has slope −3. At what x-value does it cross the x-axis? Give a fraction.','1/3','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-38','A sector has central angle 72° in a circle of radius 10. Its area is kπ. What is k?','20','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-39','Of 40 students, 24 play soccer. Of those who play soccer, 9 also play chess. Among soccer players, what fraction play chess?','3/8','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-40','A model predicts 85 sales for a store that actually made 92 sales. What is the residual (actual minus predicted)?','7','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-41','A box measures 2 feet by 3 feet by 1 foot. What is its volume in cubic inches? (1 foot = 12 inches.)','10368','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-42','The function P(t) = 12 × 2^(t/4) gives a culture''s size after t hours. How many hours does it take the culture to reach 96?','12','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-43','A ball''s height is h(t) = −t² + 6t + 7. At what positive value of t does it reach height 0?','7','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-44','A store''s profit is P(x) = −2x² + 80x − 300 dollars. What is the maximum profit in dollars?','500','sat');
--> statement-breakpoint
INSERT INTO placement_questions(id,prompt,answer,track) VALUES ('sat-45','For x > 0, the equation √(x + 6) = x has one solution. What is it?','3','sat');