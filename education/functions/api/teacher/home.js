import { json } from "../../../_lib/auth.js";

export async function onRequestGet({ env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "teacher") return json({ error: "Bu bo‘lim faqat o‘qituvchi uchun." }, 403);
  if (user.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);

  const groups = await env.DB.prepare(
    `SELECT g.id, g.title, g.schedule_text AS schedule, c.title AS courseTitle,
            COUNT(e.id) AS activeStudents
     FROM group_teachers gt
     JOIN student_groups g ON g.id = gt.group_id
     JOIN courses c ON c.id = g.course_id
     LEFT JOIN enrollments e ON e.group_id = g.id AND e.status = 'active'
          AND (e.ends_on IS NULL OR e.ends_on >= date('now'))
     WHERE gt.teacher_id = ? AND g.status = 'active'
     GROUP BY g.id
     ORDER BY g.title`
  ).bind(user.id).all();

  return json({ groups: groups.results || [] });
}
