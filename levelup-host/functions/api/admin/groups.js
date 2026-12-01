import { json, newId, readJson, requireSameOrigin } from "../../_lib/auth.js";

function isLeader(user) {
  return user && user.role === "leader" && !user.must_change_password;
}

export async function onRequestGet({ env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu bo‘lim faqat rahbar uchun." }, 403);
  const result = await env.DB.prepare(
    `SELECT g.id, g.course_id AS courseId, c.title AS courseTitle, g.title, g.schedule_text AS schedule,
            g.starts_on AS startsOn, g.ends_on AS endsOn, g.status
     FROM student_groups g JOIN courses c ON c.id = g.course_id
     ORDER BY CASE WHEN g.status = 'active' THEN 0 ELSE 1 END, g.title`
  ).all();
  return json({ groups: result.results || [] });
}

export async function onRequestPost({ request, env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const courseId = typeof body?.courseId === "string" ? body.courseId : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const schedule = typeof body?.schedule === "string" ? body.schedule.trim() : "";
  const teacherIds = Array.isArray(body?.teacherIds) ? [...new Set(body.teacherIds)].slice(0, 10) : [];
  if (!courseId || title.length < 2 || title.length > 120 || schedule.length > 300) {
    return json({ error: "Guruh ma’lumotlarini tekshiring." }, 400);
  }

  const course = await env.DB.prepare("SELECT id FROM courses WHERE id = ? AND status = 'active'")
    .bind(courseId).first();
  if (!course) return json({ error: "Faol kurs topilmadi." }, 404);
  if (teacherIds.length) {
    const placeholders = teacherIds.map(() => "?").join(",");
    const found = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM users WHERE role = 'teacher' AND status = 'active' AND id IN (" + placeholders + ")"
    ).bind(...teacherIds).first();
    if (found.total !== teacherIds.length) return json({ error: "O‘qituvchilardan biri topilmadi yoki faol emas." }, 400);
  }

  const id = newId();
  const statements = [
    env.DB.prepare("INSERT INTO student_groups (id, course_id, title, schedule_text, starts_on, ends_on, status) VALUES (?, ?, ?, ?, ?, ?, 'active')")
      .bind(id, courseId, title, schedule, body?.startsOn || null, body?.endsOn || null),
  ];
  for (const teacherId of teacherIds) {
    statements.push(env.DB.prepare("INSERT INTO group_teachers (group_id, teacher_id) VALUES (?, ?)")
      .bind(id, teacherId));
  }
  statements.push(env.DB.prepare(
    "INSERT INTO audit_events (id, actor_id, event_type, details_json) VALUES (?, ?, 'group.created', ?)"
  ).bind(newId(), data.user.id, JSON.stringify({ groupId: id, courseId })));

  try {
    await env.DB.batch(statements);
  } catch {
    return json({ error: "Guruh yaratilmadi. Sana va o‘qituvchi ma’lumotlarini tekshiring." }, 400);
  }
  return json({ group: { id, courseId, title, schedule, teacherIds } }, 201);
}

