import {json,newId,readJson,requireSameOrigin} from "../../_lib/auth.js";
export async function onRequestPost({request,data,env}){
 if(data.user?.role!=="leader"||data.user.must_change_password||!requireSameOrigin(request))return json({error:"Ruxsat yo‘q"},403);
 const b=await readJson(request),title=String(b?.title||"").trim(),course=String(b?.course||"").trim();
 if(title.length<2||title.length>160||course.length<2||course.length>160)return json({error:"Kurs va dars nomini kiriting."},400);
 const db=env.DB,id=newId(),code="VIDEO-"+course;
 const existing=await db.prepare("SELECT id FROM courses WHERE title=? AND status!='archived' ORDER BY created_at LIMIT 1").bind(course).first();
 const cid=existing?.id||newId();
 await db.batch([
 ...(existing?[]:[db.prepare("INSERT INTO courses(id,code,title) VALUES(?,?,?)").bind(cid,code+"-"+cid,course)]),
 db.prepare("INSERT OR IGNORE INTO learning_plans(id,course_id,title) SELECT 'vp-'||id,id,'Video darslar' FROM courses WHERE id=?").bind(cid),
 db.prepare("INSERT OR IGNORE INTO plan_sections(id,plan_id,title) SELECT 'vs-'||id,'vp-'||id,'Darslar' FROM courses WHERE id=?").bind(cid),
 db.prepare("INSERT INTO lessons(id,section_id,title,position) SELECT ?,'vs-'||id,?,(SELECT COUNT(*) FROM lessons WHERE section_id='vs-'||c.id) FROM courses c WHERE id=?").bind(id,title,cid)
 ]);
 return json({id});
}
