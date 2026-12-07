const STORAGE_KEY = "cyberfort_business_orders_v1";

const copy = {
  sv: {
    title: "Cyberfort Business",
    tag: "Verksamhet",
    desc: "Hantera kundbeställningar, arbetsstatus och prioriteringar på ett ställe.",
    statTotal: "Totalt antal uppdrag",
    statActive: "Pågående & nya",
    statDone: "Klara",
    formTitle: "Ny beställning / Uppdrag",
    clientLabel: "Kund / Företag",
    clientPlaceholder: "t.ex. Nordisk Webbyrå AB",
    serviceLabel: "Tjänst / Omfattning",
    servicePlaceholder: "t.ex. Säkerhetsgranskning & webbplats",
    priorityLabel: "Prioritet",
    statusLabel: "Status",
    notesLabel: "Anteckningar",
    notesPlaceholder: "Kort notering om leverans eller nästa steg...",
    addBtn: "Lägg till uppdrag",
    resetBtn: "Återställ exempellista",
    filterAll: "Alla",
    searchPlaceholder: "Sök kund eller tjänst...",
    emptyState: "Inga uppdrag matchar filtret just nu.",
    deleteBtn: "Ta bort",
    priorities: {
      high: "Hög",
      medium: "Medel",
      low: "Låg",
    },
    statuses: {
      new: "Ny",
      in_progress: "Pågår",
      waiting: "Väntar",
      done: "Klar",
    },
    seedOrders: [
      {
        id: "ORD-101",
        client: "Uppsala Kök & Catering",
        service: "HTTPS, säkerhetshuvuden & webbgranskning",
        priority: "high",
        status: "in_progress",
        notes: "Rapport skickad; väntar på bekräftelse av DNS-ändring.",
      },
      {
        id: "ORD-102",
        client: "Svea Kontorsservice",
        service: "Grundläggande säkerhetschecklista för personal",
        priority: "medium",
        status: "new",
        notes: "Behöver planeras inför nästa vecka.",
      },
      {
        id: "ORD-103",
        client: "Klarälven Studio",
        service: "Teknisk genomgång av kontaktformulär",
        priority: "low",
        status: "done",
        notes: "Klart och godkänt av kund.",
      },
    ],
  },
  en: {
    title: "Cyberfort Business",
    tag: "Operations",
    desc: "Manage client orders, work statuses, and priorities in one structured view.",
    statTotal: "Total orders",
    statActive: "New & in progress",
    statDone: "Completed",
    formTitle: "New Order / Task",
    clientLabel: "Client / Business",
    clientPlaceholder: "e.g. Nordisk Webbyrå AB",
    serviceLabel: "Service / Scope",
    servicePlaceholder: "e.g. Security audit & web setup",
    priorityLabel: "Priority",
    statusLabel: "Status",
    notesLabel: "Notes",
    notesPlaceholder: "Short note on delivery or next step...",
    addBtn: "Add Order",
    resetBtn: "Reset sample list",
    filterAll: "All",
    searchPlaceholder: "Search client or service...",
    emptyState: "No orders match the current filter.",
    deleteBtn: "Delete",
    priorities: {
      high: "High",
      medium: "Medium",
      low: "Low",
    },
    statuses: {
      new: "New",
      in_progress: "In Progress",
      waiting: "Waiting",
      done: "Done",
    },
    seedOrders: [
      {
        id: "ORD-101",
        client: "Uppsala Kök & Catering",
        service: "HTTPS, security headers & web check",
        priority: "high",
        status: "in_progress",
        notes: "Initial report shared; awaiting DNS update confirmation.",
      },
      {
        id: "ORD-102",
        client: "Svea Kontorsservice",
        service: "Baseline security checklist for staff",
        priority: "medium",
        status: "new",
        notes: "To be scheduled for next week.",
      },
      {
        id: "ORD-103",
        client: "Klarälven Studio",
        service: "Contact form technical review",
        priority: "low",
        status: "done",
        notes: "Completed and approved by client.",
      },
    ],
  },
};

function loadOrders(fallbackSeed) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...fallbackSeed];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...fallbackSeed];
  } catch {
    return [...fallbackSeed];
  }
}

function saveOrders(orders) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
}

export function renderBusiness(container, lang = "sv") {
  const t = copy[lang] || copy.sv;
  let orders = loadOrders(t.seedOrders);
  let activeFilter = "all";
  let searchQuery = "";

  function persistAndRender() {
    saveOrders(orders);
    paint();
  }

  function paint() {
    const totalCount = orders.length;
    const activeCount = orders.filter(
      (o) => o.status === "new" || o.status === "in_progress"
    ).length;
    const doneCount = orders.filter((o) => o.status === "done").length;

    const filtered = orders.filter((o) => {
      const matchesStatus = activeFilter === "all" || o.status === activeFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        o.client.toLowerCase().includes(q) ||
        o.service.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });

    const filterOptions = [
      { key: "all", label: t.filterAll },
      { key: "new", label: t.statuses.new },
      { key: "in_progress", label: t.statuses.in_progress },
      { key: "waiting", label: t.statuses.waiting },
      { key: "done", label: t.statuses.done },
    ];

    const ordersHtml = filtered.length
      ? filtered
          .map((order) => {
            const statusOptionsHtml = Object.entries(t.statuses)
              .map(
                ([key, label]) =>
                  `<option value="${key}" ${order.status === key ? "selected" : ""}>${label}</option>`
              )
              .join("");

            return `
              <article class="order-card" data-id="${escapeHtml(order.id)}">
                <div class="order-top">
                  <div>
                    <span class="order-id">${escapeHtml(order.id)}</span>
                    <h4 class="order-client">${escapeHtml(order.client)}</h4>
                    <p class="order-service">${escapeHtml(order.service)}</p>
                  </div>
                  <span class="priority-pill prio-${escapeHtml(order.priority)}">
                    ${escapeHtml(t.priorities[order.priority] || order.priority)}
                  </span>
                </div>

                ${
                  order.notes
                    ? `<p class="order-notes">${escapeHtml(order.notes)}</p>`
                    : ""
                }

                <div class="order-actions">
                  <select class="select-input status-select" aria-label="${t.statusLabel}">
                    ${statusOptionsHtml}
                  </select>
                  <button type="button" class="btn-danger delete-order-btn">
                    ${t.deleteBtn}
                  </button>
                </div>
              </article>
            `;
          })
          .join("")
      : `<div class="alert-box info">${t.emptyState}</div>`;

    container.innerHTML = `
      <div class="module-header-row">
        <h2>${t.title}</h2>
        <span class="module-tag">${t.tag}</span>
      </div>
      <p class="muted">${t.desc}</p>

      <div class="scan-summary">
        <div class="stat-card">
          <span class="stat-label">${t.statTotal}</span>
          <strong class="stat-value">${totalCount}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">${t.statActive}</span>
          <strong class="stat-value warn">${activeCount}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">${t.statDone}</span>
          <strong class="stat-value good">${doneCount}</strong>
        </div>
      </div>

      <div class="card-box">
        <h3 class="section-heading">${t.formTitle}</h3>
        <form id="business-form" class="business-form">
          <div class="form-grid">
            <div class="field-group">
              <label for="biz-client">${t.clientLabel}</label>
              <input
                type="text"
                id="biz-client"
                class="text-input"
                placeholder="${t.clientPlaceholder}"
                required
              />
            </div>

            <div class="field-group">
              <label for="biz-service">${t.serviceLabel}</label>
              <input
                type="text"
                id="biz-service"
                class="text-input"
                placeholder="${t.servicePlaceholder}"
                required
              />
            </div>

            <div class="field-group">
              <label for="biz-priority">${t.priorityLabel}</label>
              <select id="biz-priority" class="select-input">
                <option value="high">${t.priorities.high}</option>
                <option value="medium" selected>${t.priorities.medium}</option>
                <option value="low">${t.priorities.low}</option>
              </select>
            </div>

            <div class="field-group">
              <label for="biz-status">${t.statusLabel}</label>
              <select id="biz-status" class="select-input">
                <option value="new" selected>${t.statuses.new}</option>
                <option value="in_progress">${t.statuses.in_progress}</option>
                <option value="waiting">${t.statuses.waiting}</option>
                <option value="done">${t.statuses.done}</option>
              </select>
            </div>
          </div>

          <div class="field-group">
            <label for="biz-notes">${t.notesLabel}</label>
            <input
              type="text"
              id="biz-notes"
              class="text-input"
              placeholder="${t.notesPlaceholder}"
            />
          </div>

          <div class="form-actions">
            <button type="submit" class="btn-primary">${t.addBtn}</button>
            <button type="button" id="reset-orders-btn" class="btn-secondary">${t.resetBtn}</button>
          </div>
        </form>
      </div>

      <div class="toolbar-row">
        <div class="filter-pills">
          ${filterOptions
            .map(
              (f) => `
              <button
                type="button"
                class="filter-btn ${activeFilter === f.key ? "active" : ""}"
                data-filter="${f.key}"
              >
                ${f.label}
              </button>
            `
            )
            .join("")}
        </div>

        <input
          type="search"
          id="biz-search"
          class="text-input search-input"
          value="${escapeHtml(searchQuery)}"
          placeholder="${t.searchPlaceholder}"
        />
      </div>

      <div class="orders-list">${ordersHtml}</div>
    `;

    bindEvents();
  }

  function bindEvents() {
    const form = container.querySelector("#business-form");
    const resetBtn = container.querySelector("#reset-orders-btn");
    const searchInput = container.querySelector("#biz-search");
    const filterBtns = container.querySelectorAll(".filter-btn");
    const statusSelects = container.querySelectorAll(".status-select");
    const deleteBtns = container.querySelectorAll(".delete-order-btn");

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const client = container.querySelector("#biz-client").value.trim();
      const service = container.querySelector("#biz-service").value.trim();
      const priority = container.querySelector("#biz-priority").value;
      const status = container.querySelector("#biz-status").value;
      const notes = container.querySelector("#biz-notes").value.trim();

      if (!client || !service) return;

      const randomNum = Math.floor(100 + Math.random() * 900);
      orders.unshift({
        id: `ORD-${randomNum}`,
        client,
        service,
        priority,
        status,
        notes,
      });

      persistAndRender();
    });

    resetBtn.addEventListener("click", () => {
      orders = [...t.seedOrders];
      activeFilter = "all";
      searchQuery = "";
      persistAndRender();
    });

    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      paint();
    });

    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilter = btn.dataset.filter;
        paint();
      });
    });

    statusSelects.forEach((select) => {
      select.addEventListener("change", (e) => {
        const card = e.target.closest(".order-card");
        const id = card?.dataset.id;
        const target = orders.find((o) => o.id === id);
        if (target) {
          target.status = e.target.value;
          persistAndRender();
        }
      });
    });

    deleteBtns.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const card = e.target.closest(".order-card");
        const id = card?.dataset.id;
        orders = orders.filter((o) => o.id !== id);
        persistAndRender();
      });
    });
  }

  paint();
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
