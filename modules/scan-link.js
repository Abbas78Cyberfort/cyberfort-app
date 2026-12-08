import { fnUrl } from "./env.js";
import { esc, findingsHtml, errorMessage } from "./findings-ui.js";
import { saveResult } from "./state.js";

const copy = {
  sv: {
    desc: "Klistra in en misstänkt länk (från mejl eller sms). Vi följer omdirigeringar och letar efter varningssignaler – utan att du öppnar sidan.",
    placeholder: "https://…", run: "Kontrollera länk", running: "Kontrollerar…",
    verdict: { none: "Inga varningssignaler hittades", low: "Låg risk – några anmärkningar", medium: "Medelhög risk – var försiktig", high: "Hög risk – klicka inte och ange inga uppgifter" },
    caveat: "Att inga varningssignaler hittas betyder inte att länken är säker. Vid minsta tvekan: gå direkt till webbplatsen själv.",
    chain: "Omdirigeringskedja", issues: "Varningssignaler", noIssues: "Inga varningssignaler.", tips: "Info", passed: "OK",
    tooMany: "För många förfrågningar. Vänta en minut.", badTarget: "Länken kan inte kontrolleras.", failed: "Kunde inte slutföra kontrollen. Försök igen.",
    unreachable: "Målet kunde inte nås (analys gjord på själva länken).",
  },
  en: {
    desc: "Paste a suspicious link (from e-mail or SMS). We follow redirects and look for warning signs – without you opening the page.",
    placeholder: "https://…", run: "Check link", running: "Checking…",
    verdict: { none: "No warning signs found", low: "Low risk – some remarks", medium: "Medium risk – be careful", high: "High risk – do not click or enter any details" },
    caveat: "No warning signs does not mean the link is safe. If in doubt: go to the website yourself.",
    chain: "Redirect chain", issues: "Warning signs", noIssues: "No warning signs.", tips: "Info", passed: "OK",
    tooMany: "Too many requests. Please wait a minute.", badTarget: "This link cannot be checked.", failed: "Could not complete the check. Try again.",
    unreachable: "The destination could not be reached (analysis of the link itself).",
  },
};

export function mountLink(el, lang) {
  const t = copy[lang] || copy.sv;
  el.innerHTML = `
    <p class="muted">${t.desc}</p>
    <form class="scanner-form" id="link-form">
      <input id="link-input" class="text-input" type="text" inputmode="url" autocapitalize="off" autocomplete="off" maxlength="600" placeholder="${t.placeholder}" aria-label="${t.placeholder}" required />
      <button type="submit" class="btn-primary" id="link-run">${t.run}</button>
    </form>
    <div id="link-out" aria-live="polite"></div>`;
  const input = el.querySelector("#link-input");
  const btn = el.querySelector("#link-run");
  const out = el.querySelector("#link-out");

  el.querySelector("#link-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = input.value.trim();
    if (!url) return;
    btn.disabled = true;
    btn.textContent = t.running;
    out.innerHTML = "";
    try {
      const res = await fetch(`${fnUrl("link-check")}?url=${encodeURIComponent(url)}`);
      if (!res.ok) throw Object.assign(new Error("http"), { status: res.status });
      const d = await res.json();
      saveResult("link", { risk: d.risk });
      const chain = d.hops.length
        ? `<div class="card-box"><h3 class="section-heading">${t.chain}</h3><ol class="hops">${d.hops.map((h) => `<li><code>${esc(h.url)}</code> <span class="muted">${esc(h.status)}</span></li>`).join("")}</ol></div>`
        : "";
      out.innerHTML = `
        <div class="verdict card-box risk-${esc(d.risk)}"><strong>${esc(t.verdict[d.risk] || "")}</strong></div>
        ${d.reachable ? "" : `<p class="muted small">${t.unreachable}</p>`}
        ${chain}
        ${findingsHtml(d.findings, lang, t)}
        <p class="muted small">${t.caveat}</p>`;
    } catch (err) {
      out.innerHTML = `<div class="alert-box error" role="alert">${esc(errorMessage(err.status, t))}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = t.run;
    }
  });
}
