import { json, newId, readJson, requireSameOrigin } from "../../_lib/auth.js";

// Error-First mashq: o'quvchi testlarda xato qilgan savollar qaytadan beriladi.
// Mashq natijalari dars progressiga va test urinishlariga TA'SIR QILMAYDI.
const MAX_PER_SESSION = 20;

async function loadQuestionState(env, studentId) {
  const result = await env.DB.prepare(
    `WITH events AS (
       SELECT a.question_id AS qid, a.is_correct AS ok, t.completed_at AS at, 1 AS src
       FROM quiz_attempt_answers a
       JOIN quiz_attempts t ON t.id = a.attempt_id
       JOIN enrollments e ON e.id = t.enrollment_id
       WHERE e.student_id = ?
       UNION ALL
       SELECT p.question_id, p.is_correct, p.created_at, 2
       FROM practice_attempts p
       WHERE p.student_id = ?
     ), latest AS (
       SELECT qid, ok, at,
              ROW_NUMBER() OVER (PARTITION BY qid ORDER BY at DESC, src DESC) AS rn
       FROM events
     )
     SELECT q.id, q.prompt, q.options_json AS optionsJson, q.answer_key AS answerKey,
            q.explanation, q.error_type AS errorType, l.title AS lessonTitle,
            x.ok AS lastOk, x.at AS lastAt,
            EXISTS (SELECT 1 FROM events w WHERE w.qid = x.qid AND w.ok = 0) AS everWrong
     FROM latest x
     JOIN questions q ON q.id = x.qid
     JOIN quizzes z ON z.id = q.quiz_id AND z.status = 'published'
     JOIN lessons l ON l.id = z.lesson_id AND l.status = 'published'
     WHERE x.rn = 1
       AND EXISTS (
         SELECT 1
         FROM enrollments e
         JOIN tariffs tf ON tf.id = e.tariff_id AND tf.status = 'active'
         JOIN tariff_lessons tl ON tl.tariff_id = e.tariff_id AND tl.lesson_id = l.id
         WHERE e.student_id = ? AND e.status = 'active'
           AND (e.ends_on IS NULL OR e.ends_on >= date('now'))
       )
     ORDER BY COALESCE(q.error_type, '~'), x.at, q.position`
  ).bind(studentId, studentId, studentId).all();
  return result.results || [];
}

function guard(user) {
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "student") return json({ error: "Mashq bo‘limi o‘quvchi uchun." }, 403);
  if (user.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);
  return null;
}

export async function onRequestGet({ env, data }) {
  const denied = guard(data.user);
  if (denied) return denied;
  const rows = await loadQuestionState(env, data.user.id);
  const open = rows.filter(r => r.lastOk === 0);
  const mastered = rows.filter(r => r.lastOk === 1 && r.everWrong).length;
  const byType = {};
  for (const r of open) {
    const key = r.errorType || "Boshqa";
    byType[key] = (byType[key] || 0) + 1;
  }
  const questions = open.slice(0, MAX_PER_SESSION).map(r => {
    let options = [];
    try { options = JSON.parse(r.optionsJson); } catch {}
    return { id: r.id, prompt: r.prompt, options, errorType: r.errorType || "Boshqa", lessonTitle: r.lessonTitle };
  });
  return json({ stats: { open: open.length, mastered, byType }, questions });
}

export async function onRequestPost({ request, env, data }) {
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  const denied = guard(data.user);
  if (denied) return denied;
  const body = await readJson(request);
  const answers = body?.answers && typeof body.answers === "object" && !Array.isArray(body.answers) ? body.answers : null;
  if (!answers) return json({ error: "Javoblar topilmadi." }, 400);

  const rows = await loadQuestionState(env, data.user.id);
  const open = new Map(rows.filter(r => r.lastOk === 0).map(r => [r.id, r]));
  const ids = Object.keys(answers).filter(id => open.has(id) && typeof answers[id] === "string" && answers[id] !== "").slice(0, MAX_PER_SESSION);
  if (!ids.length) return json({ error: "Kamida bitta savolga javob bering." }, 400);

  const results = ids.map(id => {
    const q = open.get(id);
    const value = answers[id].slice(0, 200);
    return { questionId: id, value, correct: value === q.answerKey, explanation: q.explanation, errorType: q.errorType || "Boshqa" };
  });
  await env.DB.batch(results.map(r => env.DB.prepare(
    "INSERT INTO practice_attempts (id, student_id, question_id, submitted_value, is_correct) VALUES (?, ?, ?, ?, ?)"
  ).bind(newId(), data.user.id, r.questionId, r.value, r.correct ? 1 : 0)));

  const fixed = results.filter(r => r.correct).length;
  return json({
    checked: results.length,
    fixed,
    remaining: open.size - fixed,
    answers: results.map(r => ({ questionId: r.questionId, correct: r.correct, explanation: r.explanation, errorType: r.errorType })),
    message: fixed === results.length ? "Barakalla! Bu xatolar tuzatildi." : "Ba’zi savollar qayta mashq qilinadi — izohni o‘qib, yana urinib ko‘ring.",
  });
}
