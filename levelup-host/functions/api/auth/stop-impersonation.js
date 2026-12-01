import { cookieValue, createSessionToken, json, newId, sessionCookie, sha256 } from "../../_lib/auth.js";

export async function onRequestPost({ request, env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!user.impersonator_id) return json({ error: "Ko‘rish rejimi yoqilmagan." }, 400);

  const oldToken = cookieValue(request, "efm_session");
  const token = createSessionToken();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(oldToken)),
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+14 days'))")
      .bind(await sha256(token), user.impersonator_id),
    env.DB.prepare(
      "INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'account.view_ended', '{}')"
    ).bind(newId(), user.impersonator_id, user.id),
  ]);
  return json({ ok: true }, 200, { "set-cookie": sessionCookie(token, request) });
}
