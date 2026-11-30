import { json, newId, readJson, requireSameOrigin } from "../../../../_lib/auth.js";

async function accessibleQuiz(env, studentId, quizId) {
  return env.DB.prepare(
    `SELECT q.id AS quizId, q.title AS quizTitle, q.required_score AS requiredScore,
            l.id AS lessonId, l.title AS lessonTitle, e.id AS enrollmentId, e.tariff_id AS tariffId
     FROM quizzes q
     JOIN lessons l ON l.id = q.lesson_id
     JOIN plan_sections s ON s.id = l.section_id
     JOIN learning_plans p ON p.id = s.plan_id
     JOIN tariff_lessons current_access ON current_access.lesson_id = l.id
     JOIN tariffs current_tariff ON current_tariff.id = current_access.tariff_id AND current_tariff.status = 'active'
     JOIN enrollments e ON e.student_id = ? AND e.course_id = p.course_id
          AND e.tariff_id = current_access.tariff_id AND e.status = 'active'
          AND (e.ends_on IS NULL OR e.ends_on >= date('now'))
     WHERE q.id = ? AND q.status = 'published' AND l.status = 'published' AND p.status = 'active'
       AND NOT EXISTS (
         SELECT 1
         FROM tariff_lessons earlier_access
         JOIN lessons earlier ON earlier.id = earlier_access.lesson_id
         JOIN plan_sections earlier_section ON earlier_section.id = earlier.section_id
         LEFT JOIN lesson_progress earlier_progress
           ON earlier_progress.enrollment_id = e.id AND earlier_progress.lesson_id = earlier.id
         WHERE earlier_access.tariff_id = e.tariff_id
           AND earlier_section.plan_id = p.id
           AND (earlier_section.position < s.position OR
                (earlier_section.position = s.position AND earlier.position < l.position))
           AND (COALESCE(earlier_progress.status, 'locked') != 'completed'
                OR COALESCE(earlier_progress.best_score, -1) < earlier.required_score)
       )
     ORDER BY e.created_at DESC
     LIMIT 1`
  ).bind(studentId, quizId).first();
}

export async function onRequestGet({ env, data, params }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "student" || user.must_change_password) return json({ error: "Test o‘quvchi hisobida ochiladi." }, 403);

  const quiz = await accessibleQuiz(env, user.id, params.id);
  if (!quiz) return json({ error: "Test topilmadi yoki hali ochilmagan." }, 404);

  const result = await env.DB.prepare(
    "SELECT id, prompt, options_json AS optionsJson, position FROM questions WHERE quiz_id = ? ORDER BY position"
  ).bind(quiz.quizId).all();
  const questions = (result.results || []).map(q => {
    let options = [];
    try { options = JSON.parse(q.optionsJson); } catch {}
    return { id: q.id, prompt: q.prompt, options };
  });
  return json({ quiz: { id: quiz.quizId, title: quiz.quizTitle, lessonTitle: quiz.lessonTitle, requiredScore: quiz.requiredScore }, questions });
}

export async function onRequestPost({ request, env, data, params }) {
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "student" || user.must_change_password) return json({ error: "Test o‘quvchi hisobida topshiriladi." }, 403);

  const quiz = await accessibleQuiz(env, user.id, params.id);
  if (!quiz) return json({ error: "Test topilmadi yoki hali ochilmagan." }, 404);

  const body = await readJson(request);
  const answers = body?.answers && typeof body.answers === "object" && !Array.isArray(body.answers) ? body.answers : {};
  const result = await env.DB.prepare(
    "SELECT id, answer_key AS answerKey, explanation, error_type AS errorType, position FROM questions WHERE quiz_id = ? ORDER BY position"
  ).bind(quiz.quizId).all();
  const questions = result.results || [];
  if (!questions.length) return json({ error: "Testda savollar hali yo‘q." }, 409);

  const marked = questions.map(q => {
    const value = typeof answers[q.id] === "string" ? answers[q.id].slice(0, 200) : "";
    return { questionId: q.id, value, correct: value === q.answerKey, explanation: q.explanation, errorType: q.errorType };
  });
  const correctCount = marked.filter(x => x.correct).length;
  const score = Math.round(correctCount * 100 / questions.length);
  const passed = score >= quiz.requiredScore;
  const attemptId = newId();

  const statements = [
    env.DB.prepare(
      "INSERT INTO quiz_attempts (id, enrollment_id, quiz_id, score_percent, passed) VALUES (?, ?, ?, ?, ?)"
    ).bind(attemptId, quiz.enrollmentId, quiz.quizId, score, passed ? 1 : 0),
  ];
  for (const answer of marked) {
    statements.push(env.DB.prepare(
      "INSERT INTO quiz_attempt_answers (attempt_id, question_id, submitted_value, is_correct) VALUES (?, ?, ?, ?)"
    ).bind(attemptId, answer.questionId, answer.value, answer.correct ? 1 : 0));
  }
  statements.push(env.DB.prepare(
    `INSERT INTO lesson_progress (enrollment_id, lesson_id, status, best_score, completed_at, updated_at)
     VALUES (?, ?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END, datetime('now'))
     ON CONFLICT (enrollment_id, lesson_id) DO UPDATE SET
       status = CASE WHEN excluded.status = 'completed' OR lesson_progress.status = 'completed' THEN 'completed' ELSE 'in_progress' END,
       best_score = MAX(COALESCE(lesson_progress.best_score, 0), excluded.best_score),
       completed_at = CASE WHEN excluded.status = 'completed' THEN datetime('now') ELSE lesson_progress.completed_at END,
       updated_at = datetime('now')`
  ).bind(quiz.enrollmentId, quiz.lessonId, passed ? "completed" : "in_progress", score, passed ? 1 : 0));

  await env.DB.batch(statements);
  return json({
    attemptId,
    score,
    correctCount,
    questionCount: questions.length,
    passed,
    requiredScore: quiz.requiredScore,
    answers: marked.map(x => ({ questionId: x.questionId, correct: x.correct, explanation: x.explanation, errorType: x.errorType })),
    message: passed ? "Testdan o‘tdingiz. Keyingi dars ochildi." : "Belgilangan natijaga yetmadi. Mavzuni qayta ko‘rib, yana urinib ko‘ring.",
  });
}
