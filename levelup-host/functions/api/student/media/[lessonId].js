import { json } from "../../../_lib/auth.js";

export async function onRequestGet({ request, env, data, params }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);

  let lesson;
  if (user.role === "leader") {
    lesson = await env.DB.prepare("SELECT id, video_key AS videoKey,video_bytes AS size FROM lessons WHERE id = ? AND status IN ('draft','published')")
      .bind(params.lessonId).first();
  } else if (user.role === "teacher") {
    lesson = await env.DB.prepare(
      `SELECT l.id, l.video_key AS videoKey,l.video_bytes AS size
       FROM lessons l
       JOIN plan_sections s ON s.id = l.section_id
       JOIN learning_plans p ON p.id = s.plan_id
       JOIN student_groups g ON g.course_id = p.course_id
       JOIN group_teachers gt ON gt.group_id = g.id
       WHERE l.id = ? AND l.status IN ('draft','published') AND g.status='active' AND gt.teacher_id = ?
       LIMIT 1`
    ).bind(params.lessonId, user.id).first();
  } else if (user.role === "student") {
    lesson = await env.DB.prepare(
      `SELECT l.id, l.video_key AS videoKey,l.video_bytes AS size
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

  const size = lesson.size, chunkSize = 512 * 1024;
  const range = request.headers.get("range");
  const match = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  let start=0, end=size-1;
  // Bepul tarifda bitta so‘rovga ~50 ta bazaga murojaat ruxsat: javobni 16 MiB bilan cheklaymiz,
  // brauzer qolgan qismini Range orqali o‘zi so‘raydi.
  const MAX_SERVE_CHUNKS=32;
  if(range) {
    if(!match || !(match[1] || match[2])) return new Response(null,{status:416});
    if(match[1]) { start=Number(match[1]); if(match[2]) end=Math.min(end,Number(match[2])); }
    else start=Math.max(0,size-Number(match[2]));
    if(start>end) return new Response(null,{status:416,headers:{"content-range":"bytes */"+size}});
  }
  end=Math.min(end,(Math.floor(start/chunkSize)+MAX_SERVE_CHUNKS)*chunkSize-1);
  const partial=!!range||end<size-1;
  let seq=Math.floor(start/chunkSize);
  const last=Math.floor(end/chunkSize);
  const mime=await env.DB.prepare("SELECT mime FROM video_chunks WHERE lesson_id=? AND version=? AND seq=0").bind(lesson.id,lesson.videoKey).first("mime");
  if(!mime) return json({error:"Video topilmadi."},404);
  const stream=new ReadableStream({async pull(controller){
    const bytes=await env.DB.prepare("SELECT bytes FROM video_chunks WHERE lesson_id=? AND version=? AND seq=?").bind(lesson.id,lesson.videoKey,seq).first("bytes");
    if(!bytes) {controller.error(new Error("Video yangilandi."));return;}
    const offset=seq*chunkSize;
    controller.enqueue(new Uint8Array(bytes).subarray(Math.max(0,start-offset),end-offset+1));
    if(++seq>last) controller.close();
  }});
  const headers={"content-type":mime,"content-length":String(end-start+1),"accept-ranges":"bytes","cache-control":"private,no-store"};
  if(partial) headers["content-range"]="bytes "+start+"-"+end+"/"+size;
  return new Response(stream,{headers,status:partial?206:200});
}

