import { json, newId, requireSameOrigin } from "../../../../_lib/auth.js";

const MAX_FILE_BYTES = 24 * 1024 * 1024;

export async function onRequestPost({ request, env, data, params }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(actor.role) || actor.must_change_password) {
    return json({ error: "Video yuklash uchun o‘qituvchi yoki rahbar hisobi kerak." }, 403);
  }
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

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
    return json({ error: "Video 24 MB dan kichik bo‘lishi kerak. Uni siqib, qayta yuklang." }, 413);
  }
  if (!["video/mp4", "video/webm"].includes(file.type)) {
    return json({ error: "Hozircha MP4 yoki WebM video qabul qilinadi." }, 415);
  }


  const chunkSize = 512 * 1024;
  const key = newId();
  const statements = [env.DB.prepare("DELETE FROM video_chunks WHERE lesson_id=?").bind(lesson.id)];
  for (let offset = 0; offset < file.size; offset += chunkSize) {
    const bytes = await file.slice(offset, offset + chunkSize).arrayBuffer();
    statements.push(env.DB.prepare("INSERT INTO video_chunks(lesson_id,seq,mime,bytes) VALUES(?,?,?,?)")
      .bind(lesson.id, offset / chunkSize, file.type, bytes));
  }
  statements.push(env.DB.prepare("UPDATE lessons SET video_key=?,video_bytes=? WHERE id=?").bind(key,file.size,lesson.id));
  await env.DB.batch(statements);
  return json({ok:true,bytes:file.size});
}
