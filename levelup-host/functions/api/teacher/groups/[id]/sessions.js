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
    "SELECT id,group_id AS groupId,starts_at AS startsAt,topic,status FROM group_sessions WHERE group_id=? ORDER BY starts_at DESC LIMIT 100"
  ).bind(params.id).all();
  return json({sessions:rows.results||[]});
}

export async function onRequestPost({request,env,data,params}) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(!["leader","teacher"].includes(user.role)||user.must_change_password)return json({error:"Ruxsat yo‘q."},403);
  if(!requireSameOrigin(request))return json({error:"Origin noto‘g‘ri."},403);
  if(!await mayManageGroup(env,user,params.id))return json({error:"Bu guruh sizga biriktirilmagan."},403);

  const body=await readJson(request);
  const startsAt=typeof body?.startsAt==="string"?body.startsAt:"";
  const topic=typeof body?.topic==="string"?body.topic.trim():"";
  if(!Number.isFinite(Date.parse(startsAt))||topic.length>200)return json({error:"Dars sanasi yoki mavzusini tekshiring."},400);
  const id=newId();
  await env.DB.prepare("INSERT INTO group_sessions (id,group_id,starts_at,topic,status) VALUES (?,?,?,?,'scheduled')")
    .bind(id,params.id,new Date(startsAt).toISOString(),topic).run();
  return json({session:{id,groupId:params.id,startsAt,topic,status:"scheduled"}},201);
}

