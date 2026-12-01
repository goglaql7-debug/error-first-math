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


const ipN = n => ({ "cf-connecting-ip": "10.0.0." + n });
const b = await call("/api/bootstrap", { method: "POST", headers: { "x-bootstrap-secret": "s3cret-s3cret" }, body: { login: "leader01", fullName: "Rahbar", password: "Correct-Horse-99" } });
db.exec("UPDATE users SET must_change_password=0");
const L = await call("/api/auth/login", { method: "POST", headers: ipN(1), body: { login: "leader01", password: "Correct-Horse-99" } });
const lc = L.cookie;
const course = await call("/api/admin/courses", { method: "POST", cookie: lc, body: { code: "MATH1", title: "Matematika", description: "x" } });
ok("course created", course.res.status < 300, JSON.stringify(course.data));
const courseId = db.prepare("SELECT id FROM courses WHERE code='MATH1'").get()?.id;
const tariff = await call("/api/admin/tariffs", { method: "POST", cookie: lc, body: { courseId, title: "Standart", description: "x", priceUzs: 100000, durationDays: 30 } });
ok("tariff created", tariff.res.status < 300, JSON.stringify(tariff.data));
const tariffId = db.prepare("SELECT id FROM tariffs WHERE title='Standart' AND course_id='" + courseId + "'").get()?.id;
const early = await call("/api/admin/accounts", { method: "POST", cookie: lc, body: { login: "draft.test", fullName: "Draft Test", role: "student", courseId, tariffId, groupId: "" } });
ok("draft course gives a clear message", early.res.status === 400 && /qoralama/.test(early.data?.error || ""), JSON.stringify(early.data));
db.exec("UPDATE courses SET status='active' WHERE code='MATH1'");
const acc = await call("/api/admin/accounts", { method: "POST", cookie: lc, body: { login: "Aziz.Karimov", fullName: "Aziz Karimov", role: "student", courseId, tariffId, groupId: "" } });
ok("student created", acc.res.status === 201, JSON.stringify(acc.data));
const tmp = acc.data?.account?.temporaryPassword;
console.log("   temp password:", tmp);
ok("temp password is 12 easy chars (a-z, 2-9)", /^[a-hj-km-np-z2-9]{12}$/.test(tmp), tmp);

const tryLogin = (login, password, n) => call("/api/auth/login", { method: "POST", headers: ipN(n), body: { login, password } });
let r = await tryLogin("Aziz.Karimov", tmp, 2);
ok("student logs in with exact login+temp password", r.res.status === 200, r.res.status + JSON.stringify(r.data));
r = await tryLogin("aziz.karimov", tmp, 3);
ok("login is case-insensitive", r.res.status === 200, r.res.status);
r = await tryLogin("Aziz.Karimov ", tmp, 4);
ok("trailing space in login tolerated", r.res.status === 200, r.res.status);
r = await tryLogin("Aziz.Karimov", tmp + " ", 5);
ok("trailing space in PASSWORD (copy-paste) tolerated", r.res.status === 200, r.res.status + JSON.stringify(r.data));
r = await tryLogin("Aziz.Karimov", " " + tmp, 6);
ok("leading space in PASSWORD tolerated", r.res.status === 200, r.res.status);
r = await tryLogin("Aziz.Karimov", tmp.slice(0, -1) + "X", 7);
ok("really wrong password still rejected", r.res.status === 401, r.res.status);

// first login flow
const sc = (await tryLogin("Aziz.Karimov", tmp, 8)).cookie;
const me = await call("/api/auth/me", { cookie: sc });
ok("me says mustChangePassword", me.data?.user?.mustChangePassword === true, JSON.stringify(me.data));
const home0 = await call("/api/student/home", { cookie: sc });
ok("home blocked until password change (403)", home0.res.status === 403, home0.res.status);
const chg = await call("/api/auth/password", { method: "POST", cookie: sc, headers: ipN(8), body: { currentPassword: tmp, newPassword: "Student-Pass-2026" } });
ok("student changes password", chg.res.status === 200, JSON.stringify(chg.data));
const home1 = await call("/api/student/home", { cookie: chg.cookie });
ok("student home opens after change", home1.res.status === 200, home1.res.status + JSON.stringify(home1.data));
r = await tryLogin("Aziz.Karimov", "Student-Pass-2026", 9);
ok("login with NEW password works", r.res.status === 200, r.res.status);

// many students behind ONE shared IP (mobile carrier / school wifi)
let blocked = 0;
for (let i = 0; i < 40; i++) {
  const x = await call("/api/auth/login", { method: "POST", headers: { "cf-connecting-ip": "77.77.77.77" }, body: { login: "student" + String(i).padStart(3, "0"), password: "mistyped-pass-1" } });
  if (x.res.status === 429) blocked++;
}
r = await call("/api/auth/login", { method: "POST", headers: { "cf-connecting-ip": "77.77.77.77" }, body: { login: "Aziz.Karimov", password: "Student-Pass-2026" } });
console.log("   after 40 mistyped logins from one shared IP, correct student login status =", r.res.status);
ok("one shared IP full of typos does NOT lock out a correct login", r.res.status === 200, "status " + r.res.status);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
