import { json, newId, readJson, requireSameOrigin } from "../../_lib/auth.js";

async function canManageQuiz(env, user, quizId) {
  if (user.role === "leader" && !user.must_change_password) return true;
  if (user.role !== "teacher" || user.must_change_password) return false;
  return Boolean(await env.DB.prepare(
    `SELECT 1 FROM quizzes q
     JOIN lessons l ON l.id=q.lesson_id
     JOIN plan_sections s ON s.id=l.section_id
     JOIN learning_plans p ON p.id=s.plan_id
     JOIN student_groups g ON g.course_id=p.course_id
     JOIN group_teachers gt ON gt.group_id=g.id
     WHERE q.id=? AND gt.teacher_id=? AND g.status='active' LIMIT 1`
  ).bind(quizId, user.id).first());
}

export async function onRequestGet({ env, data, request }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(user.role) || user.must_change_password) return json({ error: "Savollarni ko‘rishga ruxsat yo‘q." }, 403);
  const quizId = new URL(request.url).searchParams.get("quizId");
  if (!quizId || !await canManageQuiz(env, user, quizId)) return json({ error: "Test topilmadi." }, 404);
  const rows = await env.DB.prepare(
    "SELECT id, prompt, options_json AS optionsJson, answer_key AS answerKey, explanation, error_type AS errorType, position FROM questions WHERE quiz_id=? ORDER BY position"
  ).bind(quizId).all();
  return json({ questions: (rows.results||[]).map(q=>({...q,options:JSON.parse(q.optionsJson)})) });
}

export async function onRequestPost({ request, env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(user.role) || user.must_change_password) return json({ error: "Savol qo‘shishga ruxsat yo‘q." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const quizId = typeof body?.quizId === "string" ? body.quizId : "";
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  const explanation = typeof body?.explanation === "string" ? body.explanation.trim() : "";
  const options = Array.isArray(body?.options) ? body.options : [];
  const answerKey = typeof body?.answerKey === "string" ? body.answerKey : "";
  const errorType = ["calculation", "rule", "reading", "time"].includes(body?.errorType) ? body.errorType : null;
  if (!await canManageQuiz(env, user, quizId)) return json({ error: "Bu testga savol qo‘sha olmaysiz." }, 403);
  if (prompt.length < 3 || prompt.length > 2000 || explanation.length > 4000 || options.length < 2 || options.length > 6 ||
      options.some(o=>!o||typeof o.key!=="string"||typeof o.text!=="string"||o.key.length>20||o.text.trim().length<1||o.text.length>500) ||
      new Set(options.map(o=>o.key)).size!==options.length || !options.some(o=>o.key===answerKey)) {
    return json({ error: "Savol, javob variantlari yoki to‘g‘ri javobni tekshiring." }, 400);
  }

  const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM questions WHERE quiz_id=?").bind(quizId).first();
  if ((count?.total||0)>=100) return json({ error: "Bitta testga 100 tadan ko‘p savol qo‘shib bo‘lmaydi." }, 400);
  const id = newId();
  await env.DB.prepare(
    "INSERT INTO questions (id, quiz_id, prompt, options_json, answer_key, explanation, error_type, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(id,quizId,prompt,JSON.stringify(options),answerKey,explanation,errorType,count?.total||0).run();
  return json({ id }, 201);
}

export async function onRequestDelete({ request, env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(user.role) || user.must_change_password) {
    return json({ error: "Ruxsat yo‘q." }, 403);
  }
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const questionId = new URL(request.url).searchParams.get("id") || "";
  const question = await env.DB.prepare(
    "SELECT id, quiz_id AS quizId FROM questions WHERE id = ?"
  ).bind(questionId).first();
  if (!question || !await canManageQuiz(env, user, question.quizId)) {
    return json({ error: "Savol topilmadi yoki ruxsat yo‘q." }, 404);
  }

  const used = await env.DB.prepare(
    `SELECT 1 FROM quiz_attempt_answers WHERE question_id = ?
     UNION ALL
     SELECT 1 FROM practice_attempts WHERE question_id = ? LIMIT 1`
  ).bind(questionId, questionId).first();
  if (used) return json({ error: "Bu savolda natijalar mavjud, shuning uchun uni o‘chirib bo‘lmaydi." }, 409);

  await env.DB.prepare("DELETE FROM questions WHERE id = ?").bind(questionId).run();
  return json({ ok: true });
}

