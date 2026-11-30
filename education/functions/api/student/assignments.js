import { json, readJson, requireSameOrigin } from "../../../_lib/auth.js";

export async function onRequestGet({env,data}) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(user.role!=="student"||user.must_change_password)return json({error:"Bu bo‘lim faqat o‘quvchi uchun."},403);
  const rows=await env.DB.prepare(
    `SELECT a.id,a.title,a.instructions,a.due_at AS dueAt,g.title AS groupTitle,
            l.title AS lessonTitle,s.response_text AS response,s.score,s.teacher_feedback AS feedback,
            s.submitted_at AS submittedAt,s.reviewed_at AS reviewedAt
     FROM enrollments e JOIN assignments a ON a.group_id=e.group_id
     JOIN student_groups g ON g.id=e.group_id
     LEFT JOIN lessons l ON l.id=a.lesson_id
     LEFT JOIN assignment_submissions s ON s.assignment_id=a.id AND s.enrollment_id=e.id
     WHERE e.student_id=? AND e.status='active' AND g.status='active'
       AND (e.ends_on IS NULL OR e.ends_on>=date('now'))
     ORDER BY CASE WHEN a.due_at IS NULL THEN 1 ELSE 0 END,a.due_at,a.created_at DESC LIMIT 100`
  ).bind(user.id).all();
  return json({assignments:rows.results||[]});
}

export async function onRequestPost({request,env,data}) {
  if(!requireSameOrigin(request))return json({error:"Origin noto‘g‘ri."},403);
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(user.role!=="student"||user.must_change_password)return json({error:"Vazifa o‘quvchi hisobida yuboriladi."},403);
  const body=await readJson(request);
  const assignmentId=typeof body?.assignmentId==="string"?body.assignmentId:"";
  const response=typeof body?.response==="string"?body.response.trim():"";
  if(!assignmentId||response.length<1||response.length>10000)return json({error:"Vazifa javobini kiriting (10 000 belgigacha)."},400);
  const enrollment=await env.DB.prepare(
    `SELECT e.id FROM enrollments e JOIN assignments a ON a.group_id=e.group_id
     WHERE e.student_id=? AND e.status='active' AND a.id=?
       AND (e.ends_on IS NULL OR e.ends_on>=date('now')) LIMIT 1`
  ).bind(user.id,assignmentId).first();
  if(!enrollment)return json({error:"Vazifa topilmadi yoki sizga tegishli emas."},404);
  await env.DB.prepare(
    `INSERT INTO assignment_submissions(assignment_id,enrollment_id,response_text,submitted_at)
     VALUES(?,?,?,datetime('now'))
     ON CONFLICT(assignment_id,enrollment_id) DO UPDATE SET
       response_text=excluded.response_text,submitted_at=datetime('now'),score=NULL,teacher_feedback='',reviewed_at=NULL,reviewed_by=NULL`
  ).bind(assignmentId,enrollment.id,response).run();
  return json({ok:true,message:"Vazifa yuborildi."});
}
