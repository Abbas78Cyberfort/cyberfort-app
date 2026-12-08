// Decides which alerts to send after a monitoring run (pure, unit-testable) and builds the e-mail.
const DAY = 86400000;
const DEDUPE_MS = { cert: 3 * DAY, down: 1 * DAY, drop: 7 * DAY, high: 7 * DAY };
const DROP_POINTS = 10;

export function compactState(prev, web, mail, now = Date.now()) {
  const high = [];
  for (const s of [web, mail]) if (s) for (const f of s.findings) if (f.severity === "high") high.push(f.id);
  return {
    web: web ? web.score : prev.web ?? null,
    mail: mail ? mail.score : prev.mail ?? null,
    highIds: web || mail ? [...new Set(high)] : prev.highIds ?? null,
    fails: web ? 0 : (prev.fails || 0) + 1,
    alerts: prev.alerts || {},
    checkedAt: new Date(now).toISOString(),
  };
}

const fresh = (alerts, key, kind, now) => !alerts[key] || now - Date.parse(alerts[key]) >= DEDUPE_MS[kind];

/** prev = stored state ({} on first run). web/mail = scan results or null when the check failed. */
export function decideAlerts(prev, web, mail, now = Date.now()) {
  const alerts = prev.alerts || {};
  const out = [];
  const firstRun = prev.highIds === undefined || prev.highIds === null;

  if (!web && (prev.fails || 0) + 1 >= 2 && fresh(alerts, "down", "down", now))
    out.push({ key: "down", kind: "down", sv: "Webbplatsen kunde inte nås vid två kontroller i rad", en: "The website could not be reached on two consecutive checks" });

  if (web) {
    const cert = web.findings.find((f) => ["tls-expired", "tls-expiring", "tls-invalid"].includes(f.id) && ["high", "medium"].includes(f.severity));
    if (cert && fresh(alerts, "cert", "cert", now)) out.push({ key: "cert", kind: "cert", sv: cert.title.sv, en: cert.title.en });
    if (typeof prev.web === "number" && web.score <= prev.web - DROP_POINTS && fresh(alerts, "drop:web", "drop", now))
      out.push({ key: "drop:web", kind: "drop", sv: `Webbsäkerheten sjönk från ${prev.web} till ${web.score}`, en: `Website security dropped from ${prev.web} to ${web.score}` });
  }
  if (mail && typeof prev.mail === "number" && mail.score <= prev.mail - DROP_POINTS && fresh(alerts, "drop:mail", "drop", now))
    out.push({ key: "drop:mail", kind: "drop", sv: `E-postsäkerheten sjönk från ${prev.mail} till ${mail.score}`, en: `E-mail security dropped from ${prev.mail} to ${mail.score}` });

  if (!firstRun) {
    const known = new Set(prev.highIds);
    for (const s of [web, mail]) {
      if (!s) continue;
      for (const f of s.findings) {
        if (f.severity === "high" && !known.has(f.id) && !["tls-expired", "tls-expiring", "tls-invalid"].includes(f.id) && fresh(alerts, `high:${f.id}`, "high", now))
          out.push({ key: `high:${f.id}`, kind: "high", sv: `Nytt allvarligt problem: ${f.title.sv}`, en: `New serious issue: ${f.title.en}` });
      }
    }
  }
  return out;
}

export function applySent(state, sent, now = Date.now()) {
  const alerts = { ...state.alerts };
  for (const a of sent) alerts[a.key] = new Date(now).toISOString();
  for (const k of Object.keys(alerts)) if (now - Date.parse(alerts[k]) > 30 * DAY) delete alerts[k]; // prune
  return { ...state, alerts };
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildEmail({ domain, alerts, lang, siteUrl }) {
  const sv = lang !== "en";
  const L = (a) => (sv ? a.sv : a.en);
  const subject = sv ? `Cyberfort: säkerhetsvarning för ${domain}` : `Cyberfort: security alert for ${domain}`;
  const intro = sv ? `Vi har upptäckt följande för ${domain}:` : `We detected the following for ${domain}:`;
  const open = sv ? "Öppna appen för detaljer och hjälp" : "Open the app for details and help";
  const stop = sv ? "Du får detta för att övervakning är påslagen. Stäng av den under Mitt konto i appen." : "You get this because monitoring is on. Turn it off under My account in the app.";
  const text = `${intro}\n\n${alerts.map((a) => `- ${L(a)}`).join("\n")}\n\n${open}: ${siteUrl}\n\n${stop}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px"><h2 style="color:#0b3a5c">Cyberfort IT</h2><p>${esc(intro)}</p><ul>${alerts.map((a) => `<li>${esc(L(a))}</li>`).join("")}</ul><p><a href="${esc(siteUrl)}">${esc(open)}</a></p><p style="color:#667;font-size:12px">${esc(stop)}</p></div>`;
  return { subject, text, html };
}
