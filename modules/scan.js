import { takeScanRequest } from "./state.js";
import { mountWeb } from "./scan-web.js";
import { mountMail } from "./scan-mail.js";
import { mountPassword } from "./scan-password.js";
import { mountLink } from "./scan-link.js";
import { renderSecurity } from "./security.js";

const copy = {
  sv: {
    title: "Säkerhetsverktyg", tag: "Skanna & kontrollera",
    tabs: { web: "Webbplats", mail: "E-post & DNS", password: "Lösenord", link: "Länk", checklist: "Checklista" },
  },
  en: {
    title: "Security tools", tag: "Scan & check",
    tabs: { web: "Website", mail: "E-mail & DNS", password: "Password", link: "Link", checklist: "Checklist" },
  },
};

const TABS = ["web", "mail", "password", "link", "checklist"];
let lastTab = "web";

export function renderScan(container, lang = "sv") {
  const t = copy[lang] || copy.sv;
  const req = takeScanRequest();
  let active = req && TABS.includes(req.tab) ? req.tab : lastTab;

  container.innerHTML = `
    <div class="module-header-row">
      <h2>${t.title}</h2>
      <span class="module-tag">${t.tag}</span>
    </div>
    <div class="tabs" role="tablist">
      ${TABS.map((k) => `<button type="button" role="tab" class="tab-btn" data-tab="${k}" aria-selected="false">${t.tabs[k]}</button>`).join("")}
    </div>
    <div id="scan-panel" role="tabpanel"></div>`;
  const panel = container.querySelector("#scan-panel");
  const buttons = container.querySelectorAll(".tab-btn");

  function show(tab, r) {
    active = tab;
    lastTab = tab;
    buttons.forEach((b) => {
      const on = b.dataset.tab === tab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
    panel.innerHTML = "";
    if (tab === "web") mountWeb(panel, lang, r);
    else if (tab === "mail") mountMail(panel, lang, r);
    else if (tab === "password") mountPassword(panel, lang);
    else if (tab === "link") mountLink(panel, lang);
    else renderSecurity(panel, lang);
  }
  buttons.forEach((b) => b.addEventListener("click", () => show(b.dataset.tab)));
  show(active, req);
}
