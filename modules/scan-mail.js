import { fnUrl } from "./env.js";
import { esc, ring, findingsHtml, errorMessage, normalizeDomainInput } from "./findings-ui.js";
import { afterScan } from "./scan-account.js";
import { saveResult, topIssues, setClientPrefill, setScanRequest, openModule } from "./state.js";

const copy = {
  sv: {
    desc: "Kontrollerar SPF, DKIM, DMARC, MTA-STS, CAA och DNSSEC – skydd mot att andra utger sig för att vara din domän.",
    placeholder: "t.ex. cyberfortit.se", run: "Kontrollera e-post", running: "Kontrollerar…",
    score: "E-post & DNS", issues: "Problem att åtgärda", noIssues: "Inga problem hittades.", tips: "Tips", passed: "Godkända kontroller",
    help: "Få hjälp att åtgärda detta", webNext: "Kontrollera även webbplatsen",
    disclaimer: "DKIM kan bara bekräftas för vanliga selektornamn. Kontrollen är passiv och läser endast publika DNS-poster.",
    tooMany: "För många förfrågningar. Vänta en minut.", badTarget: "Domänen hittades inte. Kontrollera stavningen.", failed: "DNS-uppslaget misslyckades. Försök igen.",
  },
  en: {
    desc: "Checks SPF, DKIM, DMARC, MTA-STS, CAA and DNSSEC – protection against others impersonating your domain.",
    placeholder: "e.g. cyberfortit.se", run: "Check e-mail", running: "Checking…",
    score: "E-mail & DNS", issues: "Issues to fix", noIssues: "No issues found.", tips: "Tips", passed: "Passed checks",
    help: "Get help fixing this", webNext: "Also check the website",
    disclaimer: "DKIM can only be confirmed for common selector names. The check is passive and only reads public DNS records.",
    tooMany: "Too many requests. Please wait a minute.", badTarget: "Domain not found. Check the spelling.", failed: "DNS lookup failed. Try again.",
  },
};

export function mountMail(el, lang, req) {
  const t = copy[lang] || copy.sv;
  el.innerHTML = `
    <p class="muted">${t.desc}</p>
    <form class="scanner-form" id="mail-form">
      <input id="mail-input" class="text-input" type="text" inputmode="url" autocapitalize="off" autocomplete="off" maxlength="253" placeholder="${t.placeholder}" aria-label="${t.placeholder}" required />
      <button type="submit" class="btn-primary" id="mail-run">${t.run}</button>
    </form>
    <div id="mail-out" aria-live="polite"></div>`;
  const input = el.querySelector("#mail-input");
  const btn = el.querySelector("#mail-run");
  const out = el.querySelector("#mail-out");
  if (req && req.domain) input.value = req.domain;

  async function run() {
    const domain = normalizeDomainInput(input.value);
    if (!domain) return;
    btn.disabled = true;
    btn.textContent = t.running;
    out.innerHTML = "";
    try {
      const res = await fetch(`${fnUrl("mail-check")}?domain=${encodeURIComponent(domain)}`);
      if (!res.ok) throw Object.assign(new Error("http"), { status: res.status });
      const d = await res.json();
      saveResult("mail", { target: d.target, score: d.score, top: topIssues(d.findings) });
      out.innerHTML = `
        ${ring(d.score, t.score)}
        ${findingsHtml(d.findings, lang, t)}
        <div class="form-actions">
          <button type="button" class="btn-primary" id="mail-help">${t.help}</button>
          <button type="button" class="btn-secondary" id="mail-web">${t.webNext}</button>
        </div>
        <p class="muted small">${t.disclaimer}</p>`;
      out.querySelector("#mail-help").addEventListener("click", () => {
        const lines = topIssues(d.findings, 8).map((i) => `- [${i.severity}] ${i.title[lang] || i.title.sv}`);
        setClientPrefill({
          topic: `${lang === "en" ? "E-mail security for" : "E-postsäkerhet för"} ${d.target}`,
          message: `${lang === "en" ? "E-mail/DNS check" : "E-post/DNS-kontroll"} ${d.target}: ${d.score}/100\n${lines.join("\n")}`.slice(0, 3900),
          priority: d.score < 45 ? "high" : "medium",
        });
        openModule("client");
      });
      out.querySelector("#mail-web").addEventListener("click", () => {
        setScanRequest({ tab: "web", domain: d.target, auto: true });
        openModule("scan");
      });
      afterScan(out, "mail", d, lang);
    } catch (err) {
      out.innerHTML = `<div class="alert-box error" role="alert">${esc(errorMessage(err.status, t))}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = t.run;
    }
  }
  el.querySelector("#mail-form").addEventListener("submit", (e) => { e.preventDefault(); run(); });
  if (req && req.auto && req.domain) run();
}
