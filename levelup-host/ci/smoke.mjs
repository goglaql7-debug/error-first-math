import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { copyFileSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const migrationsDir = join(root, "migrations");
const bundle = join(root, "dist/server/index.js");
const workerFile = "/tmp/levelup-worker-smoke.mjs";

class Statement {
  constructor(db, sql) {
    this.db = db;
    this.sql = sql;
    this.params = [];
  }
  bind(...params) {
    const next = new Statement(this.db, this.sql);
    next.params = params;
    return next;
  }
  first() {
    return this.db.prepare(this.sql).get(...this.params) ?? null;
  }
  run() {
    const info = this.db.prepare(this.sql).run(...this.params);
    return { success: true, meta: { changes: info.changes ?? 0 } };
  }
  all() {
    return { results: this.db.prepare(this.sql).all(...this.params) };
  }
}

class D1 {
  constructor(db) {
    this.db = db;
  }
  prepare(sql) {
    return new Statement(this.db, sql);
  }
  batch(statements) {
    this.db.exec("BEGIN");
    try {
      const results = statements.map((statement) => statement.run());
      this.db.exec("COMMIT");
      return results;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}

function applyMigrations() {
  const db = new DatabaseSync(":memory:");
  const files = readdirSync(migrationsDir).filter((name) => name.endsWith(".sql")).sort();
  if (!files.length) throw new Error("migrations papkasi bo'sh");
  const prefixes = new Map();
  for (const name of files) {
    const prefix = name.slice(0, 4);
    prefixes.set(prefix, (prefixes.get(prefix) || []).concat(name));
    db.exec(readFileSync(join(migrationsDir, name), "utf8"));
  }
  const duplicates = [...prefixes.entries()].filter(([, names]) => names.length > 1);
  return { db, files, duplicates };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const { db, files, duplicates } = applyMigrations();
console.log(`migrations applied: ${files.length}`);
if (duplicates.length) {
  for (const [prefix, names] of duplicates) {
    console.log(`::warning::Migratsiya prefiksi ${prefix} takrorlangan: ${names.join(", ")}`);
  }
}

copyFileSync(bundle, workerFile);
const worker = (await import(pathToFileURL(workerFile).href)).default;
const env = { DB: new D1(db), BOOTSTRAP_SECRET: "ci-bootstrap-secret" };
const origin = "https://levelup.example";

async function call(path, { method = "GET", body, headers = {} } = {}) {
  const response = await worker.fetch(new Request(origin + path, {
    method,
    headers: { origin, ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  const text = await response.text();
  let json = null;
  if ((response.headers.get("content-type") || "").includes("json")) {
    json = text ? JSON.parse(text) : null;
  }
  return { status: response.status, text, json, headers: response.headers };
}

const home = await call("/");
assert(home.status === 200, `GET / -> ${home.status}`);
assert(home.headers.get("content-type").includes("text/html"), "home is not html");
assert(home.text.includes("<"), "home body is empty");

const missing = await call("/not-a-page");
assert(missing.status === 404, `GET /not-a-page -> ${missing.status}`);

const setup = await call("/api/auth/setup-status");
assert(setup.status === 200 && setup.json.available === true, `setup-status ${setup.status} ${setup.text}`);

const anon = await call("/api/auth/me");
assert(anon.status === 200 && anon.json.user === null, `me anon ${anon.status} ${anon.text}`);

const badLogin = await call("/api/auth/login", { method: "POST", body: {} });
assert(badLogin.status === 400, `empty login -> ${badLogin.status}`);

const unknownUser = await call("/api/auth/login", {
  method: "POST",
  body: { login: "nobody", password: "not-the-password" },
});
assert(unknownUser.status === 401, `unknown login -> ${unknownUser.status}`);

const closed = await worker.fetch(new Request(origin + "/api/bootstrap", {
  method: "POST",
  headers: { origin, "content-type": "application/json" },
  body: JSON.stringify({ login: "leader", fullName: "Rahbar Test", password: "correct-horse" }),
}), { DB: env.DB });
assert(closed.status === 404, `bootstrap disabled -> ${closed.status}`);

const denied = await call("/api/bootstrap", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: { login: "leader", fullName: "Rahbar Test", password: "correct-horse" },
});
assert(denied.status === 403, `bootstrap without secret -> ${denied.status}`);

const opened = await call("/api/bootstrap", {
  method: "POST",
  headers: { "x-bootstrap-secret": env.BOOTSTRAP_SECRET, "content-type": "application/json" },
  body: { login: "leader", fullName: "Rahbar Test", password: "correct-horse" },
});
assert(opened.status === 201, `bootstrap -> ${opened.status} ${opened.text}`);
assert((opened.headers.get("set-cookie") || "").includes("efm_session="), "bootstrap did not set session");

const after = await call("/api/auth/setup-status");
assert(after.json.available === false, "leader account was not created");

const wrong = await call("/api/auth/login", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: { login: "leader", password: "wrong-password-1" },
});
assert(wrong.status === 401, `wrong password -> ${wrong.status}`);

const session = await call("/api/auth/login", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: { login: "leader", password: "correct-horse" },
});
assert(session.status === 200, `login -> ${session.status} ${session.text}`);
assert(session.json.user.role === "leader", "logged-in role is not leader");
const cookie = (session.headers.get("set-cookie") || "").split(";")[0];
assert(cookie.startsWith("efm_session="), "login cookie missing");

const me = await call("/api/auth/me", { headers: { cookie } });
assert(me.status === 200 && me.json.user.login === "leader", `me -> ${me.status} ${me.text}`);

const method = await call("/api/bootstrap", { method: "GET" });
assert(method.status === 405, `GET bootstrap -> ${method.status}`);

console.log("smoke ok");
