import { fnUrl } from "./env.js";
import { SUPABASE_URL } from "../supabase-config.js";
import { authHeaders, accessToken } from "./auth.js";

/** Supabase REST helper. Throws {status} on failure. */
export async function sb(path, { method = "GET", body, prefer } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: await authHeaders(prefer || (method === "GET" ? "return=representation" : "return=minimal")),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export async function callFunction(name, body) {
  const token = await accessToken();
  const res = await fetch(fnUrl(name), {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status, data });
  return data;
}
