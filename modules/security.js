const copy = {
  sv: {
    title: "Cyberfort Security",
    tag: "Enhet & Nätverk",
    desc: "Grundläggande säkerhetskontroll av enhet och nätverk (modulär startversion).",
    statusLabel: "Modulstatus:",
    statusText: "Redo för säkerhetschecklista, godkända nätverkstester och vägledning.",
  },
  en: {
    title: "Cyberfort Security",
    tag: "Device & Network",
    desc: "Baseline device and network security check (modular starter version).",
    statusLabel: "Module status:",
    statusText: "Ready for hardening checklists, permitted network checks, and guidance.",
  },
};

export function renderSecurity(container, lang = "sv") {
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
