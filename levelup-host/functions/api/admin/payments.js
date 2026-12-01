import { json, newId, readJson, requireSameOrigin } from "../../_lib/auth.js";

export async function onRequestPost({ request, env, data }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (actor.role !== "leader" || actor.must_change_password) {
    return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  }
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const enrollmentId = typeof body?.enrollmentId === "string" ? body.enrollmentId : "";
  const amountUzs = Number(body?.amountUzs);
  const days = Number(body?.days ?? 30);
  const methods = ["cash", "card", "payme", "click", "transfer"];
  const method = methods.includes(body?.method) ? body.method : "cash";
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 300) : "";

  if (!enrollmentId || !Number.isSafeInteger(amountUzs) || amountUzs < 0 ||
      !Number.isInteger(days) || days < 1 || days > 365) {
    return json({ error: "To‘lov summasi yoki kunlar soni noto‘g‘ri." }, 400);
  }

  const enrollment = await env.DB.prepare(
    "SELECT id, student_id AS studentId FROM enrollments WHERE id = ?"
  ).bind(enrollmentId).first();
  if (!enrollment) return json({ error: "Obuna topilmadi." }, 404);

  const paymentId = newId();
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE enrollments
       SET status = 'active', period_number = period_number + 1,
           ends_on = date(CASE WHEN ends_on IS NOT NULL AND ends_on >= date('now')
                               THEN ends_on ELSE date('now') END, '+' || ? || ' days')
       WHERE id = ?`
    ).bind(days, enrollmentId),
    env.DB.prepare(
      `INSERT INTO payments (id, enrollment_id, student_id, amount_uzs, method, period_added_days, note, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(paymentId, enrollmentId, enrollment.studentId, amountUzs, method, days, note, actor.id),
    env.DB.prepare(
      "INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'enrollment.renewed', ?)"
    ).bind(newId(), actor.id, enrollment.studentId, JSON.stringify({ enrollmentId, amountUzs, days, method })),
  ]);

  const updated = await env.DB.prepare(
    "SELECT ends_on AS endsOn, period_number AS periodNumber FROM enrollments WHERE id = ?"
  ).bind(enrollmentId).first();
  return json({ ok: true, paymentId, endsOn: updated.endsOn, periodNumber: updated.periodNumber });
}
