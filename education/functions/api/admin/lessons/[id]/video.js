import { json, newId, requireSameOrigin } from "../../../../_lib/auth.js";
import { reserveMediaOperation } from "../../../../_lib/limits.js";

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const FREE_STORAGE_GUARD_BYTES = 9_500_000_000;

export async function onRequestPost({ request, env, data, params }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(actor.role) || actor.must_change_password) {
    return json({ error: "Video yuklash uchun o‘qituvchi yoki rahbar hisobi kerak." }, 403);
  }
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  if (!env.MEDIA) return json({ error: "Video ombori hali ulanmagan." }, 503);

  const lesson = await env.DB.prepare(
    `SELECT l.id, l.video_key AS videoKey, l.video_bytes AS videoBytes,
            p.course_id AS courseId
     FROM lessons l
     JOIN plan_sections s ON s.id = l.section_id
     JOIN learning_plans p ON p.id = s.plan_id
     WHERE l.id = ?`
  ).bind(params.id).first();
  if (!lesson) return json({ error: "Dars topilmadi." }, 404);

  if (actor.role === "teacher") {
    const assigned = await env.DB.prepare(
      `SELECT 1 FROM group_teachers gt
       JOIN student_groups g ON g.id = gt.group_id
       WHERE gt.teacher_id = ? AND g.course_id = ? AND g.status = 'active'
       LIMIT 1`
    ).bind(actor.id, lesson.courseId).first();
    if (!assigned) return json({ error: "Bu kursga biriktirilgan o‘qituvchi emassiz." }, 403);
  }

  let form;
  try { form = await request.formData(); } catch { return json({ error: "Video faylni o‘qib bo‘lmadi." }, 400); }
  const file = form.get("video");
  if (!file || typeof file.stream !== "function") return json({ error: "Video fayl tanlanmagan." }, 400);
  if (file.size < 1 || file.size > MAX_FILE_BYTES) {
    return json({ error: "Video 50 MB dan kichik bo‘lishi kerak. Uni siqib, qayta yuklang." }, 413);
  }
  if (!["video/mp4", "video/webm"].includes(file.type)) {
    return json({ error: "Hozircha MP4 yoki WebM video qabul qilinadi." }, 415);
  }

  const usage = await env.DB.prepare("SELECT COALESCE(SUM(video_bytes), 0) AS bytes FROM lessons WHERE video_key IS NOT NULL")
    .first();
  const totalAfterReplace = Number(usage?.bytes || 0) - Number(lesson.videoBytes || 0) + file.size;
  if (totalAfterReplace > FREE_STORAGE_GUARD_BYTES) {
    return json({ error: "Bepul video saqlash chegarasiga yaqinlashdik. Eski videolarni olib tashlang yoki hajmini kamaytiring." }, 413);
  }

  if (!await reserveMediaOperation(env, "classA", lesson.videoKey ? 2 : 1)) return json({ error: "Bepul video foydalanish chegarasiga yetdi. Keyinroq qayta urinib ko‘ring." }, 429);

  const key = "lessons/" + lesson.id + "/" + newId() + (file.type === "video/webm" ? ".webm" : ".mp4");
  await env.MEDIA.put(key, file.stream(), {
    httpMetadata: { contentType: file.type, cacheControl: "private, no-store" },
    customMetadata: { lessonId: lesson.id, uploadedBy: actor.id },
  });

  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE lessons SET video_key = ?, video_bytes = ? WHERE id = ?").bind(key, file.size, lesson.id),
      env.DB.prepare("INSERT INTO audit_events (id, actor_id, event_type, details_json) VALUES (?, ?, 'lesson.video_uploaded', ?)")
        .bind(newId(), actor.id, JSON.stringify({ lessonId: lesson.id, bytes: file.size })),
    ]);
  } catch {
    await env.MEDIA.delete(key);
    return json({ error: "Video saqlandi, lekin darsga biriktirilmadi. Qayta urinib ko‘ring." }, 500);
  }

  if (lesson.videoKey) await env.MEDIA.delete(lesson.videoKey);
  return json({ ok: true, bytes: file.size });
}
