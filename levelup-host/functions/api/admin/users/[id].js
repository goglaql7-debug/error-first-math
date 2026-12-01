import { createTemporaryPassword, hashPassword, json, readJson, requireSameOrigin, newId } from "../../../_lib/auth.js";

export async function onRequestPatch({ request, env, data, params }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (actor.role !== "leader" || actor.must_change_password) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const targetId = params.id;
  const target = await env.DB.prepare("SELECT id, login, role, status FROM users WHERE id = ? AND role IN ('student', 'teacher') AND is_archived = 0")
    .bind(targetId).first();
  if (!target) return json({ error: "Hisob topilmadi." }, 404);

  if (body?.action === "status") {
    if (!["active", "paused", "blocked"].includes(body.status)) return json({ error: "Holat noto‘g‘ri." }, 400);
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(body.status, targetId),
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId),
      env.DB.prepare("INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'account.status_changed', ?)")
        .bind(newId(), actor.id, targetId, JSON.stringify({ status: body.status })),
    ]);
    return json({ ok: true, status: body.status });
  }

  if (body?.action === "reset_password") {
    const temporaryPassword = createTemporaryPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = datetime('now') WHERE id = ?")
        .bind(passwordHash, targetId),
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId),
      env.DB.prepare("INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'account.password_reset', '{}')")
        .bind(newId(), actor.id, targetId),
    ]);
    return json({
      ok: true,
      login: target.login,
      temporaryPassword,
      message: "Vaqtinchalik parol bir marta ko‘rsatiladi.",
    });
  }

  return json({ error: "Noma’lum amal." }, 400);
}

export async function onRequestDelete({ request, env, data, params }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (actor.role !== "leader" || actor.must_change_password) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const targetId = params.id;
  const target = await env.DB.prepare(
    "SELECT id, role FROM users WHERE id = ? AND role IN ('student', 'teacher') AND is_archived = 0"
  ).bind(targetId).first();
  if (!target) return json({ error: "Faol hisob topilmadi." }, 404);

  const statements = [
    env.DB.prepare("UPDATE users SET is_archived = 1, status = 'blocked', updated_at = datetime('now') WHERE id = ?").bind(targetId),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId),
  ];
  if (target.role === "student") {
    statements.push(env.DB.prepare("UPDATE enrollments SET status = 'withdrawn' WHERE student_id = ? AND status IN ('active', 'paused')").bind(targetId));
  } else {
    statements.push(env.DB.prepare("DELETE FROM group_teachers WHERE teacher_id = ?").bind(targetId));
  }
  statements.push(env.DB.prepare(
    "INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'account.archived', ?)"
  ).bind(newId(), actor.id, targetId, JSON.stringify({ role: target.role })));
  await env.DB.batch(statements);
  return json({ ok: true, archived: true });
}

