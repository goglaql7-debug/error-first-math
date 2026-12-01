import { json } from "../../_lib/auth.js";

export async function onRequestGet({ env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "leader") return json({ error: "Bu bo‘lim faqat rahbar uchun." }, 403);
  if (user.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);

  const specs = [
    ["O‘quvchilar", "accounts", "SELECT status,COUNT(*) n FROM users WHERE role='student' AND is_archived = 0 GROUP BY status", ["active", "paused", "blocked"]],
    ["Kuratorlar", "teachers", "SELECT status,COUNT(*) n FROM users WHERE role='teacher' AND is_archived = 0 GROUP BY status", ["active", "paused", "blocked"]],
    ["Faol guruhlar", "groups", "SELECT status,COUNT(*) n FROM student_groups GROUP BY status", ["active", "completed", "archived"]],
  ];
  const [series, finance, expiring, churnRisk] = await Promise.all([
    Promise.all(specs.map(async ([label, view, sql, statuses]) => {
      const { results } = await env.DB.prepare(sql).all();
      return { label, view, rows: statuses.map(status => ({ status, n: results.find(r => r.status === status)?.n || 0 })) };
    })),
    env.DB.prepare(
      `SELECT COALESCE(SUM(amount_uzs), 0) AS monthlyRevenue, COUNT(*) AS paymentCount
       FROM payments
       WHERE strftime('%Y-%m', created_at, '+5 hours') = strftime('%Y-%m', 'now', '+5 hours')`
    ).first(),
    env.DB.prepare(
      `SELECT e.id AS enrollmentId, u.full_name AS fullName, u.login,
              c.title AS courseTitle, t.title AS tariffTitle, t.price_uzs AS priceUzs,
              e.ends_on AS endsOn
       FROM enrollments e
       JOIN users u ON u.id = e.student_id
       JOIN courses c ON c.id = e.course_id
       JOIN tariffs t ON t.id = e.tariff_id
       WHERE e.status = 'active' AND u.status = 'active' AND u.is_archived = 0
         AND e.ends_on IS NOT NULL AND e.ends_on <= date('now', '+5 days')
       ORDER BY e.ends_on ASC LIMIT 30`
    ).all(),
    env.DB.prepare(
      `SELECT u.id, u.full_name AS fullName, g.title AS groupTitle, COUNT(*) AS absentCount
       FROM attendance a
       JOIN enrollments e ON e.id = a.enrollment_id
       JOIN users u ON u.id = e.student_id
       JOIN student_groups g ON g.id = e.group_id
       WHERE a.status = 'absent' AND a.marked_at >= datetime('now', '-14 days')
         AND e.status = 'active' AND u.status = 'active' AND u.is_archived = 0
       GROUP BY u.id, g.id HAVING COUNT(*) >= 2
       ORDER BY absentCount DESC LIMIT 20`
    ).all(),
  ]);

  return json({
    series,
    finance: { monthlyRevenue: finance?.monthlyRevenue || 0, paymentCount: finance?.paymentCount || 0 },
    expiringEnrollments: expiring.results || [],
    churnRisk: churnRisk.results || [],
  });
}
