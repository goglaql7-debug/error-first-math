import { json, newId, readJson, requireSameOrigin } from "../../_lib/auth.js";

async function canManageSession(env,user,sessionId) {
  if(user.role==="leader"&&!user.must_change_password)return true;
  if(user.role!=="teacher"||user.must_change_password)return false;
  return Boolean(await env.DB.prepare(
    "SELECT 1 FROM group_sessions s JOIN group_teachers gt ON gt.group_id=s.group_id WHERE s.id=? AND gt.teacher_id=?"
  ).bind(sessionId,user.id).first());
}

export async function onRequestGet({env,data,request}) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(!["leader","teacher"].includes(user.role)||user.must_change_password)return json({error:"Ruxsat yo‘q."},403);
  const sessionId=new URL(request.url).searchParams.get("sessionId");
  if(!sessionId||!await canManageSession(env,user,sessionId))return json({error:"Dars topilmadi yoki sizga biriktirilmagan."},404);
  const rows=await env.DB.prepare(
    `SELECT e.id AS enrollmentId,u.full_name AS fullName,a.status,a.note
     FROM group_sessions s JOIN enrollments e ON e.group_id=s.group_id AND e.status='active'
     JOIN users u ON u.id=e.student_id AND u.status='active'
     LEFT JOIN attendance a ON a.session_id=s.id AND a.enrollment_id=e.id
     WHERE s.id=? AND (e.ends_on IS NULL OR e.ends_on>=date('now'))
     ORDER BY u.full_name COLLATE NOCASE`
  ).bind(sessionId).all();
  return json({students:rows.results||[]});
}

export async function onRequestPost(context) {
  const {request,env,data}=context;
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(!["leader","teacher"].includes(user.role)||user.must_change_password)return json({error:"Ruxsat yo‘q."},403);
  if(!requireSameOrigin(request))return json({error:"Origin noto‘g‘ri."},403);
  const body=await readJson(request);
  const sessionId=typeof body?.sessionId==="string"?body.sessionId:"";
  const records=Array.isArray(body?.records)?body.records.slice(0,90):[];
  if(!sessionId||!records.length||!await canManageSession(env,user,sessionId))return json({error:"Dars yoki davomat ma’lumotlari noto‘g‘ri."},400);
  const session=await env.DB.prepare("SELECT group_id AS groupId FROM group_sessions WHERE id=?").bind(sessionId).first();
  const allowed=new Set(["present","late","absent","excused"]);
  const statements=[];
  for(const record of records){
    if(typeof record?.enrollmentId!=="string"||!allowed.has(record.status)||typeof record.note!=="string"||record.note.length>500)return json({error:"Davomat yozuvini tekshiring."},400);
  }
  const enrollmentIds=[...new Set(records.map(record=>record.enrollmentId))];
  if(enrollmentIds.length!==records.length)return json({error:"Davomat ro‘yxatida takroriy o‘quvchi bor."},400);
  const placeholders=enrollmentIds.map(()=>"?").join(",");
  const members=await env.DB.prepare(
    "SELECT id FROM enrollments WHERE group_id=? AND status='active' AND id IN ("+placeholders+")"
  ).bind(session.groupId,...enrollmentIds).all();
  if((members.results||[]).length!==enrollmentIds.length)return json({error:"O‘quvchi ushbu guruhga tegishli emas."},400);
  for(const record of records){
    statements.push(env.DB.prepare(
      `INSERT INTO attendance(session_id,enrollment_id,status,note,marked_by,marked_at)
       VALUES(?,?,?,?,?,datetime('now'))
       ON CONFLICT(session_id,enrollment_id) DO UPDATE SET
         status=excluded.status,note=excluded.note,marked_by=excluded.marked_by,marked_at=datetime('now')`
    ).bind(sessionId,record.enrollmentId,record.status,record.note,user.id));
  }
  statements.push(env.DB.prepare(
    "INSERT INTO audit_events(id,actor_id,event_type,details_json) VALUES(?,?,'attendance.saved',?)"
  ).bind(newId(),user.id,JSON.stringify({sessionId,count:records.length})));
  await env.DB.batch(statements);

  // Telegram xabarlari ixtiyoriy: chat ID va TELEGRAM_BOT_TOKEN sozlangan bo‘lsa yuboriladi.
  const botToken = env.TELEGRAM_BOT_TOKEN;
  if (botToken) {
    const absentIds = records.filter(record => record.status === "absent").map(record => record.enrollmentId);
    if (absentIds.length) {
      const marks = absentIds.map(() => "?").join(",");
      const absentStudents = await env.DB.prepare(
        `SELECT u.telegram_chat_id AS chatId, u.full_name AS fullName
         FROM enrollments e JOIN users u ON u.id = e.student_id
         WHERE e.id IN (${marks}) AND u.telegram_chat_id IS NOT NULL AND u.telegram_chat_id != ''`
      ).bind(...absentIds).all();
      const deliveries = Promise.all((absentStudents.results || []).map(async student => {
        try {
          await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              chat_id: student.chatId,
              text: `Davomat xabarnomasi — Levelup Mathh\n\nHurmatli ${student.fullName}, bugungi darsda qatnashmadingiz. Video yozuvni platformada ko‘rib, uy vazifasini topshirishni unutmang!`,
            }),
          });
        } catch (error) {
          console.error("Davomat xabari yuborilmadi:", error);
        }
      }));
      if (typeof context.waitUntil === "function") context.waitUntil(deliveries);
      else await deliveries;
    }
  }
  return json({ok:true,saved:records.length});
}

