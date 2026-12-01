import { json } from "../../_lib/auth.js";

export async function onRequestGet({ env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(user.role) || user.must_change_password) return json({ error: "Darslar ro‘yxatiga ruxsat yo‘q." }, 403);

  const result = user.role === "leader"
    ? await env.DB.prepare(
        `SELECT l.id, l.title, p.course_id AS courseId, c.title AS courseTitle, p.title AS planTitle,l.video_bytes AS videoBytes
         FROM lessons l JOIN plan_sections s ON s.id=l.section_id
         JOIN learning_plans p ON p.id=s.plan_id JOIN courses c ON c.id=p.course_id
         WHERE p.status IN ('active','draft') AND l.status IN ('draft','published')
         ORDER BY c.title,p.title,s.position,l.position`
      ).all()
    : await env.DB.prepare(
        `SELECT DISTINCT l.id,l.title,p.course_id AS courseId,c.title AS courseTitle,p.title AS planTitle,l.video_bytes AS videoBytes
         FROM lessons l JOIN plan_sections s ON s.id=l.section_id
         JOIN learning_plans p ON p.id=s.plan_id JOIN courses c ON c.id=p.course_id
         JOIN student_groups g ON g.course_id=p.course_id
         JOIN group_teachers gt ON gt.group_id=g.id
         WHERE gt.teacher_id=? AND g.status='active' AND p.status='active'
           AND l.status IN ('draft','published')
         ORDER BY c.title,p.title,s.position,l.position`
      ).bind(user.id).all();
  return json({ lessons: result.results||[] });
}

