import { clearFailures, createSessionToken, hashPassword, isThrottled, json, readJson, recordFailure, requireSameOrigin, sessionCookie, sha256, throttledResponse, verifyPassword, verifyPasswordLenient } from "../../_lib/auth.js";

export async function onRequestPost({ request, env, data }) {
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);

  const body = await readJson(request);
  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
  if (newPassword.length < 12 || newPassword.length > 128) {
    return json({ error: "Yangi parol kamida 12 ta belgidan iborat bo‘lsin." }, 400);
  }

  const keys = [{ key: "pw:" + user.id, limit: 10 }];
  if (await isThrottled(env, keys)) return throttledResponse();

  const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ? AND status = 'active'")
    .bind(user.id).first();
  if (!row || !await verifyPasswordLenient(currentPassword, row.password_hash)) {
    await recordFailure(env, keys);
    return json({ error: "Joriy parol noto‘g‘ri." }, 401);
  }
  await clearFailures(env, keys[0].key);

  const token = createSessionToken();
  const tokenHash = await sha256(token);
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = datetime('now') WHERE id = ?")
      .bind(await hashPassword(newPassword), user.id),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+14 days'))")
      .bind(tokenHash, user.id),
  ]);

  return json({ ok: true }, 200, { "set-cookie": sessionCookie(token, request) });
}

