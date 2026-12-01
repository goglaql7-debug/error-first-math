import { cookieValue, json, sha256 } from "../_lib/auth.js";

// Rahbar boshqa hisobni "ko'rish rejimi"da ochganida faqat shu amallarga ruxsat (qolgan o'zgartirishlar bloklanadi).
const VIEW_MODE_ALLOWED_POSTS = ["/api/auth/stop-impersonation", "/api/auth/logout"];

export async function onRequest(context) {
  context.data.user = null;
  const token = cookieValue(context.request, "efm_session");
  if (token) {
    const tokenHash = await sha256(token);
    const user = await context.env.DB.prepare(
      `SELECT u.id, u.login, u.full_name, u.role, u.must_change_password,
              s.impersonator_id, i.full_name AS impersonator_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN users i ON i.id = s.impersonator_id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now') AND u.status = 'active'
         AND (s.impersonator_id IS NULL OR (i.role = 'leader' AND i.status = 'active'))`
    ).bind(tokenHash).first();
    if (user) {
      if (user.impersonator_id) {
        // Rahbar ko'ryapti: o'quvchining "parolni almashtiring" majburiyati rahbarga tegishli emas.
        user.must_change_password = 0;
        const method = context.request.method;
        const path = new URL(context.request.url).pathname;
        const safe = method === "GET" || method === "HEAD" || method === "OPTIONS";
        if (!safe && !VIEW_MODE_ALLOWED_POSTS.includes(path)) {
          return json({ error: "Ko‘rish rejimida o‘zgartirish mumkin emas. Rahbar profiliga qayting." }, 403);
        }
      }
      context.data.user = user;
    }
  }
  return context.next();
}
