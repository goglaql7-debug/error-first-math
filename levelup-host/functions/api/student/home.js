import { json } from "../../_lib/auth.js";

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
              CASE
                WHEN lp.status = 'completed' AND lp.best_score >= l.required_score THEN 'completed'
                WHEN lp.status = 'in_progress' THEN 'in_progress'
                WHEN NOT EXISTS (
                  SELECT 1
                  FROM tariff_lessons previous_access
                  JOIN lessons previous_lesson ON previous_lesson.id = previous_access.lesson_id
                  JOIN plan_sections previous_section ON previous_section.id = previous_lesson.section_id
                  LEFT JOIN lesson_progress previous_progress
                    ON previous_progress.enrollment_id = e.id AND previous_progress.lesson_id = previous_lesson.id
                  WHERE previous_access.tariff_id = e.tariff_id
                    AND previous_section.plan_id = p.id
                    AND (previous_section.position < ps.position OR
                         (previous_section.position = ps.position AND previous_lesson.position < l.position))
                    AND (COALESCE(previous_progress.status, 'locked') != 'completed'
                         OR COALESCE(previous_progress.best_score, -1) < previous_lesson.required_score)
                ) THEN 'available'
                ELSE 'locked'
              END AS progressStatus,
              lp.best_score AS bestScore,
              l.required_score AS requiredScore,
              l.video_key IS NOT NULL AS hasVideo,
              (SELECT q.id FROM quizzes q WHERE q.lesson_id = l.id AND q.status = 'published' ORDER BY q.rowid LIMIT 1) AS quizId
       FROM tariff_lessons tl
       JOIN lessons l ON l.id = tl.lesson_id
       JOIN plan_sections ps ON ps.id = l.section_id
       JOIN learning_plans p ON p.id = ps.plan_id AND p.course_id = ?
       JOIN enrollments e ON e.id = ?
       LEFT JOIN lesson_progress lp ON lp.enrollment_id = e.id AND lp.lesson_id = l.id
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
      lessons: (lessonRows.results || []).map(lesson => lesson.progressStatus === "locked" ? { ...lesson, description: "" } : lesson),
    });
  }

  const [attStats, openErrors] = await Promise.all([
    env.DB.prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN a.status IN ('present', 'late') THEN 1 ELSE 0 END) AS attended
       FROM attendance a
       JOIN enrollments e ON e.id = a.enrollment_id
       WHERE e.student_id = ?`
    ).bind(user.id).first(),
    env.DB.prepare(
      `WITH events AS (
         SELECT a.question_id AS qid, a.is_correct AS ok, t.completed_at AS at, 1 AS src
         FROM quiz_attempt_answers a
         JOIN quiz_attempts t ON t.id = a.attempt_id
         JOIN enrollments e ON e.id = t.enrollment_id
         WHERE e.student_id = ?
         UNION ALL
         SELECT p.question_id, p.is_correct, p.created_at, 2
         FROM practice_attempts p WHERE p.student_id = ?
       ), latest AS (
         SELECT qid, ok, ROW_NUMBER() OVER (PARTITION BY qid ORDER BY at DESC, src DESC) AS rn
         FROM events
       ) SELECT COUNT(*) AS n FROM latest WHERE rn = 1 AND ok = 0`
    ).bind(user.id, user.id).first(),
  ]);

  return json({
    courses: cards,
    summary: {
      attendanceTotal: attStats?.total || 0,
      attendanceAttended: attStats?.attended || 0,
      openErrorCount: openErrors?.n || 0,
    },
  });
}

