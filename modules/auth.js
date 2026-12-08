// Supabase Auth (REST, no libraries) for customers AND staff.
// - Anyone can register as a customer; admin rights come ONLY from public.admins (checked server-side via is_admin()).
// - Customers may stay signed in on their device (localStorage). Admin sessions are NEVER persisted (sessionStorage only).
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from "../supabase-config.js";

const KEY = "cf_session";
let session = load();

const nowSec = () => Math.floor(Date.now() / 1000);

function load() {
  for (const store of [safe(() => localStorage), safe(() => sessionStorage)]) {
    try {
      const s = JSON.parse(store.getItem(KEY) || "null");
      if (s && s.refresh_token) return s;
    } catch {
      /* ignore */
    }
  }
  return null;
}
function safe(fn) { try { return fn(); } catch { return { getItem: () => null, setItem() {}, removeItem() {} }; } }

function persist() {
  const local = safe(() => localStorage);
  const sess = safe(() => sessionStorage);
  try { local.removeItem(KEY); sess.removeItem(KEY); } catch { /* ignore */ }
  if (!session) return;
  // admin => never persisted beyond the tab; customer => only if "remember" was chosen
  const store = session.isAdmin || !session.remember ? sess : local;
  try { store.setItem(KEY, JSON.stringify(session)); } catch { /* ignore */ }
}

function emit() {
  window.dispatchEvent(new CustomEvent("cf-auth", { detail: { admin: isAdminSession(), loggedIn: isLoggedIn() } }));
}

async function authFetch(path, { method = "POST", body, token } = {}) {
  const headers = { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error_description || data.msg || data.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = data.error_code || data.code;
    throw err;
  }
  return data;
}

async function rpc(name, token, args = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export const authConfigured = isSupabaseConfigured;
export const isLoggedIn = () => Boolean(session && session.access_token);
export const isAdminSession = () => Boolean(session && session.isAdmin);
export const userEmail = () => (session ? session.email || "" : "");
export const adminEmail = userEmail;

async function startSession(data, email, remember) {
  let isAdmin = false;
  try { isAdmin = (await rpc("is_admin", data.access_token)) === true; } catch { /* treat as customer */ }
  session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: nowSec() + Number(data.expires_in || 3600),
    email: (data.user && data.user.email) || email,
    isAdmin,
    remember: Boolean(remember) && !isAdmin,
  };
  persist();
  emit();
}

export async function signIn(email, password, remember = true) {
  if (!isSupabaseConfigured()) throw new Error("NOT_CONFIGURED");
  const data = await authFetch("token?grant_type=password", { body: { email, password } });
  await startSession(data, email, remember);
  return { isAdmin: isAdminSession() };
}

/** Returns { confirmed: boolean } – false when the user must confirm via e-mail first. */
export async function signUp(email, password, remember = true) {
  if (!isSupabaseConfigured()) throw new Error("NOT_CONFIGURED");
  const data = await authFetch("signup", { body: { email, password } });
  if (data.access_token) {
    await startSession(data, email, remember);
    return { confirmed: true };
  }
  return { confirmed: false };
}

export async function requestPasswordReset(email) {
  await authFetch("recover", { body: { email } });
}

/** Called on app start: if the URL hash carries a recovery token, return it (and clean the URL). */
export function takeRecoveryToken() {
  const h = new URLSearchParams(location.hash.replace(/^#/, ""));
  if (h.get("type") === "recovery" && h.get("access_token")) {
    const token = h.get("access_token");
    history.replaceState(null, "", location.pathname + location.search);
    return token;
  }
  return null;
}

export async function setNewPassword(token, password) {
  await authFetch("user", { method: "PUT", token, body: { password } });
}

export async function signOut() {
  const token = session && session.access_token;
  session = null;
  persist();
  emit();
  if (token) { try { await authFetch("logout", { token }); } catch { /* ignore */ } }
}

export async function deleteAccount() {
  const token = await accessToken();
  if (!token) throw new Error("NOT_SIGNED_IN");
  await rpc("delete_my_account", token);
  session = null;
  persist();
  emit();
}

async function refresh() {
  const data = await authFetch("token?grant_type=refresh_token", { body: { refresh_token: session.refresh_token } });
  session = { ...session, access_token: data.access_token, refresh_token: data.refresh_token, expires_at: nowSec() + Number(data.expires_in || 3600) };
  persist();
}

export async function accessToken() {
  if (session && session.expires_at - 60 < nowSec()) {
    try { await refresh(); } catch { session = null; persist(); emit(); }
  }
  return session ? session.access_token : null;
}

/** Headers for Supabase REST. Signed in => user JWT, otherwise only the public key (anon can only INSERT a ticket). */
export async function authHeaders(prefer = "return=representation") {
  const token = await accessToken();
  const headers = { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json", Prefer: prefer };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/** Cryptographically random short id, e.g. TCK-9F3A1C7B */
export function randomId(prefix) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}
