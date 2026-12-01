import { json, newId, readJson, requireSameOrigin } from "../../_lib/auth.js";

function isLeader(user) {
  return user && user.role === "leader" && !user.must_change_password;
}

export async function onRequestGet({ env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  const result = await env.DB.prepare(
    "SELECT id, code, title, description, status, created_at AS createdAt FROM courses ORDER BY title"
  ).all();
  return json({ courses: result.results || [] });
}

export async function onRequestPost({ request, env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  if (!/^[A-Z0-9_-]{2,24}$/.test(code) || title.length < 2 || title.length > 120 || description.length > 2000) {
    return json({ error: "Kurs kodi yoki nomi talablarga mos emas." }, 400);
  }

  const id = newId();
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO courses (id, code, title, description, status) VALUES (?, ?, ?, ?, 'draft')")
        .bind(id, code, title, description),
      env.DB.prepare("INSERT INTO audit_events (id, actor_id, event_type, details_json) VALUES (?, ?, 'course.created', ?)")
        .bind(newId(), data.user.id, JSON.stringify({ courseId: id, code })),
    ]);
  } catch {
    return json({ error: "Kurs yaratilmadi. Kod takrorlanmaganini tekshiring." }, 409);
  }
  return json({ course: { id, code, title, description, status: "draft" } }, 201);
}

