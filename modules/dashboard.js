import { getResults, checklistDone, CHECKLIST_TOTAL, setScanRequest, setClientPrefill, openModule } from "./state.js";
import { esc, scoreClass } from "./findings-ui.js";
import { normalizeDomainInput } from "./findings-ui.js";

const copy = {
  sv: {
    title: "Översikt", tag: "Din säkerhetsstatus",
    intro: "Kontrollera din webbplats och e-postdomän, se vad som behöver åtgärdas och få hjälp av Cyberfort när du vill.",
    startTitle: "Starta en kontroll", placeholder: "Din domän, t.ex. cyberfortit.se", startWeb: "Skanna webbplats", startMail: "Skanna e-post",
    overall: "Samlat resultat", overallNone: "Ingen kontroll gjord ännu",
    web: "Webbsäkerhet", mail: "E-post & DNS", password: "Lösenordskontroll", link: "Länkkontroll", checklist: "Checklista",
    never: "Ej kontrollerad", leaked: "Läckt lösenord funnet", ok: "Inget läckt vid senaste test", pwNone: "Ej testad",
    risk: { none: "Inga varningar", low: "Låg risk", medium: "Medelhög risk", high: "Hög risk" },
    open: "Öppna", fixTitle: "Viktigast att åtgärda nu", noFix: "Inga allvarliga problem i dina senaste kontroller.",
    help: "Få hjälp från Cyberfort", helpText: "Vi åtgärdar problemen åt dig – skicka en förfrågan.",
    quick: "Snabbverktyg", qPw: "Kolla lösenord", qLink: "Kolla länk", qLearn: "Lär dig", last: "Senast",
  },
  en: {
    title: "Overview", tag: "Your security status",
    intro: "Check your website and e-mail domain, see what needs fixing and get help from Cyberfort whenever you want.",
    startTitle: "Start a check", placeholder: "Your domain, e.g. cyberfortit.se", startWeb: "Scan website", startMail: "Scan e-mail",
    overall: "Combined result", overallNone: "No check run yet",
    web: "Website security", mail: "E-mail & DNS", password: "Password check", link: "Link check", checklist: "Checklist",
    never: "Not checked", leaked: "Leaked password found", ok: "Nothing leaked in last test", pwNone: "Not tested",
    risk: { none: "No warnings", low: "Low risk", medium: "Medium risk", high: "High risk" },
    open: "Open", fixTitle: "Most important to fix now", noFix: "No serious issues in your latest checks.",
    help: "Get help from Cyberfort", helpText: "We fix the issues for you – send a request.",
    quick: "Quick tools", qPw: "Check password", qLink: "Check link", qLearn: "Learn", last: "Last",
  },
};

export function renderDashboard(container, lang = "sv") {
  const t = copy[lang] || copy.sv;
  const r = getResults();
  const scores = [r.web, r.mail].filter(Boolean).map((x) => x.score);
  const overall = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const done = checklistDone();
  const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString(lang === "en" ? "en-GB" : "sv-SE") : "");

  const tile = (key, label, valueHtml, sub, tab) => `
    <button type="button" class="tile" data-open="${tab}">
      <span class="stat-label">${label}</span>
      <strong class="stat-value">${valueHtml}</strong>
      <small class="muted">${sub}</small>
    </button>`;

  const scoreVal = (x) => (x ? `<span class="${scoreClass(x.score)}">${x.score}/100</span>` : `<span class="muted">–</span>`);
  const issues = [...(r.web ? r.web.top.map((i) => ({ ...i, src: r.web.target })) : []), ...(r.mail ? r.mail.top.map((i) => ({ ...i, src: r.mail.target })) : [])]
    .sort((a, b) => ({ high: 0, medium: 1, low: 2 }[a.severity] - { high: 0, medium: 1, low: 2 }[b.severity]))
    .slice(0, 5);

  container.innerHTML = `
    <div class="module-header-row"><h2>${t.title}</h2><span class="module-tag">${t.tag}</span></div>
    <p class="muted">${t.intro}</p>

    <div class="dash-top">
      <div class="score-ring-wrap card-box">
        ${overall === null
          ? `<div class="ring-empty">—</div><div class="ring-label">${t.overallNone}</div>`
          : `<svg class="score-ring ${scoreClass(overall)}" viewBox="0 0 120 120" role="img" aria-label="${t.overall} ${overall} / 100">
               <circle class="ring-bg" cx="60" cy="60" r="52" />
               <circle class="ring-fg" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${overall} 100" transform="rotate(-90 60 60)" />
               <text x="60" y="58" class="ring-num" text-anchor="middle">${overall}</text>
               <text x="60" y="76" class="ring-sub" text-anchor="middle">/ 100</text>
             </svg>
             <div class="ring-label">${t.overall}</div>`}
      </div>
      <div class="card-box start-box">
        <h3 class="section-heading">${t.startTitle}</h3>
        <form id="dash-form" class="scanner-form">
          <input id="dash-domain" class="text-input" type="text" inputmode="url" autocapitalize="off" autocomplete="off" maxlength="253" placeholder="${t.placeholder}" aria-label="${t.placeholder}" required />
        </form>
        <div class="form-actions">
          <button type="button" class="btn-primary" id="dash-web">${t.startWeb}</button>
          <button type="button" class="btn-secondary" id="dash-mail">${t.startMail}</button>
        </div>
      </div>
    </div>

    <div class="tiles">
      ${tile("web", t.web, scoreVal(r.web), r.web ? `${esc(r.web.target)} · ${fmt(r.web.at)}` : t.never, "web")}
      ${tile("mail", t.mail, scoreVal(r.mail), r.mail ? `${esc(r.mail.target)} · ${fmt(r.mail.at)}` : t.never, "mail")}
      ${tile("pw", t.password, r.password ? (r.password.leaked ? `<span class="bad">!</span>` : `<span class="good">✓</span>`) : `<span class="muted">–</span>`, r.password ? (r.password.leaked ? t.leaked : t.ok) : t.pwNone, "password")}
      ${tile("link", t.link, r.link ? `<span class="${r.link.risk === "high" ? "bad" : r.link.risk === "medium" ? "warn" : "good"}">${esc(t.risk[r.link.risk] || "")}</span>` : `<span class="muted">–</span>`, r.link ? fmt(r.link.at) : t.never, "link")}
      ${tile("check", t.checklist, `${done}/${CHECKLIST_TOTAL}`, "", "checklist")}
    </div>

    <div class="card-box">
      <h3 class="section-heading">${t.fixTitle}</h3>
      ${issues.length
        ? `<ul class="findings">${issues.map((i) => `<li class="finding sev-${esc(i.severity)}"><span class="sev-pill">${i.severity === "high" ? (lang === "en" ? "HIGH" : "HÖG") : i.severity === "medium" ? (lang === "en" ? "MEDIUM" : "MEDEL") : lang === "en" ? "LOW" : "LÅG"}</span><div><strong>${esc(i.title[lang] || i.title.sv)}</strong><p class="fix">${esc(i.src)}</p></div></li>`).join("")}</ul>`
        : `<p class="muted">${t.noFix}</p>`}
    </div>

    <div class="card-box help-cta">
      <div><h3 class="section-heading">${t.help}</h3><p class="muted">${t.helpText}</p></div>
      <button type="button" class="btn-primary" id="dash-help">${t.help}</button>
    </div>

    <div class="form-actions">
      <button type="button" class="btn-secondary" data-open="password">${t.qPw}</button>
      <button type="button" class="btn-secondary" data-open="link">${t.qLink}</button>
      <button type="button" class="btn-secondary" id="dash-learn">${t.qLearn}</button>
    </div>`;

  const input = container.querySelector("#dash-domain");
  const go = (tab) => {
    const domain = normalizeDomainInput(input.value);
    if (!domain) { input.focus(); return; }
    setScanRequest({ tab, domain, auto: true });
    openModule("scan");
  };
  container.querySelector("#dash-web").addEventListener("click", () => go("web"));
  container.querySelector("#dash-mail").addEventListener("click", () => go("mail"));
  container.querySelector("#dash-form").addEventListener("submit", (e) => { e.preventDefault(); go("web"); });
  container.querySelectorAll("[data-open]").forEach((b) =>
    b.addEventListener("click", () => {
      const tab = b.dataset.open;
      const last = tab === "web" ? r.web : tab === "mail" ? r.mail : null;
      setScanRequest({ tab, domain: last ? last.target : "", auto: false });
      openModule("scan");
    })
  );
  container.querySelector("#dash-learn").addEventListener("click", () => openModule("academy"));
  container.querySelector("#dash-help").addEventListener("click", () => {
    if (issues.length) {
      setClientPrefill({
        topic: lang === "en" ? "Help with security issues" : "Hjälp med säkerhetsproblem",
        message: issues.map((i) => `- [${i.severity}] ${i.src}: ${i.title[lang] || i.title.sv}`).join("\n").slice(0, 3900),
        priority: issues.some((i) => i.severity === "high") ? "high" : "medium",
      });
    }
    openModule("client");
  });
}
