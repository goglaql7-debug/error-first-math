import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
// Ishga tushirish: levelup-host papkasida  python3 build.py && node --no-warnings tests/smoke.mjs
const tmp = path.join(os.tmpdir(), "levelup-worker.mjs");
fs.copyFileSync("dist/server/index.js", tmp);
const worker = (await import(tmp)).default;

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

// bootstrap leader
const b = await call("/api/bootstrap", { method: "POST", headers: { "x-bootstrap-secret": "s3cret-s3cret" }, body: { login: "leader01", fullName: "Rahbar Test", password: "Correct-Horse-99" } });
ok("bootstrap 201", b.res.status === 201, JSON.stringify(b.data));
ok("cookie Secure on https", /Secure/.test(b.res.headers.get("set-cookie")));
const local = await call("/api/auth/login", { method: "POST", base: "http://localhost:8787", body: { login: "leader01", password: "Correct-Horse-99" } });
ok("login ok on localhost", local.res.status === 200, JSON.stringify(local.data));
ok("cookie WITHOUT Secure on http://localhost", !/Secure/.test(local.res.headers.get("set-cookie")), local.res.headers.get("set-cookie"));

// throttle: 5 wrong -> 6th is 429, even with right password
const ipH = { "cf-connecting-ip": "1.2.3.4" };
const codes = [];
for (let i = 0; i < 10; i++) codes.push((await call("/api/auth/login", { method: "POST", headers: ipH, body: { login: "Leader01", password: "wrong-wrong-" + i } })).res.status);
ok("10 wrong logins -> 401 each", codes.every(c => c === 401), codes.join());
const t6 = await call("/api/auth/login", { method: "POST", headers: ipH, body: { login: "leader01", password: "Correct-Horse-99" } });
ok("11th attempt blocked 429 (case-insensitive login)", t6.res.status === 429 && t6.res.headers.get("retry-after") === "900", t6.res.status);
db.exec("UPDATE login_attempts SET created_at=datetime('now','-20 minutes')");
const t7 = await call("/api/auth/login", { method: "POST", headers: ipH, body: { login: "leader01", password: "Correct-Horse-99" } });
ok("after window passes, correct password works", t7.res.status === 200, t7.res.status);
ok("success clears login failures", db.prepare("SELECT COUNT(*) n FROM login_attempts WHERE key='login:leader01'").get().n === 0);

// unknown user -> 401 (not 500)
const unk = await call("/api/auth/login", { method: "POST", headers: ipH, body: { login: "nobodyxx", password: "whatever-pass" } });
ok("unknown login -> 401", unk.res.status === 401, unk.res.status);

// malformed LEADER_RECOVERY must not crash
env.LEADER_RECOVERY = "{not json";
const rec = await call("/api/auth/login", { method: "POST", headers: { "cf-connecting-ip": "9.9.9.9" }, body: { login: "leader01", password: "wrong-pass-1234" } });
ok("malformed LEADER_RECOVERY -> 401, not 500", rec.res.status === 401, rec.res.status);
delete env.LEADER_RECOVERY;

// password change throttle
const li = await call("/api/auth/login", { method: "POST", headers: { "cf-connecting-ip": "5.5.5.5" }, body: { login: "leader01", password: "Correct-Horse-99" } });
const ck = li.cookie; const pc = [];
for (let i = 0; i < 11; i++) pc.push((await call("/api/auth/password", { method: "POST", cookie: ck, body: { currentPassword: "bad-bad-bad-" + i, newPassword: "New-Password-12345" } })).res.status);
ok("password change: 10x401 then 429", pc.join() === "401,".repeat(10)+"429", pc.join());

// ---- video upload concurrency ----
const li2 = await call("/api/auth/login", { method: "POST", headers: { "cf-connecting-ip": "6.6.6.6" }, body: { login: "leader01", password: "Correct-Horse-99" } });
db.exec("UPDATE users SET must_change_password=0");
const ck2 = li2.cookie;
db.exec("INSERT INTO learning_plans(id,course_id,title,status) VALUES('p1','c1','Plan','active')");
db.exec("INSERT INTO plan_sections(id,plan_id,title,position) VALUES('s1','p1','Bo''lim',1)");
db.exec("INSERT INTO lessons(id,section_id,title,position,status) VALUES('l1','s1','Dars',1,'published')");
const vA = "11111111-1111-1111-1111-111111111111", vB = "22222222-2222-2222-2222-222222222222";
const up = (v, action, extra = "") => call(`/api/admin/lessons/l1/video?action=${action}&version=${v}&size=1000${extra}`, { method: "POST", cookie: ck2, raw: true, headers: { "content-type": "video/mp4" }, body: new Uint8Array(1000) });
const a0 = await up(vA, "part", "&index=0");
ok("upload A part ok", a0.res.status === 200, JSON.stringify(a0.data));
const b0 = await up(vB, "part", "&index=0");
ok("upload B part ok", b0.res.status === 200, JSON.stringify(b0.data));
const cnt = v => db.prepare("SELECT COUNT(*) n FROM video_chunks WHERE version=?").get(v).n;
ok("B start did NOT delete A's in-progress chunks", cnt(vA) === 1 && cnt(vB) === 1, cnt(vA) + "/" + cnt(vB));
const fa = await up(vA, "finish");
ok("A finish ok", fa.res.status === 200, JSON.stringify(fa.data));
ok("lesson now points to A", db.prepare("SELECT video_key k FROM lessons WHERE id='l1'").get().k === vA);
// stale abandoned upload (2h old) is cleaned on the next upload start
db.exec("UPDATE video_chunks SET created_at=datetime('now','-2 hours') WHERE version<>'" + vA + "'");
db.prepare("INSERT INTO video_chunks(lesson_id,version,seq,mime,bytes,created_at) VALUES('l1','33333333-3333-3333-3333-333333333333',0,'video/mp4',?,datetime('now','-3 hours'))").run(new Uint8Array(10));
const vC = "44444444-4444-4444-4444-444444444444";
await up(vC, "part", "&index=0");
ok("stale chunks cleaned, current video kept", cnt("33333333-3333-3333-3333-333333333333") === 0 && cnt(vA) === 1);
// storage cap counts pending uploads
db.exec("UPDATE video_chunks SET created_at=datetime('now') WHERE version='" + vC + "'");
const big = await call(`/api/admin/lessons/l1/video?action=part&version=55555555-5555-5555-5555-555555555555&size=${150*1024*1024}&index=0`, { method: "POST", cookie: ck2, raw: true, headers: { "content-type": "video/mp4" }, body: new Uint8Array(4 * 1024 * 1024) });
ok("small uploads still accepted under cap", big.res.status === 200, big.res.status + JSON.stringify(big.data));

// range download of A
const m = await call("/api/student/media/l1", { cookie: ck2 });
ok("leader can stream current video (200/206)", [200, 206].includes(m.res.status), m.res.status);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
