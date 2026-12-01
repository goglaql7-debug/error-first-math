import { cookieValue, sha256 } from "../_lib/auth.js";

export async function onRequest(context) {
  context.data.user = null;
  const token = cookieValue(context.request, "efm_session");
  if (token) {
    const tokenHash = await sha256(token);
    const user = await context.env.DB.prepare(
      `SELECT u.id, u.login, u.full_name, u.role, u.must_change_password
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now') AND u.status = 'active' AND u.is_archived = 0`
    ).bind(tokenHash).first();
    if (user) context.data.user = user;
  }
  return context.next();
}

