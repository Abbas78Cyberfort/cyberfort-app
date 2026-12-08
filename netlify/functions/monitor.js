// Scheduled monitor (runs hourly). Checks verified domains that have monitoring switched on,
// stores the result in the owner's history and e-mails alerts. Uses the internal secret (VERIFY_SECRET)
// with two secret-protected DB functions – no service_role key is needed anywhere.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../../supabase-config.js";
import { scanWeb } from "../lib/web-scan.js";
import { scanMail } from "../lib/mail-scan.js";
import { decideAlerts, compactState, applySent, buildEmail } from "../lib/monitor-logic.js";
import { sendEmail } from "../lib/email.js";

export const config = { schedule: "0 * * * *" };

const BATCH = 12;          // domains per run (drains hourly)
const CONCURRENCY = 3;
const BUDGET_MS = 22_000;  // scheduled functions have a short time limit

async function rpc(name, args) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`rpc ${name} failed (${res.status})`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const trim = (s) => (s ? { score: s.score, findings: s.findings.filter((f) => f.severity !== "ok").slice(0, 30) } : null);

export async function runMonitor({ call = rpc, web = scanWeb, mail = scanMail, send = sendEmail, secret = process.env.VERIFY_SECRET, siteUrl = process.env.SITE_URL || process.env.URL || "", now = () => Date.now() } = {}) {
  if (!secret) return { ok: false, reason: "VERIFY_SECRET missing" };
  const started = now();
  const due = (await call("monitor_due", { p_secret: secret, p_limit: BATCH })) || [];
  const summary = { checked: 0, alerts: 0, emailed: 0, failedEmails: 0 };

  async function one(d) {
    let w = null, m = null;
    try { w = await web(new URL(`https://${d.domain}`)); } catch { /* unreachable => null */ }
    try { m = await mail(d.domain); } catch { /* dns failure => null */ }
    const prev = d.state || {};
    let state = compactState(prev, w, m, now());
    let sent = [];
    const alerts = decideAlerts(prev, w, m, now());
    if (alerts.length && d.email) {
      const r = await send({ to: d.email, ...buildEmail({ domain: d.domain, alerts, lang: d.alert_lang, siteUrl }) });
      if (r.ok) { sent = alerts; summary.emailed++; } else summary.failedEmails++;
    }
    summary.alerts += alerts.length;
    state = applySent(state, sent, now());
    await call("monitor_save", { p_secret: secret, p_id: d.id, p_state: state, p_web: trim(w), p_mail: trim(m) });
    summary.checked++;
  }

  const queue = [...due];
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length && now() - started < BUDGET_MS) {
      const d = queue.shift();
      try { await one(d); } catch { /* one failing domain must not stop the run */ }
    }
  });
  await Promise.all(workers);
  return { ok: true, due: due.length, ...summary };
}

export default async () => {
  const r = await runMonitor();
  return new Response(JSON.stringify(r), { status: 200, headers: { "Content-Type": "application/json" } });
};
