import {json,newId,readJson,requireSameOrigin} from "../../_lib/auth.js";

const placementTracks = ["basic", "milliy", "sat"];
function numericAnswer(value) {
 const parts = String(value).trim().replace("−","-").replace(",",".").split("/");
 if (parts.length > 2 || !parts.every(x => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(x.trim()))) return NaN;
 return Number(parts[0]) / Number(parts[1] ?? 1);
}
const configs={
 calls:{title:"Davomat",target:"O‘quvchi va dars",source:"absent",field:"Aloqa natijasi",options:["Bog‘lanildi","Javob bermadi","Qayta qo‘ng‘iroq"]},
 quality:{title:"Sifat nazorati",target:"O‘qituvchi",source:"teacher",field:"Dars sifati (1–5)",min:1,max:5},
 nigoh:{title:"NIGOH",target:"Guruh",source:"group",field:"Nazorat holati",options:["Kuzatuvda","Chora belgilandi","Hal qilindi"]},
 master:{title:"Mahorat darslari",target:"Guruh",source:"group",field:"Dars vaqti",date:true},
 move:{title:"Darsni ko‘chirish",target:"Dars",source:"session",field:"Yangi dars vaqti",date:true},
 finish:{title:"Daraja yakuni",target:"Guruh",source:"group",field:"Natija",options:["Daraja yakunlandi","Guruh tugatildi"]},
 salary:{title:"Maosh",target:"O‘qituvchi",source:"teacher",field:"Hisoblangan summa (so‘m)",min:0,max:1000000000},
 survey:{title:"NPS va CSAT",field:"Tavsiya qilish ehtimoli (0–10)",min:0,max:10},
 terms:{title:"To‘lov tartiblari",target:"Tarif",source:"tariff",field:"To‘lov tartibi",options:["Bir martalik","Oylik","Bo‘lib to‘lash"]}
};
function allowed(u,k,write){
 if(!u||u.must_change_password)return false;
 if(k==="survey")return write?u.role==="student":true;
 if(u.role==="leader")return true;
 if(k==="salary")return !write&&u.role==="teacher";
 if(["master","finish"].includes(k))return u.role==="teacher"||(!write&&k==="master"&&u.role==="student");
 return !write&&["awards","rankStudents","rankTeachers"].includes(k);
}
async function targets(db,type,u){
 const scope=u.role==="teacher"?" AND g.id IN (SELECT group_id FROM group_teachers WHERE teacher_id=?)":"";
 const queries={
 group:"SELECT g.id,g.title FROM student_groups g WHERE g.status='active'"+scope,
 session:"SELECT s.id,g.title||' · '||s.topic||' · '||s.starts_at title FROM group_sessions s JOIN student_groups g ON g.id=s.group_id WHERE s.status IN ('scheduled','rescheduled')",
 teacher:"SELECT id,full_name title FROM users WHERE role='teacher' AND status='active'",
 tariff:"SELECT t.id,c.title||' · '||t.title title FROM tariffs t JOIN courses c ON c.id=t.course_id WHERE t.status='active'",
 absent:"SELECT a.session_id||'/'||e.id id,u.full_name||' · '||s.starts_at title FROM attendance a JOIN enrollments e ON e.id=a.enrollment_id JOIN users u ON u.id=e.student_id JOIN group_sessions s ON s.id=a.session_id WHERE a.status='absent'"};
 if(!type||u.role==="student"||(u.role==="teacher"&&type!=="group"))return [];
 const q=db.prepare(queries[type]+" ORDER BY title");
 return (await (scope&&type==="group"?q.bind(u.id):q).all()).results;
}
async function rankings(db,teacher,month){
 const sql=teacher?
 "SELECT u.id,u.full_name title,round(avg(CAST(r.value AS REAL)),2) score,count(*) n FROM education_entries r JOIN users u ON u.id=r.target WHERE r.kind='quality' AND r.period=? GROUP BY u.id":
 "SELECT u.id,u.full_name title,round(avg(a.score),2) score,count(*) n FROM (SELECT enrollment_id,quiz_id,max(score_percent) score FROM quiz_attempts WHERE strftime('%Y-%m',completed_at,'+5 hours')=? GROUP BY enrollment_id,quiz_id) a JOIN enrollments e ON e.id=a.enrollment_id JOIN users u ON u.id=e.student_id GROUP BY u.id";
 return (await db.prepare(sql+" ORDER BY score DESC,n DESC,title,u.id").bind(month).all()).results;
}
export async function onRequestGet({request,data,env,params}){
 const u=data.user,k=params.kind,db=env.DB;
 if(k==="placement"&&u&&!u.must_change_password){
 const track=new URL(request.url).searchParams.get("track") || "basic";
 if(!placementTracks.includes(track) && track!=="legacy")return json({error:"Yo‘nalishni tanlang."},400);
 const questions=(await db.prepare("SELECT id,prompt,options_json FROM placement_questions WHERE track=? ORDER BY id").bind(track).all()).results;
 const results=await (u.role==="leader"?db.prepare("SELECT u.full_name title,r.* FROM placement_results r JOIN users u ON u.id=r.student ORDER BY r.created_at DESC LIMIT 100"):db.prepare("SELECT track,correct,total,created_at FROM placement_results WHERE student=? ORDER BY created_at DESC LIMIT 10").bind(u.id)).all();
 const hasLegacy=Boolean(await db.prepare("SELECT 1 FROM placement_questions WHERE track='legacy' LIMIT 1").first());
 return json({track,questions:questions.map(({id,prompt,options_json})=>({id,prompt,options:JSON.parse(options_json)})),hasLegacy,results:results.results});}
 if(!allowed(u,k,false))return json({error:"Ruxsat yo‘q."},403);
 const url=new URL(request.url),month=url.searchParams.get("month")||new Date(Date.now()+18000000).toISOString().slice(0,7);
 if(!/^\d{4}-\d{2}$/.test(month))return json({error:"Oyni tekshiring."},400);
 if(k==="awards"||k==="rankStudents"||k==="rankTeachers"){
 const [students,teachers]=await Promise.all([rankings(db,false,month),rankings(db,true,month)]);
 const placement=k==="rankStudents" ? (await db.prepare(`
   SELECT u.full_name name,r.track,MAX(ROUND(100.0*r.correct/r.total,2)) percent,
     (SELECT GROUP_CONCAT(title, ', ') FROM (SELECT DISTINCT g.title FROM enrollments e
      JOIN student_groups g ON g.id=e.group_id WHERE e.student_id=u.id AND e.status='active' ORDER BY g.title)) groupNames
   FROM placement_results r JOIN users u ON u.id=r.student
   WHERE r.total>0 AND strftime('%Y-%m',r.created_at,'+5 hours')=?
   GROUP BY u.id,r.track ORDER BY percent DESC,name,r.track,u.id`).bind(month).all()).results : [];
 return json({students,teachers,month,placement});}
 const config=configs[k];if(!config)return json({error:"Topilmadi"},404);
 let filter="",bindings=[k];
 if(u.role==="student"&&k==="master"){filter=" AND r.target IN (SELECT group_id FROM enrollments WHERE student_id=? AND status='active')";bindings.push(u.id);}
 else if(u.role!=="leader"){filter=k==="salary"?" AND r.target=?":k==="master"||k==="finish"?" AND r.target IN (SELECT group_id FROM group_teachers WHERE teacher_id=?)":" AND r.author=?";bindings.push(u.id);}
 const rows=(await db.prepare("SELECT r.*,u.full_name authorName,coalesce(g.title,t.title,v.full_name,s.topic,au.full_name,u.full_name) targetName FROM education_entries r JOIN users u ON u.id=r.author LEFT JOIN student_groups g ON g.id=r.target LEFT JOIN tariffs t ON t.id=r.target LEFT JOIN users v ON v.id=r.target LEFT JOIN group_sessions s ON s.id=r.target LEFT JOIN enrollments ae ON ae.id=substr(r.target,instr(r.target,'/')+1) LEFT JOIN users au ON au.id=ae.student_id WHERE r.kind=?"+filter+" ORDER BY r.rowid DESC LIMIT 300").bind(...bindings).all()).results;
 return json({config,rows,targets:await targets(db,config.source,u),canWrite:allowed(u,k,true)});
}
export async function onRequestPost({request,data,env,params}){
 const u=data.user,k=params.kind,db=env.DB,b=await readJson(request);
 if(!requireSameOrigin(request)||!u||u.must_change_password||!b)return json({error:"So‘rov rad etildi."},403);
 if(k==="placement"){
 if(u.role==="leader"&&b.prompt?.trim()&&b.answer?.trim()){await db.prepare("INSERT INTO placement_questions(id,prompt,answer) VALUES(?,?,?)").bind(newId(),b.prompt.trim().slice(0,1000),b.answer.trim().toLowerCase().slice(0,200)).run();return json({ok:true});}
 if(u.role!=="student")return json({error:"Ruxsat yo‘q"},403);
 const track=b.track||"legacy";
 if(!placementTracks.includes(track)&&track!=="legacy")return json({error:"Yo‘nalish tanlanmagan."},400);
 const qs=(await db.prepare("SELECT id,answer,options_json FROM placement_questions WHERE track=?").bind(track).all()).results;
 if(!qs.length||qs.some(q=>!String(b.answers?.[q.id]??"").trim()))return json({error:"Barcha savollarga javob bering."},400);
 if(qs.some(q=>q.options_json && !JSON.parse(q.options_json).includes(b.answers[q.id])))return json({error:"Har bir savol uchun variant tanlang."},400);
 const correct=qs.filter(q=>track==="legacy" ? String(b.answers[q.id]).trim().toLowerCase()===q.answer : Math.abs(numericAnswer(b.answers[q.id])-numericAnswer(q.answer)) < 1e-9).length;
 await db.prepare("INSERT INTO placement_results(id,student,correct,total,track) VALUES(?,?,?,?,?)").bind(newId(),u.id,correct,qs.length,track).run();return json({correct,total:qs.length,wrong:qs.length-correct,percent:Math.round(10000*correct/qs.length)/100});}
 const c=configs[k];if(!c||!allowed(u,k,true))return json({error:"Ruxsat yo‘q."},403);
 const target=k==="survey"?u.id:b.target,v=String(b.value??"").trim(),note=String(b.note||"").trim();
 if(!v||note.length>2000||(c.options&&!c.options.includes(v))||(c.min!==undefined&&(!Number.isInteger(Number(v))||Number(v)<c.min||Number(v)>c.max))||(c.date&&!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v)))return json({error:"Qiymatni tekshiring."},400);
 if(c.source&&!(await targets(db,c.source,u)).some(x=>x.id===target))return json({error:"Tanlangan yozuv mavjud emas."},400);
 if(k==="survey"&&!/^[1-5]$/.test(note))return json({error:"CSAT uchun 1–5 ball tanlang."},400);
 const stmts=[db.prepare("INSERT INTO education_entries(id,kind,target,author,value,note) VALUES(?,?,?,?,?,?)").bind(newId(),k,target,u.id,v,note)];
 if(k==="move")stmts.push(db.prepare("UPDATE group_sessions SET starts_at=?,status='rescheduled' WHERE id=?").bind(v,target));
 if(k==="master")stmts.push(db.prepare("INSERT INTO group_sessions(id,group_id,starts_at,topic) VALUES(?,?,?,?)").bind(newId(),target,v,note||"Mahorat darsi"));
 if(k==="finish"&&v==="Guruh tugatildi")stmts.push(db.prepare("UPDATE student_groups SET status='completed' WHERE id=?").bind(target));
 try{await db.batch(stmts);}catch(e){if(k==="survey"&&String(e).includes("UNIQUE"))return json({error:"Bu oy uchun javob saqlangan."},409);throw e;}
 return json({ok:true});}
