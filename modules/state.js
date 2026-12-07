// Small shared state: last scan results (kept only on this device) and hand-offs between modules.
const KEY = "cf_results_v1";

export function getResults() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

/** kind: "web" | "mail" | "password" | "link". Only scores and short titles are stored – no personal data. */
export function saveResult(kind, data) {
  const all = getResults();
  all[kind] = { ...data, at: new Date().toISOString() };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
}

export function topIssues(findings, n = 5) {
  const rank = { high: 0, medium: 1, low: 2 };
  return findings
    .filter((f) => rank[f.severity] !== undefined)
    .sort((a, b) => rank[a.severity] - rank[b.severity])
    .slice(0, n)
    .map((f) => ({ severity: f.severity, title: f.title, fix: f.fix }));
}

let clientPrefill = null;
export function setClientPrefill(p) { clientPrefill = p; }
export function takeClientPrefill() { const p = clientPrefill; clientPrefill = null; return p; }

let scanRequest = null;
export function setScanRequest(r) { scanRequest = r; }
export function takeScanRequest() { const r = scanRequest; scanRequest = null; return r; }

export function checklistDone() {
  try {
    const ids = JSON.parse(localStorage.getItem("cyberfort_security_checklist_v1")) || [];
    return Array.isArray(ids) ? ids.length : 0;
  } catch {
    return 0;
  }
}
export const CHECKLIST_TOTAL = 5;

export function openModule(module) {
  window.dispatchEvent(new CustomEvent("cf-open-module", { detail: module }));
}
