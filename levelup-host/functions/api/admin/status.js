import { json, readJson, requireSameOrigin } from "../../_lib/auth.js";

const targets = {
  course: { table: "courses", statuses: ["active", "archived"] },
  tariff: { table: "tariffs", statuses: ["active", "inactive"] },
  plan: { table: "learning_plans", statuses: ["active", "archived"] },
  lesson: { table: "lessons", statuses: ["published", "archived"] },
  group: { table: "student_groups", statuses: ["active", "completed", "archived"] },
  quiz: { table: "quizzes", statuses: ["published", "archived"] },
};

export async function onRequestPost({ request, env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (data.user.role !== "leader" || data.user.must_change_password) {
    return json({ error: "Bu amal faqat parolini yangilagan rahbar uchun." }, 403);
  }
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const target = targets[body?.type];
  if (!target || typeof body?.id !== "string" || !target.statuses.includes(body?.status)) {
    return json({ error: "Holat o‘zgarishini tekshiring." }, 400);
  }

  const result = await env.DB.prepare("UPDATE " + target.table + " SET status = ? WHERE id = ?")
    .bind(body.status, body.id).run();
  if (!result.meta?.changes) return json({ error: "Yozuv topilmadi." }, 404);
  return json({ ok: true });
}

