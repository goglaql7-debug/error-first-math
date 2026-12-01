import { json } from "../../_lib/auth.js";

export async function onRequestGet({ env, data, request }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (data.user.role !== "leader" || data.user.must_change_password) {
    return json({ error: "Bu bo‘lim faqat rahbar uchun." }, 403);
  }

  const url = new URL(request.url);
  const role = url.searchParams.get("role");
  if (role && !["student", "teacher"].includes(role)) return json({ error: "Rol noto‘g‘ri." }, 400);

  const rows = await env.DB.prepare(
    `SELECT u.id, u.login, u.full_name AS fullName, u.role, u.status,
            e.id AS enrollmentId, e.period_number AS periodNumber, e.ends_on AS endsOn,
            c.title AS courseTitle, t.title AS tariffTitle, g.title AS groupTitle
     FROM users u
     LEFT JOIN enrollments e ON e.student_id = u.id AND e.status = 'active'
     LEFT JOIN courses c ON c.id = e.course_id
     LEFT JOIN tariffs t ON t.id = e.tariff_id
     LEFT JOIN student_groups g ON g.id = e.group_id
     WHERE u.role IN ('student', 'teacher') AND u.is_archived = 0
       AND (? IS NULL OR u.role = ?)
     ORDER BY u.full_name COLLATE NOCASE
     LIMIT 500`
  ).bind(role || null, role || null).all();

  return json({ users: rows.results || [] });
}

