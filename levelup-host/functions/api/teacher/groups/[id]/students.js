import { json } from "../../../../_lib/auth.js";

async function mayViewGroup(env,user,groupId) {
  if (user.role==="leader"&&!user.must_change_password) return true;
  if (user.role!=="teacher"||user.must_change_password) return false;
  return Boolean(await env.DB.prepare("SELECT 1 FROM group_teachers WHERE group_id=? AND teacher_id=?").bind(groupId,user.id).first());
}

export async function onRequestGet({ env,data,params }) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(!["leader","teacher"].includes(user.role)||user.must_change_password)return json({error:"Ruxsat yo‘q."},403);
  if(!await mayViewGroup(env,user,params.id))return json({error:"Bu guruh sizga biriktirilmagan."},403);
  const rows=await env.DB.prepare(
    `SELECT e.id AS enrollmentId,u.id AS studentId,u.full_name AS fullName,u.login,
            e.period_number AS periodNumber,e.starts_on AS startsOn,e.ends_on AS endsOn
     FROM enrollments e JOIN users u ON u.id=e.student_id
     WHERE e.group_id=? AND e.status='active' AND u.status='active'
       AND (e.ends_on IS NULL OR e.ends_on>=date('now'))
     ORDER BY u.full_name COLLATE NOCASE`
  ).bind(params.id).all();
  return json({students:rows.results||[]});
}

