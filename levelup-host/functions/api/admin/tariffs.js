import { json, newId, readJson, requireSameOrigin } from "../../_lib/auth.js";

function isLeader(user) {
  return user && user.role === "leader" && !user.must_change_password;
}

export async function onRequestGet({ env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  const result = await env.DB.prepare(
    `SELECT t.id, t.course_id AS courseId, c.title AS courseTitle, t.title, t.description,
            t.price_uzs AS priceUzs, t.duration_days AS durationDays, t.status
     FROM tariffs t JOIN courses c ON c.id = t.course_id
     ORDER BY c.title, t.title`
  ).all();
  return json({ tariffs: result.results || [] });
}

export async function onRequestPost({ request, env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const courseId = typeof body?.courseId === "string" ? body.courseId : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  const priceUzs = Number(body?.priceUzs);
  const durationDays = body?.durationDays === null || body?.durationDays === "" ? null : Number(body?.durationDays);
  if (!courseId || title.length < 2 || title.length > 120 || description.length > 2000 ||
      !Number.isSafeInteger(priceUzs) || priceUzs < 0 ||
      (durationDays !== null && (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 3650))) {
    return json({ error: "Tarif ma’lumotlarini tekshiring." }, 400);
  }

  const course = await env.DB.prepare("SELECT id FROM courses WHERE id = ? AND status != 'archived'")
    .bind(courseId).first();
  if (!course) return json({ error: "Kurs topilmadi." }, 404);

  const id = newId();
  await env.DB.prepare(
    "INSERT INTO tariffs (id, course_id, title, description, price_uzs, duration_days, status) VALUES (?, ?, ?, ?, ?, ?, 'active')"
  ).bind(id, courseId, title, description, priceUzs, durationDays).run();
  return json({ tariff: { id, courseId, title, description, priceUzs, durationDays, status: "active" } }, 201);
}

