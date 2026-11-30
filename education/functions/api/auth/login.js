import { createSessionToken, json, readJson, requireSameOrigin, sessionCookie, sha256, verifyPassword } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  const body = await readJson(request);
  const login = typeof body?.login === "string" ? body.login.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (login.length < 4 || login.length > 40 || password.length > 128) {
    return json({ error: "Login yoki parol noto‘g‘ri." }, 400);
  }

  const user = await env.DB.prepare(
    "SELECT id, login, full_name, role, password_hash, must_change_password FROM users WHERE login = ? COLLATE NOCASE AND status = 'active'"
  ).bind(login).first();
  const valid = user && await verifyPassword(password, user.password_hash);
  if (!valid) return json({ error: "Login yoki parol noto‘g‘ri." }, 401);

  const token = createSessionToken();
  const tokenHash = await sha256(token);
  const sessionIdCleanup = env.DB.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')");
  const insertSession = env.DB.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+14 days'))"
  ).bind(tokenHash, user.id);
  await env.DB.batch([sessionIdCleanup, insertSession]);

  return json({
    user: {
      id: user.id,
      login: user.login,
      fullName: user.full_name,
      role: user.role,
      mustChangePassword: Boolean(user.must_change_password),
    },
  }, 200, { "set-cookie": sessionCookie(token) });
}
