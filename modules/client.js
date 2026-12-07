const copy = {
  sv: {
    title: "Cyberfort Client",
    tag: "Kundportal",
    desc: "Direktkontakt mellan kunder och bolaget samt ärenden och supportförfrågningar.",
    statusLabel: "Modulstatus:",
    statusText: "Redo för supportformulär, kontaktvägar och molndatabas.",
  },
  en: {
    title: "Cyberfort Client",
    tag: "Client Portal",
    desc: "Direct client communication with the company, support requests, and ticket tracking.",
    statusLabel: "Module status:",
    statusText: "Ready for support ticket forms, contact channels, and cloud database.",
  },
};

export function renderClient(container, lang = "sv") {
  const t = copy[lang] || copy.sv;
  container.innerHTML = `
    <div class="module-header-row">
      <h2>${t.title}</h2>
      <span class="module-tag">${t.tag}</span>
    </div>
    <p class="muted">${t.desc}</p>
    <div class="card-box">
      <strong>${t.statusLabel}</strong> ${t.statusText}
    </div>
  `;
}
