import { json } from "../../_lib/auth.js";

export async function onRequestGet({ env }) {
  const leader = await env.DB.prepare("SELECT id FROM users WHERE role = 'leader' LIMIT 1").first();
  return json({ available: !leader });
}

