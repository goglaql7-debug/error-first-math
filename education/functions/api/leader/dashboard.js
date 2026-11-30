import { json } from "../../../_lib/auth.js";

export async function onRequestGet({ env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "leader") return json({ error: "Bu bo‘lim faqat rahbar uchun." }, 403);
  if (user.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);

  const [students, teachers, groups, courses, lessons] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'student' AND status = 'active'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'teacher' AND status = 'active'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM student_groups WHERE status = 'active'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM courses WHERE status = 'active'").first(),
    env.DB.prepare("SELECT COUNT(*) AS total FROM lessons WHERE status = 'published'").first(),
  ]);

  return json({
    counts: {
      students: students?.total || 0,
      teachers: teachers?.total || 0,
      activeGroups: groups?.total || 0,
      activeCourses: courses?.total || 0,
      publishedLessons: lessons?.total || 0,
    },
  });
}
