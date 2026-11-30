import { json, readJson, requireSameOrigin, newId } from "../../../../_lib/auth.js";

async function mayReviewAssignment(env,user,assignmentId) {
  if(user.role==="leader"&&!user.must_change_password)return true;
  if(user.role!=="teacher"||user.must_change_password)return false;
  return Boolean(await env.DB.prepare(
    `SELECT 1 FROM assignments a JOIN group_teachers gt ON gt.group_id=a.group_id
     WHERE a.id=? AND gt.teacher_id=?`
  ).bind(assignmentId,user.id).first());
}

export async function onRequestGet({env,data,params}) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(!["leader","teacher"].includes(user.role)||user.must_change_password)return json({error:"Ruxsat yo‘q."},403);
  if(!await mayReviewAssignment(env,user,params.id))return json({error:"Vazifa topilmadi yoki sizga biriktirilmagan."},404);
  const rows=await env.DB.prepare(
    `SELECT e.id AS enrollmentId,u.full_name AS fullName,s.response_text AS response,
            s.score,s.teacher_feedback AS feedback,s.submitted_at AS submittedAt
     FROM assignment_submissions s
     JOIN enrollments e ON e.id=s.enrollment_id
     JOIN users u ON u.id=e.student_id
     WHERE s.assignment_id=? ORDER BY u.full_name COLLATE NOCASE`
  ).bind(params.id).all();
  return json({submissions:rows.results||[]});
}

export async function onRequestPatch({request,env,data,params}) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(!["leader","teacher"].includes(user.role)||user.must_change_password)return json({error:"Ruxsat yo‘q."},403);
  if(!requireSameOrigin(request))return json({error:"Origin noto‘g‘ri."},403);

  const body=await readJson(request);
  const score=Number(body?.score);
  const feedback=typeof body?.feedback==="string"?body.feedback.trim():"";
  const enrollmentId=typeof body?.enrollmentId==="string"?body.enrollmentId:"";
  if(!Number.isInteger(score)||score<0||score>100||feedback.length>2000||!enrollmentId)return json({error:"Baho yoki fikrni tekshiring."},400);
  const submission=await env.DB.prepare(
    `SELECT a.group_id AS groupId FROM assignments a
     JOIN assignment_submissions s ON s.assignment_id=a.id
     WHERE a.id=? AND s.enrollment_id=?`
  ).bind(params.id,enrollmentId).first();
  if(!submission)return json({error:"Yuborilgan vazifa topilmadi."},404);
  if(user.role==="teacher"){
    const assigned=await env.DB.prepare("SELECT 1 FROM group_teachers WHERE group_id=? AND teacher_id=?")
      .bind(submission.groupId,user.id).first();
    if(!assigned)return json({error:"Bu guruh sizga biriktirilmagan."},403);
  }
  await env.DB.batch([
    env.DB.prepare("UPDATE assignment_submissions SET score=?,teacher_feedback=?,reviewed_at=datetime('now'),reviewed_by=? WHERE assignment_id=? AND enrollment_id=?")
      .bind(score,feedback,user.id,params.id,enrollmentId),
    env.DB.prepare("INSERT INTO audit_events(id,actor_id,event_type,details_json) VALUES(?,?,'assignment.graded',?)")
      .bind(newId(),user.id,JSON.stringify({assignmentId:params.id,enrollmentId,score})),
  ]);
  return json({ok:true});
}
