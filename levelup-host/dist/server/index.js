const encoder = new TextEncoder();

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function validLogin(value) {
  return typeof value === "string" && /^[a-zA-Z0-9._-]{4,40}$/.test(value);
}

function validName(value) {
  return typeof value === "string" && value.trim().length >= 2 && value.trim().length <= 100;
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 },
    key,
    256
  );
  return "pbkdf2$100000$" + toBase64Url(salt) + "$" + toBase64Url(new Uint8Array(bits));
}

async function verifyPassword(password, stored) {
  if (typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2" || parts[1] !== "100000") return false;
  const saltText = parts[2].replace(/-/g, "+").replace(/_/g, "/");
  const expectedText = parts[3].replace(/-/g, "+").replace(/_/g, "/");
  const salt = Uint8Array.from(atob(saltText + "=".repeat((4 - saltText.length % 4) % 4)), c => c.charCodeAt(0));
  const expected = Uint8Array.from(atob(expectedText + "=".repeat((4 - expectedText.length % 4) % 4)), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 },
    key,
    expected.length * 8
  );
  return constantTimeBytesEqual(new Uint8Array(bits), expected);
}

function constantTimeBytesEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function createTemporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#";
  const values = crypto.getRandomValues(new Uint8Array(18));
  return Array.from(values, n => alphabet[n % alphabet.length]).join("");
}

function createSessionToken() {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

async function sha256(value) {
  const bytes = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return toBase64Url(new Uint8Array(bytes));
}

function cookieValue(request, name) {
  const header = request.headers.get("cookie") || "";
  const part = header.split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
}

function sessionCookie(token, maxAge = 60 * 60 * 24 * 14) {
  return "efm_session=" + encodeURIComponent(token) + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + maxAge;
}

function clearSessionCookie() {
  return "efm_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
}

function requireSameOrigin(request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

function newId() {
  return crypto.randomUUID();
}


const module0=(()=>{

async function onRequest(context) {
  context.data.user = null;
  const token = cookieValue(context.request, "efm_session");
  if (token) {
    const tokenHash = await sha256(token);
    const user = await context.env.DB.prepare(
      `SELECT u.id, u.login, u.full_name, u.role, u.must_change_password
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now') AND u.status = 'active' AND u.is_archived = 0`
    ).bind(tokenHash).first();
    if (user) context.data.user = user;
  }
  return context.next();
}


return {onRequest};})();

const module1=(()=>{

async function onRequestPost({ request, env, data }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (actor.role !== "leader") return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (actor.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const login = typeof body?.login === "string" ? body.login.trim() : "";
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const role = body?.role;
  const courseId = typeof body?.courseId === "string" ? body.courseId : "";
  const tariffId = typeof body?.tariffId === "string" ? body.tariffId : "";
  const groupId = typeof body?.groupId === "string" && body.groupId ? body.groupId : null;

  if (!/^[a-zA-Z0-9._-]{4,40}$/.test(login) || fullName.length < 2 || fullName.length > 100) {
    return json({ error: "Login yoki to‘liq ism talablarga mos emas." }, 400);
  }
  if (role !== "student" && role !== "teacher") return json({ error: "Faqat o‘quvchi yoki o‘qituvchi hisobi yaratiladi." }, 400);

  let tariff = null;
  if (role === "student") {
    if (!courseId || !tariffId) return json({ error: "O‘quvchi uchun kurs va tarifni tanlang." }, 400);
    tariff = await env.DB.prepare(
      "SELECT t.course_id, t.duration_days FROM tariffs t JOIN courses c ON c.id = t.course_id WHERE t.id = ? AND t.status = 'active' AND c.status = 'active'"
    ).bind(tariffId).first();
    if (!tariff || tariff.course_id !== courseId) return json({ error: "Tanlangan tarif shu kursga tegishli emas." }, 400);
    if (groupId) {
      const group = await env.DB.prepare("SELECT id FROM student_groups WHERE id = ? AND course_id = ? AND status = 'active'")
        .bind(groupId, courseId).first();
      if (!group) return json({ error: "Guruh tanlangan kursga mos emas." }, 400);
    }
  }

  const id = newId();
  const enrollmentId = role === "student" ? newId() : null;
  const temporaryPassword = createTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  const statements = [
    env.DB.prepare(
      "INSERT INTO users (id, login, password_hash, full_name, role, status, must_change_password) VALUES (?, ?, ?, ?, ?, 'active', 1)"
    ).bind(id, login, passwordHash, fullName, role),
  ];

  if (role === "student") {
    statements.push(env.DB.prepare(
      `INSERT INTO enrollments (id, student_id, course_id, tariff_id, group_id, period_number, starts_on, ends_on, status)
       SELECT ?, ?, ?, ?, ?, 1, date('now'),
       CASE WHEN duration_days IS NULL THEN NULL ELSE date('now', '+' || duration_days || ' days') END,
       'active'
       FROM tariffs WHERE id = ? AND status = 'active'`
    ).bind(enrollmentId, id, courseId, tariffId, groupId, tariffId));
  }

  statements.push(env.DB.prepare(
    "INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'account.created', ?)"
  ).bind(newId(), actor.id, id, JSON.stringify({ role, courseId: role === "student" ? courseId : null, tariffId: role === "student" ? tariffId : null })));

  try {
    await env.DB.batch(statements);
  } catch {
    return json({ error: "Hisob yaratilmadi. Login band bo‘lishi mumkin." }, 409);
  }

  return json({
    ok: true,
    account: { login, fullName, role, temporaryPassword, enrollmentId },
    message: "Vaqtinchalik parol bir marta ko‘rsatiladi. O‘quvchi birinchi kirishda uni almashtiradi.",
  }, 201);
}


return {onRequestPost};})();

const module2=(()=>{

function isLeader(user) {
  return user && user.role === "leader" && !user.must_change_password;
}

async function onRequestGet({ env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  const result = await env.DB.prepare(
    "SELECT id, code, title, description, status, created_at AS createdAt FROM courses ORDER BY title"
  ).all();
  return json({ courses: result.results || [] });
}

async function onRequestPost({ request, env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  if (!/^[A-Z0-9_-]{2,24}$/.test(code) || title.length < 2 || title.length > 120 || description.length > 2000) {
    return json({ error: "Kurs kodi yoki nomi talablarga mos emas." }, 400);
  }

  const id = newId();
  try {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO courses (id, code, title, description, status) VALUES (?, ?, ?, ?, 'draft')")
        .bind(id, code, title, description),
      env.DB.prepare("INSERT INTO audit_events (id, actor_id, event_type, details_json) VALUES (?, ?, 'course.created', ?)")
        .bind(newId(), data.user.id, JSON.stringify({ courseId: id, code })),
    ]);
  } catch {
    return json({ error: "Kurs yaratilmadi. Kod takrorlanmaganini tekshiring." }, 409);
  }
  return json({ course: { id, code, title, description, status: "draft" } }, 201);
}


return {onRequestGet,onRequestPost};})();

const module3=(()=>{

function isLeader(user) {
  return user && user.role === "leader" && !user.must_change_password;
}

async function onRequestGet({ env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu bo‘lim faqat rahbar uchun." }, 403);

  const plans = await env.DB.prepare(
    `SELECT p.id, p.course_id AS courseId, c.title AS courseTitle, p.title, p.description, p.status
     FROM learning_plans p JOIN courses c ON c.id = p.course_id
     ORDER BY c.title, p.title`
  ).all();
  const sections = await env.DB.prepare(
    "SELECT id, plan_id AS planId, title, position FROM plan_sections ORDER BY position, title"
  ).all();
  const lessons = await env.DB.prepare(
    `SELECT l.id, l.section_id AS sectionId, s.plan_id AS planId, p.course_id AS courseId,
            l.title, l.description, l.position, l.required_score AS requiredScore,
            l.status, l.video_bytes AS videoBytes
     FROM lessons l
     JOIN plan_sections s ON s.id = l.section_id
     JOIN learning_plans p ON p.id = s.plan_id
     ORDER BY s.position, l.position`
  ).all();
  const access = await env.DB.prepare(
    `SELECT tl.tariff_id AS tariffId, tl.lesson_id AS lessonId
     FROM tariff_lessons tl ORDER BY tl.tariff_id, tl.lesson_id`
  ).all();

  return json({
    plans: plans.results || [],
    sections: sections.results || [],
    lessons: lessons.results || [],
    tariffAccess: access.results || [],
  });
}

async function onRequestPost({ request, env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const action = body?.action;
  const id = newId();

  if (action === "plan") {
    const courseId = typeof body.courseId === "string" ? body.courseId : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const course = await env.DB.prepare("SELECT id FROM courses WHERE id = ? AND status != 'archived'")
      .bind(courseId).first();
    if (!course || title.length < 2 || title.length > 160 || description.length > 3000) {
      return json({ error: "O‘quv reja ma’lumotlarini tekshiring." }, 400);
    }
    await env.DB.prepare("INSERT INTO learning_plans (id, course_id, title, description) VALUES (?, ?, ?, ?)")
      .bind(id, courseId, title, description).run();
    return json({ id, action }, 201);
  }

  if (action === "section") {
    const planId = typeof body.planId === "string" ? body.planId : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const position = Number.isInteger(body.position) && body.position >= 0 ? body.position : 0;
    const plan = await env.DB.prepare("SELECT id FROM learning_plans WHERE id = ? AND status != 'archived'")
      .bind(planId).first();
    if (!plan || title.length < 2 || title.length > 160) return json({ error: "Bo‘lim ma’lumotlarini tekshiring." }, 400);
    await env.DB.prepare("INSERT INTO plan_sections (id, plan_id, title, position) VALUES (?, ?, ?, ?)")
      .bind(id, planId, title, position).run();
    return json({ id, action }, 201);
  }

  if (action === "lesson") {
    const sectionId = typeof body.sectionId === "string" ? body.sectionId : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const position = Number.isInteger(body.position) && body.position >= 0 ? body.position : 0;
    const requiredScore = Number.isInteger(body.requiredScore) ? body.requiredScore : 70;
    const section = await env.DB.prepare(
      `SELECT s.id FROM plan_sections s JOIN learning_plans p ON p.id = s.plan_id
       WHERE s.id = ? AND p.status != 'archived'`
    ).bind(sectionId).first();
    if (!section || title.length < 2 || title.length > 160 || description.length > 5000 || requiredScore < 0 || requiredScore > 100) {
      return json({ error: "Dars ma’lumotlarini tekshiring." }, 400);
    }
    await env.DB.prepare(
      "INSERT INTO lessons (id, section_id, title, description, position, required_score, status) VALUES (?, ?, ?, ?, ?, ?, 'draft')"
    ).bind(id, sectionId, title, description, position, requiredScore).run();
    return json({ id, action, status: "draft" }, 201);
  }

  if (action === "grant_lesson") {
    const tariffId = typeof body.tariffId === "string" ? body.tariffId : "";
    const lessonId = typeof body.lessonId === "string" ? body.lessonId : "";
    const row = await env.DB.prepare(
      `SELECT t.id AS tariffId FROM tariffs t
       JOIN lessons l ON l.id = ?
       JOIN plan_sections s ON s.id = l.section_id
       JOIN learning_plans p ON p.id = s.plan_id AND p.course_id = t.course_id
       WHERE t.id = ? AND t.status = 'active'`
    ).bind(lessonId, tariffId).first();
    if (!row) return json({ error: "Tarif va dars bir kursga tegishli ekanini tekshiring." }, 400);
    await env.DB.prepare("INSERT OR IGNORE INTO tariff_lessons (tariff_id, lesson_id) VALUES (?, ?)")
      .bind(tariffId, lessonId).run();
    return json({ ok: true }, 201);
  }

  return json({ error: "Noma’lum amal." }, 400);
}


return {onRequestGet,onRequestPost};})();

const module4=(()=>{

function isLeader(user) {
  return user && user.role === "leader" && !user.must_change_password;
}

async function onRequestGet({ env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu bo‘lim faqat rahbar uchun." }, 403);
  const result = await env.DB.prepare(
    `SELECT g.id, g.course_id AS courseId, c.title AS courseTitle, g.title, g.schedule_text AS schedule,
            g.starts_on AS startsOn, g.ends_on AS endsOn, g.status
     FROM student_groups g JOIN courses c ON c.id = g.course_id
     ORDER BY CASE WHEN g.status = 'active' THEN 0 ELSE 1 END, g.title`
  ).all();
  return json({ groups: result.results || [] });
}

async function onRequestPost({ request, env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const courseId = typeof body?.courseId === "string" ? body.courseId : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const schedule = typeof body?.schedule === "string" ? body.schedule.trim() : "";
  const teacherIds = Array.isArray(body?.teacherIds) ? [...new Set(body.teacherIds)].slice(0, 10) : [];
  if (!courseId || title.length < 2 || title.length > 120 || schedule.length > 300) {
    return json({ error: "Guruh ma’lumotlarini tekshiring." }, 400);
  }

  const course = await env.DB.prepare("SELECT id FROM courses WHERE id = ? AND status = 'active'")
    .bind(courseId).first();
  if (!course) return json({ error: "Faol kurs topilmadi." }, 404);
  if (teacherIds.length) {
    const placeholders = teacherIds.map(() => "?").join(",");
    const found = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM users WHERE role = 'teacher' AND status = 'active' AND id IN (" + placeholders + ")"
    ).bind(...teacherIds).first();
    if (found.total !== teacherIds.length) return json({ error: "O‘qituvchilardan biri topilmadi yoki faol emas." }, 400);
  }

  const id = newId();
  const statements = [
    env.DB.prepare("INSERT INTO student_groups (id, course_id, title, schedule_text, starts_on, ends_on, status) VALUES (?, ?, ?, ?, ?, ?, 'active')")
      .bind(id, courseId, title, schedule, body?.startsOn || null, body?.endsOn || null),
  ];
  for (const teacherId of teacherIds) {
    statements.push(env.DB.prepare("INSERT INTO group_teachers (group_id, teacher_id) VALUES (?, ?)")
      .bind(id, teacherId));
  }
  statements.push(env.DB.prepare(
    "INSERT INTO audit_events (id, actor_id, event_type, details_json) VALUES (?, ?, 'group.created', ?)"
  ).bind(newId(), data.user.id, JSON.stringify({ groupId: id, courseId })));

  try {
    await env.DB.batch(statements);
  } catch {
    return json({ error: "Guruh yaratilmadi. Sana va o‘qituvchi ma’lumotlarini tekshiring." }, 400);
  }
  return json({ group: { id, courseId, title, schedule, teacherIds } }, 201);
}


return {onRequestGet,onRequestPost};})();

const module5=(()=>{

const MAX_FILE_MB = 150;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
const PART_BYTES = 4 * 1024 * 1024;      // bitta so‘rov hajmi
const CHUNK_BYTES = 512 * 1024;          // bazadagi bo‘lak hajmi (o‘qish tomoni bilan bir xil)
const STORAGE_CAP_BYTES = 420 * 1024 * 1024; // D1 bepul 500 MB chegarasidan oldin to‘xtash

async function onRequestPost({ request, env, data, params }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(actor.role) || actor.must_change_password) {
    return json({ error: "Video yuklash uchun o‘qituvchi yoki rahbar hisobi kerak." }, 403);
  }
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const lesson = await env.DB.prepare(
    `SELECT l.id, l.video_key AS videoKey, l.video_bytes AS videoBytes,
            p.course_id AS courseId
     FROM lessons l
     JOIN plan_sections s ON s.id = l.section_id
     JOIN learning_plans p ON p.id = s.plan_id
     WHERE l.id = ?`
  ).bind(params.id).first();
  if (!lesson) return json({ error: "Dars topilmadi." }, 404);

  if (actor.role === "teacher") {
    const assigned = await env.DB.prepare(
      `SELECT 1 FROM group_teachers gt
       JOIN student_groups g ON g.id = gt.group_id
       WHERE gt.teacher_id = ? AND g.course_id = ? AND g.status = 'active'
       LIMIT 1`
    ).bind(actor.id, lesson.courseId).first();
    if (!assigned) return json({ error: "Bu kursga biriktirilgan o‘qituvchi emassiz." }, 403);
  }

  // Bo‘lakli yuklash: brauzer videoni 4 MiB li qismlarga bo‘lib ketma-ket yuboradi.
  // Shu tufayli bitta so‘rovga katta fayl sig‘ishi shart emas (bepul tarif cheklovlariga mos).
  const url = new URL(request.url);
  const action = url.searchParams.get("action");
  const version = url.searchParams.get("version") || "";
  const size = Number(url.searchParams.get("size"));
  if (!/^[0-9a-f-]{36}$/.test(version)) return json({ error: "Yuklash identifikatori noto‘g‘ri." }, 400);
  if (!Number.isInteger(size) || size < 1 || size > MAX_FILE_BYTES) {
    return json({ error: "Video " + MAX_FILE_MB + " MB dan kichik bo‘lishi kerak. Uni siqib, qayta yuklang." }, 413);
  }
  const total = Math.ceil(size / PART_BYTES);
  const chunkCount = Math.ceil(size / CHUNK_BYTES);

  if (action === "part") {
    const index = Number(url.searchParams.get("index"));
    if (!Number.isInteger(index) || index < 0 || index >= total) return json({ error: "Qism raqami noto‘g‘ri." }, 400);
    const mime = (request.headers.get("content-type") || "").split(";")[0].trim();
    if (!["video/mp4", "video/webm"].includes(mime)) return json({ error: "Hozircha MP4 yoki WebM video qabul qilinadi." }, 415);
    if (index === 0) {
      const used = await env.DB.prepare("SELECT COALESCE(SUM(video_bytes),0) AS n FROM lessons").first("n");
      if (used + size - (lesson.videoBytes || 0) > STORAGE_CAP_BYTES) {
        return json({ error: "Video xotirasi to‘lgan. Eski videolarni almashtiring yoki kichikroq video yuklang." }, 507);
      }
      // Tugallanmay qolgan avvalgi urinishlarni tozalash (joriy video tegilmaydi).
      await env.DB.prepare(
        "DELETE FROM video_chunks WHERE lesson_id = ? AND version <> COALESCE((SELECT video_key FROM lessons WHERE id = ?), '')"
      ).bind(lesson.id, lesson.id).run();
    }
    const body = await request.arrayBuffer();
    const expected = index < total - 1 ? PART_BYTES : size - (total - 1) * PART_BYTES;
    if (body.byteLength !== expected) return json({ error: "Qism hajmi mos kelmadi. Qayta urinib ko‘ring." }, 400);
    const statements = [];
    for (let offset = 0; offset < body.byteLength; offset += CHUNK_BYTES) {
      statements.push(env.DB.prepare(
        "INSERT OR REPLACE INTO video_chunks (lesson_id, version, seq, mime, bytes) VALUES (?, ?, ?, ?, ?)"
      ).bind(lesson.id, version, (index * PART_BYTES + offset) / CHUNK_BYTES, mime, body.slice(offset, offset + CHUNK_BYTES)));
    }
    await env.DB.batch(statements);
    return json({ ok: true, index, total });
  }

  if (action === "finish") {
    const check = await env.DB.prepare(
      "SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(bytes)),0) AS bytes FROM video_chunks WHERE lesson_id = ? AND version = ?"
    ).bind(lesson.id, version).first();
    if (!check || check.n !== chunkCount || check.bytes !== size) {
      return json({ error: "Video to‘liq yuklanmadi. Qaytadan yuklab ko‘ring." }, 409);
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE lessons SET video_key = ?, video_bytes = ? WHERE id = ?").bind(version, size, lesson.id),
      env.DB.prepare("DELETE FROM video_chunks WHERE lesson_id = ? AND version <> ?").bind(lesson.id, version),
    ]);
    return json({ ok: true, bytes: size });
  }

  return json({ error: "Noma’lum amal." }, 400);
}

async function onRequestDelete({ request, env, data, params }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(actor.role) || actor.must_change_password) {
    return json({ error: "Videoni o‘chirish uchun o‘qituvchi yoki rahbar hisobi kerak." }, 403);
  }
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const lesson = await env.DB.prepare(
    `SELECT l.id, l.video_key AS videoKey, p.course_id AS courseId
     FROM lessons l
     JOIN plan_sections s ON s.id = l.section_id
     JOIN learning_plans p ON p.id = s.plan_id
     WHERE l.id = ?`
  ).bind(params.id).first();
  if (!lesson) return json({ error: "Dars topilmadi." }, 404);
  if (!lesson.videoKey) return json({ error: "Bu darsga video yuklanmagan." }, 404);

  if (actor.role === "teacher") {
    const assigned = await env.DB.prepare(
      `SELECT 1 FROM group_teachers gt
       JOIN student_groups g ON g.id = gt.group_id
       WHERE gt.teacher_id = ? AND g.course_id = ? AND g.status = 'active'
       LIMIT 1`
    ).bind(actor.id, lesson.courseId).first();
    if (!assigned) return json({ error: "Bu kursga biriktirilgan o‘qituvchi emassiz." }, 403);
  }

  await env.DB.batch([
    env.DB.prepare("UPDATE lessons SET video_key = NULL, video_bytes = NULL WHERE id = ?").bind(lesson.id),
    env.DB.prepare("DELETE FROM video_chunks WHERE lesson_id = ?").bind(lesson.id),
  ]);
  return json({ ok: true });
}

return {onRequestPost,onRequestDelete};})();

const module6=(()=>{

async function onRequestPost({ request, env, data }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (actor.role !== "leader" || actor.must_change_password) {
    return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  }
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const enrollmentId = typeof body?.enrollmentId === "string" ? body.enrollmentId : "";
  const amountUzs = Number(body?.amountUzs);
  const days = Number(body?.days ?? 30);
  const methods = ["cash", "card", "payme", "click", "transfer"];
  const method = methods.includes(body?.method) ? body.method : "cash";
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 300) : "";

  if (!enrollmentId || !Number.isSafeInteger(amountUzs) || amountUzs < 0 ||
      !Number.isInteger(days) || days < 1 || days > 365) {
    return json({ error: "To‘lov summasi yoki kunlar soni noto‘g‘ri." }, 400);
  }

  const enrollment = await env.DB.prepare(
    "SELECT id, student_id AS studentId FROM enrollments WHERE id = ?"
  ).bind(enrollmentId).first();
  if (!enrollment) return json({ error: "Obuna topilmadi." }, 404);

  const paymentId = newId();
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE enrollments
       SET status = 'active', period_number = period_number + 1,
           ends_on = date(CASE WHEN ends_on IS NOT NULL AND ends_on >= date('now')
                               THEN ends_on ELSE date('now') END, '+' || ? || ' days')
       WHERE id = ?`
    ).bind(days, enrollmentId),
    env.DB.prepare(
      `INSERT INTO payments (id, enrollment_id, student_id, amount_uzs, method, period_added_days, note, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(paymentId, enrollmentId, enrollment.studentId, amountUzs, method, days, note, actor.id),
    env.DB.prepare(
      "INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'enrollment.renewed', ?)"
    ).bind(newId(), actor.id, enrollment.studentId, JSON.stringify({ enrollmentId, amountUzs, days, method })),
  ]);

  const updated = await env.DB.prepare(
    "SELECT ends_on AS endsOn, period_number AS periodNumber FROM enrollments WHERE id = ?"
  ).bind(enrollmentId).first();
  return json({ ok: true, paymentId, endsOn: updated.endsOn, periodNumber: updated.periodNumber });
}

return {onRequestPost};})();

const module7=(()=>{

async function canManageQuiz(env, user, quizId) {
  if (user.role === "leader" && !user.must_change_password) return true;
  if (user.role !== "teacher" || user.must_change_password) return false;
  return Boolean(await env.DB.prepare(
    `SELECT 1 FROM quizzes q
     JOIN lessons l ON l.id=q.lesson_id
     JOIN plan_sections s ON s.id=l.section_id
     JOIN learning_plans p ON p.id=s.plan_id
     JOIN student_groups g ON g.course_id=p.course_id
     JOIN group_teachers gt ON gt.group_id=g.id
     WHERE q.id=? AND gt.teacher_id=? AND g.status='active' LIMIT 1`
  ).bind(quizId, user.id).first());
}

async function onRequestGet({ env, data, request }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(user.role) || user.must_change_password) return json({ error: "Savollarni ko‘rishga ruxsat yo‘q." }, 403);
  const quizId = new URL(request.url).searchParams.get("quizId");
  if (!quizId || !await canManageQuiz(env, user, quizId)) return json({ error: "Test topilmadi." }, 404);
  const rows = await env.DB.prepare(
    "SELECT id, prompt, options_json AS optionsJson, answer_key AS answerKey, explanation, error_type AS errorType, position FROM questions WHERE quiz_id=? ORDER BY position"
  ).bind(quizId).all();
  return json({ questions: (rows.results||[]).map(q=>({...q,options:JSON.parse(q.optionsJson)})) });
}

async function onRequestPost({ request, env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(user.role) || user.must_change_password) return json({ error: "Savol qo‘shishga ruxsat yo‘q." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const quizId = typeof body?.quizId === "string" ? body.quizId : "";
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  const explanation = typeof body?.explanation === "string" ? body.explanation.trim() : "";
  const options = Array.isArray(body?.options) ? body.options : [];
  const answerKey = typeof body?.answerKey === "string" ? body.answerKey : "";
  const errorType = ["calculation", "rule", "reading", "time"].includes(body?.errorType) ? body.errorType : null;
  if (!await canManageQuiz(env, user, quizId)) return json({ error: "Bu testga savol qo‘sha olmaysiz." }, 403);
  if (prompt.length < 3 || prompt.length > 2000 || explanation.length > 4000 || options.length < 2 || options.length > 6 ||
      options.some(o=>!o||typeof o.key!=="string"||typeof o.text!=="string"||o.key.length>20||o.text.trim().length<1||o.text.length>500) ||
      new Set(options.map(o=>o.key)).size!==options.length || !options.some(o=>o.key===answerKey)) {
    return json({ error: "Savol, javob variantlari yoki to‘g‘ri javobni tekshiring." }, 400);
  }

  const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM questions WHERE quiz_id=?").bind(quizId).first();
  if ((count?.total||0)>=100) return json({ error: "Bitta testga 100 tadan ko‘p savol qo‘shib bo‘lmaydi." }, 400);
  const id = newId();
  await env.DB.prepare(
    "INSERT INTO questions (id, quiz_id, prompt, options_json, answer_key, explanation, error_type, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(id,quizId,prompt,JSON.stringify(options),answerKey,explanation,errorType,count?.total||0).run();
  return json({ id }, 201);
}

async function onRequestDelete({ request, env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(user.role) || user.must_change_password) {
    return json({ error: "Ruxsat yo‘q." }, 403);
  }
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const questionId = new URL(request.url).searchParams.get("id") || "";
  const question = await env.DB.prepare(
    "SELECT id, quiz_id AS quizId FROM questions WHERE id = ?"
  ).bind(questionId).first();
  if (!question || !await canManageQuiz(env, user, question.quizId)) {
    return json({ error: "Savol topilmadi yoki ruxsat yo‘q." }, 404);
  }

  const used = await env.DB.prepare(
    `SELECT 1 FROM quiz_attempt_answers WHERE question_id = ?
     UNION ALL
     SELECT 1 FROM practice_attempts WHERE question_id = ? LIMIT 1`
  ).bind(questionId, questionId).first();
  if (used) return json({ error: "Bu savolda natijalar mavjud, shuning uchun uni o‘chirib bo‘lmaydi." }, 409);

  await env.DB.prepare("DELETE FROM questions WHERE id = ?").bind(questionId).run();
  return json({ ok: true });
}


return {onRequestGet,onRequestPost,onRequestDelete};})();

const module8=(()=>{

async function canManageLesson(env, user, lessonId) {
  if (user.role === "leader" && !user.must_change_password) return true;
  if (user.role !== "teacher" || user.must_change_password) return false;
  const assigned = await env.DB.prepare(
    `SELECT 1 FROM lessons l
     JOIN plan_sections s ON s.id = l.section_id
     JOIN learning_plans p ON p.id = s.plan_id
     JOIN student_groups g ON g.course_id = p.course_id
     JOIN group_teachers gt ON gt.group_id = g.id
     WHERE l.id = ? AND gt.teacher_id = ? AND g.status = 'active'
     LIMIT 1`
  ).bind(lessonId, user.id).first();
  return Boolean(assigned);
}

async function onRequestGet({ env, data, request }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(user.role) || user.must_change_password) return json({ error: "Testlar bo‘limiga ruxsat yo‘q." }, 403);

  const lessonId = new URL(request.url).searchParams.get("lessonId");
  const result = user.role === "leader"
    ? await env.DB.prepare(
        `SELECT q.id, q.lesson_id AS lessonId, l.title AS lessonTitle,
                q.title, q.required_score AS requiredScore, q.status,
                (SELECT COUNT(*) FROM questions x WHERE x.quiz_id = q.id) AS questionCount
         FROM quizzes q JOIN lessons l ON l.id = q.lesson_id
         WHERE (? IS NULL OR q.lesson_id = ?)
         ORDER BY l.title, q.title`
      ).bind(lessonId, lessonId).all()
    : await env.DB.prepare(
        `SELECT q.id, q.lesson_id AS lessonId, l.title AS lessonTitle,
                q.title, q.required_score AS requiredScore, q.status,
                (SELECT COUNT(*) FROM questions x WHERE x.quiz_id = q.id) AS questionCount
         FROM quizzes q JOIN lessons l ON l.id = q.lesson_id
         JOIN plan_sections s ON s.id = l.section_id
         JOIN learning_plans p ON p.id = s.plan_id
         WHERE EXISTS (SELECT 1 FROM group_teachers gt JOIN student_groups g ON g.id=gt.group_id
                       WHERE gt.teacher_id = ? AND g.course_id = p.course_id AND g.status = 'active')
           AND (? IS NULL OR q.lesson_id = ?)
         ORDER BY l.title, q.title`
      ).bind(user.id, lessonId, lessonId).all();
  return json({ quizzes: result.results || [] });
}

async function onRequestPost({ request, env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!["leader", "teacher"].includes(user.role) || user.must_change_password) return json({ error: "Test yaratish uchun ruxsat yo‘q." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const lessonId = typeof body?.lessonId === "string" ? body.lessonId : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const requiredScore = Number.isInteger(body?.requiredScore) ? body.requiredScore : 70;
  if (title.length < 2 || title.length > 160 || requiredScore < 0 || requiredScore > 100) {
    return json({ error: "Test ma’lumotlarini tekshiring." }, 400);
  }
  if (!await canManageLesson(env, user, lessonId)) return json({ error: "Bu darsga test qo‘sha olmaysiz." }, 403);

  const existing = await env.DB.prepare("SELECT id FROM quizzes WHERE lesson_id = ? LIMIT 1").bind(lessonId).first();
  if (existing) return json({ error: "Bu dars uchun test yaratilgan. Bitta darsga bitta test biriktiriladi." }, 409);

  const id = newId();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO quizzes (id, lesson_id, title, required_score, status) VALUES (?, ?, ?, ?, 'draft')")
      .bind(id, lessonId, title, requiredScore),
    env.DB.prepare("UPDATE lessons SET required_score = ? WHERE id = ?")
      .bind(requiredScore, lessonId),
  ]);
  return json({ id, title, lessonId, requiredScore, status: "draft" }, 201);
}


return {onRequestGet,onRequestPost};})();

const module9=(()=>{

const targets = {
  course: { table: "courses", statuses: ["active", "archived"] },
  tariff: { table: "tariffs", statuses: ["active", "inactive"] },
  plan: { table: "learning_plans", statuses: ["active", "archived"] },
  lesson: { table: "lessons", statuses: ["published", "archived"] },
  group: { table: "student_groups", statuses: ["active", "completed", "archived"] },
  quiz: { table: "quizzes", statuses: ["published", "archived"] },
};

async function onRequestPost({ request, env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (data.user.role !== "leader" || data.user.must_change_password) {
    return json({ error: "Bu amal faqat parolini yangilagan rahbar uchun." }, 403);
  }
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const target = targets[body?.type];
  if (!target || typeof body?.id !== "string" || !target.statuses.includes(body?.status)) {
    return json({ error: "Holat o‘zgarishini tekshiring." }, 400);
  }

  const result = await env.DB.prepare("UPDATE " + target.table + " SET status = ? WHERE id = ?")
    .bind(body.status, body.id).run();
  if (!result.meta?.changes) return json({ error: "Yozuv topilmadi." }, 404);
  return json({ ok: true });
}


return {onRequestPost};})();

const module10=(()=>{

function isLeader(user) {
  return user && user.role === "leader" && !user.must_change_password;
}

async function onRequestGet({ env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  const result = await env.DB.prepare(
    `SELECT t.id, t.course_id AS courseId, c.title AS courseTitle, t.title, t.description,
            t.price_uzs AS priceUzs, t.duration_days AS durationDays, t.status
     FROM tariffs t JOIN courses c ON c.id = t.course_id
     ORDER BY c.title, t.title`
  ).all();
  return json({ tariffs: result.results || [] });
}

async function onRequestPost({ request, env, data }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (!isLeader(data.user)) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const courseId = typeof body?.courseId === "string" ? body.courseId : "";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  const priceUzs = Number(body?.priceUzs);
  const durationDays = body?.durationDays === null || body?.durationDays === "" ? null : Number(body?.durationDays);
  if (!courseId || title.length < 2 || title.length > 120 || description.length > 2000 ||
      !Number.isSafeInteger(priceUzs) || priceUzs < 0 ||
      (durationDays !== null && (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 3650))) {
    return json({ error: "Tarif ma’lumotlarini tekshiring." }, 400);
  }

  const course = await env.DB.prepare("SELECT id FROM courses WHERE id = ? AND status != 'archived'")
    .bind(courseId).first();
  if (!course) return json({ error: "Kurs topilmadi." }, 404);

  const id = newId();
  await env.DB.prepare(
    "INSERT INTO tariffs (id, course_id, title, description, price_uzs, duration_days, status) VALUES (?, ?, ?, ?, ?, ?, 'active')"
  ).bind(id, courseId, title, description, priceUzs, durationDays).run();
  return json({ tariff: { id, courseId, title, description, priceUzs, durationDays, status: "active" } }, 201);
}


return {onRequestGet,onRequestPost};})();

const module11=(()=>{

async function onRequestPatch({ request, env, data, params }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (actor.role !== "leader" || actor.must_change_password) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const body = await readJson(request);
  const targetId = params.id;
  const target = await env.DB.prepare("SELECT id, login, role, status FROM users WHERE id = ? AND role IN ('student', 'teacher') AND is_archived = 0")
    .bind(targetId).first();
  if (!target) return json({ error: "Hisob topilmadi." }, 404);

  if (body?.action === "status") {
    if (!["active", "paused", "blocked"].includes(body.status)) return json({ error: "Holat noto‘g‘ri." }, 400);
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(body.status, targetId),
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId),
      env.DB.prepare("INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'account.status_changed', ?)")
        .bind(newId(), actor.id, targetId, JSON.stringify({ status: body.status })),
    ]);
    return json({ ok: true, status: body.status });
  }

  if (body?.action === "reset_password") {
    const temporaryPassword = createTemporaryPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = datetime('now') WHERE id = ?")
        .bind(passwordHash, targetId),
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId),
      env.DB.prepare("INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'account.password_reset', '{}')")
        .bind(newId(), actor.id, targetId),
    ]);
    return json({
      ok: true,
      login: target.login,
      temporaryPassword,
      message: "Vaqtinchalik parol bir marta ko‘rsatiladi.",
    });
  }

  return json({ error: "Noma’lum amal." }, 400);
}

async function onRequestDelete({ request, env, data, params }) {
  const actor = data.user;
  if (!actor) return json({ error: "Avval tizimga kiring." }, 401);
  if (actor.role !== "leader" || actor.must_change_password) return json({ error: "Bu amal faqat rahbar uchun." }, 403);
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);

  const targetId = params.id;
  const target = await env.DB.prepare(
    "SELECT id, role FROM users WHERE id = ? AND role IN ('student', 'teacher') AND is_archived = 0"
  ).bind(targetId).first();
  if (!target) return json({ error: "Faol hisob topilmadi." }, 404);

  const statements = [
    env.DB.prepare("UPDATE users SET is_archived = 1, status = 'blocked', updated_at = datetime('now') WHERE id = ?").bind(targetId),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId),
  ];
  if (target.role === "student") {
    statements.push(env.DB.prepare("UPDATE enrollments SET status = 'withdrawn' WHERE student_id = ? AND status IN ('active', 'paused')").bind(targetId));
  } else {
    statements.push(env.DB.prepare("DELETE FROM group_teachers WHERE teacher_id = ?").bind(targetId));
  }
  statements.push(env.DB.prepare(
    "INSERT INTO audit_events (id, actor_id, target_user_id, event_type, details_json) VALUES (?, ?, ?, 'account.archived', ?)"
  ).bind(newId(), actor.id, targetId, JSON.stringify({ role: target.role })));
  await env.DB.batch(statements);
  return json({ ok: true, archived: true });
}


return {onRequestPatch,onRequestDelete};})();

const module12=(()=>{

async function onRequestGet({ env, data, request }) {
  if (!data.user) return json({ error: "Avval tizimga kiring." }, 401);
  if (data.user.role !== "leader" || data.user.must_change_password) {
    return json({ error: "Bu bo‘lim faqat rahbar uchun." }, 403);
  }

  const url = new URL(request.url);
  const role = url.searchParams.get("role");
  if (role && !["student", "teacher"].includes(role)) return json({ error: "Rol noto‘g‘ri." }, 400);

  const rows = await env.DB.prepare(
    `SELECT u.id, u.login, u.full_name AS fullName, u.role, u.status,
            e.id AS enrollmentId, e.period_number AS periodNumber, e.ends_on AS endsOn,
            c.title AS courseTitle, t.title AS tariffTitle, g.title AS groupTitle
     FROM users u
     LEFT JOIN enrollments e ON e.student_id = u.id AND e.status = 'active'
     LEFT JOIN courses c ON c.id = e.course_id
     LEFT JOIN tariffs t ON t.id = e.tariff_id
     LEFT JOIN student_groups g ON g.id = e.group_id
     WHERE u.role IN ('student', 'teacher') AND u.is_archived = 0
       AND (? IS NULL OR u.role = ?)
     ORDER BY u.full_name COLLATE NOCASE
     LIMIT 500`
  ).bind(role || null, role || null).all();

  return json({ users: rows.results || [] });
}


return {onRequestGet};})();

const module13=(()=>{
async function onRequestPost({request,data,env}){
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

return {onRequestPost};})();

const module14=(()=>{

async function onRequestPost({ request, env }) {
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  const body = await readJson(request);
  const login = typeof body?.login === "string" ? body.login.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (login.length < 4 || login.length > 40 || password.length > 128) {
    return json({ error: "Login yoki parol noto‘g‘ri." }, 400);
  }

  const user = await env.DB.prepare(
    "SELECT id, login, full_name, role, password_hash, must_change_password FROM users WHERE login = ? COLLATE NOCASE AND status = 'active' AND is_archived = 0"
  ).bind(login).first();
  let valid = user && await verifyPassword(password, user.password_hash);
  if (!valid && user?.role === "leader" && env.LEADER_RECOVERY) {
    const recovery = JSON.parse(env.LEADER_RECOVERY);
    if (user.login === recovery.login && Date.now() < recovery.until &&
        await sha256(password) === recovery.code && await sha256(user.password_hash) === recovery.old) {
      const replacement = await hashPassword(password);
      const [updated] = await env.DB.batch([
        env.DB.prepare("UPDATE users SET password_hash=?,must_change_password=1 WHERE id=? AND password_hash=?")
          .bind(replacement,user.id,user.password_hash),
        env.DB.prepare("DELETE FROM sessions WHERE user_id=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND password_hash=?)")
          .bind(user.id,user.id,replacement)
      ]);
      valid = updated.meta.changes === 1;
      user.must_change_password = 1;
    }
  }
  if (!valid) return json({ error: "Login yoki parol noto‘g‘ri." }, 401);

  const token = createSessionToken();
  const tokenHash = await sha256(token);
  const sessionIdCleanup = env.DB.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')");
  const insertSession = env.DB.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+14 days'))"
  ).bind(tokenHash, user.id);
  await env.DB.batch([sessionIdCleanup, insertSession]);

  return json({
    user: {
      id: user.id,
      login: user.login,
      fullName: user.full_name,
      role: user.role,
      mustChangePassword: Boolean(user.must_change_password),
    },
  }, 200, { "set-cookie": sessionCookie(token) });
}


return {onRequestPost};})();

const module15=(()=>{

async function onRequestPost({ request, env }) {
  const token = cookieValue(request, "efm_session");
  if (token) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  }
  return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
}


return {onRequestPost};})();

const module16=(()=>{

async function onRequestGet({ data }) {
  const user = data.user;
  if (!user) return json({ user: null });
  return json({
    user: {
      id: user.id,
      login: user.login,
      fullName: user.full_name,
      role: user.role,
      mustChangePassword: Boolean(user.must_change_password),
    },
  });
}


return {onRequestGet};})();

const module17=(()=>{

async function onRequestPost({ request, env, data }) {
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);

  const body = await readJson(request);
  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
  if (newPassword.length < 12 || newPassword.length > 128) {
    return json({ error: "Yangi parol kamida 12 ta belgidan iborat bo‘lsin." }, 400);
  }

  const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ? AND status = 'active'")
    .bind(user.id).first();
  if (!row || !await verifyPassword(currentPassword, row.password_hash)) {
    return json({ error: "Joriy parol noto‘g‘ri." }, 401);
  }

  const token = createSessionToken();
  const tokenHash = await sha256(token);
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = datetime('now') WHERE id = ?")
      .bind(await hashPassword(newPassword), user.id),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+14 days'))")
      .bind(tokenHash, user.id),
  ]);

  return json({ ok: true }, 200, { "set-cookie": sessionCookie(token) });
}


return {onRequestPost};})();

const module18=(()=>{

async function onRequestGet({ env }) {
  const leader = await env.DB.prepare("SELECT id FROM users WHERE role = 'leader' LIMIT 1").first();
  return json({ available: !leader });
}


return {onRequestGet};})();

const module19=(()=>{

async function onRequestPost({ request, env }) {
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  if (!env.BOOTSTRAP_SECRET) return json({ error: "Dastlabki sozlash o‘chirilgan." }, 404);
  const provided = request.headers.get("x-bootstrap-secret") || "";
  if (!constantTimeEqual(provided, env.BOOTSTRAP_SECRET)) return json({ error: "Ruxsat yo‘q." }, 403);

  const leaderExists = await env.DB.prepare("SELECT id FROM users WHERE role = 'leader' LIMIT 1").first();
  if (leaderExists) return json({ error: "Dastlabki rahbar hisobi allaqachon yaratilgan." }, 409);

  const body = await readJson(request);
  const login = typeof body?.login === "string" ? body.login.trim() : "";
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!/^[a-zA-Z0-9._-]{4,40}$/.test(login) || fullName.length < 2 || fullName.length > 100 || password.length < 12 || password.length > 128) {
    return json({ error: "Login, ism yoki parol talablarga mos emas." }, 400);
  }

  const id = newId();
  const passwordHash = await hashPassword(password);
  try {
    await env.DB.prepare(
      "INSERT INTO users (id, login, password_hash, full_name, role, status, must_change_password) VALUES (?, ?, ?, ?, 'leader', 'active', 1)"
    ).bind(id, login, passwordHash, fullName).run();
  } catch {
    return json({ error: "Bu login band yoki hisob yaratilmadi." }, 409);
  }

  const token = createSessionToken();
  const tokenHash = await sha256(token);
  await env.DB.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+14 days'))"
  ).bind(tokenHash, id).run();

  return json({ ok: true, message: "Rahbar hisobi yaratildi. Parolni almashtiring." }, 201, {
    "set-cookie": sessionCookie(token),
  });
}


return {onRequestPost};})();

const module20=(()=>{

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
async function onRequestGet({request,data,env,params}){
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
async function onRequestPost({request,data,env,params}){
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

return {onRequestGet,onRequestPost};})();

const module21=(()=>{

async function onRequestGet({ env, data }) {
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

return {onRequestGet};})();

const module22=(()=>{

async function onRequestGet({env,data}) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(user.role!=="student"||user.must_change_password)return json({error:"Bu bo‘lim faqat o‘quvchi uchun."},403);
  const rows=await env.DB.prepare(
    `SELECT a.id,a.title,a.instructions,a.due_at AS dueAt,g.title AS groupTitle,
            l.title AS lessonTitle,s.response_text AS response,s.score,s.teacher_feedback AS feedback,
            s.submitted_at AS submittedAt,s.reviewed_at AS reviewedAt
     FROM enrollments e JOIN assignments a ON a.group_id=e.group_id
     JOIN student_groups g ON g.id=e.group_id
     LEFT JOIN lessons l ON l.id=a.lesson_id
     LEFT JOIN assignment_submissions s ON s.assignment_id=a.id AND s.enrollment_id=e.id
     WHERE e.student_id=? AND e.status='active' AND g.status='active'
       AND (e.ends_on IS NULL OR e.ends_on>=date('now'))
     ORDER BY CASE WHEN a.due_at IS NULL THEN 1 ELSE 0 END,a.due_at,a.created_at DESC LIMIT 100`
  ).bind(user.id).all();
  return json({assignments:rows.results||[]});
}

async function onRequestPost({request,env,data}) {
  if(!requireSameOrigin(request))return json({error:"Origin noto‘g‘ri."},403);
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(user.role!=="student"||user.must_change_password)return json({error:"Vazifa o‘quvchi hisobida yuboriladi."},403);
  const body=await readJson(request);
  const assignmentId=typeof body?.assignmentId==="string"?body.assignmentId:"";
  const response=typeof body?.response==="string"?body.response.trim():"";
  if(!assignmentId||response.length<1||response.length>10000)return json({error:"Vazifa javobini kiriting (10 000 belgigacha)."},400);
  const enrollment=await env.DB.prepare(
    `SELECT e.id FROM enrollments e JOIN assignments a ON a.group_id=e.group_id
     WHERE e.student_id=? AND e.status='active' AND a.id=?
       AND (e.ends_on IS NULL OR e.ends_on>=date('now')) LIMIT 1`
  ).bind(user.id,assignmentId).first();
  if(!enrollment)return json({error:"Vazifa topilmadi yoki sizga tegishli emas."},404);
  await env.DB.prepare(
    `INSERT INTO assignment_submissions(assignment_id,enrollment_id,response_text,submitted_at)
     VALUES(?,?,?,datetime('now'))
     ON CONFLICT(assignment_id,enrollment_id) DO UPDATE SET
       response_text=excluded.response_text,submitted_at=datetime('now'),score=NULL,teacher_feedback='',reviewed_at=NULL,reviewed_by=NULL`
  ).bind(assignmentId,enrollment.id,response).run();
  return json({ok:true,message:"Vazifa yuborildi."});
}


return {onRequestGet,onRequestPost};})();

const module23=(()=>{

async function onRequestGet({ env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "student") return json({ error: "Bu bo‘lim faqat o‘quvchi uchun." }, 403);
  if (user.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);

  const enrollments = await env.DB.prepare(
    `SELECT e.id, e.course_id AS courseId, e.tariff_id AS tariffId, e.ends_on AS endsOn,
            c.title AS courseTitle, t.title AS tariffTitle, g.title AS groupTitle
     FROM enrollments e
     JOIN courses c ON c.id = e.course_id
     JOIN tariffs t ON t.id = e.tariff_id
     LEFT JOIN student_groups g ON g.id = e.group_id
     WHERE e.student_id = ? AND e.status = 'active'
       AND (e.ends_on IS NULL OR e.ends_on >= date('now'))
       AND c.status = 'active' AND t.status = 'active'
     ORDER BY e.created_at DESC`
  ).bind(user.id).all();

  const cards = [];
  for (const enrollment of enrollments.results || []) {
    const lessonRows = await env.DB.prepare(
      `SELECT l.id, l.title, l.description,
              CASE
                WHEN lp.status = 'completed' AND lp.best_score >= l.required_score THEN 'completed'
                WHEN lp.status = 'in_progress' THEN 'in_progress'
                WHEN NOT EXISTS (
                  SELECT 1
                  FROM tariff_lessons previous_access
                  JOIN lessons previous_lesson ON previous_lesson.id = previous_access.lesson_id
                  JOIN plan_sections previous_section ON previous_section.id = previous_lesson.section_id
                  LEFT JOIN lesson_progress previous_progress
                    ON previous_progress.enrollment_id = e.id AND previous_progress.lesson_id = previous_lesson.id
                  WHERE previous_access.tariff_id = e.tariff_id
                    AND previous_section.plan_id = p.id
                    AND (previous_section.position < ps.position OR
                         (previous_section.position = ps.position AND previous_lesson.position < l.position))
                    AND (COALESCE(previous_progress.status, 'locked') != 'completed'
                         OR COALESCE(previous_progress.best_score, -1) < previous_lesson.required_score)
                ) THEN 'available'
                ELSE 'locked'
              END AS progressStatus,
              lp.best_score AS bestScore,
              l.required_score AS requiredScore,
              l.video_key IS NOT NULL AS hasVideo,
              (SELECT q.id FROM quizzes q WHERE q.lesson_id = l.id AND q.status = 'published' ORDER BY q.rowid LIMIT 1) AS quizId
       FROM tariff_lessons tl
       JOIN lessons l ON l.id = tl.lesson_id
       JOIN plan_sections ps ON ps.id = l.section_id
       JOIN learning_plans p ON p.id = ps.plan_id AND p.course_id = ?
       JOIN enrollments e ON e.id = ?
       LEFT JOIN lesson_progress lp ON lp.enrollment_id = e.id AND lp.lesson_id = l.id
       WHERE tl.tariff_id = ? AND l.status = 'published' AND p.status = 'active'
       ORDER BY ps.position, l.position`
    ).bind(enrollment.courseId, enrollment.id, enrollment.tariffId).all();

    cards.push({
      enrollmentId: enrollment.id,
      courseId: enrollment.courseId,
      courseTitle: enrollment.courseTitle,
      tariffTitle: enrollment.tariffTitle,
      endsOn: enrollment.endsOn,
      groupTitle: enrollment.groupTitle,
      lessons: (lessonRows.results || []).map(lesson => lesson.progressStatus === "locked" ? { ...lesson, description: "" } : lesson),
    });
  }

  const [attStats, openErrors] = await Promise.all([
    env.DB.prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN a.status IN ('present', 'late') THEN 1 ELSE 0 END) AS attended
       FROM attendance a
       JOIN enrollments e ON e.id = a.enrollment_id
       WHERE e.student_id = ?`
    ).bind(user.id).first(),
    env.DB.prepare(
      `WITH events AS (
         SELECT a.question_id AS qid, a.is_correct AS ok, t.completed_at AS at, 1 AS src
         FROM quiz_attempt_answers a
         JOIN quiz_attempts t ON t.id = a.attempt_id
         JOIN enrollments e ON e.id = t.enrollment_id
         WHERE e.student_id = ?
         UNION ALL
         SELECT p.question_id, p.is_correct, p.created_at, 2
         FROM practice_attempts p WHERE p.student_id = ?
       ), latest AS (
         SELECT qid, ok, ROW_NUMBER() OVER (PARTITION BY qid ORDER BY at DESC, src DESC) AS rn
         FROM events
       ) SELECT COUNT(*) AS n FROM latest WHERE rn = 1 AND ok = 0`
    ).bind(user.id, user.id).first(),
  ]);

  return json({
    courses: cards,
    summary: {
      attendanceTotal: attStats?.total || 0,
      attendanceAttended: attStats?.attended || 0,
      openErrorCount: openErrors?.n || 0,
    },
  });
}


return {onRequestGet};})();

const module24=(()=>{

async function onRequestGet({ request, env, data, params }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);

  let lesson;
  if (user.role === "leader") {
    lesson = await env.DB.prepare("SELECT id, video_key AS videoKey,video_bytes AS size FROM lessons WHERE id = ? AND status IN ('draft','published')")
      .bind(params.lessonId).first();
  } else if (user.role === "teacher") {
    lesson = await env.DB.prepare(
      `SELECT l.id, l.video_key AS videoKey,l.video_bytes AS size
       FROM lessons l
       JOIN plan_sections s ON s.id = l.section_id
       JOIN learning_plans p ON p.id = s.plan_id
       JOIN student_groups g ON g.course_id = p.course_id
       JOIN group_teachers gt ON gt.group_id = g.id
       WHERE l.id = ? AND l.status IN ('draft','published') AND g.status='active' AND gt.teacher_id = ?
       LIMIT 1`
    ).bind(params.lessonId, user.id).first();
  } else if (user.role === "student") {
    lesson = await env.DB.prepare(
      `SELECT l.id, l.video_key AS videoKey,l.video_bytes AS size
       FROM lessons l
       JOIN plan_sections s ON s.id = l.section_id
       JOIN learning_plans p ON p.id = s.plan_id AND p.status = 'active'
       JOIN tariff_lessons current_access ON current_access.lesson_id = l.id
       JOIN tariffs current_tariff ON current_tariff.id = current_access.tariff_id AND current_tariff.status = 'active'
     JOIN enrollments e ON e.student_id = ? AND e.course_id = p.course_id
          AND e.tariff_id = current_access.tariff_id AND e.status = 'active'
          AND (e.ends_on IS NULL OR e.ends_on >= date('now'))
       WHERE l.id = ? AND l.status = 'published'
         AND NOT EXISTS (
           SELECT 1
           FROM tariff_lessons earlier_access
           JOIN lessons earlier ON earlier.id = earlier_access.lesson_id
           JOIN plan_sections earlier_section ON earlier_section.id = earlier.section_id
           LEFT JOIN lesson_progress earlier_progress
             ON earlier_progress.enrollment_id = e.id AND earlier_progress.lesson_id = earlier.id
           WHERE earlier_access.tariff_id = e.tariff_id
             AND earlier_section.plan_id = p.id
             AND (earlier_section.position < s.position OR
                  (earlier_section.position = s.position AND earlier.position < l.position))
             AND (COALESCE(earlier_progress.status, 'locked') != 'completed'
                  OR COALESCE(earlier_progress.best_score, -1) < earlier.required_score)
         )
       LIMIT 1`
    ).bind(user.id, params.lessonId).first();
  } else {
    return json({ error: "Ruxsat yo‘q." }, 403);
  }

  if (!lesson?.videoKey) return json({ error: "Video topilmadi yoki sizda ruxsat yo‘q." }, 404);

  const size = lesson.size, chunkSize = 512 * 1024;
  const range = request.headers.get("range");
  const match = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  let start=0, end=size-1;
  // Bepul tarifda bitta so‘rovga ~50 ta bazaga murojaat ruxsat: javobni 16 MiB bilan cheklaymiz,
  // brauzer qolgan qismini Range orqali o‘zi so‘raydi.
  const MAX_SERVE_CHUNKS=32;
  if(range) {
    if(!match || !(match[1] || match[2])) return new Response(null,{status:416});
    if(match[1]) { start=Number(match[1]); if(match[2]) end=Math.min(end,Number(match[2])); }
    else start=Math.max(0,size-Number(match[2]));
    if(start>end) return new Response(null,{status:416,headers:{"content-range":"bytes */"+size}});
  }
  end=Math.min(end,(Math.floor(start/chunkSize)+MAX_SERVE_CHUNKS)*chunkSize-1);
  const partial=!!range||end<size-1;
  let seq=Math.floor(start/chunkSize);
  const last=Math.floor(end/chunkSize);
  const mime=await env.DB.prepare("SELECT mime FROM video_chunks WHERE lesson_id=? AND version=? AND seq=0").bind(lesson.id,lesson.videoKey).first("mime");
  if(!mime) return json({error:"Video topilmadi."},404);
  const stream=new ReadableStream({async pull(controller){
    const bytes=await env.DB.prepare("SELECT bytes FROM video_chunks WHERE lesson_id=? AND version=? AND seq=?").bind(lesson.id,lesson.videoKey,seq).first("bytes");
    if(!bytes) {controller.error(new Error("Video yangilandi."));return;}
    const offset=seq*chunkSize;
    controller.enqueue(new Uint8Array(bytes).subarray(Math.max(0,start-offset),end-offset+1));
    if(++seq>last) controller.close();
  }});
  const headers={"content-type":mime,"content-length":String(end-start+1),"accept-ranges":"bytes","cache-control":"private,no-store"};
  if(partial) headers["content-range"]="bytes "+start+"-"+end+"/"+size;
  return new Response(stream,{headers,status:partial?206:200});
}


return {onRequestGet};})();

const module25=(()=>{

// Error-First mashq: o'quvchi testlarda xato qilgan savollar qaytadan beriladi.
// Mashq natijalari dars progressiga va test urinishlariga TA'SIR QILMAYDI.
const MAX_PER_SESSION = 20;

async function loadQuestionState(env, studentId) {
  const result = await env.DB.prepare(
    `WITH events AS (
       SELECT a.question_id AS qid, a.is_correct AS ok, t.completed_at AS at, 1 AS src
       FROM quiz_attempt_answers a
       JOIN quiz_attempts t ON t.id = a.attempt_id
       JOIN enrollments e ON e.id = t.enrollment_id
       WHERE e.student_id = ?
       UNION ALL
       SELECT p.question_id, p.is_correct, p.created_at, 2
       FROM practice_attempts p
       WHERE p.student_id = ?
     ), latest AS (
       SELECT qid, ok, at,
              ROW_NUMBER() OVER (PARTITION BY qid ORDER BY at DESC, src DESC) AS rn
       FROM events
     )
     SELECT q.id, q.prompt, q.options_json AS optionsJson, q.answer_key AS answerKey,
            q.explanation, q.error_type AS errorType, l.title AS lessonTitle,
            x.ok AS lastOk, x.at AS lastAt,
            EXISTS (SELECT 1 FROM events w WHERE w.qid = x.qid AND w.ok = 0) AS everWrong
     FROM latest x
     JOIN questions q ON q.id = x.qid
     JOIN quizzes z ON z.id = q.quiz_id AND z.status = 'published'
     JOIN lessons l ON l.id = z.lesson_id AND l.status = 'published'
     WHERE x.rn = 1
       AND EXISTS (
         SELECT 1
         FROM enrollments e
         JOIN tariffs tf ON tf.id = e.tariff_id AND tf.status = 'active'
         JOIN tariff_lessons tl ON tl.tariff_id = e.tariff_id AND tl.lesson_id = l.id
         WHERE e.student_id = ? AND e.status = 'active'
           AND (e.ends_on IS NULL OR e.ends_on >= date('now'))
       )
     ORDER BY COALESCE(q.error_type, '~'), x.at, q.position`
  ).bind(studentId, studentId, studentId).all();
  return result.results || [];
}

function guard(user) {
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "student") return json({ error: "Mashq bo‘limi o‘quvchi uchun." }, 403);
  if (user.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);
  return null;
}

async function onRequestGet({ env, data }) {
  const denied = guard(data.user);
  if (denied) return denied;
  const rows = await loadQuestionState(env, data.user.id);
  const open = rows.filter(r => r.lastOk === 0);
  const mastered = rows.filter(r => r.lastOk === 1 && r.everWrong).length;
  const byType = {};
  for (const r of open) {
    const key = r.errorType || "Boshqa";
    byType[key] = (byType[key] || 0) + 1;
  }
  const questions = open.slice(0, MAX_PER_SESSION).map(r => {
    let options = [];
    try { options = JSON.parse(r.optionsJson); } catch {}
    return { id: r.id, prompt: r.prompt, options, errorType: r.errorType || "Boshqa", lessonTitle: r.lessonTitle };
  });
  return json({ stats: { open: open.length, mastered, byType }, questions });
}

async function onRequestPost({ request, env, data }) {
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  const denied = guard(data.user);
  if (denied) return denied;
  const body = await readJson(request);
  const answers = body?.answers && typeof body.answers === "object" && !Array.isArray(body.answers) ? body.answers : null;
  if (!answers) return json({ error: "Javoblar topilmadi." }, 400);

  const rows = await loadQuestionState(env, data.user.id);
  const open = new Map(rows.filter(r => r.lastOk === 0).map(r => [r.id, r]));
  const ids = Object.keys(answers).filter(id => open.has(id) && typeof answers[id] === "string" && answers[id] !== "").slice(0, MAX_PER_SESSION);
  if (!ids.length) return json({ error: "Kamida bitta savolga javob bering." }, 400);

  const results = ids.map(id => {
    const q = open.get(id);
    const value = answers[id].slice(0, 200);
    return { questionId: id, value, correct: value === q.answerKey, explanation: q.explanation, errorType: q.errorType || "Boshqa" };
  });
  await env.DB.batch(results.map(r => env.DB.prepare(
    "INSERT INTO practice_attempts (id, student_id, question_id, submitted_value, is_correct) VALUES (?, ?, ?, ?, ?)"
  ).bind(newId(), data.user.id, r.questionId, r.value, r.correct ? 1 : 0)));

  const fixed = results.filter(r => r.correct).length;
  return json({
    checked: results.length,
    fixed,
    remaining: open.size - fixed,
    answers: results.map(r => ({ questionId: r.questionId, correct: r.correct, explanation: r.explanation, errorType: r.errorType })),
    message: fixed === results.length ? "Barakalla! Bu xatolar tuzatildi." : "Ba’zi savollar qayta mashq qilinadi — izohni o‘qib, yana urinib ko‘ring.",
  });
}

return {onRequestGet,onRequestPost};})();

const module26=(()=>{

async function accessibleQuiz(env, studentId, quizId) {
  return env.DB.prepare(
    `SELECT q.id AS quizId, q.title AS quizTitle, q.required_score AS requiredScore,
            l.id AS lessonId, l.title AS lessonTitle, e.id AS enrollmentId, e.tariff_id AS tariffId
     FROM quizzes q
     JOIN lessons l ON l.id = q.lesson_id
     JOIN plan_sections s ON s.id = l.section_id
     JOIN learning_plans p ON p.id = s.plan_id
     JOIN tariff_lessons current_access ON current_access.lesson_id = l.id
     JOIN tariffs current_tariff ON current_tariff.id = current_access.tariff_id AND current_tariff.status = 'active'
     JOIN enrollments e ON e.student_id = ? AND e.course_id = p.course_id
          AND e.tariff_id = current_access.tariff_id AND e.status = 'active'
          AND (e.ends_on IS NULL OR e.ends_on >= date('now'))
     WHERE q.id = ? AND q.status = 'published' AND l.status = 'published' AND p.status = 'active'
       AND NOT EXISTS (
         SELECT 1
         FROM tariff_lessons earlier_access
         JOIN lessons earlier ON earlier.id = earlier_access.lesson_id
         JOIN plan_sections earlier_section ON earlier_section.id = earlier.section_id
         LEFT JOIN lesson_progress earlier_progress
           ON earlier_progress.enrollment_id = e.id AND earlier_progress.lesson_id = earlier.id
         WHERE earlier_access.tariff_id = e.tariff_id
           AND earlier_section.plan_id = p.id
           AND (earlier_section.position < s.position OR
                (earlier_section.position = s.position AND earlier.position < l.position))
           AND (COALESCE(earlier_progress.status, 'locked') != 'completed'
                OR COALESCE(earlier_progress.best_score, -1) < earlier.required_score)
       )
     ORDER BY e.created_at DESC
     LIMIT 1`
  ).bind(studentId, quizId).first();
}

async function onRequestGet({ env, data, params }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "student" || user.must_change_password) return json({ error: "Test o‘quvchi hisobida ochiladi." }, 403);

  const quiz = await accessibleQuiz(env, user.id, params.id);
  if (!quiz) return json({ error: "Test topilmadi yoki hali ochilmagan." }, 404);

  const result = await env.DB.prepare(
    "SELECT id, prompt, options_json AS optionsJson, position FROM questions WHERE quiz_id = ? ORDER BY position"
  ).bind(quiz.quizId).all();
  const questions = (result.results || []).map(q => {
    let options = [];
    try { options = JSON.parse(q.optionsJson); } catch {}
    return { id: q.id, prompt: q.prompt, options };
  });
  return json({ quiz: { id: quiz.quizId, title: quiz.quizTitle, lessonTitle: quiz.lessonTitle, requiredScore: quiz.requiredScore }, questions });
}

async function onRequestPost({ request, env, data, params }) {
  if (!requireSameOrigin(request)) return json({ error: "Origin noto‘g‘ri." }, 403);
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "student" || user.must_change_password) return json({ error: "Test o‘quvchi hisobida topshiriladi." }, 403);

  const quiz = await accessibleQuiz(env, user.id, params.id);
  if (!quiz) return json({ error: "Test topilmadi yoki hali ochilmagan." }, 404);

  const body = await readJson(request);
  const answers = body?.answers && typeof body.answers === "object" && !Array.isArray(body.answers) ? body.answers : {};
  const result = await env.DB.prepare(
    "SELECT id, answer_key AS answerKey, explanation, error_type AS errorType, position FROM questions WHERE quiz_id = ? ORDER BY position"
  ).bind(quiz.quizId).all();
  const questions = result.results || [];
  if (!questions.length) return json({ error: "Testda savollar hali yo‘q." }, 409);

  const marked = questions.map(q => {
    const value = typeof answers[q.id] === "string" ? answers[q.id].slice(0, 200) : "";
    return { questionId: q.id, value, correct: value === q.answerKey, explanation: q.explanation, errorType: q.errorType };
  });
  const correctCount = marked.filter(x => x.correct).length;
  const score = Math.round(correctCount * 100 / questions.length);
  const passed = score >= quiz.requiredScore;
  const attemptId = newId();

  const statements = [
    env.DB.prepare(
      "INSERT INTO quiz_attempts (id, enrollment_id, quiz_id, score_percent, passed) VALUES (?, ?, ?, ?, ?)"
    ).bind(attemptId, quiz.enrollmentId, quiz.quizId, score, passed ? 1 : 0),
  ];
  for (const answer of marked) {
    statements.push(env.DB.prepare(
      "INSERT INTO quiz_attempt_answers (attempt_id, question_id, submitted_value, is_correct) VALUES (?, ?, ?, ?)"
    ).bind(attemptId, answer.questionId, answer.value, answer.correct ? 1 : 0));
  }
  statements.push(env.DB.prepare(
    `INSERT INTO lesson_progress (enrollment_id, lesson_id, status, best_score, completed_at, updated_at)
     VALUES (?, ?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END, datetime('now'))
     ON CONFLICT (enrollment_id, lesson_id) DO UPDATE SET
       status = CASE WHEN excluded.status = 'completed' OR lesson_progress.status = 'completed' THEN 'completed' ELSE 'in_progress' END,
       best_score = MAX(COALESCE(lesson_progress.best_score, 0), excluded.best_score),
       completed_at = CASE WHEN excluded.status = 'completed' THEN datetime('now') ELSE lesson_progress.completed_at END,
       updated_at = datetime('now')`
  ).bind(quiz.enrollmentId, quiz.lessonId, passed ? "completed" : "in_progress", score, passed ? 1 : 0));

  await env.DB.batch(statements);
  return json({
    attemptId,
    score,
    correctCount,
    questionCount: questions.length,
    passed,
    requiredScore: quiz.requiredScore,
    answers: marked.map(x => ({ questionId: x.questionId, correct: x.correct, explanation: x.explanation, errorType: x.errorType })),
    message: passed ? "Testdan o‘tdingiz. Keyingi dars ochildi." : "Belgilangan natijaga yetmadi. Mavzuni qayta ko‘rib, yana urinib ko‘ring.",
  });
}


return {onRequestGet,onRequestPost};})();

const module27=(()=>{

async function mayReviewAssignment(env,user,assignmentId) {
  if(user.role==="leader"&&!user.must_change_password)return true;
  if(user.role!=="teacher"||user.must_change_password)return false;
  return Boolean(await env.DB.prepare(
    `SELECT 1 FROM assignments a JOIN group_teachers gt ON gt.group_id=a.group_id
     WHERE a.id=? AND gt.teacher_id=?`
  ).bind(assignmentId,user.id).first());
}

async function onRequestGet({env,data,params}) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(!["leader","teacher"].includes(user.role)||user.must_change_password)return json({error:"Ruxsat yo‘q."},403);
  if(!await mayReviewAssignment(env,user,params.id))return json({error:"Vazifa topilmadi yoki sizga biriktirilmagan."},404);
  const rows=await env.DB.prepare(
    `SELECT e.id AS enrollmentId,u.full_name AS fullName,s.response_text AS response,
            s.score,s.teacher_feedback AS feedback,s.submitted_at AS submittedAt
     FROM assignment_submissions s
     JOIN enrollments e ON e.id=s.enrollment_id
     JOIN users u ON u.id=e.student_id
     WHERE s.assignment_id=? ORDER BY u.full_name COLLATE NOCASE`
  ).bind(params.id).all();
  return json({submissions:rows.results||[]});
}

async function onRequestPatch({request,env,data,params}) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(!["leader","teacher"].includes(user.role)||user.must_change_password)return json({error:"Ruxsat yo‘q."},403);
  if(!requireSameOrigin(request))return json({error:"Origin noto‘g‘ri."},403);

  const body=await readJson(request);
  const score=Number(body?.score);
  const feedback=typeof body?.feedback==="string"?body.feedback.trim():"";
  const enrollmentId=typeof body?.enrollmentId==="string"?body.enrollmentId:"";
  if(!Number.isInteger(score)||score<0||score>100||feedback.length>2000||!enrollmentId)return json({error:"Baho yoki fikrni tekshiring."},400);
  const submission=await env.DB.prepare(
    `SELECT a.group_id AS groupId FROM assignments a
     JOIN assignment_submissions s ON s.assignment_id=a.id
     WHERE a.id=? AND s.enrollment_id=?`
  ).bind(params.id,enrollmentId).first();
  if(!submission)return json({error:"Yuborilgan vazifa topilmadi."},404);
  if(user.role==="teacher"){
    const assigned=await env.DB.prepare("SELECT 1 FROM group_teachers WHERE group_id=? AND teacher_id=?")
      .bind(submission.groupId,user.id).first();
    if(!assigned)return json({error:"Bu guruh sizga biriktirilmagan."},403);
  }
  await env.DB.batch([
    env.DB.prepare("UPDATE assignment_submissions SET score=?,teacher_feedback=?,reviewed_at=datetime('now'),reviewed_by=? WHERE assignment_id=? AND enrollment_id=?")
      .bind(score,feedback,user.id,params.id,enrollmentId),
    env.DB.prepare("INSERT INTO audit_events(id,actor_id,event_type,details_json) VALUES(?,?,'assignment.graded',?)")
      .bind(newId(),user.id,JSON.stringify({assignmentId:params.id,enrollmentId,score})),
  ]);
  return json({ok:true});
}


return {onRequestGet,onRequestPatch};})();

const module28=(()=>{

async function canManageSession(env,user,sessionId) {
  if(user.role==="leader"&&!user.must_change_password)return true;
  if(user.role!=="teacher"||user.must_change_password)return false;
  return Boolean(await env.DB.prepare(
    "SELECT 1 FROM group_sessions s JOIN group_teachers gt ON gt.group_id=s.group_id WHERE s.id=? AND gt.teacher_id=?"
  ).bind(sessionId,user.id).first());
}

async function onRequestGet({env,data,request}) {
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

async function onRequestPost(context) {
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


return {onRequestGet,onRequestPost};})();

const module29=(()=>{

async function mayManageGroup(env,user,groupId) {
  if(user.role==="leader"&&!user.must_change_password)return true;
  if(user.role!=="teacher"||user.must_change_password)return false;
  return Boolean(await env.DB.prepare("SELECT 1 FROM group_teachers WHERE group_id=? AND teacher_id=?").bind(groupId,user.id).first());
}

async function onRequestGet({env,data,params}) {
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

async function onRequestPost({request,env,data,params}) {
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


return {onRequestGet,onRequestPost};})();

const module30=(()=>{

async function mayManageGroup(env,user,groupId) {
  if(user.role==="leader"&&!user.must_change_password)return true;
  if(user.role!=="teacher"||user.must_change_password)return false;
  return Boolean(await env.DB.prepare("SELECT 1 FROM group_teachers WHERE group_id=? AND teacher_id=?").bind(groupId,user.id).first());
}

async function onRequestGet({env,data,params}) {
  const user=data.user;
  if(!user)return json({error:"Avval tizimga kiring."},401);
  if(!["leader","teacher"].includes(user.role)||user.must_change_password)return json({error:"Ruxsat yo‘q."},403);
  if(!await mayManageGroup(env,user,params.id))return json({error:"Bu guruh sizga biriktirilmagan."},403);
  const rows=await env.DB.prepare(
    "SELECT id,group_id AS groupId,starts_at AS startsAt,topic,status FROM group_sessions WHERE group_id=? ORDER BY starts_at DESC LIMIT 100"
  ).bind(params.id).all();
  return json({sessions:rows.results||[]});
}

async function onRequestPost({request,env,data,params}) {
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


return {onRequestGet,onRequestPost};})();

const module31=(()=>{

async function mayViewGroup(env,user,groupId) {
  if (user.role==="leader"&&!user.must_change_password) return true;
  if (user.role!=="teacher"||user.must_change_password) return false;
  return Boolean(await env.DB.prepare("SELECT 1 FROM group_teachers WHERE group_id=? AND teacher_id=?").bind(groupId,user.id).first());
}

async function onRequestGet({ env,data,params }) {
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


return {onRequestGet};})();

const module32=(()=>{

async function onRequestGet({ env, data }) {
  const user = data.user;
  if (!user) return json({ error: "Avval tizimga kiring." }, 401);
  if (user.role !== "teacher") return json({ error: "Bu bo‘lim faqat o‘qituvchi uchun." }, 403);
  if (user.must_change_password) return json({ error: "Avval parolingizni almashtiring." }, 403);

  const groups = await env.DB.prepare(
    `SELECT g.id, g.title, g.schedule_text AS schedule, c.title AS courseTitle,
            COUNT(e.id) AS activeStudents
     FROM group_teachers gt
     JOIN student_groups g ON g.id = gt.group_id
     JOIN courses c ON c.id = g.course_id
     LEFT JOIN enrollments e ON e.group_id = g.id AND e.status = 'active'
          AND (e.ends_on IS NULL OR e.ends_on >= date('now'))
     WHERE gt.teacher_id = ? AND g.status = 'active'
     GROUP BY g.id
     ORDER BY g.title`
  ).bind(user.id).all();

  return json({ groups: groups.results || [] });
}


return {onRequestGet};})();

const module33=(()=>{

async function onRequestGet({ env, data }) {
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


return {onRequestGet};})();
const routes=[[["api", "admin", "accounts"],module1],[["api", "admin", "courses"],module2],[["api", "admin", "curriculum"],module3],[["api", "admin", "groups"],module4],[["api", "admin", "lessons", "[id]", "video"],module5],[["api", "admin", "payments"],module6],[["api", "admin", "questions"],module7],[["api", "admin", "quizzes"],module8],[["api", "admin", "status"],module9],[["api", "admin", "tariffs"],module10],[["api", "admin", "users", "[id]"],module11],[["api", "admin", "users"],module12],[["api", "admin", "video-draft"],module13],[["api", "auth", "login"],module14],[["api", "auth", "logout"],module15],[["api", "auth", "me"],module16],[["api", "auth", "password"],module17],[["api", "auth", "setup-status"],module18],[["api", "bootstrap"],module19],[["api", "education", "[kind]"],module20],[["api", "leader", "dashboard"],module21],[["api", "student", "assignments"],module22],[["api", "student", "home"],module23],[["api", "student", "media", "[lessonId]"],module24],[["api", "student", "practice"],module25],[["api", "student", "quiz", "[id]"],module26],[["api", "teacher", "assignments", "[id]"],module27],[["api", "teacher", "attendance"],module28],[["api", "teacher", "groups", "[id]", "assignments"],module29],[["api", "teacher", "groups", "[id]", "sessions"],module30],[["api", "teacher", "groups", "[id]", "students"],module31],[["api", "teacher", "home"],module32],[["api", "teacher", "lessons"],module33]];
const html="<!DOCTYPE html>\n<html lang=\"uz\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n  <meta name=\"theme-color\" content=\"#f5f7fb\">\n  <title>Levelup Mathh \u2014 O\u2018quv bo\u2018limi</title>\n  <script defer src=\"https://telegram.org/js/telegram-web-app.js\"></script>\n  <style>\n    :root{--ink:#14233b;--muted:#687791;--line:#e4eaf2;--paper:#fff;--bg:#f5f7fb;--blue:#2864ed;--blue-soft:#eef4ff;--green:#12865b;--red:#c33b4a;--shadow:0 14px 40px #1d33510c}\n    *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 Inter,system-ui,-apple-system,\"Segoe UI\",sans-serif}\n    button,input,select,textarea{font:inherit}button{cursor:pointer}\n    .hidden{display:none!important}.auth-wrap{min-height:100vh;display:grid;place-items:center;padding:20px}\n    .auth-card{width:min(440px,100%);background:var(--paper);padding:30px;border:1px solid var(--line);border-radius:20px;box-shadow:var(--shadow)}\n    .brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:17px}.brand-mark{display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:var(--blue);color:#fff;font-weight:900}\n    h1{font-size:25px;line-height:1.2;margin:24px 0 6px}h2{font-size:21px;margin:0 0 5px}h3{font-size:16px;margin:0}\n    .muted{color:var(--muted)}.small{font-size:13px}.field{display:grid;gap:6px;margin:14px 0}.field label{font-size:13px;font-weight:650}\n    input,select,textarea{width:100%;padding:11px 12px;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);outline:none}\n    input:focus,select:focus,textarea:focus{border-color:var(--blue);box-shadow:0 0 0 3px #2864ed18}\n    .btn{border:0;border-radius:10px;background:var(--blue);color:white;padding:11px 16px;font-weight:700}.btn.secondary{background:var(--blue-soft);color:var(--blue)}.btn.ghost{background:#fff;border:1px solid var(--line);color:var(--ink)}.btn.danger{background:#fff0f1;color:var(--red)}\n    .btn:disabled{opacity:.5;cursor:not-allowed}.full{width:100%}.notice{padding:11px 12px;border-radius:10px;background:var(--blue-soft);color:#244d9f;font-size:13px;margin:12px 0}.error{background:#fff0f1;color:#a52f3d}.success{background:#eaf8f1;color:#08754c}\n    .app{min-height:100vh}.topbar{height:64px;background:#fff;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;padding:0 22px;position:sticky;top:0;z-index:5}\n    .top-actions{display:flex;align-items:center;gap:12px}.profile{font-size:13px;text-align:right}.profile strong{display:block}.role-label{color:var(--muted)}\n    .layout{display:grid;grid-template-columns:245px minmax(0,1fr);min-height:calc(100vh - 64px)}\n    aside{background:#fff;border-right:1px solid var(--line);padding:18px 12px;display:flex;flex-direction:column;gap:6px}\n    .nav-btn{display:flex;align-items:center;gap:11px;padding:11px 13px;border:0;background:transparent;color:var(--muted);border-radius:10px;text-align:left;font-weight:600}\n    .nav-btn:hover,.nav-btn.active{background:var(--blue-soft);color:var(--blue)}.nav-icon{width:20px;text-align:center}\n    main{padding:28px;min-width:0;max-width:1440px;width:100%;margin:0 auto}.page-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:22px}.page-head p{margin:3px 0;color:var(--muted)}\n    .grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px;box-shadow:var(--shadow);min-width:0}\n    .metric{font-size:27px;font-weight:800;line-height:1.2;margin-top:8px}.metric-label{font-size:13px;color:var(--muted)}\n    .stack{display:grid;gap:14px}.row{display:flex;align-items:center;justify-content:space-between;gap:12px}.row + .row{margin-top:12px}\n    .table-wrap{overflow:auto;border:1px solid var(--line);border-radius:12px;background:#fff}table{width:100%;border-collapse:collapse;min-width:580px}th,td{text-align:left;padding:12px 14px;border-bottom:1px solid var(--line);font-size:13px}th{color:var(--muted);font-weight:650;background:#fafbfd}tr:last-child td{border-bottom:0}\n    .form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px}.form-actions{display:flex;gap:9px;justify-content:flex-end;margin-top:10px}\n    .badge{display:inline-flex;border-radius:999px;padding:3px 9px;font-size:12px;font-weight:700;background:#eaf8f1;color:var(--green)}.badge.gray{background:#f0f2f6;color:#66748b}.badge.gold{background:#fff5df;color:#9b6700}\n    .course-card{display:grid;gap:12px}.lesson{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 0;border-top:1px solid var(--line)}\n    .mobile-menu{display:none}.empty{padding:24px;text-align:center;color:var(--muted)}\n    @media(max-width:1000px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}\n    @media(max-width:720px){.topbar{padding:0 14px}.layout{display:block}aside{display:none;position:fixed;z-index:8;inset:64px 0 0 0;width:min(300px,86vw);box-shadow:0 20px 40px #14233b26}.aside-open aside{display:flex}.mobile-menu{display:inline-flex}main{padding:20px 14px}.profile{display:none}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.card{padding:14px}.metric{font-size:23px}.page-head{align-items:flex-start}.form-grid{grid-template-columns:1fr}.auth-card{padding:24px}.topbar .brand{font-size:15px}}\n    @media(max-width:390px){.grid{grid-template-columns:1fr}.top-actions{gap:6px}}\n  .nav-heading{padding:12px 13px 2px;color:#596982;font-weight:700}aside{overflow:auto}.video-list{margin-top:1rem}.video-list li{padding:8px 0} @media(max-width:720px){.mobile-menu::after{content:\"Menyu\";margin-left:5px}}\n    [hidden]{display:none!important}.app{background:white}.card,.table-wrap,.btn,.nav-btn,input,select,textarea{border-radius:6px;box-shadow:none}.nav-btn.active{background:#2563eb;color:#fff}.nav-btn{font-size:13px;padding:8px 10px}.layout{grid-template-columns:210px minmax(0,1fr)}aside{gap:2px}.dashboard{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.stat{text-align:left;cursor:pointer;color:#111827}.stat small{color:#667892}.statbody,.legend div,.ring,.ring b{display:flex;align-items:center}.statbody{gap:14px;margin:18px 0}.ring,.ring b{justify-content:center;border-radius:50%;aspect-ratio:1}.ring{width:80px;flex:none}.ring b{width:68%;background:#fff;flex-direction:column}.ring small{font-size:8px}.legend{flex:1}.legend div{gap:5px;font-size:12px;color:#52647e}.legend i{width:7px;height:7px;border-radius:50%}.legend b{margin-left:auto}.editor{margin:12px 0}.editor>summary,.plan-label{cursor:pointer;padding:12px;font-weight:600}.editor>summary{color:#245ed1}.plan-label .badge{float:right}.finder,.tabs,.table-wrap,.drop{margin:10px 0}.tabs{display:flex;background:#f1f4f9;padding:4px;border-radius:6px;flex-wrap:wrap}.tabs button{flex:1;border:0;background:transparent;padding:8px}.tabs .selected{background:white;color:#17479c}.drop{display:grid;gap:12px;padding:22px;border:1px dashed #7da2f3;background:#f6f9ff;border-radius:6px}.drop small{color:#546881}.card+.card{margin-top:12px}.dashboard>.card{margin:0}@media(min-width:721px){#sidebar{position:sticky;top:64px;height:calc(100vh - 64px)}main{padding:22px}}@media(max-width:1000px){.dashboard{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}}@media(max-width:720px){.dashboard{grid-template-columns:1fr}.topbar .brand .muted{display:none}}\n    @media(min-width:721px){.topbar{position:fixed;left:0;top:0;width:210px;height:56px;padding:0 15px;border-right:1px solid var(--line)}.topbar .brand .muted{display:none}.topbar .brand{font-size:16px}.top-actions{position:fixed;bottom:0;left:0;width:210px;height:96px;background:white;border-top:1px solid var(--line);border-right:1px solid var(--line);padding:9px 14px;display:grid;gap:2px}.top-actions .profile{text-align:left}.top-actions #logout{width:max-content;border:none;padding:3px 0}.quick-video{position:fixed;right:24px;top:15px}.page-head{padding-right:140px;min-height:54px}#sidebar{position:sticky;top:0;height:100vh;padding-top:65px;padding-bottom:108px}.layout{min-height:100vh}.statbody{flex-wrap:wrap}.legend{min-width:100px}}\n    @media print{body *{visibility:hidden}.printing,.printing *{visibility:visible}.printing{position:fixed;inset:15%;border:4px double #2463ef;padding:40px;display:flex;flex-direction:column;text-align:center;justify-content:center}.printing:before{content:\"Levelup Mathh \u00b7 SERTIFIKAT\";font-weight:800;font-size:32px}.printing:after{content:attr(data-period)}.printing button{display:none}}\n\n    /* ===== Interfeys yangilanishi (v2): yumshoq kartalar, aniq ierarxiya, qulay mobil ko'rinish ===== */\n    :root{--radius:14px;--ring:0 0 0 3px #2864ed26}\n    html{-webkit-text-size-adjust:100%}\n    body{font-size:15px;-webkit-font-smoothing:antialiased;letter-spacing:.005em}\n    .app{background:var(--bg)}\n    h2{font-size:23px;letter-spacing:-.01em}\n    .card,.table-wrap{border-radius:var(--radius);box-shadow:var(--shadow);border:1px solid var(--line)}\n    .card{padding:20px}\n    .btn,input,select,textarea{border-radius:10px}\n    .btn{transition:background .15s,transform .05s,box-shadow .15s;min-height:40px}\n    .btn:hover:not(:disabled){filter:brightness(1.06);box-shadow:0 6px 16px #2864ed33}.btn:active:not(:disabled){transform:translateY(1px)}\n    .btn.ghost:hover:not(:disabled),.btn.secondary:hover:not(:disabled){box-shadow:none;background:#e3ecff}\n    :focus-visible{outline:2px solid var(--blue);outline-offset:2px}\n    input:focus,select:focus,textarea:focus{box-shadow:var(--ring)}\n    aside{background:#fbfcfe}\n    .nav-btn{border-radius:10px;padding:10px 12px;font-size:14px;transition:background .15s,color .15s}\n    .nav-btn.active{background:var(--blue);color:#fff;box-shadow:0 6px 14px #2864ed38}\n    .topbar{backdrop-filter:saturate(1.4) blur(8px)}\n    .quick-video{box-shadow:0 6px 16px #2864ed33}\n    th{text-transform:uppercase;font-size:11px;letter-spacing:.04em}\n    tbody tr:hover td{background:#f7faff}\n    .badge{padding:4px 10px}\n    .stat{transition:transform .15s,box-shadow .15s;border-radius:var(--radius)}.stat:hover{transform:translateY(-2px);box-shadow:0 18px 40px #1d335118}\n    .lesson{padding:14px 0}.lesson video,.card video{max-width:100%;border-radius:12px}\n    .notice{border-radius:12px;line-height:1.45}\n    .tabs{border-radius:12px;background:#eef2f9}.tabs button{border-radius:9px;font-weight:600;color:var(--muted)}.tabs .selected{color:var(--blue);box-shadow:0 2px 8px #1d33511a}\n    .drop{border-radius:var(--radius)}.editor>summary{border-radius:10px;background:var(--blue-soft);list-style:none}.editor>summary::-webkit-details-marker{display:none}\n    [role=status]{display:block;margin-top:8px;font-weight:600;color:var(--blue);min-height:1.4em}\n    .empty{border-radius:var(--radius);background:#fff}\n    .auth-card{border-radius:20px;box-shadow:0 24px 60px #1d33511f}\n    @media(max-width:720px){\n      main{padding:16px 12px calc(28px + env(safe-area-inset-bottom))}\n      h2{font-size:20px}\n      .page-head{padding-right:0!important;min-height:0}\n      .quick-video{position:static!important;order:-1}\n      .btn{min-height:44px}.nav-btn{padding:13px 12px;font-size:15px}\n      input,select,textarea{font-size:16px}\n      .card{padding:15px}\n      .table-wrap table{min-width:520px}\n      .lesson{flex-wrap:wrap}\n      .topbar{height:56px}\n      aside{inset:56px 0 0 0!important;height:auto!important;padding-top:12px!important;padding-bottom:calc(24px + env(safe-area-inset-bottom))!important}\n      .top-actions{position:static!important;width:auto!important;height:auto!important;border:0!important;padding:0!important;display:flex!important}\n    }\n    @media(prefers-reduced-motion:reduce){*{transition:none!important}}\n\n    :root{--ink:#282331;--bg:#faf7f8;--line:#e8dfe3;--muted:#6f626d;--blue:#ad2142;--blue-soft:#fbeaf0;--shadow:0 5px 18px #3d1e2c09}\n    .brand-mark{background:linear-gradient(140deg,#dd3854,#8d1438);border-radius:12px 4px 12px 4px}\n    .page-head{background:linear-gradient(112deg,#36202f,#681f3c 78%,#872340);color:white;padding:21px 24px;border-radius:16px;margin-bottom:18px}\n    .page-head p{color:#efdae2}.page-head p:empty{display:none}\n    .nav-btn.active,.nav-btn.active:hover{background:#90213f;color:white}\n    .nav-btn:focus-visible,button:focus-visible{outline:3px solid #d36a84;outline-offset:2px}\n    .tabs .selected,.editor>summary{color:#99233f}.drop{border-color:#ca869a;background:#fff6f9}\n    .quick-video{background:white;color:#90213f;border:1px solid #d8a4b4}\n    .dashboard .stat{border-top:3px solid #b52d50}.stat .metric{font-variant-numeric:tabular-nums}\n    .dashboard .stat:hover{border-color:#bd8595}.ring{width:78px}\n    .auth-wrap{background:radial-gradient(ellipse at top left,#f8d9e2,transparent 54%),#faf7f8}\n    .table-wrap th{background:#f8f1f4}.table-wrap tbody tr:nth-child(even){background:#fcf9fa}\n    .mobile-shade{display:none}\n    @media(min-width:721px){.page-head{padding-right:164px}.quick-video{top:32px;right:38px}}\n    @media(max-width:720px){.quick-video{display:none!important}.page-head{padding:17px}.nav-btn{min-height:42px}.aside-open .mobile-shade{display:block;position:fixed;inset:64px 0 0;background:#27172263;border:0;z-index:7}.table-wrap{overscroll-behavior-x:contain}.statbody{margin:10px 0}}\n.placement-question{border:1px solid var(--line);border-radius:10px;margin:18px 0;padding:12px}.placement-question legend{font-weight:650}.placement-option{display:flex;gap:10px;align-items:center;padding:8px}.placement-option input{width:auto;margin:0;accent-color:var(--blue)}\n</style>\n</head>\n<body>\n  <section id=\"auth\" class=\"auth-wrap\"></section>\n  <section id=\"app\" class=\"app hidden\">\n    <header class=\"topbar\">\n      <div class=\"row\" style=\"justify-content:flex-start\">\n        <button aria-expanded=\"false\" aria-controls=\"sidebar\" id=\"menuToggle\" class=\"btn ghost mobile-menu\" aria-label=\"Menyuni ochish\">\u2630</button>\n        <div class=\"brand\"><span class=\"brand-mark\">L</span><span>Levelup Mathh <span class=\"muted\">\u00b7 O\u2018quv bo\u2018limi</span></span></div>\n      </div>\n      <div class=\"top-actions\"><div id=\"profile\" class=\"profile\"></div><button id=\"logout\" class=\"btn ghost\">Chiqish</button></div>\n    </header>\n    <div class=\"layout\" id=\"layout\">\n      <button class=\"mobile-shade\" aria-label=\"Menyuni yopish\"></button><aside id=\"sidebar\"></aside>\n      <main id=\"main\"></main>\n    </div>\n  </section>\n\n<script>\n(() => {\n  const auth = document.getElementById(\"auth\");\n  const app = document.getElementById(\"app\");\n  const main = document.getElementById(\"main\");\n  const sidebar = document.getElementById(\"sidebar\");\n  const layout = document.getElementById(\"layout\");\n  let currentUser = null;\n  let currentView = \"home\";\n  const tg = window.Telegram?.WebApp;\n  if (tg) { tg.ready(); tg.expand(); }\n\n  const roleNames = {leader:\"Rahbar\", teacher:\"O\u2018qituvchi\", student:\"O\u2018quvchi\"};\n  const esc = value => String(value ?? \"\").replace(/[&<>\"']/g, ch => ({\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\",\"'\":\"&#39;\"}[ch]));\n  async function api(path, options={}) {\n    const response = await fetch(path, {\n      credentials:\"same-origin\",\n      ...options,\n      headers:{\"content-type\":\"application/json\",...(options.headers||{})}\n    });\n    const data = await response.json().catch(()=>({error:\"Serverdan javob olinmadi.\"}));\n    if (!response.ok) throw new Error(data.error || \"So\u2018rov bajarilmadi.\");\n    return data;\n  }\n  function notice(text, kind=\"notice\") { return '<div class=\"notice '+kind+'\">'+esc(text)+'</div>'; }\n  function showAuth(message=\"\", setup=false) {\n    app.classList.add(\"hidden\"); auth.classList.remove(\"hidden\");\n    auth.innerHTML = '<div class=\"auth-card\"><div class=\"brand\"><span class=\"brand-mark\">L</span><span>Levelup Mathh</span></div><h1>'+(setup?\"Rahbar hisobini sozlash\":\"Tizimga kirish\")+'</h1><p class=\"muted\">O\u2018quv bo\u2018limining xavfsiz boshqaruv paneli</p>'+\n      (message?notice(message,\"error\"):\"\")+\n      (setup?'<form id=\"setupForm\"><div class=\"field\"><label>Bir martalik sozlash kodi</label><input name=\"secret\" required autocomplete=\"off\"></div><div class=\"field\"><label>Ism-familiya</label><input name=\"fullName\" required minlength=\"2\"></div><div class=\"field\"><label>Rahbar logini</label><input name=\"login\" required minlength=\"4\" autocomplete=\"username\"></div><div class=\"field\"><label>Kuchli parol (kamida 12 belgi)</label><input name=\"password\" type=\"password\" required minlength=\"12\" autocomplete=\"new-password\"></div><button class=\"btn full\">Rahbar hisobini yaratish</button></form><p class=\"small muted\">Sozlash kodi faqat birinchi rahbar hisobini yaratish uchun ishlaydi.</p>':\n      '<form id=\"loginForm\"><div class=\"field\"><label>Login</label><input name=\"login\" required autocomplete=\"username\"></div><div class=\"field\"><label>Parol</label><input name=\"password\" type=\"password\" required autocomplete=\"current-password\"></div><button class=\"btn full\">Kirish</button></form><button id=\"setupLink\" class=\"btn ghost full hidden\">Birinchi rahbarni sozlash</button>')+\n      '<p class=\"small muted\">Hisobni rahbar beradi. Parolingizni boshqalarga yubormang.</p></div>';\n    const loginForm=document.getElementById(\"loginForm\");\n    if(loginForm) loginForm.onsubmit=async e=>{e.preventDefault();const f=new FormData(loginForm);try{await api(\"/api/auth/login\",{method:\"POST\",body:JSON.stringify({login:f.get(\"login\"),password:f.get(\"password\")})});await load();}catch(err){showAuth(err.message);}};\n    const setupLink=document.getElementById(\"setupLink\");\n    if(setupLink){api(\"/api/auth/setup-status\").then(x=>setupLink.classList.toggle(\"hidden\",!x.available)).catch(()=>{});setupLink.onclick=()=>showAuth(\"\",true);}\n    const setupForm=document.getElementById(\"setupForm\");\n    if(setupForm) setupForm.onsubmit=async e=>{e.preventDefault();const f=new FormData(setupForm);try{await api(\"/api/bootstrap\",{method:\"POST\",headers:{\"x-bootstrap-secret\":String(f.get(\"secret\"))},body:JSON.stringify({login:f.get(\"login\"),fullName:f.get(\"fullName\"),password:f.get(\"password\")})});await load();}catch(err){showAuth(err.message,true);}};\n  }\n  const eduLabels={home:\"Bosh sahifa\",curriculum:\"O\u2018quv reja\",courses:\"Kurslar\",teachers:\"Kuratorlar\",master:\"Mahorat darslari\",groups:\"Guruhlar\",accounts:\"O\u2018quvchilar\",calls:\"Davomat\",quality:\"Sifat nazorati\",awards:\"Sertifikat kanali\",move:\"Darsni ko\u2018chirish\",finish:\"Daraja yakuni\",rankTeachers:\"O\u2018qituvchi reytingi\",rankStudents:\"O\u2018quvchi reytingi\",placement:\"Daraja aniqlash testi\",survey:\"NPS va CSAT\",nigoh:\"NIGOH\",videos:\"Video yuklash\",tests:\"Test savollari\",salary:\"Maosh\",assignments:\"Vazifalar\",practice:\"Xatolar ustida ishlash\",terms:\"To\u2018lov tartiblari\"};\n  const eduIcons={practice:\"\u21bb\",home:\"\u25a6\",videos:\"\u25b7\",curriculum:\"\u25a4\",courses:\"\u25a5\",groups:\"\u2667\",awards:\"\u2606\",move:\"\u25f7\",nigoh:\"\u25ce\",tests:\"\u2611\"};\n  const navs={};\n  for(const [role,ids] of Object.entries({leader:\"home curriculum courses videos tests teachers groups accounts calls rankTeachers rankStudents placement\",teacher:\"home groups videos tests rankTeachers\",student:\"home courses assignments practice placement rankStudents\"})){\n    navs[role]=ids.split(\" \").map(id=>[id,eduIcons[id]||\"\u25c7\",role===\"teacher\"&&id===\"groups\"?\"Mening nazoratim\":role===\"student\"&&id===\"courses\"?\"Mening kurslarim\":eduLabels[id]]);\n  }\n  function go(id){currentView=id;layout.classList.remove(\"aside-open\");render()}\n  function groupForms(nodes,label){\n    const details=document.createElement(\"details\");details.className=\"editor\";\n    const summary=document.createElement(\"summary\");summary.textContent=label;details.append(summary);\n    nodes[0].before(details);nodes.forEach(node=>details.append(node));\n  }\n  function searchRows(nodes,placeholder){\n    const input=document.createElement(\"input\");input.type=\"search\";input.placeholder=placeholder;input.className=\"finder\";input.setAttribute(\"aria-label\",placeholder);\n    main.querySelector(\".page-head\").after(input);\n    input.oninput=()=>nodes.forEach(node=>node.hidden=!node.textContent.toLowerCase().includes(input.value.toLowerCase().trim()));\n  }\n  async function educationView(k,month,track=\"basic\"){\n    const path=\"/api/education/\"+k;\n    const d=await api(path+(k===\"placement\"?\"?track=\"+encodeURIComponent(track):month?\"?month=\"+encodeURIComponent(month):\"\"));\n    if(currentView!==k)return;\n    main.innerHTML=head(eduLabels[k]);const post=b=>api(path,{method:\"POST\",body:JSON.stringify(b)});\n    if(k===\"placement\"){\n      const names={basic:\"Boshlang\u2018ich matematika\",milliy:\"Milliy sertifikat\",sat:\"SAT Math\",legacy:\"Qo\u2018shimcha savollar\"};\n      const leader=currentUser.role===\"leader\";\n      const level=(n,total)=>n/total<0.4?\"Asoslarni mustahkamlash\":n/total<0.75?\"O\u2018rta daraja\":\"Yuqori daraja\";\n      const picker='<label class=\"field\">Yo\u2018nalish<select id=\"placementTrack\">'+Object.entries(names).filter(([id])=>id!==\"legacy\"||leader||d.hasLegacy).map(([id,name])=>'<option value=\"'+id+'\" '+(id===track?'selected':'')+'>'+name+'</option>').join(\"\")+'</select></label>';\n      const questions=d.questions.map((q,i)=>{\n        const prompt=(i+1)+'. '+esc(q.prompt);\n        if(!q.options)return '<label class=\"field\">'+prompt+(leader?'':'<input name=\"'+esc(q.id)+'\" required maxlength=\"200\">')+'</label>';\n        const choices=q.options.map((value,j)=>'<label class=\"placement-option\"><input type=\"radio\" name=\"'+esc(q.id)+'\" value=\"'+esc(value)+'\" '+(leader?'disabled':'required')+'><span>'+String.fromCharCode(65+j)+') '+esc(value)+'</span></label>').join('');\n        return '<fieldset class=\"placement-question\"><legend>'+prompt+'</legend>'+choices+'</fieldset>';\n      }).join('');\n      main.insertAdjacentHTML(\"beforeend\",picker+'<section class=\"card\"><h3>'+names[track]+' \u00b7 '+d.questions.length+' ta savol</h3><form id=\"entry\">'+questions+(!leader&&d.questions.length?'<button class=\"btn\">Natijani olish</button>':'')+'</form><div id=\"placementFeedback\" role=\"status\"></div></section>');\n      document.getElementById(\"placementTrack\").onchange=e=>educationView(k,null,e.target.value);\n      if(leader && track===\"legacy\"){\n        main.insertAdjacentHTML(\"beforeend\",'<form class=\"card\" id=\"extraQuestion\"><label class=\"field\">Savol<input name=\"prompt\" required></label><label class=\"field\">Javob<input name=\"answer\" required></label><button class=\"btn\">Savol qo\u2018shish</button></form>');\n        document.getElementById(\"extraQuestion\").onsubmit=async e=>{e.preventDefault();try{await post(Object.fromEntries(new FormData(e.target)));await educationView(k,null,track)}catch(err){alert(err.message)}};\n      }\n      main.insertAdjacentHTML(\"beforeend\",'<section class=\"card\"><h3>Natijalar</h3><div id=\"placementHistory\">'+d.results.map(r=>'<p>'+esc(r.title||\"Siz\")+' \u00b7 '+esc(names[r.track])+' \u00b7 '+r.correct+'/'+r.total+' \u00b7 '+esc(r.created_at)+'</p>').join(\"\")+'</div></section>');\n      document.getElementById(\"entry\").onsubmit=async e=>{\n        e.preventDefault();\n        const form=e.currentTarget,btn=form.querySelector(\"button\"),feedback=document.getElementById(\"placementFeedback\"),history=document.getElementById(\"placementHistory\");\n        if(!btn||btn.disabled)return;\n        btn.disabled=true;\n        try{\n          const r=await post({track,answers:Object.fromEntries(new FormData(form))});\n          const summary=names[track]+' \u00b7 '+r.correct+' ta to\u2018g\u2018ri \u00b7 '+r.wrong+' ta xato \u00b7 '+r.percent+'% \u00b7 '+level(r.correct,r.total);\n          feedback.textContent=summary;\n          history.insertAdjacentHTML(\"afterbegin\",'<p>'+esc(summary)+'</p>');\n          feedback.scrollIntoView({block:\"center\"});\n        }catch(err){feedback.textContent=err.message;btn.disabled=false}\n      };\n      return;\n    }\n    if(d.students){\n      main.insertAdjacentHTML(\"beforeend\",'<label class=\"field\">Hisobot oyi<input type=\"month\" value=\"'+esc(d.month)+'\"></label>');\n      main.querySelector(\"input\").onchange=e=>educationView(k,e.target.value);\n      if(k===\"rankStudents\"){\n        const tracks={basic:\"Boshlang\u2018ich matematika\",milliy:\"Milliy sertifikat\",sat:\"SAT Math\",legacy:\"Qo\u2018shimcha savollar\"};\n        const rows=d.placement.map((r,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.groupNames||\"Guruh biriktirilmagan\")+'</td><td>'+esc(tracks[r.track])+'</td><td>'+esc(r.percent)+'%</td></tr>').join(\"\");\n        main.insertAdjacentHTML(\"beforeend\",'<section class=\"card\"><h3>Daraja aniqlash testi</h3><p class=\"muted\">Har bir yo\u2018nalish bo\u2018yicha shu oydagi eng yuqori natija.</p><div class=\"table-wrap\"><table><thead><tr><th>O\u2018rin</th><th>Ism-familiya</th><th>Guruh</th><th>Yo\u2018nalish</th><th>To\u2018g\u2018ri javoblar</th></tr></thead><tbody>'+(rows||'<tr><td colspan=\"5\">Bu oy uchun natija yo\u2018q.</td></tr>')+'</tbody></table></div></section>');\n      }\n      for(const [key,label] of [[\"students\",\"O\u2018quvchilar\"],[\"teachers\",\"O\u2018qituvchilar\"]]){\n        if(k===\"rankStudents\"&&key===\"teachers\"||k===\"rankTeachers\"&&key===\"students\")continue;\n        const awards=k===\"awards\",rows=awards?d[key].slice(0,3):d[key];\n        main.insertAdjacentHTML(\"beforeend\",'<section class=\"card\"><h3>'+label+'</h3><p class=\"muted\">'+(key===\"students\"?\"Har testdagi eng yaxshi natijaning oylik o\u2018rtachasi (%)\":\"Dars sifati bo\u2018yicha oylik o\u2018rtacha baho (5 ball)\")+'</p>'+rows.map((r,i)=>'<article class=\"lesson\"><div><strong>'+(i+1)+'-o\u2018rin \u00b7 '+esc(r.title)+'</strong><div>'+esc(r.score)+' ball</div></div>'+(awards?'<button class=\"btn secondary\" data-print>Sertifikatni chiqarish</button>':'')+'</article>').join(\"\")+(rows.length?'':'Bu oy uchun natija yo\u2018q.')+'</section>');\n      }\n      main.querySelectorAll(\"[data-print]\").forEach(b=>b.onclick=()=>{const a=b.closest(\"article\");a.classList.add(\"printing\");a.dataset.period=d.month;window.print();a.classList.remove(\"printing\")});return;\n    }\n    const c=d.config,select=(name,items)=>'<select name=\"'+name+'\" required><option value=\"\">Tanlang</option>'+items.map(([v,l])=>'<option value=\"'+esc(v)+'\">'+esc(l)+'</option>').join(\"\")+'</select>';\n    const fields=(c.source?'<label class=\"field\">'+esc(c.target)+select(\"target\",d.targets.map(t=>[t.id,t.title]))+'</label>':'')+'<label class=\"field\">'+esc(c.field)+(c.options?select(\"value\",c.options.map(o=>[o,o])):'<input required name=\"value\" type=\"'+(c.date?'datetime-local':'number')+'\" '+(c.date?'':'min=\"'+c.min+'\" max=\"'+c.max+'\"')+'>')+'</label>'+(k===\"survey\"?'<label class=\"field\">Xizmatdan qoniqish (CSAT)'+select(\"note\",[1,2,3,4,5].map(n=>[n,n]))+'</label>':'<label class=\"field\">'+(k===\"master\"?'Dars mavzusi':'Izoh')+'<input name=\"note\" maxlength=\"2000\" '+(k===\"master\"?'required':'')+'></label>');\n    if(d.canWrite)main.insertAdjacentHTML(\"beforeend\",'<section class=\"card\"><form id=\"entry\">'+fields+'<button class=\"btn\">Saqlash</button></form></section>');\n    main.insertAdjacentHTML(\"beforeend\",'<div class=\"table-wrap\"><table><thead><tr><th>'+esc(c.target||\"Ishtirokchi\")+'</th><th>'+esc(c.field)+'</th><th>'+(k===\"survey\"?\"CSAT\":\"Izoh\")+'</th><th>Sana</th></tr></thead><tbody>'+d.rows.map(r=>'<tr><td>'+esc(r.targetName)+'</td><td>'+esc(r.value)+'</td><td>'+esc(r.note)+'</td><td>'+esc(r.created_at)+'</td></tr>').join(\"\")+(d.rows.length?'':'<tr><td colspan=\"4\">Hali yozuv yo\u2018q.</td></tr>')+'</tbody></table></div>');\n    const form=main.querySelector(\"#entry\");if(form)form.onsubmit=async e=>{e.preventDefault();const btn=form.querySelector(\"button\");btn.disabled=true;try{await post(Object.fromEntries(new FormData(form)));await render()}catch(err){alert(err.message);btn.disabled=false}};\n  }\n  function shell() {\n    auth.classList.add(\"hidden\");app.classList.remove(\"hidden\");\n    document.getElementById(\"profile\").innerHTML=\"<strong>\"+esc(currentUser.fullName)+\"</strong><span class='role-label'>\"+esc(roleNames[currentUser.role])+\"</span>\";\n    const headings={home:\"O\u2018quv bo\u2018limi\"};\n    sidebar.innerHTML=(navs[currentUser.role]||[]).map(([id,icon,label])=>(headings[id]?'<small class=\"nav-heading\">'+headings[id]+'</small>':\"\")+'<button class=\"nav-btn '+(currentView===id?\"active\":\"\")+'\" data-view=\"'+id+'\"><span class=\"nav-icon\">'+icon+'</span>'+label+'</button>').join(\"\");\n    sidebar.querySelectorAll(\"[data-view]\").forEach(button=>button.onclick=()=>{currentView=button.dataset.view;layout.classList.remove(\"aside-open\");render();});\n    const toggle=document.getElementById(\"menuToggle\");\n    function setMenu(open){\n      layout.classList.toggle(\"aside-open\",open);\n      toggle.setAttribute(\"aria-expanded\",String(open));\n    }\n    toggle.onclick=()=>setMenu(!layout.classList.contains(\"aside-open\"));\n    layout.querySelector(\".mobile-shade\").onclick=()=>setMenu(false);\n    document.onkeydown=e=>{if(e.key===\"Escape\" && layout.classList.contains(\"aside-open\")){setMenu(false);toggle.focus()}};\n\n    document.getElementById(\"logout\").onclick=async()=>{try{await api(\"/api/auth/logout\",{method:\"POST\",body:\"{}\"});}finally{currentUser=null;showAuth();}};\n    render();\n  }\n  function head(title, subtitle=\"\") { return '<div class=\"page-head\"><div><h2>'+esc(title)+'</h2><p>'+esc(subtitle)+'</p></div></div>'; }\n  function cardMetric(label,value) { return '<div class=\"card\"><div class=\"metric-label\">'+esc(label)+'</div><div class=\"metric\">'+esc(value)+'</div></div>'; }\n  async function render() {\n    document.getElementById(\"menuToggle\").setAttribute(\"aria-expanded\",String(layout.classList.contains(\"aside-open\")));\n    sidebar.querySelectorAll(\"[data-view]\").forEach(b=>b.classList.toggle(\"active\",b.dataset.view===currentView));\n    main.innerHTML='<div class=\"empty\">Yuklanmoqda\u2026</div>';\n    try {\n      if(currentView===\"videos\") return await videoView();\n      if(currentUser.role===\"leader\" && currentView===\"home\") return await leaderHome();\n      if(currentUser.role===\"leader\" && [\"accounts\",\"teachers\"].includes(currentView)) return await accountsView();\n      if(currentUser.role===\"leader\" && currentView===\"courses\") return await coursesView();\n      if(currentUser.role===\"leader\" && currentView===\"curriculum\") return await curriculumView();\n      if(currentUser.role===\"leader\" && currentView===\"groups\") return await groupsView();\n      if([\"leader\",\"teacher\"].includes(currentUser.role) && currentView===\"tests\") return await quizzesView();\n      if(currentUser.role===\"teacher\" && currentView===\"home\") return await teacherHome();\n      if(currentUser.role===\"teacher\" && currentView===\"groups\") return await teacherHome();\n      if(currentUser.role===\"student\" && (currentView===\"home\" || currentView===\"courses\")) return await studentHome();\n      if(currentUser.role===\"student\" && currentView===\"assignments\") return await studentAssignmentsView();\n      if(currentUser.role===\"student\" && currentView===\"practice\") return await practiceView();\n      return await educationView(currentView);\n    } catch(err) { main.innerHTML=head(\"Ma\u2019lumot yuklanmadi\",\"\")+notice(err.message,\"error\"); }\n  }\n  const VIDEO_MAX_MB=150,VIDEO_PART=4*1048576;\n  async function uploadVideo(lessonId,file,onProgress){\n    if(![\"video/mp4\",\"video/webm\"].includes(file.type))throw new Error(\"Hozircha MP4 yoki WebM video qabul qilinadi.\");\n    if(file.size>VIDEO_MAX_MB*1048576)throw new Error(\"Fayl \"+VIDEO_MAX_MB+\" MB dan katta. Videoni siqib, qayta urinib ko\u2018ring.\");\n    const base=\"/api/admin/lessons/\"+encodeURIComponent(lessonId)+\"/video\",version=crypto.randomUUID(),total=Math.ceil(file.size/VIDEO_PART),q=\"&version=\"+version+\"&size=\"+file.size;\n    for(let i=0;i<total;i++){\n      const blob=file.slice(i*VIDEO_PART,(i+1)*VIDEO_PART);let done=false,lastError;\n      for(let attempt=0;attempt<3&&!done;attempt++){\n        try{\n          const r=await fetch(base+\"?action=part&index=\"+i+q,{method:\"POST\",credentials:\"same-origin\",headers:{\"content-type\":file.type},body:blob});\n          if(!r.ok){const m=(await r.json().catch(()=>({}))).error;if(r.status<500&&r.status!==429)throw Object.assign(new Error(m||\"Video yuklanmadi.\"),{fatal:true});throw new Error(m||\"Server band.\")}\n          done=true;\n        }catch(e){if(e.fatal)throw e;lastError=e;await new Promise(res=>setTimeout(res,800*(attempt+1)))}\n      }\n      if(!done)throw new Error((lastError&&lastError.message)||\"Aloqa uzildi. Qayta urinib ko\u2018ring.\");\n      if(onProgress)onProgress(Math.round(100*(i+1)/total));\n    }\n    const f=await fetch(base+\"?action=finish\"+q,{method:\"POST\",credentials:\"same-origin\"});\n    if(!f.ok)throw new Error((await f.json().catch(()=>({}))).error||\"Video yakunlanmadi.\");\n  }\n  async function videoView() {\n    const {lessons}=await api(\"/api/teacher/lessons\");\n    const available=lessons.filter(item=>item.videoBytes);\n    main.innerHTML=head(\"Video darslar\",\"\")+'<section class=\"card\"><h3>Darsga video yuklash</h3>'+\n      '<form id=\"videoForm\"><label class=\"field\">Dars<select name=\"lesson\" required>'+lessons.map(l=>'<option value=\"'+esc(l.id)+'\">'+esc(l.courseTitle+' \u00b7 '+l.title)+'</option>').join(\"\")+(currentUser.role===\"leader\"?'<option value=\"new\">\uff0b Yangi dars yaratish</option>':'')+'</select></label><div id=\"draftFields\" hidden><label class=\"field\">Kurs nomi<input name=\"course\" minlength=\"2\" maxlength=\"160\" list=\"courseNames\"></label><datalist id=\"courseNames\">'+[...new Set(lessons.map(l=>l.courseTitle))].map(x=>'<option value=\"'+esc(x)+'\"></option>').join(\"\")+'</datalist><label class=\"field\">Dars nomi<input name=\"title\" minlength=\"2\" maxlength=\"160\"></label></div><label class=\"drop\">Video faylni tanlang<input required type=\"file\" name=\"video\" accept=\"video/mp4,video/webm\"><small>MP4 yoki WebM \u00b7 150 MB gacha</small></label><button class=\"btn\">Video yuklash</button><p role=\"status\"></p></form>'+(!lessons.length&&currentUser.role===\"teacher\"?'<p>Avval rahbar guruhingiz kursiga dars qo\u2018shishi kerak.</p>':'')+\n      '</section><section class=\"card video-list\"><h3>Yuklangan videolar ('+available.length+')</h3>'+\n      (available.length?'<ul>'+available.map(l=>'<li>'+esc(l.courseTitle+' \u00b7 '+l.title)+' \u00b7 '+(l.videoBytes/1048576).toFixed(1)+' MiB'+(currentUser.role===\"leader\"||currentUser.role===\"teacher\"?' <button class=\"btn ghost\" data-delete-video=\"'+esc(l.id)+'\">Videoni o\u2018chirish</button>':'')+'<video controls playsinline preload=\"none\" style=\"display:block;width:min(100%,520px);margin-top:8px\" src=\"/api/student/media/'+encodeURIComponent(l.id)+'\"></video></li>').join(\"\")+'</ul>':'<p>Hali video yuklanmagan.</p>')+'</section>';\n    const link=document.getElementById(\"toPlan\");\n    if(link)link.onclick=()=>{currentView=\"curriculum\";render()};\n    main.querySelectorAll(\"[data-delete-video]\").forEach(button=>button.onclick=async()=>{\n      if(!confirm(\"Ushbu dars videosini o\u2018chirasizmi? Darsning o\u2018zi va o\u2018quvchilar natijalari saqlanadi.\"))return;\n      button.disabled=true;\n      try{await api(\"/api/admin/lessons/\"+encodeURIComponent(button.dataset.deleteVideo)+\"/video\",{method:\"DELETE\"});await videoView();}\n      catch(error){button.disabled=false;alert(error.message||\"Video o\u2018chirilmadi.\");}\n    });\n    const form=document.getElementById(\"videoForm\");\n    const selector=form.elements.lesson,fields=document.querySelector(\"#draftFields\");\n    selector.onchange=()=>{fields.hidden=selector.value!==\"new\";fields.querySelectorAll(\"input\").forEach(n=>n.required=!fields.hidden)};\n    selector.onchange();if(!selector.options.length)form.querySelector(\"button\").disabled=true;\n\n    form.onsubmit=async event=>{\n      event.preventDefault();\n      const file=form.elements.video.files[0],status=form.querySelector(\"[role=status]\"),button=form.querySelector(\"button\");\n      if(file.size>VIDEO_MAX_MB*1048576){status.textContent=\"Fayl \"+VIDEO_MAX_MB+\" MB dan katta. Kichikroq video tanlang.\";return}\n      let lesson=selector.value;\n      if(available.some(l=>l.id===lesson)&&!confirm(\"Shu darsdagi videoni almashtirasizmi?\"))return;\n            button.disabled=true;status.textContent=\"Yuklanmoqda\u2026\";\n      try{\n        if(lesson===\"new\"){const draft=await api(\"/api/admin/video-draft\",{method:\"POST\",body:JSON.stringify({course:form.elements.course.value,title:form.elements.title.value})});lesson=draft.id;selector.add(new Option(form.elements.title.value,lesson));selector.value=lesson;selector.onchange()}\n        await uploadVideo(lesson,file,p=>{status.textContent=\"Yuklanmoqda\u2026 \"+p+\"%\"});\n        if(currentView===\"videos\"){await videoView();main.querySelector(\"[role=status]\").textContent=\"Video darsga yuklandi.\"}\n      }catch(error){status.textContent=error.message||\"Video yuklanmadi.\"}finally{button.disabled=false}\n    };\n  }\n  async function leaderHome() {\n    const d=await api(\"/api/leader/dashboard\"),names={active:\"Faol\",paused:\"To\u2018xtatilgan\",blocked:\"Bloklangan\",completed:\"Tugatgan\",archived:\"Arxivda\"};\n    const cards=d.series.map(({label,rows,view})=>{\n      const total=rows.reduce((n,r)=>n+r.n,0),active=rows.find(r=>r.status===\"active\")?.n||0,percent=total?Math.round(100*active/total):0;\n      const colors={active:\"#ad2142\",paused:\"#c88719\",blocked:\"#695583\",completed:\"#138065\",archived:\"#85909c\"};let end=0;\n      const gradient=rows.filter(r=>r.n).map((r,i)=>{const start=end;end+=100*r.n/total;return (colors[r.status]||\"#667788\")+\" \"+start+\"% \"+end+\"%\"}).join(\",\");\n      return '<button class=\"card stat\" data-to=\"'+view+'\"><strong>'+esc(label)+'</strong><div class=\"metric\">'+active+'</div><small>Jami: '+total+'</small><div class=\"statbody\"><div class=\"ring\" style=\"background:'+(gradient?'conic-gradient('+gradient+')':'#edf1f7')+'\"><b>'+percent+'%<small>FAOL</small></b></div><div class=\"legend\">'+rows.map((r,i)=>'<div><i style=\"background:'+(colors[r.status]||\"#667788\")+'\"></i>'+esc(names[r.status])+'<b>'+r.n+'</b></div>').join(\"\")+'</div></div></button>';\n    });\n    const finance=d.finance||{};\n    const expiring=(d.expiringEnrollments||[]).map(x=>'<li>'+esc(x.fullName)+' \u00b7 '+esc(x.courseTitle)+' \u00b7 '+esc(x.endsOn)+'</li>').join(\"\");\n    const churn=(d.churnRisk||[]).map(x=>'<li>'+esc(x.fullName)+' \u00b7 '+esc(x.groupTitle||\"Guruhsiz\")+' \u00b7 '+esc(x.absentCount)+' marta kelmagan</li>').join(\"\");\n    main.innerHTML=head(\"Bosh sahifa\",\"Levelup Mathh ERP \u00b7 Onlayn ta\u2019lim markazi boshqaruv paneli\")+\n      '<div class=\"dashboard\">'+cards.join(\"\")+'</div>'+\n      '<div class=\"card\" style=\"margin-top:14px\"><h3>To\u2018lovlar</h3><p>Shu oy tushumi: <strong>'+Number(finance.monthlyRevenue||0).toLocaleString(\"uz-UZ\")+' so\u2018m</strong> \u00b7 '+esc(finance.paymentCount||0)+' ta to\u2018lov</p></div>'+\n      '<div class=\"card\" style=\"margin-top:14px\"><h3>Yaqin 5 kunda muddati tugaydigan obunalar</h3><ul>'+(expiring||'<li class=\"empty\">Yaqin obuna tugashlari yo\u2018q</li>')+'</ul></div>'+\n      '<div class=\"card\" style=\"margin-top:14px\"><h3>Davomat bo\u2018yicha e\u2019tibor kerak</h3><ul>'+(churn||'<li class=\"empty\">So\u2018nggi 14 kunda takroriy qoldirish aniqlanmadi</li>')+'</ul></div>';\n    main.querySelectorAll(\"[data-to]\").forEach(b=>b.onclick=()=>go(b.dataset.to));\n  }\n  async function accountsView() {\n    const [u,c,t,g]=await Promise.all([api(\"/api/admin/users?role=\"+(currentView===\"teachers\"?\"teacher\":\"student\")),api(\"/api/admin/courses\"),api(\"/api/admin/tariffs\"),api(\"/api/admin/groups\")]);\n    const courses=c.courses||[],tariffs=t.tariffs||[],groups=g.groups||[];\n    const rows=(u.users||[]).map(x=>'<tr><td>'+esc(x.fullName)+'</td><td>'+esc(x.login)+'</td><td>'+esc(roleNames[x.role])+'</td><td>'+esc(x.courseTitle||\"\u2014\")+'</td><td>'+esc(x.tariffTitle||\"\u2014\")+'</td><td><span class=\"badge '+(x.status===\"active\"?\"\":\"gray\")+'\">'+esc(x.status)+'</span></td><td><button class=\"btn secondary\" data-reset-user=\"'+esc(x.id)+'\">Parol berish</button> '+(currentView===\"accounts\"&&x.enrollmentId?'<button class=\"btn secondary\" data-payment=\"'+esc(x.enrollmentId)+'\">To\u2018lov kiritish</button> ':'')+'<button class=\"btn ghost\" data-user-status=\"'+esc(x.id)+'\" data-next-status=\"'+(x.status===\"active\"?\"paused\":\"active\")+'\">'+(x.status===\"active\"?\"To\u2018xtatish\":\"Faollashtirish\")+'</button> <button class=\"btn danger\" data-archive-user=\"'+esc(x.id)+'\">O\u2018chirish</button></td></tr>').join(\"\");\n    main.innerHTML=head(eduLabels[currentView],\"Hisoblar va kirish huquqlari\")+\n      '<div class=\"card\"><h3>Yangi hisob yaratish</h3><form id=\"accountForm\"><div class=\"form-grid\"><div class=\"field\"><label>Ism-familiya</label><input name=\"fullName\" required minlength=\"2\"></div><div class=\"field\"><label>Login</label><input name=\"login\" required minlength=\"4\" pattern=\"[A-Za-z0-9._-]{4,40}\"></div><div class=\"field\"><label>Rol</label><select name=\"role\" id=\"newRole\"><option value=\"student\">O\u2018quvchi</option><option value=\"teacher\">O\u2018qituvchi</option></select></div><div class=\"field student-only\"><label>Kurs</label><select name=\"courseId\" id=\"courseSelect\" required><option value=\"\">Kursni tanlang</option>'+courses.filter(x=>x.status===\"active\").map(x=>'<option value=\"'+esc(x.id)+'\">'+esc(x.title)+'</option>').join(\"\")+'</select></div><div class=\"field student-only\"><label>Tarif</label><select name=\"tariffId\" id=\"tariffSelect\" required><option value=\"\">Avval kursni tanlang</option></select></div><div class=\"field student-only\"><label>Guruh (ixtiyoriy)</label><select name=\"groupId\"><option value=\"\">Guruhsiz</option>'+groups.filter(x=>x.status===\"active\").map(x=>'<option value=\"'+esc(x.id)+'\">'+esc(x.title)+'</option>').join(\"\")+'</select></div></div><div id=\"accountResult\"></div><div class=\"form-actions\"><button class=\"btn\">Hisob ochish</button></div></form></div>'+\n      '<div class=\"card\" style=\"margin-top:14px\"><div class=\"row\"><h3>Hisoblar ro\u2018yxati</h3><span class=\"muted small\">'+(u.users||[]).length+' ta</span></div><div class=\"table-wrap\" style=\"margin-top:12px\"><table><thead><tr><th>Ism</th><th>Login</th><th>Rol</th><th>Kurs</th><th>Tarif</th><th>Holat</th><th>Amallar</th></tr></thead><tbody>'+(rows||'<tr><td colspan=\"7\" class=\"empty\">Hozircha hisob yo\u2018q</td></tr>')+'</tbody></table></div></div>';\n    const roleSelect=document.getElementById(\"newRole\"),courseSelect=document.getElementById(\"courseSelect\"),tariffSelect=document.getElementById(\"tariffSelect\");\n    groupForms([main.querySelector(\"#accountForm\").closest(\".card\")],\"+ Hisob yaratish\");searchRows(main.querySelectorAll(\"tbody tr\"),\"Ism yoki login bo\u2018yicha qidirish\u2026\");\n    const syncStudentFields=()=>{const enabled=roleSelect.value===\"student\";document.querySelectorAll(\".student-only\").forEach(x=>{x.classList.toggle(\"hidden\",!enabled);x.querySelectorAll(\"select\").forEach(s=>s.disabled=!enabled);});courseSelect.required=enabled;tariffSelect.required=enabled;};roleSelect.value=currentView===\"teachers\"?\"teacher\":\"student\";roleSelect.closest(\".field\").hidden=true;roleSelect.onchange=syncStudentFields;syncStudentFields();\n    courseSelect.onchange=()=>{const selected=courseSelect.value;tariffSelect.innerHTML='<option value=\"\">Tarifni tanlang</option>'+tariffs.filter(x=>x.courseId===selected&&x.status===\"active\").map(x=>'<option value=\"'+esc(x.id)+'\">'+esc(x.title)+' \u2014 '+Number(x.priceUzs).toLocaleString(\"uz-UZ\")+' so\u2018m</option>').join(\"\");};\n    document.getElementById(\"accountForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const result=document.getElementById(\"accountResult\");try{const payload={login:f.get(\"login\"),fullName:f.get(\"fullName\"),role:f.get(\"role\"),courseId:f.get(\"courseId\"),tariffId:f.get(\"tariffId\"),groupId:f.get(\"groupId\")};const d=await api(\"/api/admin/accounts\",{method:\"POST\",body:JSON.stringify(payload)});result.innerHTML=notice(\"Login: \"+d.account.login+\" \u00b7 Vaqtinchalik parol: \"+d.account.temporaryPassword+\" \u00b7 Bu parolni hozir o\u2018quvchiga bering. Birinchi kirishda almashtiradi.\",\"success\");document.getElementById(\"accountForm\").reset();roleSelect.value=currentView===\"teachers\"?\"teacher\":\"student\";syncStudentFields();}catch(err){result.innerHTML=notice(err.message,\"error\");}};\n    main.querySelectorAll(\"[data-reset-user]\").forEach(b=>b.onclick=async()=>{try{const d=await api(\"/api/admin/users/\"+encodeURIComponent(b.dataset.resetUser),{method:\"PATCH\",body:JSON.stringify({action:\"reset_password\"})});window.prompt(\"Bu vaqtinchalik parolni o\u2018quvchiga xavfsiz yetkazing. Birinchi kirishda almashtiriladi.\",d.login+\" / \"+d.temporaryPassword);}catch(err){alert(err.message);}});\n    main.querySelectorAll(\"[data-payment]\").forEach(b=>b.onclick=async()=>{\n      const amountInput=window.prompt(\"Qabul qilingan to\u2018lov summasi (so\u2018m):\");\n      if(amountInput===null||amountInput.trim()===\"\")return;\n      const amountUzs=Number(amountInput);\n      if(!Number.isSafeInteger(amountUzs)||amountUzs<0)return;\n      const daysInput=window.prompt(\"Obunaga qo\u2018shiladigan kunlar:\",\"30\");\n      if(daysInput===null||daysInput.trim()===\"\")return;\n      const days=Number(daysInput);\n      if(!Number.isInteger(days)||days<1||days>365)return;\n      const methodInput=window.prompt(\"To\u2018lov turi: cash, card, payme, click yoki transfer\",\"cash\");\n      if(methodInput===null)return;\n      if(![\"cash\",\"card\",\"payme\",\"click\",\"transfer\"].includes(methodInput.trim().toLowerCase())){alert(\"To\u2018lov turini ro\u2018yxatdan tanlang.\");return;}\n      try{\n        await api(\"/api/admin/payments\",{method:\"POST\",body:JSON.stringify({enrollmentId:b.dataset.payment,amountUzs,days,method:methodInput.trim().toLowerCase()})});\n        await render();\n      }catch(err){alert(err.message);}\n    });\n    main.querySelectorAll(\"[data-user-status]\").forEach(b=>b.onclick=async()=>{try{await api(\"/api/admin/users/\"+encodeURIComponent(b.dataset.userStatus),{method:\"PATCH\",body:JSON.stringify({action:\"status\",status:b.dataset.nextStatus})});await render();}catch(err){alert(err.message);}});\n    main.querySelectorAll(\"[data-archive-user]\").forEach(b=>b.onclick=async()=>{const row=b.closest(\"tr\"),name=row?.cells[0]?.textContent||\"hisob\";if(!confirm(name+\" hisobini o\u2018chirasizmi? Kirish yopiladi va o\u2018quvchi obunalari to\u2018xtatiladi; tarixiy ma\u2019lumotlar saqlanadi.\"))return;try{await api(\"/api/admin/users/\"+encodeURIComponent(b.dataset.archiveUser),{method:\"DELETE\"});await render();}catch(err){alert(err.message);}});\n  }\n  async function coursesView() {\n    const [c,t]=await Promise.all([api(\"/api/admin/courses\"),api(\"/api/admin/tariffs\")]);\n    const rows=(c.courses||[]).map(x=>'<tr><td>'+esc(x.code)+'</td><td>'+esc(x.title)+'</td><td><span class=\"badge '+(x.status===\"active\"?\"\":\"gray\")+'\">'+esc(x.status)+'</span></td><td>'+(x.status===\"draft\"?'<button class=\"btn secondary\" data-activate=\"'+esc(x.id)+'\">Faollashtirish</button>':'\u2014')+'</td></tr>').join(\"\");\n    const tariffRows=(t.tariffs||[]).map(x=>'<tr><td>'+esc(x.courseTitle)+'</td><td>'+esc(x.title)+'</td><td>'+Number(x.priceUzs).toLocaleString(\"uz-UZ\")+' so\u2018m</td><td>'+esc(x.durationDays?x.durationDays+\" kun\":\"Muddat cheklanmagan\")+'</td></tr>').join(\"\");\n    main.innerHTML=head(\"Kurslar\",\"Kurs katalogi va har bir o\u2018quvchiga biriktiriladigan tariflar\")+\n      '<div class=\"grid\" style=\"grid-template-columns:repeat(auto-fit,minmax(290px,1fr))\"><div class=\"card\"><h3>Kurs qo\u2018shish</h3><form id=\"courseForm\"><div class=\"field\"><label>Kurs kodi</label><input name=\"code\" placeholder=\"SAT-MATH\" required></div><div class=\"field\"><label>Kurs nomi</label><input name=\"title\" required></div><div class=\"field\"><label>Qisqa izoh</label><textarea name=\"description\" rows=\"2\"></textarea></div><button class=\"btn\">Kurs yaratish</button><div id=\"courseResult\"></div></form></div><div class=\"card\"><h3>Tarif qo\u2018shish</h3><form id=\"tariffForm\"><div class=\"field\"><label>Kurs</label><select name=\"courseId\" required><option value=\"\">Tanlang</option>'+(c.courses||[]).map(x=>'<option value=\"'+esc(x.id)+'\">'+esc(x.title)+'</option>').join(\"\")+'</select></div><div class=\"field\"><label>Tarif nomi</label><input name=\"title\" placeholder=\"Masalan: Online Premium\" required></div><div class=\"field\"><label>Narx (so\u2018m)</label><input name=\"priceUzs\" type=\"number\" min=\"0\" required></div><div class=\"field\"><label>Amal qilish muddati (kun)</label><input name=\"durationDays\" type=\"number\" min=\"1\" placeholder=\"Bo\u2018sh qoldirilsa \u2014 cheklanmaydi\"></div><button class=\"btn\">Tarif yaratish</button><div id=\"tariffResult\"></div></form></div></div>'+\n      '<div class=\"card\" style=\"margin-top:14px\"><h3>Kurslar</h3><div class=\"table-wrap\" style=\"margin-top:10px\"><table><thead><tr><th>Kod</th><th>Nomi</th><th>Holat</th><th></th></tr></thead><tbody>'+(rows||'<tr><td colspan=\"4\" class=\"empty\">Kurslar hali yo\u2018q</td></tr>')+'</tbody></table></div></div>'+\n      '<div class=\"card\" style=\"margin-top:14px\"><h3>Tariflar</h3><div class=\"table-wrap\" style=\"margin-top:10px\"><table><thead><tr><th>Kurs</th><th>Tarif</th><th>Narx</th><th>Muddat</th></tr></thead><tbody>'+(tariffRows||'<tr><td colspan=\"4\" class=\"empty\">Tariflar hali yo\u2018q</td></tr>')+'</tbody></table></div></div>';\n    const formGrid=main.querySelector(\"#courseForm\").closest(\".grid\");\n    groupForms([formGrid],\"+ Kurs yoki tarif qo\u2018shish\");\n    const lists=[...main.children].filter(node=>node.classList.contains(\"card\"));\n    const tabs=document.createElement(\"div\");tabs.className=\"tabs\";main.querySelector(\".page-head\").after(tabs);\n    for(const [i,label] of [\"Tariflar\",\"To\u2018lov tartiblari\",\"Narxlar jadvali\",\"Kurslar\"].entries()){\n      const btn=document.createElement(\"button\");btn.textContent=label;tabs.append(btn);btn.onclick=()=>{if(i===1){go(\"terms\");return}tabs.querySelectorAll(\"button\").forEach(n=>n.classList.toggle(\"selected\",n===btn));lists[0].hidden=i!==3;lists[1].hidden=i===3;lists[1].querySelector(\"h3\").textContent=label;};if(i===0)btn.click();\n    }\n    searchRows(main.querySelectorAll(\"tbody tr\"),\"Kurs yoki tarif nomi bo\u2018yicha qidirish\u2026\");\n    document.getElementById(\"courseForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{const d=await api(\"/api/admin/courses\",{method:\"POST\",body:JSON.stringify({code:f.get(\"code\"),title:f.get(\"title\"),description:f.get(\"description\")})});document.getElementById(\"courseResult\").innerHTML=notice(\"Kurs yaratildi. Faollashtirish uchun ro\u2018yxatni yangilang.\",\"success\");}catch(err){document.getElementById(\"courseResult\").innerHTML=notice(err.message,\"error\");}};\n    document.getElementById(\"tariffForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api(\"/api/admin/tariffs\",{method:\"POST\",body:JSON.stringify({courseId:f.get(\"courseId\"),title:f.get(\"title\"),priceUzs:Number(f.get(\"priceUzs\")),durationDays:f.get(\"durationDays\")||null})});document.getElementById(\"tariffResult\").innerHTML=notice(\"Tarif qo\u2018shildi.\",\"success\");}catch(err){document.getElementById(\"tariffResult\").innerHTML=notice(err.message,\"error\");}};\n    main.querySelectorAll(\"[data-activate]\").forEach(b=>b.onclick=async()=>{try{await api(\"/api/admin/status\",{method:\"POST\",body:JSON.stringify({type:\"course\",id:b.dataset.activate,status:\"active\"})});await render();}catch(err){alert(err.message);}});\n  }\n  async function groupsView() {\n    if(currentUser.role===\"teacher\") return teacherHome();\n    const [g,c,u]=await Promise.all([api(\"/api/admin/groups\"),api(\"/api/admin/courses\"),api(\"/api/admin/users?role=teacher\")]);\n    const teachers=u.users||[];\n    const rows=(g.groups||[]).map(x=>'<tr><td>'+esc(x.title)+'</td><td>'+esc(x.courseTitle)+'</td><td>'+esc(x.schedule||\"\u2014\")+'</td><td><span class=\"badge '+(x.status===\"active\"?\"\":\"gray\")+'\">'+esc(x.status)+'</span></td><td><button class=\"btn secondary\" data-open-group=\"'+esc(x.id)+'\" data-group-title=\"'+esc(x.title)+'\">Boshqarish</button></td></tr>').join(\"\");\n    main.innerHTML=head(\"Guruhlar\",\"Faol guruhlarni ochish va o\u2018qituvchiga biriktirish\")+'<div class=\"card\"><h3>Yangi guruh</h3><form id=\"groupForm\"><div class=\"form-grid\"><div class=\"field\"><label>Guruh nomi</label><input name=\"title\" required></div><div class=\"field\"><label>Kurs</label><select name=\"courseId\" required><option value=\"\">Tanlang</option>'+(c.courses||[]).filter(x=>x.status===\"active\").map(x=>'<option value=\"'+esc(x.id)+'\">'+esc(x.title)+'</option>').join(\"\")+'</select></div><div class=\"field\"><label>Dars jadvali</label><input name=\"schedule\" placeholder=\"Du/Ch/Ju, 18:00\"></div><div class=\"field\"><label>O\u2018qituvchilar</label><select name=\"teacherIds\" multiple size=\"3\">'+teachers.map(x=>'<option value=\"'+esc(x.id)+'\">'+esc(x.fullName)+'</option>').join(\"\")+'</select><span class=\"muted small\">Bir nechta o\u2018qituvchi tanlash mumkin.</span></div></div><div id=\"groupResult\"></div><div class=\"form-actions\"><button class=\"btn\">Guruh yaratish</button></div></form></div><div class=\"card\" style=\"margin-top:14px\"><h3>Guruhlar ro\u2018yxati</h3><div class=\"table-wrap\" style=\"margin-top:10px\"><table><thead><tr><th>Guruh</th><th>Kurs</th><th>Jadval</th><th>Holat</th><th></th></tr></thead><tbody>'+(rows||'<tr><td colspan=\"5\" class=\"empty\">Guruhlar hali yo\u2018q</td></tr>')+'</tbody></table></div></div>';\n    groupForms([main.querySelector(\"#groupForm\").closest(\".card\")],\"+ Guruh yaratish\");searchRows(main.querySelectorAll(\"tbody tr\"),\"Guruhni qidirish\u2026\");\n    document.getElementById(\"groupForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api(\"/api/admin/groups\",{method:\"POST\",body:JSON.stringify({title:f.get(\"title\"),courseId:f.get(\"courseId\"),schedule:f.get(\"schedule\"),teacherIds:f.getAll(\"teacherIds\")})});await render();}catch(err){document.getElementById(\"groupResult\").innerHTML=notice(err.message,\"error\");}};\n    main.querySelectorAll(\"[data-open-group]\").forEach(b=>b.onclick=()=>groupDetailsView(b.dataset.openGroup,b.dataset.groupTitle));\n  }\n  async function curriculumView() {\n    const [d,c,t]=await Promise.all([api(\"/api/admin/curriculum\"),api(\"/api/admin/courses\"),api(\"/api/admin/tariffs\")]);\n    const tariffs=t.tariffs||[],plans=d.plans||[],sections=d.sections||[],lessons=d.lessons||[];\n    const cards=plans.map(p=>{\n      const sectionHtml=sections.filter(s=>s.planId===p.id).map(s=>{\n        const lessonHtml=lessons.filter(l=>l.sectionId===s.id).map(l=>\n          '<div class=\"lesson\"><div><strong>'+esc(l.title)+'</strong><div class=\"muted small\">'+(l.videoBytes?Math.ceil(l.videoBytes/1048576)+' MB video':'Video hali yuklanmagan')+'</div></div><div><span class=\"badge '+(l.status===\"published\"?\"\":\"gray\")+'\">'+esc(l.status)+'</span> '+(l.status===\"draft\"?'<button class=\"btn secondary\" data-lesson-id=\"'+esc(l.id)+'\">Nashr qilish</button>':\"\")+'<div style=\"margin-top:8px\"><input type=\"file\" accept=\"video/mp4,video/webm\" data-video-file=\"'+esc(l.id)+'\"><button class=\"btn ghost\" data-upload-video=\"'+esc(l.id)+'\">Video yuklash</button></div></div></div>'\n        ).join(\"\");\n        return '<div><strong>'+esc(s.title)+'</strong>'+lessonHtml+'</div>';\n      }).join(\"\");\n      return '<div class=\"card course-card\"><div class=\"row\"><div><h3>'+esc(p.title)+'</h3><div class=\"muted small\">'+esc(p.courseTitle)+'</div></div><span><span class=\"badge '+(p.status===\"active\"?\"\":\"gray\")+'\">'+esc(p.status)+'</span> '+(p.status===\"draft\"?'<button class=\"btn secondary\" data-plan-id=\"'+esc(p.id)+'\">Faollashtirish</button>':\"\")+'</span></div>'+sectionHtml+'</div>';\n    }).join(\"\");\n    const courseOptions=(c.courses||[]).map(x=>'<option value=\"'+esc(x.id)+'\">'+esc(x.title)+'</option>').join(\"\");\n    const planOptions=plans.map(x=>'<option value=\"'+esc(x.id)+'\">'+esc(x.title)+'</option>').join(\"\");\n    const tariffOptions=tariffs.filter(x=>x.status===\"active\").map(x=>'<option value=\"'+esc(x.id)+'\">'+esc(x.courseTitle)+' \u00b7 '+esc(x.title)+'</option>').join(\"\");\n    const lessonOptions=lessons.map(x=>'<option value=\"'+esc(x.id)+'\">'+esc(x.title)+'</option>').join(\"\");\n    main.innerHTML=head(\"O\u2018quv reja\",\"Kurs \u2192 o\u2018quv reja \u2192 bo\u2018lim \u2192 dars\")+\n      '<div class=\"grid\" style=\"grid-template-columns:repeat(auto-fit,minmax(270px,1fr))\"><div class=\"card\"><h3>O\u2018quv reja yaratish</h3><form id=\"planForm\"><div class=\"field\"><label>Kurs</label><select name=\"courseId\" required><option value=\"\">Tanlang</option>'+courseOptions+'</select></div><div class=\"field\"><label>Reja nomi</label><input name=\"title\" required></div><div class=\"field\"><label>Izoh</label><textarea name=\"description\"></textarea></div><button class=\"btn\">Reja yaratish</button><div id=\"planResult\"></div></form></div><div class=\"card\"><h3>Bo\u2018lim yoki dars qo\u2018shish</h3><form id=\"contentForm\"><div class=\"field\"><label>Amal</label><select name=\"action\" id=\"contentAction\"><option value=\"section\">Bo\u2018lim</option><option value=\"lesson\">Dars</option></select></div><div class=\"field\"><label>O\u2018quv reja</label><select name=\"planId\" id=\"planSelect\"><option value=\"\">Tanlang</option>'+planOptions+'</select></div><div class=\"field hidden\" id=\"sectionPicker\"><label>Bo\u2018lim</label><select name=\"sectionId\" id=\"sectionSelect\"><option value=\"\">Avval o\u2018quv rejani tanlang</option></select></div><div class=\"field\"><label>Nomi</label><input name=\"title\" required></div><div class=\"field\" id=\"descriptionField\"><label>Izoh</label><textarea name=\"description\"></textarea></div><button class=\"btn\">Qo\u2018shish</button><div id=\"contentResult\"></div></form></div></div>'+\n      '<div class=\"card\" style=\"margin-top:14px\"><h3>Tarifga dars biriktirish</h3><p class=\"muted small\">O\u2018quvchi faqat o\u2018z tarifiga biriktirilgan darslarni ko\u2018radi.</p><form id=\"grantForm\" class=\"form-grid\"><div class=\"field\"><label>Tarif</label><select name=\"tariffId\" required><option value=\"\">Tanlang</option>'+tariffOptions+'</select></div><div class=\"field\"><label>Dars</label><select name=\"lessonId\" required><option value=\"\">Tanlang</option>'+lessonOptions+'</select></div><div class=\"form-actions\"><button class=\"btn\">Tarifga biriktirish</button></div><div id=\"grantResult\"></div></form></div>'+\n      '<div class=\"stack\" style=\"margin-top:14px\">'+(cards||'<div class=\"card empty\">O\u2018quv rejalari hali yo\u2018q</div>')+'</div>';\n    groupForms([main.querySelector(\"#planForm\").closest(\".grid\"),main.querySelector(\"#grantForm\").closest(\".card\")],\"+ Qo\u2018shish\");\n    main.querySelectorAll(\".course-card\").forEach((card,i)=>{const details=document.createElement(\"details\"),summary=document.createElement(\"summary\"),p=plans[i];summary.textContent=p.title+\" \u00b7 \"+sections.filter(s=>s.planId===p.id).length+\" bo\u2018lim \u00b7 \"+lessons.filter(l=>l.planId===p.id).length+\" mavzu\";summary.className=\"plan-label\";const badge=document.createElement(\"span\");badge.className=\"badge\";badge.textContent=p.status===\"active\"?\"Faol\":\"Qoralama\";summary.append(badge);details.append(summary,...card.childNodes);card.append(details)});\n    searchRows(main.querySelectorAll(\".course-card\"),\"O\u2018quv rejani qidirish\u2026\");\n    document.getElementById(\"planForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api(\"/api/admin/curriculum\",{method:\"POST\",body:JSON.stringify({action:\"plan\",courseId:f.get(\"courseId\"),title:f.get(\"title\"),description:f.get(\"description\")})});await render();}catch(err){document.getElementById(\"planResult\").innerHTML=notice(err.message,\"error\");}};\n    const action=document.getElementById(\"contentAction\"),planSelect=document.getElementById(\"planSelect\"),sectionSelect=document.getElementById(\"sectionSelect\");\n    const refreshSections=()=>{sectionSelect.innerHTML='<option value=\"\">Tanlang</option>'+sections.filter(x=>x.planId===planSelect.value).map(x=>'<option value=\"'+esc(x.id)+'\">'+esc(x.title)+'</option>').join(\"\");};\n    planSelect.onchange=refreshSections;action.onchange=()=>{const isLesson=action.value===\"lesson\";document.getElementById(\"sectionPicker\").classList.toggle(\"hidden\",!isLesson);document.getElementById(\"descriptionField\").classList.toggle(\"hidden\",!isLesson);sectionSelect.required=isLesson;refreshSections();};\n    document.getElementById(\"contentForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const isLesson=f.get(\"action\")===\"lesson\";const body=isLesson?{action:\"lesson\",sectionId:f.get(\"sectionId\"),title:f.get(\"title\"),description:f.get(\"description\")}:{action:\"section\",planId:f.get(\"planId\"),title:f.get(\"title\")};try{await api(\"/api/admin/curriculum\",{method:\"POST\",body:JSON.stringify(body)});await render();}catch(err){document.getElementById(\"contentResult\").innerHTML=notice(err.message,\"error\");}};\n    document.getElementById(\"grantForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api(\"/api/admin/curriculum\",{method:\"POST\",body:JSON.stringify({action:\"grant_lesson\",tariffId:f.get(\"tariffId\"),lessonId:f.get(\"lessonId\")})});document.getElementById(\"grantResult\").innerHTML=notice(\"Dars tarifga biriktirildi.\",\"success\");}catch(err){document.getElementById(\"grantResult\").innerHTML=notice(err.message,\"error\");}};\n    main.querySelectorAll(\"[data-plan-id]\").forEach(b=>b.onclick=async()=>{try{await api(\"/api/admin/status\",{method:\"POST\",body:JSON.stringify({type:\"plan\",id:b.dataset.planId,status:\"active\"})});await render();}catch(err){alert(err.message);}});\n    main.querySelectorAll(\"[data-lesson-id]\").forEach(b=>b.onclick=async()=>{try{await api(\"/api/admin/status\",{method:\"POST\",body:JSON.stringify({type:\"lesson\",id:b.dataset.lessonId,status:\"published\"})});await render();}catch(err){alert(err.message);}});\n    main.querySelectorAll(\"[data-upload-video]\").forEach(b=>b.onclick=async()=>{const input=main.querySelector('[data-video-file=\"'+b.dataset.uploadVideo+'\"]');const file=input?.files?.[0];if(!file){alert(\"Avval MP4 yoki WebM video tanlang.\");return;}const label=b.textContent;b.disabled=true;try{await uploadVideo(b.dataset.uploadVideo,file,p=>{b.textContent=p+\"%\"});alert(\"Video yuklandi.\");await render();}catch(err){alert(err.message);}finally{b.disabled=false;b.textContent=label}});\n  }\n  async function quizzesView() {\n    const [ld,qd]=await Promise.all([api(\"/api/teacher/lessons\"),api(\"/api/admin/quizzes\")]);\n    const lessons=ld.lessons||[],quizzes=qd.quizzes||[];\n    const cards=quizzes.map(q=>'<div class=\"card\" style=\"margin-top:12px\"><div class=\"row\"><div><h3>'+esc(q.title)+'</h3><div class=\"muted small\">'+esc(q.lessonTitle)+' \u00b7 O\u2018tish: '+esc(q.requiredScore)+'% \u00b7 '+esc(q.questionCount)+' savol</div></div><div><span class=\"badge '+(q.status===\"published\"?\"\":\"gray\")+'\">'+esc(q.status)+'</span> '+(currentUser.role===\"leader\"&&q.status===\"draft\"?'<button class=\"btn secondary\" data-publish-quiz=\"'+esc(q.id)+'\">Nashr qilish</button>':\"\")+'</div></div><details style=\"margin-top:12px\"><summary class=\"btn ghost\" style=\"display:inline-block\">Savol qo\u2018shish</summary><form data-question-form=\"'+esc(q.id)+'\"><div class=\"field\"><label>Savol matni</label><textarea name=\"prompt\" required></textarea></div><div class=\"form-grid\"><div class=\"field\"><label>A varianti</label><input name=\"A\" required></div><div class=\"field\"><label>B varianti</label><input name=\"B\" required></div><div class=\"field\"><label>C varianti</label><input name=\"C\" required></div><div class=\"field\"><label>D varianti</label><input name=\"D\" required></div></div><div class=\"form-grid\"><div class=\"field\"><label>To\u2018g\u2018ri javob</label><select name=\"answerKey\"><option>A</option><option>B</option><option>C</option><option>D</option></select></div><div class=\"field\"><label>Xato turi (ixtiyoriy)</label><select name=\"errorType\"><option value=\"\">Belgilanmaydi</option><option value=\"calculation\">Hisob/ishora</option><option value=\"rule\">Formula/qoida</option><option value=\"reading\">Shartni o\u2018qish</option><option value=\"time\">Vaqt/shoshilish</option></select></div></div><div class=\"field\"><label>Tushuntirish</label><textarea name=\"explanation\"></textarea></div><button class=\"btn\">Savolni saqlash</button><div class=\"question-result\"></div></form></details></div>').join(\"\");\n    main.innerHTML=head(\"Testlar\",\"Darsga test qo\u2018shish, savollar kiritish va testni nashr qilish\")+\n      '<div class=\"card\"><h3>Yangi test</h3><form id=\"quizForm\" class=\"form-grid\"><div class=\"field\"><label>Dars</label><select name=\"lessonId\" required><option value=\"\">Tanlang</option>'+lessons.map(l=>'<option value=\"'+esc(l.id)+'\">'+esc(l.courseTitle)+' \u00b7 '+esc(l.title)+'</option>').join(\"\")+'</select></div><div class=\"field\"><label>Test nomi</label><input name=\"title\" required></div><div class=\"field\"><label>O\u2018tish foizi</label><input type=\"number\" name=\"requiredScore\" value=\"70\" min=\"0\" max=\"100\" required></div><div class=\"form-actions\"><button class=\"btn\">Test yaratish</button></div><div id=\"quizResult\"></div></form></div>'+\n      (cards||'<div class=\"card empty\" style=\"margin-top:12px\">Hozircha test yaratilmagan</div>');\n    document.getElementById(\"quizForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api(\"/api/admin/quizzes\",{method:\"POST\",body:JSON.stringify({lessonId:f.get(\"lessonId\"),title:f.get(\"title\"),requiredScore:Number(f.get(\"requiredScore\"))})});await render();}catch(err){document.getElementById(\"quizResult\").innerHTML=notice(err.message,\"error\");}};\n    main.querySelectorAll(\"[data-question-form]\").forEach(form=>form.onsubmit=async e=>{e.preventDefault();const f=new FormData(form);try{await api(\"/api/admin/questions\",{method:\"POST\",body:JSON.stringify({quizId:form.dataset.questionForm,prompt:f.get(\"prompt\"),options:[\"A\",\"B\",\"C\",\"D\"].map(key=>({key,text:f.get(key)})),answerKey:f.get(\"answerKey\"),errorType:f.get(\"errorType\"),explanation:f.get(\"explanation\")})});await render();}catch(err){form.querySelector(\".question-result\").innerHTML=notice(err.message,\"error\");}});\n    main.querySelectorAll(\"[data-publish-quiz]\").forEach(b=>b.onclick=async()=>{try{await api(\"/api/admin/status\",{method:\"POST\",body:JSON.stringify({type:\"quiz\",id:b.dataset.publishQuiz,status:\"published\"})});await render();}catch(err){alert(err.message);}});\n  }\n  async function teacherHome() {\n    const d=await api(\"/api/teacher/home\");const rows=(d.groups||[]).map(g=>'<div class=\"card\"><div class=\"row\"><div><h3>'+esc(g.title)+'</h3><div class=\"muted small\">'+esc(g.courseTitle)+'</div></div><span class=\"badge\">'+esc(g.activeStudents)+' o\u2018quvchi</span></div><p class=\"muted\">'+esc(g.schedule||\"Jadval kiritilmagan\")+'</p><button class=\"btn secondary\" data-open-group=\"'+esc(g.id)+'\" data-group-title=\"'+esc(g.title)+'\">Guruhni boshqarish</button></div>').join(\"\");\n    main.innerHTML=head(\"Mening guruhlarim\",\"Sizga biriktirilgan faol guruhlar\")+'<div class=\"stack\">'+(rows||'<div class=\"card empty\">Hozircha guruh biriktirilmagan</div>')+'</div>';\n    main.querySelectorAll(\"[data-open-group]\").forEach(b=>b.onclick=()=>groupDetailsView(b.dataset.openGroup,b.dataset.groupTitle));\n  }\n  async function groupDetailsView(groupId,groupTitle) {\n    main.innerHTML=head(groupTitle,\"Guruh, davomat va vazifalar\")+'<div class=\"row\"><button id=\"backGroups\" class=\"btn ghost\">\u2190 Guruhlarga qaytish</button></div><div class=\"grid\" style=\"grid-template-columns:repeat(auto-fit,minmax(300px,1fr));margin-top:14px\"><div class=\"card\"><h3>Dars qo\u2018shish</h3><form id=\"sessionForm\"><div class=\"field\"><label>Sana va vaqt</label><input type=\"datetime-local\" name=\"startsAt\" required></div><div class=\"field\"><label>Mavzu</label><input name=\"topic\"></div><button class=\"btn\">Dars jadvalga qo\u2018shish</button><div id=\"sessionResult\"></div></form></div><div class=\"card\"><h3>Uy vazifasi berish</h3><form id=\"assignmentCreate\"><div class=\"field\"><label>Vazifa nomi</label><input name=\"title\" required></div><div class=\"field\"><label>Topshiriq</label><textarea name=\"instructions\" rows=\"3\"></textarea></div><div class=\"field\"><label>Muddati</label><input type=\"datetime-local\" name=\"dueAt\"></div><button class=\"btn\">Vazifani berish</button><div id=\"assignmentCreateResult\"></div></form></div></div><div class=\"stack\" id=\"groupPanels\" style=\"margin-top:14px\"><div class=\"card empty\">Yuklanmoqda\u2026</div></div>';\n    document.getElementById(\"backGroups\").onclick=()=>currentUser.role===\"teacher\"?teacherHome():groupsView();\n    document.getElementById(\"sessionForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api(\"/api/teacher/groups/\"+encodeURIComponent(groupId)+\"/sessions\",{method:\"POST\",body:JSON.stringify({startsAt:f.get(\"startsAt\"),topic:f.get(\"topic\")})});await groupDetailsView(groupId,groupTitle);}catch(err){document.getElementById(\"sessionResult\").innerHTML=notice(err.message,\"error\");}};\n    document.getElementById(\"assignmentCreate\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api(\"/api/teacher/groups/\"+encodeURIComponent(groupId)+\"/assignments\",{method:\"POST\",body:JSON.stringify({title:f.get(\"title\"),instructions:f.get(\"instructions\"),dueAt:f.get(\"dueAt\")||null})});await groupDetailsView(groupId,groupTitle);}catch(err){document.getElementById(\"assignmentCreateResult\").innerHTML=notice(err.message,\"error\");}};\n    const [students,sessions,assignments]=await Promise.all([\n      api(\"/api/teacher/groups/\"+encodeURIComponent(groupId)+\"/students\"),\n      api(\"/api/teacher/groups/\"+encodeURIComponent(groupId)+\"/sessions\"),\n      api(\"/api/teacher/groups/\"+encodeURIComponent(groupId)+\"/assignments\")\n    ]);\n    const roster=(students.students||[]).map(s=>'<tr><td>'+esc(s.fullName)+'</td><td>'+esc(s.login)+'</td><td>'+esc(s.periodNumber)+'</td></tr>').join(\"\");\n    const sessionCards=(sessions.sessions||[]).map(s=>'<div class=\"row\"><div><strong>'+esc(s.topic||\"Dars\")+'</strong><div class=\"muted small\">'+esc(s.startsAt)+' \u00b7 '+esc(s.status)+'</div></div><button class=\"btn secondary\" data-attendance=\"'+esc(s.id)+'\">Davomat</button><div id=\"attendance-'+esc(s.id)+'\"></div></div>').join(\"\");\n    const assignmentCards=(assignments.assignments||[]).map(a=>'<div class=\"row\"><div><strong>'+esc(a.title)+'</strong><div class=\"muted small\">'+esc(a.dueAt||\"Muddatsiz\")+' \u00b7 '+esc(a.submissions)+' ta javob</div></div><button class=\"btn secondary\" data-review=\"'+esc(a.id)+'\">Javoblarni tekshirish</button></div><div id=\"review-'+esc(a.id)+'\"></div>').join(\"\");\n    document.getElementById(\"groupPanels\").innerHTML='<div class=\"card\"><h3>O\u2018quvchilar ('+(students.students||[]).length+')</h3><div class=\"table-wrap\" style=\"margin-top:10px\"><table><thead><tr><th>Ism</th><th>Login</th><th>Davr</th></tr></thead><tbody>'+(roster||'<tr><td colspan=\"3\" class=\"empty\">Faol o\u2018quvchi yo\u2018q</td></tr>')+'</tbody></table></div></div><div class=\"card\"><h3>Darslar va davomat</h3><div class=\"stack\" style=\"margin-top:12px\">'+(sessionCards||'<div class=\"empty\">Dars jadvali hali yo\u2018q</div>')+'</div></div><div class=\"card\"><h3>Uy vazifalari</h3><div class=\"stack\" style=\"margin-top:12px\">'+(assignmentCards||'<div class=\"empty\">Vazifa hali berilmagan</div>')+'</div></div>';\n    main.querySelectorAll(\"[data-attendance]\").forEach(b=>b.onclick=async()=>{\n      const box=document.getElementById(\"attendance-\"+b.dataset.attendance);\n      try{\n        const data=await api(\"/api/teacher/attendance?sessionId=\"+encodeURIComponent(b.dataset.attendance));\n        const items=data.students||[];\n        box.innerHTML='<form data-attendance-form=\"'+esc(b.dataset.attendance)+'\"><div class=\"table-wrap\"><table><thead><tr><th>O\u2018quvchi</th><th>Holat</th><th>Izoh</th></tr></thead><tbody>'+items.map(s=>'<tr><td>'+esc(s.fullName)+'</td><td><select name=\"status_'+esc(s.enrollmentId)+'\" required><option value=\"\">Tanlang</option><option value=\"present\" '+(s.status===\"present\"?\"selected\":\"\")+'>Keldi</option><option value=\"late\" '+(s.status===\"late\"?\"selected\":\"\")+'>Kechikdi</option><option value=\"absent\" '+(s.status===\"absent\"?\"selected\":\"\")+'>Kelmagan</option><option value=\"excused\" '+(s.status===\"excused\"?\"selected\":\"\")+'>Sababli</option></select></td><td><input name=\"note_'+esc(s.enrollmentId)+'\" value=\"'+esc(s.note||\"\")+'\"></td></tr>').join(\"\")+'</tbody></table></div><button class=\"btn\" style=\"margin-top:10px\">Davomatni saqlash</button><div class=\"attendance-result\"></div></form>';\n        box.querySelector(\"form\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const records=items.map(s=>({enrollmentId:s.enrollmentId,status:f.get(\"status_\"+s.enrollmentId),note:f.get(\"note_\"+s.enrollmentId)||\"\"}));try{await api(\"/api/teacher/attendance\",{method:\"POST\",body:JSON.stringify({sessionId:b.dataset.attendance,records})});box.querySelector(\".attendance-result\").innerHTML=notice(\"Davomat saqlandi.\",\"success\");}catch(err){box.querySelector(\".attendance-result\").innerHTML=notice(err.message,\"error\");}};\n      }catch(err){box.innerHTML=notice(err.message,\"error\");}\n    });\n    main.querySelectorAll(\"[data-review]\").forEach(b=>b.onclick=async()=>{\n      const box=document.getElementById(\"review-\"+b.dataset.review);\n      try{\n        const data=await api(\"/api/teacher/assignments/\"+encodeURIComponent(b.dataset.review));\n        box.innerHTML='<div class=\"stack\">'+(data.submissions||[]).map(s=>'<div class=\"card\"><strong>'+esc(s.fullName)+'</strong><p>'+esc(s.response||\"Javob hali yuborilmagan\")+'</p><form data-grade-form=\"'+esc(s.enrollmentId)+'\"><div class=\"form-grid\"><div class=\"field\"><label>Baho (0\u2013100)</label><input name=\"score\" type=\"number\" min=\"0\" max=\"100\" value=\"'+esc(s.score??\"\")+'\" required></div><div class=\"field\"><label>Fikr</label><input name=\"feedback\" value=\"'+esc(s.feedback||\"\")+'\"></div></div><button class=\"btn\">Bahoni saqlash</button></form></div>').join(\"\")+'</div>';\n        box.querySelectorAll(\"[data-grade-form]\").forEach(form=>form.onsubmit=async e=>{e.preventDefault();const f=new FormData(form);try{await api(\"/api/teacher/assignments/\"+encodeURIComponent(b.dataset.review),{method:\"PATCH\",body:JSON.stringify({enrollmentId:form.dataset.gradeForm,score:Number(f.get(\"score\")),feedback:f.get(\"feedback\")})});form.insertAdjacentHTML(\"beforeend\",notice(\"Baho saqlandi.\",\"success\"));}catch(err){form.insertAdjacentHTML(\"beforeend\",notice(err.message,\"error\"));}});\n      }catch(err){box.innerHTML=notice(err.message,\"error\");}\n    });\n  }\n  async function studentHome() {\n    const d=await api(\"/api/student/home\");const courses=d.courses||[];\n    const blocks=courses.map(c=>'<div class=\"card course-card\"><div class=\"row\"><div><h3>'+esc(c.courseTitle)+'</h3><div class=\"muted small\">'+esc(c.tariffTitle)+(c.groupTitle?\" \u00b7 \"+esc(c.groupTitle):\"\")+'</div></div><span class=\"badge\">Faol</span></div><div class=\"muted small\">Amal qilish muddati: '+esc(c.endsOn||\"cheklanmagan\")+'</div>'+\n      (c.lessons||[]).map(l=>'<div><div class=\"lesson\"><div><strong>'+esc(l.title)+'</strong>'+(l.description&&l.progressStatus!==\"locked\"?'<details><summary>Darsni o\u2018qish</summary><p style=\"white-space:pre-line;max-width:70ch\">'+esc(l.description)+'</p></details>':'')+'</div><div><span class=\"badge '+(l.progressStatus===\"completed\"?\"\":\"gray\")+'\">'+esc(l.progressStatus===\"completed\"?\"Bajarilgan\":l.progressStatus===\"available\"?\"Ochiq\":l.progressStatus===\"in_progress\"?\"Jarayonda\":\"Yopiq\")+'</span> '+(l.quizId&&l.progressStatus!==\"locked\"?'<button class=\"btn secondary\" data-quiz=\"'+esc(l.quizId)+'\" data-mount=\"quiz-'+esc(l.id)+'\">Test</button>':\"\")+'</div></div>'+\n      (l.hasVideo&&l.progressStatus!==\"locked\"?'<div style=\"position:relative;margin-top:8px\"><video controls playsinline preload=\"none\" controlsList=\"nodownload\" oncontextmenu=\"return false\" style=\"width:100%;max-height:360px;border-radius:12px;background:#111\" src=\"/api/student/media/'+encodeURIComponent(l.id)+'\"></video><span style=\"position:absolute;top:12px;right:14px;background:#00000066;color:#fff;padding:2px 8px;border-radius:6px;font-size:11px;pointer-events:none\">'+esc(currentUser.login)+'</span></div>':\"\")+\n      '<div id=\"quiz-'+esc(l.id)+'\"></div></div>').join(\"\")+'</div>').join(\"\");\n    const summary=d.summary||{};\n    const attendancePercent=summary.attendanceTotal?Math.round(100*summary.attendanceAttended/summary.attendanceTotal):0;\n    main.innerHTML=head(\"Mening kurslarim\",\"Sizga biriktirilgan tarif, dars va natijalar\")+\n      '<div class=\"card\"><strong>Davomat:</strong> '+esc(summary.attendanceAttended||0)+' / '+esc(summary.attendanceTotal||0)+' ta dars ('+attendancePercent+'%) \u00b7 <strong>Qayta ishlash kerak:</strong> '+esc(summary.openErrorCount||0)+' ta savol</div>'+\n      '<div class=\"stack\">'+(blocks||'<div class=\"card empty\">Faol kurs topilmadi. Rahbaringiz bilan bog\u2018laning.</div>')+'</div>';\n    main.querySelectorAll(\"[data-quiz]\").forEach(button=>button.onclick=()=>openQuiz(button.dataset.quiz,button.dataset.mount));\n  }\n  async function openQuiz(quizId,mountId) {\n    const mount=document.getElementById(mountId);if(!mount)return;\n    try {\n      const d=await api(\"/api/student/quiz/\"+encodeURIComponent(quizId));\n      const questions=d.questions||[];\n      mount.innerHTML='<div class=\"card\" style=\"margin-top:10px\"><h3>'+esc(d.quiz.title)+'</h3><p class=\"muted small\">O\u2018tish uchun kamida '+esc(d.quiz.requiredScore)+'% kerak.</p><form data-quiz-form><div class=\"stack\">'+questions.map((q,index)=>{\n        const options=(q.options||[]).map((o,i)=>{const value=o&&typeof o===\"object\"?String(o.key??o.value??i):String(o);const label=o&&typeof o===\"object\"?String(o.text??o.label??o.value??value):String(o);return '<label class=\"field\" style=\"display:flex;grid-template-columns:auto 1fr;align-items:center;gap:8px\"><input style=\"width:auto\" type=\"radio\" name=\"'+esc(q.id)+'\" value=\"'+esc(value)+'\"><span>'+esc(label)+'</span></label>';}).join(\"\");\n        return '<div class=\"card\"><strong>'+(index+1)+'. '+esc(q.prompt)+'</strong>'+options+'</div>';\n      }).join(\"\")+'</div><button class=\"btn\" style=\"margin-top:12px\">Javoblarni yuborish</button></form><div data-quiz-result></div></div>';\n      mount.querySelector(\"[data-quiz-form]\").onsubmit=async e=>{e.preventDefault();const answers={};for(const [key,value] of new FormData(e.currentTarget).entries())answers[key]=value;try{const result=await api(\"/api/student/quiz/\"+encodeURIComponent(quizId),{method:\"POST\",body:JSON.stringify({answers})});mount.querySelector(\"[data-quiz-result]\").innerHTML=notice(\"Natija: \"+result.score+\"%. \"+result.message,result.passed?\"success\":\"error\");if(result.passed)setTimeout(()=>studentHome(),1200);}catch(err){mount.querySelector(\"[data-quiz-result]\").innerHTML=notice(err.message,\"error\");}};\n    } catch(err) {mount.innerHTML=notice(err.message,\"error\");}\n  }\n  async function practiceView() {\n    const d=await api(\"/api/student/practice\"),stats=d.stats||{open:0,mastered:0,byType:{}},qs=d.questions||[];\n    const types=Object.entries(stats.byType||{}).map(([k,v])=>'<span class=\"badge gold\">'+esc(k)+': '+v+'</span>').join(\" \");\n    const cards=qs.map((q,i)=>{\n      const opts=(q.options||[]).map((o,j)=>{\n        const value=o&&typeof o===\"object\"?String(o.key??o.value??j):String(o);\n        const label=o&&typeof o===\"object\"?String(o.text??o.label??o.value??value):String(o);\n        return '<label class=\"row\" style=\"justify-content:flex-start;padding:7px 0\"><input type=\"radio\" style=\"width:auto;margin:0 8px 0 0\" name=\"'+esc(q.id)+'\" value=\"'+esc(value)+'\"><span>'+esc(label)+'</span></label>';\n      }).join(\"\");\n      return '<div class=\"card\"><div class=\"row\"><strong>'+(i+1)+'. '+esc(q.prompt)+'</strong><span class=\"badge gray\">'+esc(q.errorType)+'</span></div><div class=\"muted small\">'+esc(q.lessonTitle)+'</div>'+opts+'<div data-fb=\"'+esc(q.id)+'\"></div></div>';\n    }).join(\"\");\n    main.innerHTML=head(\"Xatolar ustida ishlash\",\"Testlarda xato qilgan savollaringiz qayta beriladi. Mashq natijasi dars ochilishiga ta\u2019sir qilmaydi.\")+\n      '<div class=\"grid\" style=\"margin-bottom:14px\">'+cardMetric(\"Tuzatilishi kerak\",stats.open)+cardMetric(\"Tuzatilgan xatolar\",stats.mastered)+'</div>'+\n      (types?'<p>'+types+'</p>':\"\")+\n      (qs.length?'<form id=\"practiceForm\" class=\"stack\">'+cards+'<button class=\"btn\">Javoblarni tekshirish</button></form><div id=\"practiceResult\"></div>':'<div class=\"card empty\">Hozircha tuzatiladigan xato yo\u2018q. Testlar topshirilgach, xato savollar shu yerda paydo bo\u2018ladi.</div>');\n    const form=document.getElementById(\"practiceForm\");if(!form)return;\n    form.onsubmit=async e=>{\n      e.preventDefault();const answers={};\n      for(const [key,value] of new FormData(form).entries())answers[key]=String(value);\n      const btn=form.querySelector(\"button\");btn.disabled=true;\n      try{\n        const r=await api(\"/api/student/practice\",{method:\"POST\",body:JSON.stringify({answers})});\n        for(const a of r.answers){const box=form.querySelector('[data-fb=\"'+(window.CSS&&CSS.escape?CSS.escape(a.questionId):a.questionId)+'\"]');if(box)box.innerHTML=notice(a.correct?\"To\u2018g\u2018ri! Xato tuzatildi.\":(a.explanation||\"Noto\u2018g\u2018ri. Mavzuni qayta ko\u2018rib chiqing.\"),a.correct?\"success\":\"error\")}\n        document.getElementById(\"practiceResult\").innerHTML=notice(r.message+\" Qolgan xatolar: \"+r.remaining+\".\",\"success\")+'<button class=\"btn secondary\" id=\"practiceAgain\">Yana mashq qilish</button>';\n        document.getElementById(\"practiceAgain\").onclick=()=>practiceView();\n      }catch(err){document.getElementById(\"practiceResult\").innerHTML=notice(err.message,\"error\");btn.disabled=false}\n    };\n  }\n  async function studentAssignmentsView() {\n    const d=await api(\"/api/student/assignments\"),items=d.assignments||[];\n    const cards=items.map(a=>'<div class=\"card\"><div class=\"row\"><div><h3>'+esc(a.title)+'</h3><div class=\"muted small\">'+esc(a.groupTitle)+(a.lessonTitle?\" \u00b7 \"+esc(a.lessonTitle):\"\")+'</div></div><span class=\"badge '+(a.score!==null?\"\":\"gray\")+'\">'+(a.score!==null?\"Baho: \"+esc(a.score):a.submittedAt?\"Tekshirilmoqda\":\"Yuborilmagan\")+'</span></div><p>'+esc(a.instructions||\"\")+'</p><p class=\"muted small\">Topshirish muddati: '+esc(a.dueAt||\"Ko\u2018rsatilmagan\")+'</p><form data-assignment-form=\"'+esc(a.id)+'\"><div class=\"field\"><label>Javobingiz</label><textarea name=\"response\" rows=\"4\" maxlength=\"10000\" required>'+esc(a.response||\"\")+'</textarea></div><button class=\"btn\">'+(a.response?\"Javobni yangilash\":\"Vazifani yuborish\")+'</button></form>'+(a.feedback?notice(\"O\u2018qituvchi fikri: \"+a.feedback,\"success\"):\"\")+'</div>').join(\"\");\n    main.innerHTML=head(\"Vazifalar\",\"O\u2018qituvchi bergan vazifalar va fikrlar\")+'<div class=\"stack\">'+(cards||'<div class=\"card empty\">Hozircha vazifa yo\u2018q</div>')+'</div>';\n    main.querySelectorAll(\"[data-assignment-form]\").forEach(form=>form.onsubmit=async e=>{e.preventDefault();const f=new FormData(form);try{await api(\"/api/student/assignments\",{method:\"POST\",body:JSON.stringify({assignmentId:form.dataset.assignmentForm,response:f.get(\"response\")})});await studentAssignmentsView();}catch(err){form.insertAdjacentHTML(\"beforeend\",notice(err.message,\"error\"));}});\n  }\n  async function load() {\n    try {\n      const d=await api(\"/api/auth/me\");currentUser=d.user;\n      if(!currentUser){const s=await api(\"/api/auth/setup-status\");showAuth(\"\",false);if(s.available)document.getElementById(\"setupLink\").classList.remove(\"hidden\");return;}\n      if(currentUser.mustChangePassword){showPasswordChange();return;}\n      currentView=\"home\";shell();\n    } catch { showAuth(\"Tizimga ulanishda xatolik. Birozdan so\u2018ng qayta urinib ko\u2018ring.\"); }\n  }\n  function showPasswordChange() {\n    app.classList.add(\"hidden\");auth.classList.remove(\"hidden\");\n    auth.innerHTML='<div class=\"auth-card\"><div class=\"brand\"><span class=\"brand-mark\">L</span><span>Levelup Mathh</span></div><h1>Parolni yangilang</h1><p class=\"muted\">Hisobdan foydalanishdan oldin yangi parol belgilang.</p><form id=\"passwordForm\"><div class=\"field\"><label>Hozirgi parol</label><input name=\"currentPassword\" type=\"password\" required></div><div class=\"field\"><label>Yangi parol (kamida 12 belgi)</label><input name=\"newPassword\" type=\"password\" required minlength=\"12\"></div><button class=\"btn full\">Parolni saqlash</button><div id=\"passwordResult\"></div></form></div>';\n    document.getElementById(\"passwordForm\").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api(\"/api/auth/password\",{method:\"POST\",body:JSON.stringify({currentPassword:f.get(\"currentPassword\"),newPassword:f.get(\"newPassword\")})});await load();}catch(err){document.getElementById(\"passwordResult\").innerHTML=notice(err.message,\"error\");}};\n  }\n  load();\n})();\n</script>\n</body>\n</html>\n\n";

export default {async fetch(request,env,executionCtx){
 const url=new URL(request.url);
 if(url.pathname==='/')return new Response(html,{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}});
 const parts=url.pathname.slice(1).split('/');
 for(const [pattern,module] of routes){
  const params={};
  if(pattern.length!==parts.length || !pattern.every((s,i)=>s.startsWith('[')?(params[s.slice(1,-1)]=parts[i]):s===parts[i]))continue;
  const handler=module['onRequest'+request.method[0]+request.method.slice(1).toLowerCase()];
  if(!handler)return new Response(null,{status:405});
  const ctx={request,env,params,data:{}};
  if(executionCtx&&typeof executionCtx.waitUntil==="function")ctx.waitUntil=executionCtx.waitUntil.bind(executionCtx);
  ctx.next=()=>handler(ctx);
  return module0.onRequest(ctx);
 }
 return new Response(null,{status:404});
}};
