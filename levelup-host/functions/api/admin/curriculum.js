import { json, newId, readJson, requireSameOrigin } from "../../_lib/auth.js";

function isLeader(user) {
  return user && user.role === "leader" && !user.must_change_password;
}

export async function onRequestGet({ env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu bo‘lim faqat rahbar uchun." }, 403);

  const plans = await env.DB.prepare(
    `SELECT p.id, p.course_id AS courseId, c.title AS courseTitle, p.title, p.description, p.status
     FROM learning_plans p JOIN courses c ON c.id = p.course_id
     ORDER BY c.title, p.title`
  ).all();
  const sections = await env.DB.prepare(
    "SELECT id, plan_id AS planId, title, position FROM plan_sections ORDER BY position, title"
  ).all();
  const lessons = await env.DB.prepare(
    `SELECT l.id, l.section_id AS sectionId, s.plan_id AS planId, p.course_id AS courseId,
            l.title, l.description, l.position, l.required_score AS requiredScore,
            l.status, l.video_bytes AS videoBytes
     FROM lessons l
     JOIN plan_sections s ON s.id = l.section_id
     JOIN learning_plans p ON p.id = s.plan_id
     ORDER BY s.position, l.position`
  ).all();
  const access = await env.DB.prepare(
    `SELECT tl.tariff_id AS tariffId, tl.lesson_id AS lessonId
     FROM tariff_lessons tl ORDER BY tl.tariff_id, tl.lesson_id`
  ).all();

  return json({
    plans: plans.results || [],
    sections: sections.results || [],
    lessons: lessons.results || [],
    tariffAccess: access.results || [],
  });
}

export async function onRequestPost({ request, env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const action = body?.action;
  const id = newId();

  if (action === "plan") {
    const courseId = typeof body.courseId === "string" ? body.courseId : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const course = await env.DB.prepare("SELECT id FROM courses WHERE id = ? AND status != 'archived'")
      .bind(courseId).first();
    if (!course || title.length < 2 || title.length > 160 || description.length > 3000) {
      return json({ error: "O‘quv reja ma’lumotlarini tekshiring." }, 400);
    }
    await env.DB.prepare("INSERT INTO learning_plans (id, course_id, title, description) VALUES (?, ?, ?, ?)")
      .bind(id, courseId, title, description).run();
    return json({ id, action }, 201);
  }

  if (action === "section") {
    const planId = typeof body.planId === "string" ? body.planId : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const position = Number.isInteger(body.position) && body.position >= 0 ? body.position : 0;
    const plan = await env.DB.prepare("SELECT id FROM learning_plans WHERE id = ? AND status != 'archived'")
      .bind(planId).first();
    if (!plan || title.length < 2 || title.length > 160) return json({ error: "Bo‘lim ma’lumotlarini tekshiring." }, 400);
    await env.DB.prepare("INSERT INTO plan_sections (id, plan_id, title, position) VALUES (?, ?, ?, ?)")
      .bind(id, planId, title, position).run();
    return json({ id, action }, 201);
  }

  if (action === "lesson") {
    const sectionId = typeof body.sectionId === "string" ? body.sectionId : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const position = Number.isInteger(body.position) && body.position >= 0 ? body.position : 0;
    const requiredScore = Number.isInteger(body.requiredScore) ? body.requiredScore : 70;
    const section = await env.DB.prepare(
      `SELECT s.id FROM plan_sections s JOIN learning_plans p ON p.id = s.plan_id
       WHERE s.id = ? AND p.status != 'archived'`
    ).bind(sectionId).first();
    if (!section || title.length < 2 || title.length > 160 || description.length > 5000 || requiredScore < 0 || requiredScore > 100) {
      return json({ error: "Dars ma’lumotlarini tekshiring." }, 400);
    }
    await env.DB.prepare(
      "INSERT INTO lessons (id, section_id, title, description, position, required_score, status) VALUES (?, ?, ?, ?, ?, ?, 'draft')"
    ).bind(id, sectionId, title, description, position, requiredScore).run();
    return json({ id, action, status: "draft" }, 201);
  }

  if (action === "grant_lesson") {
    const tariffId = typeof body.tariffId === "string" ? body.tariffId : "";
    const lessonId = typeof body.lessonId === "string" ? body.lessonId : "";
    const row = await env.DB.prepare(
      `SELECT t.id AS tariffId FROM tariffs t
       JOIN lessons l ON l.id = ?
       JOIN plan_sections s ON s.id = l.section_id
       JOIN learning_plans p ON p.id = s.plan_id AND p.course_id = t.course_id
       WHERE t.id = ? AND t.status = 'active'`
    ).bind(lessonId, tariffId).first();
    if (!row) return json({ error: "Tarif va dars bir kursga tegishli ekanini tekshiring." }, 400);
    await env.DB.prepare("INSERT OR IGNORE INTO tariff_lessons (tariff_id, lesson_id) VALUES (?, ?)")
      .bind(tariffId, lessonId).run();
    return json({ ok: true }, 201);
  }

  return json({ error: "Noma’lum amal." }, 400);
}

