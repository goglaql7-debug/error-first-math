import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
// Ishga tushirish: levelup-host papkasida  python3 build.py && node --no-warnings tests/smoke.mjs
const workerFile = path.join(os.tmpdir(), "levelup-worker.mjs");
fs.copyFileSync("dist/server/index.js", workerFile);
const worker = (await import(workerFile)).default;

const db = new DatabaseSync(":memory:");
for (const f of fs.readdirSync("migrations").sort()) db.exec(fs.readFileSync("migrations/" + f, "utf8"));
db.exec("PRAGMA foreign_keys=OFF");
const conv = a => a.map(v => v instanceof ArrayBuffer ? new Uint8Array(v) : v === undefined ? null : v);
class Stmt {
  constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...a) { return new Stmt(this.sql, conv(a)); }
  async run() { const r = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(r.changes) }, success: true }; }
  async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
  async first(col) { const r = db.prepare(this.sql).get(...this.args); if (!r) return null; return col ? r[col] : r; }
}
const DB = { prepare: s => new Stmt(s), async batch(list) { db.exec("BEGIN"); try { const out = []; for (const s of list) out.push(await s.run()); db.exec("COMMIT"); return out; } catch (e) { db.exec("ROLLBACK"); throw e; } } };
const env = { DB, BOOTSTRAP_SECRET: "s3cret-s3cret" };

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log((cond ? "OK   " : "FAIL ") + name + (cond ? "" : "  " + extra)); };
const call = async (path, { method = "GET", body, headers = {}, base = "https://app.example.com", cookie, raw } = {}) => {
  const h = { ...headers }; if (cookie) h.cookie = cookie;
  if (body && !raw) h["content-type"] = "application/json";
  const res = await worker.fetch(new Request(base + path, { method, headers: h, body: raw ? body : body ? JSON.stringify(body) : undefined }), env);
  let data = null; try { data = await res.clone().json(); } catch {}
  return { res, data, cookie: (res.headers.get("set-cookie") || "").split(";")[0] };
};



const ipN = n => ({ "cf-connecting-ip": "10.1.0." + n });
await call("/api/bootstrap", { method: "POST", headers: { "x-bootstrap-secret": "s3cret-s3cret" }, body: { login: "leader01", fullName: "Rahbar Test", password: "Correct-Horse-99" } });
db.exec("UPDATE users SET must_change_password=0");
const login = async (l, p, n) => call("/api/auth/login", { method: "POST", headers: ipN(n), body: { login: l, password: p } });
const lc = (await login("leader01", "Correct-Horse-99", 1)).cookie;
await call("/api/admin/courses", { method: "POST", cookie: lc, body: { code: "MATH1", title: "Matematika", description: "x" } });
db.exec("UPDATE courses SET status='active' WHERE code='MATH1'");
const courseId = db.prepare("SELECT id FROM courses WHERE code='MATH1'").get().id;
await call("/api/admin/tariffs", { method: "POST", cookie: lc, body: { courseId, title: "Standart", description: "x", priceUzs: 1000, durationDays: 30 } });
const tariffId = db.prepare("SELECT id FROM tariffs WHERE title='Standart' AND course_id=?").get(courseId).id;
const acc = await call("/api/admin/accounts", { method: "POST", cookie: lc, body: { login: "aziz.karimov", fullName: "Aziz Karimov", role: "student", courseId, tariffId, groupId: "" } });
const studentId = db.prepare("SELECT id FROM users WHERE login='aziz.karimov'").get().id;
const tAcc = await call("/api/admin/accounts", { method: "POST", cookie: lc, body: { login: "teacher.one", fullName: "Ustoz Bir", role: "teacher" } });
const teacherId = db.prepare("SELECT id FROM users WHERE login='teacher.one'").get().id;
const leaderId = db.prepare("SELECT id FROM users WHERE login='leader01'").get().id;
ok("student has must_change_password=1 (never logged in)", db.prepare("SELECT must_change_password m FROM users WHERE id=?").get(studentId).m === 1);

// --- enter student profile without logging out ---
const imp = await call("/api/admin/impersonate", { method: "POST", cookie: lc, body: { userId: studentId } });
ok("leader opens student profile", imp.res.status === 200 && imp.data?.user?.role === "student", JSON.stringify(imp.data));
const sc = imp.cookie;
const me = await call("/api/auth/me", { cookie: sc });
ok("me = student, impersonating by leader, no forced password screen", me.data?.user?.id === studentId && me.data.user.impersonating?.by === "Rahbar Test" && me.data.user.mustChangePassword === false, JSON.stringify(me.data));
const home = await call("/api/student/home", { cookie: sc });
ok("student pages open (GET 200)", home.res.status === 200, home.res.status + JSON.stringify(home.data));
const prac = await call("/api/student/practice", { cookie: sc });
ok("practice page opens (GET 200)", prac.res.status === 200, prac.res.status);
const write = await call("/api/student/practice", { method: "POST", cookie: sc, body: { answers: { x: "y" } } });
ok("writing as student is BLOCKED in view mode (403)", write.res.status === 403 && /Ko‘rish rejimi/.test(write.data?.error || ""), write.res.status);
const quiz = await call("/api/student/quiz/any", { method: "POST", cookie: sc, body: { answers: {} } });
ok("taking a quiz as student is blocked (403)", quiz.res.status === 403, quiz.res.status);
const pw = await call("/api/auth/password", { method: "POST", cookie: sc, body: { currentPassword: "a", newPassword: "New-Password-12345" } });
ok("cannot change student's password in view mode", pw.res.status === 403, pw.res.status);
const adminTry = await call("/api/admin/accounts", { method: "GET", cookie: sc });
ok("student view gives no admin power", adminTry.res.status >= 400, adminTry.res.status);
const nested = await call("/api/admin/impersonate", { method: "POST", cookie: sc, body: { userId: teacherId } });
ok("cannot start nested view from student view", nested.res.status === 403, nested.res.status);

// --- return to leader without password ---
const back = await call("/api/auth/stop-impersonation", { method: "POST", cookie: sc, body: {} });
ok("return to leader works", back.res.status === 200 && back.cookie.startsWith("efm_session="), JSON.stringify(back.data));
const me2 = await call("/api/auth/me", { cookie: back.cookie });
ok("now logged in as leader again", me2.data?.user?.id === leaderId && !me2.data.user.impersonating, JSON.stringify(me2.data));
const old = await call("/api/auth/me", { cookie: sc });
ok("old view session is dead", old.data?.user === null, JSON.stringify(old.data));
const adm = await call("/api/admin/users", { cookie: back.cookie });
ok("leader can use admin pages after return", adm.res.status === 200, adm.res.status);
ok("student's real password untouched", db.prepare("SELECT must_change_password m FROM users WHERE id=?").get(studentId).m === 1);

// --- teacher view + permissions ---
const impT = await call("/api/admin/impersonate", { method: "POST", cookie: back.cookie, body: { userId: teacherId } });
ok("leader can open teacher profile", impT.res.status === 200 && impT.data?.user?.role === "teacher", JSON.stringify(impT.data));
const th = await call("/api/teacher/home", { cookie: impT.cookie });
ok("teacher home opens", th.res.status === 200, th.res.status);
await call("/api/auth/stop-impersonation", { method: "POST", cookie: impT.cookie, body: {} });

const bad1 = await call("/api/admin/impersonate", { method: "POST", cookie: back.cookie, body: { userId: leaderId } });
ok("cannot 'view' a leader account", bad1.res.status === 404, bad1.res.status);
const bad2 = await call("/api/admin/impersonate", { method: "POST", cookie: back.cookie, body: { userId: "nope" } });
ok("unknown user -> 404", bad2.res.status === 404, bad2.res.status);
const noAuth = await call("/api/admin/impersonate", { method: "POST", body: { userId: studentId } });
ok("not logged in -> 401", noAuth.res.status === 401, noAuth.res.status);
db.prepare("UPDATE users SET must_change_password=0 WHERE id=?").run(studentId);
const pwd = JSON.parse(JSON.stringify(acc.data)).account.temporaryPassword;
const stud = await login("aziz.karimov", pwd, 7);
const asStudent = await call("/api/admin/impersonate", { method: "POST", cookie: stud.cookie, body: { userId: teacherId } });
ok("a student cannot start a view (403)", asStudent.res.status === 403, asStudent.res.status);
const stop2 = await call("/api/auth/stop-impersonation", { method: "POST", cookie: stud.cookie, body: {} });
ok("normal session cannot 'stop' (400)", stop2.res.status === 400, stop2.res.status);

// paused student: view refuses; leader deactivated while viewing kills the view
db.exec("UPDATE users SET status='paused' WHERE id='" + studentId + "'");
const bad3 = await call("/api/admin/impersonate", { method: "POST", cookie: back.cookie, body: { userId: studentId } });
ok("paused student cannot be opened", bad3.res.status === 404, bad3.res.status);
db.exec("UPDATE users SET status='active' WHERE id='" + studentId + "'");
const imp2 = await call("/api/admin/impersonate", { method: "POST", cookie: back.cookie, body: { userId: studentId } });
db.exec("UPDATE users SET status='blocked' WHERE id='" + leaderId + "'");
const dead = await call("/api/auth/me", { cookie: imp2.cookie });
ok("if leader gets blocked, open view stops working", dead.data?.user === null, JSON.stringify(dead.data));
db.exec("UPDATE users SET status='active' WHERE id='" + leaderId + "'");

const ev = db.prepare("SELECT event_type t, COUNT(*) n FROM audit_events WHERE event_type LIKE 'account.view_%' GROUP BY 1").all().map(r => r.t + "=" + r.n).join(", ");
ok("audit log records start/end", /view_started=\d+/.test(ev) && /view_ended=\d+/.test(ev), ev);
console.log("   audit:", ev);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
