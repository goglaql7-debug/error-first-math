const encoder = new TextEncoder();

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function validLogin(value) {
  return typeof value === "string" && /^[a-zA-Z0-9._-]{4,40}$/.test(value);
}

export function validName(value) {
  return typeof value === "string" && value.trim().length >= 2 && value.trim().length <= 100;
}

export function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 },
    key,
    256
  );
  return "pbkdf2$100000$" + toBase64Url(salt) + "$" + toBase64Url(new Uint8Array(bits));
}

export async function verifyPassword(password, stored) {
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

export function createTemporaryPassword() {
  // Telefonda oson terish uchun: faqat kichik harf va raqam, o'xshash belgilarsiz (i, l, o, 0, 1 yo'q).
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const values = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(values, n => alphabet[n % alphabet.length]).join("");
}

// Nusxalashda qo'shilib qolgan bo'sh joylarni kechiradi: avval aniq parol, bo'lmasa chetlari tozalangan parol.
export async function verifyPasswordLenient(password, stored) {
  if (await verifyPassword(password, stored)) return true;
  const trimmed = password.trim();
  return trimmed !== password && trimmed.length > 0 && await verifyPassword(trimmed, stored);
}

export function createSessionToken() {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function sha256(value) {
  const bytes = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return toBase64Url(new Uint8Array(bytes));
}

export function cookieValue(request, name) {
  const header = request.headers.get("cookie") || "";
  const part = header.split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
}

function cookieFlags(request) {
  // Lokal sinov (http://localhost) da Secure belgisi cookie'ni to'sib qo'yadi; haqiqiy saytda doim Secure.
  let local = false;
  try {
    const u = new URL(request.url);
    local = u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1");
  } catch {}
  return "Path=/; HttpOnly; " + (local ? "" : "Secure; ") + "SameSite=Lax";
}

export function sessionCookie(token, request, maxAge = 60 * 60 * 24 * 14) {
  return "efm_session=" + encodeURIComponent(token) + "; " + cookieFlags(request) + "; Max-Age=" + maxAge;
}

export function clearSessionCookie(request) {
  return "efm_session=; " + cookieFlags(request) + "; Max-Age=0";
}

export function requireSameOrigin(request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

export function newId() {
  return crypto.randomUUID();
}


// ---- Parol taxmin qilishdan himoya: muvaffaqiyatsiz urinishlar bazada sanaladi ----
const THROTTLE_WINDOW = "-15 minutes";

export function clientIp(request) {
  return request.headers.get("cf-connecting-ip") || "unknown";
}

export function loginKeys(request, login) {
  return [
    { key: "login:" + String(login).toLowerCase(), limit: 10 },
    // Bir IP ni ko'p odam ishlatishi mumkin (mobil tarmoq, maktab/markaz Wi-Fi): chegara baland.
    { key: "ip:" + clientIp(request), limit: 300 },
  ];
}

export async function isThrottled(env, keys) {
  for (const { key, limit } of keys) {
    const n = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM login_attempts WHERE key = ? AND created_at > datetime('now', ?)"
    ).bind(key, THROTTLE_WINDOW).first("n");
    if (n >= limit) return true;
  }
  return false;
}

export async function recordFailure(env, keys) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM login_attempts WHERE created_at < datetime('now', '-1 day')"),
    ...keys.map(({ key }) => env.DB.prepare("INSERT INTO login_attempts (key) VALUES (?)").bind(key)),
  ]);
}

export async function clearFailures(env, key) {
  await env.DB.prepare("DELETE FROM login_attempts WHERE key = ?").bind(key).run();
}

export function throttledResponse() {
  return json({ error: "Urinishlar juda ko‘p. 15 daqiqadan keyin qayta urinib ko‘ring." }, 429, { "retry-after": "900" });
}
