import { json } from "../../../../_lib/auth.js";
import { reserveMediaOperation } from "../../../../_lib/limits.js";

export async function onRequestGet({ request, env, data, params }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);

  let lesson;
  if (user.role === "leader") {
    lesson = await env.DB.prepare("SELECT id, video_key AS videoKey FROM lessons WHERE id = ? AND status = 'published'")
      .bind(params.lessonId).first();
  } else if (user.role === "teacher") {
    lesson = await env.DB.prepare(
      `SELECT l.id, l.video_key AS videoKey
       FROM lessons l
       JOIN plan_sections s ON s.id = l.section_id
       JOIN learning_plans p ON p.id = s.plan_id
       JOIN student_groups g ON g.course_id = p.course_id
       JOIN group_teachers gt ON gt.group_id = g.id
       WHERE l.id = ? AND l.status = 'published' AND gt.teacher_id = ?
       LIMIT 1`
    ).bind(params.lessonId, user.id).first();
  } else if (user.role === "student") {
    lesson = await env.DB.prepare(
      `SELECT l.id, l.video_key AS videoKey
       FROM lessons l
       JOIN plan_sections s ON s.id = l.section_id
       JOIN learning_plans p ON p.id = s.plan_id AND p.status = 'active'
       JOIN tariff_lessons current_access ON current_access.lesson_id = l.id
       JOIN tariffs current_tariff ON current_tariff.id = current_access.tariff_id AND current_tariff.status = 'active'
     JOIN enrollments e ON e.student_id = ? AND e.course_id = p.course_id
          AND e.tariff_id = current_access.tariff_id AND e.status = 'active'
          AND (e.ends_on IS NULL OR e.ends_on >= date('now'))
       WHERE l.id = ? AND l.status = 'published'
         AND NOT EXISTS (
           SELECT 1
           FROM tariff_lessons earlier_access
           JOIN lessons earlier ON earlier.id = earlier_access.lesson_id
           JOIN plan_sections earlier_section ON earlier_section.id = earlier.section_id
           LEFT JOIN lesson_progress earlier_progress
             ON earlier_progress.enrollment_id = e.id AND earlier_progress.lesson_id = earlier.id
           WHERE earlier_access.tariff_id = e.tariff_id
             AND earlier_section.plan_id = p.id
             AND (earlier_section.position < s.position OR
                  (earlier_section.position = s.position AND earlier.position < l.position))
             AND (COALESCE(earlier_progress.status, 'locked') != 'completed'
                  OR COALESCE(earlier_progress.best_score, -1) < earlier.required_score)
         )
       LIMIT 1`
    ).bind(user.id, params.lessonId).first();
  } else {
    return json({ error: "Ruxsat yo‘q." }, 403);
  }

  if (!lesson?.videoKey) return json({ error: "Video topilmadi yoki sizda ruxsat yo‘q." }, 404);
  if (!env.MEDIA) return json({ error: "Video ombori hali ulanmagan." }, 503);

  if (!await reserveMediaOperation(env, "classB")) return json({ error: "Bepul video foydalanish chegarasiga yetdi. Keyinroq qayta urinib ko‘ring." }, 429);

  const object = await env.MEDIA.get(lesson.videoKey, {
    onlyIf: request.headers,
    range: request.headers,
  });
  if (!object) return json({ error: "Video topilmadi." }, 404);

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("accept-ranges", "bytes");
  headers.set("cache-control", "private, no-store");
  if (!("body" in object)) return new Response(null, { status: 412, headers });

  let status = 200;
  if (object.range) {
    const start = object.range.offset ?? object.size - object.range.length;
    const end = start + object.range.length - 1;
    headers.set("content-range", "bytes " + start + "-" + end + "/" + object.size);
    headers.set("content-length", String(object.range.length));
    status = 206;
  }
  return new Response(object.body, { status, headers });
}
