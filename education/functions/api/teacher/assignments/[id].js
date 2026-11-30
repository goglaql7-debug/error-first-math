import { json, readJson, requireSameOrigin, newId } from "../../../../_lib/auth.js";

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
