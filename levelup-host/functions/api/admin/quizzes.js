import { json, newId, readJson, requireSameOrigin } from "../../_lib/auth.js";

async function canManageLesson(env, user, lessonId) {
  if (user.role === "leader" && !user.must_change_password) return true;
  if (user.role !== "teacher" || user.must_change_password) return false;
  const assigned = await env.DB.prepare(
    `SELECT 1 FROM lessons l
     JOIN plan_sections s ON s.id = l.section_id
     JOIN learning_plans p ON p.id = s.plan_id
     JOIN student_groups g ON g.course_id = p.course_id
     JOIN group_teachers gt ON gt.group_id = g.id
     WHERE l.id = ? AND gt.teacher_id = ? AND g.status = 'active'
     LIMIT 1`
  ).bind(lessonId, user.id).first();
  return Boolean(assigned);
}

export async function onRequestGet({ env, data, request }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(user.role) || user.must_change_password) return json({ error: "Testlar bo‘limiga ruxsat yo‘q." }, 403);

  const lessonId = new URL(request.url).searchParams.get("lessonId");
  const result = user.role === "leader"
    ? await env.DB.prepare(
        `SELECT q.id, q.lesson_id AS lessonId, l.title AS lessonTitle,
                q.title, q.required_score AS requiredScore, q.status,
                (SELECT COUNT(*) FROM questions x WHERE x.quiz_id = q.id) AS questionCount
         FROM quizzes q JOIN lessons l ON l.id = q.lesson_id
         WHERE (? IS NULL OR q.lesson_id = ?)
         ORDER BY l.title, q.title`
      ).bind(lessonId, lessonId).all()
    : await env.DB.prepare(
        `SELECT q.id, q.lesson_id AS lessonId, l.title AS lessonTitle,
                q.title, q.required_score AS requiredScore, q.status,
                (SELECT COUNT(*) FROM questions x WHERE x.quiz_id = q.id) AS questionCount
         FROM quizzes q JOIN lessons l ON l.id = q.lesson_id
         JOIN plan_sections s ON s.id = l.section_id
         JOIN learning_plans p ON p.id = s.plan_id
         WHERE EXISTS (SELECT 1 FROM group_teachers gt JOIN student_groups g ON g.id=gt.group_id
                       WHERE gt.teacher_id = ? AND g.course_id = p.course_id AND g.status = 'active')
           AND (? IS NULL OR q.lesson_id = ?)
         ORDER BY l.title, q.title`
      ).bind(user.id, lessonId, lessonId).all();
  return json({ quizzes: result.results || [] });
}

export async function onRequestPost({ request, env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(user.role) || user.must_change_password) return json({ error: "Test yaratish uchun ruxsat yo‘q." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const lessonId = typeof body?.lessonId === "string" ? body.lessonId : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const requiredScore = Number.isInteger(body?.requiredScore) ? body.requiredScore : 70;
  if (title.length < 2 || title.length > 160 || requiredScore < 0 || requiredScore > 100) {
    return json({ error: "Test ma’lumotlarini tekshiring." }, 400);
  }
  if (!await canManageLesson(env, user, lessonId)) return json({ error: "Bu darsga test qo‘sha olmaysiz." }, 403);

  const existing = await env.DB.prepare("SELECT id FROM quizzes WHERE lesson_id = ? LIMIT 1").bind(lessonId).first();
  if (existing) return json({ error: "Bu dars uchun test yaratilgan. Bitta darsga bitta test biriktiriladi." }, 409);

  const id = newId();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO quizzes (id, lesson_id, title, required_score, status) VALUES (?, ?, ?, ?, 'draft')")
      .bind(id, lessonId, title, requiredScore),
    env.DB.prepare("UPDATE lessons SET required_score = ? WHERE id = ?")
      .bind(requiredScore, lessonId),
  ]);
  return json({ id, title, lessonId, requiredScore, status: "draft" }, 201);
}

