import { json } from "../../_lib/auth.js";

export async function onRequestGet({ data }) {
  const user = data.user;
  if (!user) return json({ user: null });
  return json({
    user: {
      id: user.id,
      login: user.login,
      fullName: user.full_name,
      role: user.role,
      mustChangePassword: Boolean(user.must_change_password),
      impersonating: user.impersonator_id ? { by: user.impersonator_name } : null,
    },
  });
}

