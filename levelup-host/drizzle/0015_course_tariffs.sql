INSERT OR IGNORE INTO courses (id, code, title, description, status)
VALUES ('lu-start-basic', 'LU-START-BASIC', 'Boshlang‘ich matematika', 'Boshlang‘ich matematika kursi', 'active');
--> statement-breakpoint

UPDATE tariffs SET status = 'inactive' WHERE id IN ('lu-start-ms-tariff', 'lu-start-sat-tariff');
--> statement-breakpoint

INSERT OR IGNORE INTO tariffs (id, course_id, title, description, price_uzs, duration_days, status)
SELECT 'lu-' || c.code || '-premium-3d', c.id, 'Online Premium · 3 kun/hafta',
       'Guruh bilan dars · haftasiga 3 kun · har dars 2 soat',
       CASE c.code WHEN 'LU-START-MS' THEN 349000 WHEN 'LU-START-SAT' THEN 549000 ELSE 299000 END, 30, 'active'
FROM courses c WHERE c.code IN ('LU-START-MS', 'LU-START-SAT', 'LU-START-BASIC');
--> statement-breakpoint

INSERT OR IGNORE INTO tariffs (id, course_id, title, description, price_uzs, duration_days, status)
SELECT 'lu-' || c.code || '-premium-7d', c.id, 'Online Premium · 7 kun/hafta',
       'Guruh bilan dars · haftasiga 7 kun · har dars 2 soat',
       CASE c.code WHEN 'LU-START-MS' THEN 549000 WHEN 'LU-START-SAT' THEN 749000 ELSE 399000 END, 30, 'active'
FROM courses c WHERE c.code IN ('LU-START-MS', 'LU-START-SAT', 'LU-START-BASIC');
--> statement-breakpoint

INSERT OR IGNORE INTO tariffs (id, course_id, title, description, price_uzs, duration_days, status)
SELECT 'lu-' || c.code || '-vip-3d', c.id, 'Online VIP Intensiv · 3 kun/hafta',
       'Intensiv individual darslar · haftasiga 3 kun · har dars 2 soat', 4000000, 30, 'active'
FROM courses c WHERE c.code IN ('LU-START-MS', 'LU-START-SAT', 'LU-START-BASIC');
--> statement-breakpoint

INSERT OR IGNORE INTO tariffs (id, course_id, title, description, price_uzs, duration_days, status)
SELECT 'lu-' || c.code || '-vip-7d', c.id, 'Online VIP Intensiv · 7 kun/hafta',
       'Intensiv individual darslar · haftasiga 7 kun · har dars 2 soat', 4000000, 30, 'active'
FROM courses c WHERE c.code IN ('LU-START-MS', 'LU-START-SAT', 'LU-START-BASIC');
--> statement-breakpoint

INSERT OR IGNORE INTO learning_plans (id, course_id, title, description, status)
SELECT 'lu-start-basic-plan', id, 'Boshlang‘ich matematika · o‘quv reja', 'Kurs mavzulari uchun reja', 'active'
FROM courses WHERE code = 'LU-START-BASIC';
--> statement-breakpoint

INSERT OR IGNORE INTO plan_sections (id, plan_id, title, position)
VALUES ('lu-start-basic-plan-0', 'lu-start-basic-plan', 'Asosiy matematika', 0);