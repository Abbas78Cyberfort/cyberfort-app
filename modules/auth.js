// Admin authentication against Supabase Auth (REST, no extra libraries).
// - Customers never log in: they can only submit a ticket (anon INSERT, see supabase-security.sql).
// - The session lives in sessionStorage (cleared when the tab/app is closed).
// - "Admin" is decided on the server: public.is_admin() + RLS. The UI only mirrors it.
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from "../supabase-config.js";

const KEY = "cf_admin_session";
let session = load();

function nowSec() {
  return Math.floor(Date.now() / 1000);
}

function load() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || "null");
    return s && s.refresh_token && s.isAdmin ? s : null;
  } catch {
    return null;
  }
}

function persist() {
  try {
    if (session) sessionStorage.setItem(KEY, JSON.stringify(session));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}

function emit() {
  window.dispatchEvent(new CustomEvent("cf-auth", { detail: { admin: isAdminSession() } }));
}

async function authPost(path, body, token) {
  const headers = { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error_description || data.msg || data.message || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function serverSaysAdmin(token) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_admin`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  if (!res.ok) return false;
  return (await res.json()) === true;
}

/** True when an admin session exists (without any server call). */
export function isAdminSession() {
  return Boolean(session && session.isAdmin);
}

export function adminEmail() {
  return session ? session.email || "" : "";
}

export async function signIn(email, password) {
  if (!isSupabaseConfigured()) throw new Error("NOT_CONFIGURED");
  const data = await authPost("token?grant_type=password", { email, password });
  const ok = await serverSaysAdmin(data.access_token);
  if (!ok) {
    // A valid account that is not in public.admins gets no session at all.
    try {
      await authPost("logout", {}, data.access_token);
    } catch {
      /* ignore */
    }
    throw new Error("NOT_ADMIN");
  }
  session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: nowSec() + Number(data.expires_in || 3600),
    email: (data.user && data.user.email) || email,
    isAdmin: true,
  };
  persist();
  emit();
}

export async function signOut() {
  const token = session && session.access_token;
  session = null;
  persist();
  emit();
  if (token) {
    try {
      await authPost("logout", {}, token);
    } catch {
      /* ignore */
    }
  }
}

async function refresh() {
  const data = await authPost("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
  session = {
    ...session,
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: nowSec() + Number(data.expires_in || 3600),
  };
  persist();
}

/**
 * Headers for Supabase REST calls.
 * Admin session → user JWT. Customer → only the public key (can only INSERT a ticket).
 */
export async function authHeaders(prefer = "return=representation") {
  if (session && session.expires_at - 60 < nowSec()) {
    try {
      await refresh();
    } catch {
      session = null;
      persist();
      emit();
    }
  }
  const headers = { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json", Prefer: prefer };
  if (session) headers.Authorization = `Bearer ${session.access_token}`;
  return headers;
}

/** Cryptographically random short id, e.g. TCK-9F3A1C7B (replaces the guessable 3-digit ids). */
export function randomId(prefix) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}
