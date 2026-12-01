import { createTemporaryPassword, hashPassword, json, newId, readJson, requireSameOrigin } from "../../_lib/auth.js";

export async function onRequestPost({ request, env, data }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (actor.role !== "leader") return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (actor.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const login = typeof body?.login === "string" ? body.login.trim() : "";
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const role = body?.role;
  const courseId = typeof body?.courseId === "string" ? body.courseId : "";
  const tariffId = typeof body?.tariffId === "string" ? body.tariffId : "";
  const groupId = typeof body?.groupId === "string" && body.groupId ? body.groupId : null;

  if (!/^[a-zA-Z0-9._-]{4,40}$/.test(login) || fullName.length < 2 || fullName.length > 100) {
    return json({ error: "Login yoki to‘liq ism talablarga mos emas." }, 400);
  }
  if (role !== "student" && role !== "teacher") return json({ error: "Faqat o‘quvchi yoki o‘qituvchi hisobi yaratiladi." }, 400);

  let tariff = null;
  if (role === "student") {
    if (!courseId || !tariffId) return json({ error: "O‘quvchi uchun kurs va tarifni tanlang." }, 400);
    tariff = await env.DB.prepare(
      "SELECT t.course_id, t.duration_days FROM tariffs t JOIN courses c ON c.id = t.course_id WHERE t.id = ? AND t.status = 'active' AND c.status = 'active'"
    ).bind(tariffId).first();
    if (!tariff || tariff.course_id !== courseId) {
      const course = await env.DB.prepare("SELECT status FROM courses WHERE id = ?").bind(courseId).first();
      if (course && course.status !== "active") return json({ error: "Kurs hali faol emas (qoralama). Avval kursni faollashtiring." }, 400);
      return json({ error: "Tanlangan tarif shu kursga tegishli emas yoki faol emas." }, 400);
    }
    if (groupId) {
      const group = await env.DB.prepare("SELECT id FROM student_groups WHERE id = ? AND course_id = ? AND status = 'active'")
        .bind(groupId, courseId).first();
      if (!group) return json({ error: "Guruh tanlangan kursga mos emas." }, 400);
    }
  }

  const id = newId();
  const enrollmentId = role === "student" ? newId() : null;
  const temporaryPassword = createTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  const statements = [
    env.DB.prepare(
      "INSERT INTO users (id, login, password_hash, full_name, role, status, must_change_password) VALUES (?, ?, ?, ?, ?, 'active', 1)"
    ).bind(id, login, passwordHash, fullName, role),
  ];

  if (role === "student") {
    statements.push(env.DB.prepare(
      `INSERT INTO enrollments (id, student_id, course_id, tariff_id, group_id, period_number, starts_on, ends_on, status)
       SELECT ?, ?, ?, ?, ?, 1, date('now'),
       CASE WHEN duration_days IS NULL THEN NULL ELSE date('now', '+' || duration_days || ' days') END,
       'active'
       FROM tariffs WHERE id = ? AND status = 'active'`
    ).bind(enrollmentId, id, courseId, tariffId, groupId, tariffId));
  }

  statements.push(env.DB.prepare(
    "INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'account.created', ?)"
  ).bind(newId(), actor.id, id, JSON.stringify({ role, courseId: role === "student" ? courseId : null, tariffId: role === "student" ? tariffId : null })));

  try {
    await env.DB.batch(statements);
  } catch {
    return json({ error: "Hisob yaratilmadi. Login band bo‘lishi mumkin." }, 409);
  }

  return json({
    ok: true,
    account: { login, fullName, role, temporaryPassword, enrollmentId },
    message: "Vaqtinchalik parol bir marta ko‘rsatiladi. O‘quvchi birinchi kirishda uni almashtiradi.",
  }, 201);
}

