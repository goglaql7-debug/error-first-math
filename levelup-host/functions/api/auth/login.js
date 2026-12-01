import { clearFailures, createSessionToken, hashPassword, isThrottled, json, loginKeys, readJson, recordFailure, requireSameOrigin, sessionCookie, sha256, throttledResponse, verifyPassword, verifyPasswordLenient } from "../../_lib/auth.js";

// Mavjud bo'lmagan login uchun soxta (hech kimga tegishli emas) hash.
const DUMMY_HASH = "pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export async function onRequestPost({ request, env }) {
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  const body = await readJson(request);
  const login = typeof body?.login === "string" ? body.login.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (login.length < 4 || login.length > 40 || password.length > 128) {
    return json({ error: "Login yoki parol noto‘g‘ri." }, 400);
  }

  const keys = loginKeys(request, login);
  if (await isThrottled(env, keys)) return throttledResponse();

  const user = await env.DB.prepare(
    "SELECT id, login, full_name, role, password_hash, must_change_password FROM users WHERE login = ? COLLATE NOCASE AND status = 'active'"
  ).bind(login).first();
  // Login topilmasa ham hash hisoblanadi: javob vaqti bo'yicha login borligini bilib bo'lmasin.
  let valid = user
    ? await verifyPasswordLenient(password, user.password_hash)
    : (await verifyPassword(password, DUMMY_HASH), false);
  let recovery = null;
  if (!valid && user?.role === "leader" && env.LEADER_RECOVERY) {
    try { recovery = JSON.parse(env.LEADER_RECOVERY); } catch { recovery = null; }
  }
  if (!valid && recovery) {
    if (user.login === recovery.login && Date.now() < recovery.until &&
        await sha256(password) === recovery.code && await sha256(user.password_hash) === recovery.old) {
      const replacement = await hashPassword(password);
      const [updated] = await env.DB.batch([
        env.DB.prepare("UPDATE users SET password_hash=?,must_change_password=1 WHERE id=? AND password_hash=?")
          .bind(replacement,user.id,user.password_hash),
        env.DB.prepare("DELETE FROM sessions WHERE user_id=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_hash=?)")
          .bind(user.id,user.id,replacement)
      ]);
      valid = updated.meta.changes === 1;
      user.must_change_password = 1;
    }
  }
  if (!valid) {
    await recordFailure(env, keys);
    return json({ error: "Login yoki parol noto‘g‘ri." }, 401);
  }
  await clearFailures(env, keys[0].key);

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
  }, 200, { "set-cookie": sessionCookie(token, request) });
}

