import { json, newId, readJson, requireSameOrigin } from "../../../../_lib/auth.js";

async function mayManageGroup(env,user,groupId) {
  if(user.role==="leader"&&!user.must_change_password)return true;
  if(user.role!=="teacher"||user.must_change_password)return false;
  return Boolean(await env.DB.prepare("SELECT 1 FROM group_teachers WHERE group_id=? AND teacher_id=?").bind(groupId,user.id).first());
}

export async function onRequestGet({env,data,params}) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(!["leader","teacher"].includes(user.role)||user.must_change_password)return json({error:"Ruxsat yo‘q."},403);
  if(!await mayManageGroup(env,user,params.id))return json({error:"Bu guruh sizga biriktirilmagan."},403);
  const rows=await env.DB.prepare(
    `SELECT a.id,a.title,a.instructions,a.due_at AS dueAt,a.created_at AS createdAt,l.title AS lessonTitle,
            COUNT(s.enrollment_id) AS submissions
     FROM assignments a LEFT JOIN lessons l ON l.id=a.lesson_id
     LEFT JOIN assignment_submissions s ON s.assignment_id=a.id
     WHERE a.group_id=? GROUP BY a.id ORDER BY a.created_at DESC LIMIT 100`
  ).bind(params.id).all();
  return json({assignments:rows.results||[]});
}

export async function onRequestPost({request,env,data,params}) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(!["leader","teacher"].includes(user.role)||user.must_change_password)return json({error:"Ruxsat yo‘q."},403);
  if(!requireSameOrigin(request))return json({error:"Origin noto‘g‘ri."},403);
  if(!await mayManageGroup(env,user,params.id))return json({error:"Bu guruh sizga biriktirilmagan."},403);

  const body=await readJson(request);
  const title=typeof body?.title==="string"?body.title.trim():"";
  const instructions=typeof body?.instructions==="string"?body.instructions.trim():"";
  const lessonId=typeof body?.lessonId==="string"&&body.lessonId?body.lessonId:null;
  const dueAt=typeof body?.dueAt==="string"&&body.dueAt?body.dueAt:null;
  if(title.length<2||title.length>160||instructions.length>5000||(dueAt&&!Number.isFinite(Date.parse(dueAt))))return json({error:"Vazifa ma’lumotlarini tekshiring."},400);
  if(lessonId){
    const row=await env.DB.prepare(
      `SELECT 1 FROM lessons l JOIN plan_sections s ON s.id=l.section_id
       JOIN learning_plans p ON p.id=s.plan_id JOIN student_groups g ON g.course_id=p.course_id
       WHERE l.id=? AND g.id=? LIMIT 1`
    ).bind(lessonId,params.id).first();
    if(!row)return json({error:"Dars ushbu guruh kursiga tegishli emas."},400);
  }

  const id=newId();
  await env.DB.prepare(
    "INSERT INTO assignments(id,group_id,lesson_id,title,instructions,due_at,created_by) VALUES(?,?,?,?,?,?,?)"
  ).bind(id,params.id,lessonId,title,instructions,dueAt?new Date(dueAt).toISOString():null,user.id).run();
  return json({assignment:{id,title,instructions,dueAt}},201);
}

