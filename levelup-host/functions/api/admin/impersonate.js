import { createSessionToken, json, newId, readJson, requireSameOrigin, sessionCookie, sha256 } from "../../_lib/auth.js";

const VIEW_HOURS = 2;

export async function onRequestPost({ request, env, data }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (actor.role !== "leader" || actor.must_change_password) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (actor.impersonator_id) return json({ error: "Avval rahbar profiliga qayting." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const userId = typeof body?.userId === "string" ? body.userId : "";
  const target = await env.DB.prepare(
    "SELECT id, login, full_name, role FROM users WHERE id = ? AND role IN ('student', 'teacher') AND status = 'active'"
  ).bind(userId).first();
  if (!target) return json({ error: "Faol o‘quvchi yoki o‘qituvchi topilmadi." }, 404);

  const token = createSessionToken();
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO sessions (token_hash, user_id, expires_at, impersonator_id) VALUES (?, ?, datetime('now', ?), ?)"
    ).bind(await sha256(token), target.id, "+" + VIEW_HOURS + " hours", actor.id),
    env.DB.prepare(
      "INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'account.view_started', '{}')"
    ).bind(newId(), actor.id, target.id),
  ]);
  return json({ ok: true, user: { id: target.id, fullName: target.full_name, role: target.role } }, 200, {
    "set-cookie": sessionCookie(token, request, VIEW_HOURS * 3600),
  });
}
