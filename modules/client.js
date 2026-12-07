const STORAGE_KEY = "cyberfort_client_tickets_v1";

const copy = {
  sv: {
    title: "Cyberfort Client",
    tag: "Kundportal",
    desc: "Kontakta Cyberfort, skicka supportärenden och följ status på dina förfrågningar.",
    contactTitle: "Kontaktvägar & Support",
    emailLabel: "E-post",
    webLabel: "Webbplats",
    coverageLabel: "Område",
    coverageValue: "Uppsala, Stockholm & distans i Sverige",
    statTotal: "Totalt antal ärenden",
    statOpen: "Öppna / Pågående",
    statResolved: "Lösta",
    formTitle: "Skicka support- eller kontaktförfrågan",
    nameLabel: "Ditt namn",
    namePlaceholder: "t.ex. Erik Lindholm",
    emailFieldLabel: "E-postadress",
    emailPlaceholder: "namn@foretag.se",
    topicLabel: "Ärende / Kategori",
    topicPlaceholder: "t.ex. Säkerhetskontroll av webbplats",
    priorityLabel: "Prioritet",
    messageLabel: "Beskrivning",
    messagePlaceholder: "Beskriv kort vad du behöver hjälp med...",
    submitBtn: "Skicka förfrågan",
    clearBtn: "Rensa testärenden",
    submittedMsg: "Förfrågan registrerad med ärende-ID:",
    emptyState: "Inga registrerade ärenden ännu. Skicka ett formulär ovan för att testa.",
    statusLabel: "Ärendestatus",
    deleteBtn: "Ta bort",
    priorities: {
      high: "Hög",
      medium: "Medel",
      low: "Låg",
    },
    statuses: {
      open: "Öppet",
      in_progress: "Under utredning",
      resolved: "Löst",
    },
    seedTickets: [
      {
        id: "TCK-201",
        name: "Maja Bergström",
        email: "maja@nordic-atelier.se",
        topic: "Fråga om HTTPS och säkerhetshuvuden",
        priority: "medium",
        status: "in_progress",
        message: "Vi vill se över varför vår domän fick lägre poäng vid kontroll.",
        createdAt: "2026-12-06",
      },
      {
        id: "TCK-202",
        name: "Henrik Holm",
        email: "henrik@holmbygg.se",
        topic: "Grundläggande säkerhet för e-post och konto",
        priority: "high",
        status: "open",
        message: "Behöver rådgivning kring multifaktorautentisering för teamet.",
        createdAt: "2026-12-07",
      },
    ],
  },
  en: {
    title: "Cyberfort Client",
    tag: "Client Portal",
    desc: "Reach Cyberfort, submit support requests, and track the status of your inquiries.",
    contactTitle: "Contact Channels & Support",
    emailLabel: "Email",
    webLabel: "Website",
    coverageLabel: "Coverage",
    coverageValue: "Uppsala, Stockholm & remote across Sweden",
    statTotal: "Total requests",
    statOpen: "Open / In progress",
    statResolved: "Resolved",
    formTitle: "Submit Support or Contact Request",
    nameLabel: "Your name",
    namePlaceholder: "e.g. Alex Lindholm",
    emailFieldLabel: "Email address",
    emailPlaceholder: "name@company.com",
    topicLabel: "Topic / Category",
    topicPlaceholder: "e.g. Website security review",
    priorityLabel: "Priority",
    messageLabel: "Details",
    messagePlaceholder: "Briefly describe what you need help with...",
    submitBtn: "Send Request",
    clearBtn: "Reset sample requests",
    submittedMsg: "Request submitted with ticket ID:",
    emptyState: "No requests submitted yet. Use the form above to create a test ticket.",
    statusLabel: "Request status",
    deleteBtn: "Delete",
    priorities: {
      high: "High",
      medium: "Medium",
      low: "Low",
    },
    statuses: {
      open: "Open",
      in_progress: "In Progress",
      resolved: "Resolved",
    },
    seedTickets: [
      {
        id: "TCK-201",
        name: "Maja Bergstrom",
        email: "maja@nordic-atelier.se",
        topic: "Question on HTTPS and security headers",
        priority: "medium",
        status: "in_progress",
        message: "We want to review why our domain scored lower on the initial check.",
        createdAt: "2026-12-06",
      },
      {
        id: "TCK-202",
        name: "Henrik Holm",
        email: "henrik@holmbygg.se",
        topic: "Baseline account and email security",
        priority: "high",
        status: "open",
        message: "Looking for guidance on multi-factor authentication for staff accounts.",
        createdAt: "2026-12-07",
      },
    ],
  },
};

function loadTickets(fallbackSeed) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...fallbackSeed];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...fallbackSeed];
  } catch {
    return [...fallbackSeed];
  }
}

function saveTickets(tickets) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
}

export function renderClient(container, lang = "sv") {
  const t = copy[lang] || copy.sv;
  let tickets = loadTickets(t.seedTickets);
  let noticeText = "";

  function persistAndRender() {
    saveTickets(tickets);
    paint();
  }

  function paint() {
    const totalCount = tickets.length;
    const openCount = tickets.filter(
      (item) => item.status === "open" || item.status === "in_progress"
    ).length;
    const resolvedCount = tickets.filter((item) => item.status === "resolved").length;

    const ticketsHtml = tickets.length
      ? tickets
          .map((item) => {
            const statusOptions = Object.entries(t.statuses)
              .map(
                ([key, label]) =>
                  `<option value="${key}" ${item.status === key ? "selected" : ""}>${label}</option>`
              )
              .join("");

            return `
              <article class="ticket-card" data-id="${escapeHtml(item.id)}">
                <div class="ticket-header">
                  <div>
                    <span class="order-id">${escapeHtml(item.id)}</span>
                    <h4 class="order-client">${escapeHtml(item.topic)}</h4>
                    <p class="ticket-meta">
                      ${escapeHtml(item.name)} · ${escapeHtml(item.email)} · ${escapeHtml(item.createdAt || "")}
                    </p>
                  </div>
                  <span class="priority-pill prio-${escapeHtml(item.priority)}">
                    ${escapeHtml(t.priorities[item.priority] || item.priority)}
                  </span>
                </div>

                <p class="order-notes">${escapeHtml(item.message)}</p>

                <div class="order-actions">
                  <select class="select-input ticket-status-select" aria-label="${t.statusLabel}">
                    ${statusOptions}
                  </select>
                  <button type="button" class="btn-danger delete-ticket-btn">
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

      <div class="card-box contact-strip">
        <h3 class="section-heading">${t.contactTitle}</h3>
        <div class="contact-grid">
          <div class="contact-item">
            <span class="stat-label">${t.emailLabel}</span>
            <a href="mailto:info@cyberfortit.se" class="contact-link">info@cyberfortit.se</a>
          </div>
          <div class="contact-item">
            <span class="stat-label">${t.webLabel}</span>
            <a href="https://cyberfortit.se" target="_blank" rel="noopener noreferrer" class="contact-link">cyberfortit.se</a>
          </div>
          <div class="contact-item">
            <span class="stat-label">${t.coverageLabel}</span>
            <strong class="contact-text">${t.coverageValue}</strong>
          </div>
        </div>
      </div>

      <div class="scan-summary">
        <div class="stat-card">
          <span class="stat-label">${t.statTotal}</span>
          <strong class="stat-value">${totalCount}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">${t.statOpen}</span>
          <strong class="stat-value warn">${openCount}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label">${t.statResolved}</span>
          <strong class="stat-value good">${resolvedCount}</strong>
        </div>
      </div>

      <div class="card-box">
        <h3 class="section-heading">${t.formTitle}</h3>
        ${noticeText ? `<div class="alert-box success">${escapeHtml(noticeText)}</div>` : ""}

        <form id="client-ticket-form" class="business-form">
          <div class="form-grid">
            <div class="field-group">
              <label for="client-name">${t.nameLabel}</label>
              <input
                type="text"
                id="client-name"
                class="text-input"
                placeholder="${t.namePlaceholder}"
                required
              />
            </div>

            <div class="field-group">
              <label for="client-email">${t.emailFieldLabel}</label>
              <input
                type="email"
                id="client-email"
                class="text-input"
                placeholder="${t.emailPlaceholder}"
                required
              />
            </div>

            <div class="field-group">
              <label for="client-topic">${t.topicLabel}</label>
              <input
                type="text"
                id="client-topic"
                class="text-input"
                placeholder="${t.topicPlaceholder}"
                required
              />
            </div>

            <div class="field-group">
              <label for="client-priority">${t.priorityLabel}</label>
              <select id="client-priority" class="select-input">
                <option value="high">${t.priorities.high}</option>
                <option value="medium" selected>${t.priorities.medium}</option>
                <option value="low">${t.priorities.low}</option>
              </select>
            </div>
          </div>

          <div class="field-group">
            <label for="client-message">${t.messageLabel}</label>
            <textarea
              id="client-message"
              class="textarea-input"
              rows="3"
              placeholder="${t.messagePlaceholder}"
              required
            ></textarea>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn-primary">${t.submitBtn}</button>
            <button type="button" id="reset-tickets-btn" class="btn-secondary">${t.clearBtn}</button>
          </div>
        </form>
      </div>

      <div class="orders-list">${ticketsHtml}</div>
    `;

    bindEvents();
  }

  function bindEvents() {
    const form = container.querySelector("#client-ticket-form");
    const resetBtn = container.querySelector("#reset-tickets-btn");
    const statusSelects = container.querySelectorAll(".ticket-status-select");
    const deleteBtns = container.querySelectorAll(".delete-ticket-btn");

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = container.querySelector("#client-name").value.trim();
      const email = container.querySelector("#client-email").value.trim();
      const topic = container.querySelector("#client-topic").value.trim();
      const priority = container.querySelector("#client-priority").value;
      const message = container.querySelector("#client-message").value.trim();

      if (!name || !email || !topic || !message) return;

      const ticketId = `TCK-${Math.floor(100 + Math.random() * 900)}`;
      const today = new Date().toISOString().slice(0, 10);

      tickets.unshift({
        id: ticketId,
        name,
        email,
        topic,
        priority,
        status: "open",
        message,
        createdAt: today,
      });

      noticeText = `${t.submittedMsg} ${ticketId}`;
      persistAndRender();
    });

    resetBtn.addEventListener("click", () => {
      tickets = [...t.seedTickets];
      noticeText = "";
      persistAndRender();
    });

    statusSelects.forEach((select) => {
      select.addEventListener("change", (e) => {
        const card = e.target.closest(".ticket-card");
        const id = card?.dataset.id;
        const target = tickets.find((item) => item.id === id);
        if (target) {
          target.status = e.target.value;
          persistAndRender();
        }
      });
    });

    deleteBtns.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const card = e.target.closest(".ticket-card");
        const id = card?.dataset.id;
        tickets = tickets.filter((item) => item.id !== id);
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
