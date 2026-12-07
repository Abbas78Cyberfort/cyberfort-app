const copy = {
  sv: {
    title: "Cyberfort Business",
    tag: "Verksamhet",
    desc: "Hantering av beställningar, leveranser och företagskunder.",
    statusLabel: "Modulstatus:",
    statusText: "Redo för orderöversikt, statusflöden och kundhantering.",
  },
  en: {
    title: "Cyberfort Business",
    tag: "Operations",
    desc: "Management of orders, project status, and business clients.",
    statusLabel: "Module status:",
    statusText: "Ready for order tracking, workflow statuses, and client records.",
  },
};

export function renderBusiness(container, lang = "sv") {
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
