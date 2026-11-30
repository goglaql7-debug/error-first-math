const limits = {
  classA: { column: "class_a_operations", cap: 900000 },
  classB: { column: "class_b_operations", cap: 9000000 },
};

export async function reserveMediaOperation(env, kind) {
  const limit = limits[kind];
  if (!limit) return false;
  const column = limit.column;
  try {
    const result = await env.DB.prepare(
      `INSERT INTO monthly_media_usage (month_utc, ${column}, updated_at)
       VALUES (strftime('%Y-%m', 'now'), 1, datetime('now'))
       ON CONFLICT(month_utc) DO UPDATE SET
         ${column} = ${column} + 1,
         updated_at = datetime('now')
       WHERE ${column} < ${limit.cap}`
    ).run();
    return result.meta?.changes === 1;
  } catch {
    return false;
  }
}
