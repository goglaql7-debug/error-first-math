import { constantTimeEqual, createSessionToken, hashPassword, json, newId, readJson, requireSameOrigin, sessionCookie, sha256 } from "../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  if (!env.BOOTSTRAP_SECRET) return json({ error: "Dastlabki sozlash o‘chirilgan." }, 404);
  const provided = request.headers.get("x-bootstrap-secret") || "";
  if (!constantTimeEqual(provided, env.BOOTSTRAP_SECRET)) return json({ error: "Ruxsat yo‘q." }, 403);

  const leaderExists = await env.DB.prepare("SELECT id FROM users WHERE role = 'leader' LIMIT 1").first();
  if (leaderExists) return json({ error: "Dastlabki rahbar hisobi allaqachon yaratilgan." }, 409);

  const body = await readJson(request);
  const login = typeof body?.login === "string" ? body.login.trim() : "";
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!/^[a-zA-Z0-9._-]{4,40}$/.test(login) || fullName.length < 2 || fullName.length > 100 || password.length < 12 || password.length > 128) {
    return json({ error: "Login, ism yoki parol talablarga mos emas." }, 400);
  }

  const id = newId();
  const passwordHash = await hashPassword(password);
  try {
    await env.DB.prepare(
      "INSERT INTO users (id, login, password_hash, full_name, role, status, must_change_password) VALUES (?, ?, ?, ?, 'leader', 'active', 1)"
    ).bind(id, login, passwordHash, fullName).run();
  } catch {
    return json({ error: "Bu login band yoki hisob yaratilmadi." }, 409);
  }

  const token = createSessionToken();
  const tokenHash = await sha256(token);
  await env.DB.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+14 days'))"
  ).bind(tokenHash, id).run();

  return json({ ok: true, message: "Rahbar hisobi yaratildi. Parolni almashtiring." }, 201, {
    "set-cookie": sessionCookie(token, request),
  });
}

