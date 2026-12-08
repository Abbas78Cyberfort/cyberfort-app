import { sb, callFunction } from "./api.js";
import { isLoggedIn } from "./auth.js";

const DOMAIN_RE = /^([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/;
export const isValidDomain = (d) => d.length <= 253 && DOMAIN_RE.test(d);

export const listDomains = () => sb("domains?select=id,domain,verify_token,verified_at,created_at,monitor,alert_lang,last_checked_at,monitor_state&order=created_at.desc");
export const addDomain = (domain) => sb("domains", { method: "POST", body: { domain } });
export const setMonitor = (id, on, lang) => sb(`domains?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: { monitor: on, alert_lang: lang === "en" ? "en" : "sv" } });
export const removeDomain = (id) => sb(`domains?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
export const verifyDomain = (id) => callFunction("verify-domain", { id });

export const listScans = (domain) =>
  sb(`scans?select=id,kind,score,created_at&domain=eq.${encodeURIComponent(domain)}&order=created_at.desc&limit=30`);

export async function latestScan(domain, kind) {
  const rows = await sb(`scans?select=score,findings,created_at&domain=eq.${encodeURIComponent(domain)}&kind=eq.${kind}&order=created_at.desc&limit=1`);
  return rows && rows[0] ? rows[0] : null;
}

/** Store a finished scan in the signed-in customer's history (silently ignored when signed out). */
export async function saveScan(kind, d) {
  if (!isLoggedIn() || !isValidDomain(d.target)) return false;
  const findings = d.findings.filter((f) => f.severity !== "ok").slice(0, 30);
  try {
    await sb("scans", { method: "POST", body: { domain: d.target, kind, score: d.score, findings } });
    return true;
  } catch {
    return false;
  }
}

export async function exportAll() {
  const [domains, scans] = await Promise.all([
    sb("domains?select=domain,verified_at,created_at&order=created_at.desc"),
    sb("scans?select=domain,kind,score,findings,created_at&order=created_at.desc&limit=200"),
  ]);
  return { exportedAt: new Date().toISOString(), domains, scans };
}
