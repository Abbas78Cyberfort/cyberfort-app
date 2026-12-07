const copy = {
  sv: {
    title: "Cyberfort Academy",
    tag: "Utbildning",
    desc: "Cybersäkerhetsutbildning, guider och praktiska övningar.",
    statusLabel: "Modulstatus:",
    statusText: "Redo för kursmoduler, checklistor och läromaterial.",
  },
  en: {
    title: "Cyberfort Academy",
    tag: "Training",
    desc: "Cybersecurity courses, practical guides, and learning modules.",
    statusLabel: "Module status:",
    statusText: "Ready for lessons, checklists, and structured training content.",
  },
};

export function renderAcademy(container, lang = "sv") {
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
