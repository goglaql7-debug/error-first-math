import { json, requireSameOrigin } from "../../../../_lib/auth.js";

const MAX_FILE_MB = 150;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
const PART_BYTES = 4 * 1024 * 1024;      // bitta so‘rov hajmi
const CHUNK_BYTES = 512 * 1024;          // bazadagi bo‘lak hajmi (o‘qish tomoni bilan bir xil)
const STORAGE_CAP_BYTES = 420 * 1024 * 1024; // D1 bepul 500 MB chegarasidan oldin to‘xtash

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

  // Bo‘lakli yuklash: brauzer videoni 4 MiB li qismlarga bo‘lib ketma-ket yuboradi.
  // Shu tufayli bitta so‘rovga katta fayl sig‘ishi shart emas (bepul tarif cheklovlariga mos).
  const url = new URL(request.url);
  const action = url.searchParams.get("action");
  const version = url.searchParams.get("version") || "";
  const size = Number(url.searchParams.get("size"));
  if (!/^[0-9a-f-]{36}$/.test(version)) return json({ error: "Yuklash identifikatori noto‘g‘ri." }, 400);
  if (!Number.isInteger(size) || size < 1 || size > MAX_FILE_BYTES) {
    return json({ error: "Video " + MAX_FILE_MB + " MB dan kichik bo‘lishi kerak. Uni siqib, qayta yuklang." }, 413);
  }
  const total = Math.ceil(size / PART_BYTES);
  const chunkCount = Math.ceil(size / CHUNK_BYTES);

  if (action === "part") {
    const index = Number(url.searchParams.get("index"));
    if (!Number.isInteger(index) || index < 0 || index >= total) return json({ error: "Qism raqami noto‘g‘ri." }, 400);
    const mime = (request.headers.get("content-type") || "").split(";")[0].trim();
    if (!["video/mp4", "video/webm"].includes(mime)) return json({ error: "Hozircha MP4 yoki WebM video qabul qilinadi." }, 415);
    if (index === 0) {
      const used = await env.DB.prepare("SELECT COALESCE(SUM(video_bytes),0) AS n FROM lessons").first("n");
      if (used + size - (lesson.videoBytes || 0) > STORAGE_CAP_BYTES) {
        return json({ error: "Video xotirasi to‘lgan. Eski videolarni almashtiring yoki kichikroq video yuklang." }, 507);
      }
      // Tugallanmay qolgan avvalgi urinishlarni tozalash (joriy video tegilmaydi).
      await env.DB.prepare(
        "DELETE FROM video_chunks WHERE lesson_id = ? AND version <> COALESCE((SELECT video_key FROM lessons WHERE id = ?), '')"
      ).bind(lesson.id, lesson.id).run();
    }
    const body = await request.arrayBuffer();
    const expected = index < total - 1 ? PART_BYTES : size - (total - 1) * PART_BYTES;
    if (body.byteLength !== expected) return json({ error: "Qism hajmi mos kelmadi. Qayta urinib ko‘ring." }, 400);
    const statements = [];
    for (let offset = 0; offset < body.byteLength; offset += CHUNK_BYTES) {
      statements.push(env.DB.prepare(
        "INSERT OR REPLACE INTO video_chunks (lesson_id, version, seq, mime, bytes) VALUES (?, ?, ?, ?, ?)"
      ).bind(lesson.id, version, (index * PART_BYTES + offset) / CHUNK_BYTES, mime, body.slice(offset, offset + CHUNK_BYTES)));
    }
    await env.DB.batch(statements);
    return json({ ok: true, index, total });
  }

  if (action === "finish") {
    const check = await env.DB.prepare(
      "SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(bytes)),0) AS bytes FROM video_chunks WHERE lesson_id = ? AND version = ?"
    ).bind(lesson.id, version).first();
    if (!check || check.n !== chunkCount || check.bytes !== size) {
      return json({ error: "Video to‘liq yuklanmadi. Qaytadan yuklab ko‘ring." }, 409);
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE lessons SET video_key = ?, video_bytes = ? WHERE id = ?").bind(version, size, lesson.id),
      env.DB.prepare("DELETE FROM video_chunks WHERE lesson_id = ? AND version <> ?").bind(lesson.id, version),
    ]);
    return json({ ok: true, bytes: size });
  }

  return json({ error: "Noma’lum amal." }, 400);
}

export async function onRequestDelete({ request, env, data, params }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(actor.role) || actor.must_change_password) {
    return json({ error: "Videoni o‘chirish uchun o‘qituvchi yoki rahbar hisobi kerak." }, 403);
  }
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const lesson = await env.DB.prepare(
    `SELECT l.id, l.video_key AS videoKey, p.course_id AS courseId
     FROM lessons l
     JOIN plan_sections s ON s.id = l.section_id
     JOIN learning_plans p ON p.id = s.plan_id
     WHERE l.id = ?`
  ).bind(params.id).first();
  if (!lesson) return json({ error: "Dars topilmadi." }, 404);
  if (!lesson.videoKey) return json({ error: "Bu darsga video yuklanmagan." }, 404);

  if (actor.role === "teacher") {
    const assigned = await env.DB.prepare(
      `SELECT 1 FROM group_teachers gt
       JOIN student_groups g ON g.id = gt.group_id
       WHERE gt.teacher_id = ? AND g.course_id = ? AND g.status = 'active'
       LIMIT 1`
    ).bind(actor.id, lesson.courseId).first();
    if (!assigned) return json({ error: "Bu kursga biriktirilgan o‘qituvchi emassiz." }, 403);
  }

  await env.DB.batch([
    env.DB.prepare("UPDATE lessons SET video_key = NULL, video_bytes = NULL WHERE id = ?").bind(lesson.id),
    env.DB.prepare("DELETE FROM video_chunks WHERE lesson_id = ?").bind(lesson.id),
  ]);
  return json({ ok: true });
}
