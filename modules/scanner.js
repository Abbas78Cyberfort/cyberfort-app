const copy = {
  sv: {
    title: "Cyberfort Scanner",
    tag: "Molnskanner",
    desc: "Grundläggande webbplatssäkerhet via molnfunktioner.",
    statusLabel: "Modulstatus:",
    statusText: "Redo för molnendpoint som kontrollerar säkerhetshuvuden, HTTPS och TLS.",
  },
  en: {
    title: "Cyberfort Scanner",
    tag: "Cloud Scanner",
    desc: "Baseline website security check powered by cloud functions.",
    statusLabel: "Module status:",
    statusText: "Ready for cloud endpoint inspecting security headers, HTTPS, and TLS.",
  },
};

export function renderScanner(container, lang = "sv") {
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
