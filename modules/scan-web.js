import { fnUrl } from "./env.js";
import { esc, ring, findingsHtml, errorMessage } from "./findings-ui.js";
import { afterScan } from "./scan-account.js";
import { saveResult, topIssues, setClientPrefill, setScanRequest, openModule } from "./state.js";

const copy = {
  sv: {
    desc: "Passiv kontroll av HTTPS, certifikat, omdirigering, säkerhetshuvuden, cookies och security.txt.",
    placeholder: "t.ex. cyberfortit.se", run: "Starta skanning", running: "Skannar…",
    score: "Webbsäkerhet", issues: "Problem att åtgärda", noIssues: "Inga problem hittades i de kontroller vi gör.",
    tips: "Tips", passed: "Godkända kontroller", httpsLabel: "HTTPS", cert: "Certifikat", tls: "TLS-version", days: "dagar kvar",
    help: "Få hjälp att åtgärda detta", mailNext: "Kontrollera även e-postsäkerhet",
    disclaimer: "Detta är en passiv kontroll av publika inställningar. Den ersätter inte ett penetrationstest.",
    tooMany: "För många förfrågningar. Vänta en minut.", badTarget: "Adressen kan inte skannas. Kontrollera stavningen.", failed: "Kunde inte nå webbplatsen. Försök igen.",
    yes: "Aktivt", no: "Saknas",
  },
  en: {
    desc: "Passive check of HTTPS, certificate, redirects, security headers, cookies and security.txt.",
    placeholder: "e.g. cyberfortit.se", run: "Start scan", running: "Scanning…",
    score: "Website security", issues: "Issues to fix", noIssues: "No issues found in the checks we run.",
    tips: "Tips", passed: "Passed checks", httpsLabel: "HTTPS", cert: "Certificate", tls: "TLS version", days: "days left",
    help: "Get help fixing this", mailNext: "Also check e-mail security",
    disclaimer: "This is a passive check of public settings. It does not replace a penetration test.",
    tooMany: "Too many requests. Please wait a minute.", badTarget: "This address cannot be scanned. Check the spelling.", failed: "Could not reach the website. Try again.",
    yes: "Active", no: "Missing",
  },
};

export function mountWeb(el, lang, req) {
  const t = copy[lang] || copy.sv;
  el.innerHTML = `
    <p class="muted">${t.desc}</p>
    <form class="scanner-form" id="web-form">
      <input id="web-input" class="text-input" type="text" inputmode="url" autocapitalize="off" autocomplete="off" maxlength="253" placeholder="${t.placeholder}" aria-label="${t.placeholder}" required />
      <button type="submit" class="btn-primary" id="web-run">${t.run}</button>
    </form>
    <div id="web-out" aria-live="polite"></div>`;
  const input = el.querySelector("#web-input");
  const btn = el.querySelector("#web-run");
  const out = el.querySelector("#web-out");
  if (req && req.domain) input.value = req.domain;

  async function run() {
    const target = input.value.trim();
    if (!target) return;
    btn.disabled = true;
    btn.textContent = t.running;
    out.innerHTML = "";
    try {
      const res = await fetch(`${fnUrl("scan")}?url=${encodeURIComponent(target)}`);
      if (!res.ok) throw Object.assign(new Error("http"), { status: res.status });
      const d = await res.json();
      saveResult("web", { target: d.target, score: d.score, top: topIssues(d.findings) });
      const days = d.tls && d.tls.validTo ? Math.floor((d.tls.validTo - Date.now()) / 86400000) : null;
      out.innerHTML = `
        ${ring(d.score, t.score)}
        <div class="scan-summary">
          <div class="stat-card"><span class="stat-label">${t.httpsLabel}</span><strong class="stat-value ${d.isHttps ? "good" : "bad"}">${d.isHttps ? t.yes : t.no}</strong></div>
          <div class="stat-card"><span class="stat-label">${t.cert}</span><strong class="stat-value">${days === null ? "–" : `${days} ${t.days}`}</strong></div>
          <div class="stat-card"><span class="stat-label">${t.tls}</span><strong class="stat-value">${esc((d.tls && d.tls.protocol) || "–")}</strong></div>
        </div>
        ${findingsHtml(d.findings, lang, t)}
        <div class="form-actions">
          <button type="button" class="btn-primary" id="web-help">${t.help}</button>
          <button type="button" class="btn-secondary" id="web-mail">${t.mailNext}</button>
        </div>
        <p class="muted small">${t.disclaimer}</p>`;
      out.querySelector("#web-help").addEventListener("click", () => {
        const lines = topIssues(d.findings, 8).map((i) => `- [${i.severity}] ${i.title[lang] || i.title.sv}`);
        setClientPrefill({
          topic: `${lang === "en" ? "Security fixes for" : "Säkerhetsåtgärder för"} ${d.target}`,
          message: `${lang === "en" ? "Web scan result" : "Resultat från webbskanning"} ${d.target}: ${d.score}/100\n${lines.join("\n")}`.slice(0, 3900),
          priority: d.score < 45 ? "high" : "medium",
        });
        openModule("client");
      });
      out.querySelector("#web-mail").addEventListener("click", () => {
        setScanRequest({ tab: "mail", domain: d.target, auto: true });
        openModule("scan");
      });
      afterScan(out, "web", d, lang);
    } catch (err) {
      out.innerHTML = `<div class="alert-box error" role="alert">${esc(errorMessage(err.status, t))}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = t.run;
    }
  }
  el.querySelector("#web-form").addEventListener("submit", (e) => { e.preventDefault(); run(); });
  if (req && req.auto && req.domain) run();
}
