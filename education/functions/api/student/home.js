import { json } from "../../../_lib/auth.js";

export async function onRequestGet({ env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "student") return json({ error: "Bu bo‘lim faqat o‘quvchi uchun." }, 403);
  if (user.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);

  const enrollments = await env.DB.prepare(
    `SELECT e.id, e.course_id AS courseId, e.tariff_id AS tariffId, e.ends_on AS endsOn,
            c.title AS courseTitle, t.title AS tariffTitle, g.title AS groupTitle
     FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     JOIN tariffs t ON t.id = e.tariff_id
     LEFT JOIN student_groups g ON g.id = e.group_id
     WHERE e.student_id = ? AND e.status = 'active'
       AND (e.ends_on IS NULL OR e.ends_on >= date('now'))
       AND c.status = 'active' AND t.status = 'active'
     ORDER BY e.created_at DESC`
  ).bind(user.id).all();

  const cards = [];
  for (const enrollment of enrollments.results || []) {
    const lessonRows = await env.DB.prepare(
      `SELECT l.id, l.title, l.description,
              COALESCE(lp.status, 'locked') AS progressStatus,
              lp.best_score AS bestScore,
              l.required_score AS requiredScore
       FROM tariff_lessons tl
       JOIN lessons l ON l.id = tl.lesson_id
       JOIN plan_sections ps ON ps.id = l.section_id
       JOIN learning_plans p ON p.id = ps.plan_id AND p.course_id = ?
       LEFT JOIN lesson_progress lp ON lp.enrollment_id = ? AND lp.lesson_id = l.id
       WHERE tl.tariff_id = ? AND l.status = 'published' AND p.status = 'active'
       ORDER BY ps.position, l.position`
    ).bind(enrollment.courseId, enrollment.id, enrollment.tariffId).all();

    cards.push({
      enrollmentId: enrollment.id,
      courseId: enrollment.courseId,
      courseTitle: enrollment.courseTitle,
      tariffTitle: enrollment.tariffTitle,
      endsOn: enrollment.endsOn,
      groupTitle: enrollment.groupTitle,
      lessons: lessonRows.results || [],
    });
  }

  return json({ courses: cards });
}
