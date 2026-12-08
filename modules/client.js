import { SUPABASE_URL, isSupabaseConfigured } from "../supabase-config.js";
import { authHeaders, isAdminSession, randomId, userEmail } from "./auth.js";
import { takeClientPrefill } from "./state.js";

const COOLDOWN_MS = 30000;
let lastSubmit = 0;

const copy = {
  sv: {
    title: "Cyberfort Client",
    tag: "Kundportal",
    desc: "Kontakta Cyberfort, skicka supportärenden och följ status på dina förfrågningar.",
    cloudBadge: "Molnansluten (Supabase)",
    localBadge: "Lokalt läge (ej kopplad till moln)",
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
    submittingBtn: "Skickar...",
    clearBtn: "Rensa lokala testärenden",
    submittedMsg: "Tack! Din förfrågan är skickad. Referens:",
    emptyState: "Inga registrerade ärenden ännu. Skicka ett formulär ovan för att testa.",
    statusLabel: "Ärendestatus",
    deleteBtn: "Ta bort",
    cloudError: "Kunde inte skicka förfrågan just nu. Försök igen senare eller mejla info@cyberfortit.se.",
    notConfigured: "Tjänsten är inte ansluten ännu. Mejla oss på info@cyberfortit.se.",
    waitMsg: "Vänta en stund innan du skickar igen.",
    privacy: "Vi använder dina uppgifter endast för att besvara din förfrågan.",
    adminBadge: "Admin – full översikt",
    customerBadge: "Skicka förfrågan",
    adminOnlyList: "Inkomna ärenden visas endast för Cyberfort IT:s personal.",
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
  },
  en: {
    title: "Cyberfort Client",
    tag: "Client Portal",
    desc: "Reach Cyberfort, submit support requests, and track the status of your inquiries.",
    cloudBadge: "Cloud Connected (Supabase)",
    localBadge: "Local Mode (not linked to cloud)",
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
    submittingBtn: "Sending...",
    clearBtn: "Reset local sample requests",
    submittedMsg: "Thank you! Your request was sent. Reference:",
    emptyState: "No requests submitted yet. Use the form above to create a test ticket.",
    statusLabel: "Request status",
    deleteBtn: "Delete",
    cloudError: "Could not send your request right now. Please try again later or email info@cyberfortit.se.",
    notConfigured: "The service is not connected yet. Please email info@cyberfortit.se.",
    waitMsg: "Please wait a moment before sending again.",
    privacy: "We only use your details to answer your request.",
    adminBadge: "Admin – full overview",
    customerBadge: "Send a request",
    adminOnlyList: "Incoming requests are visible to Cyberfort IT staff only.",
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
  },
};

async function fetchCloudTickets() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/tickets?select=*&order=created_at.desc`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// Customers (no login) can only INSERT. "return=minimal" because they cannot read rows back.
async function insertCloudTicket(ticket) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/tickets`, {
    method: "POST",
    headers: await authHeaders("return=minimal"),
    body: JSON.stringify(ticket),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

async function updateCloudTicketStatus(id, status) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/tickets?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: await authHeaders("return=minimal"),
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

async function deleteCloudTicket(id) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/tickets?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: await authHeaders("return=minimal"),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export function renderClient(container, lang = "sv") {
  const t = copy[lang] || copy.sv;
  const cloudEnabled = isSupabaseConfigured();
  const admin = isAdminSession();

  let tickets = [];
  let noticeText = "";
  let errorText = "";
  let isSubmitting = false;

  async function initTickets() {
    if (!cloudEnabled) {
      errorText = t.notConfigured;
      paint();
      return;
    }
    if (admin) {
      try {
        errorText = "";
        tickets = await fetchCloudTickets();
      } catch {
        errorText = t.cloudError;
        tickets = [];
      }
    }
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
                      ${escapeHtml(item.name)} · ${escapeHtml(item.email)} · ${escapeHtml(item.created_at || "")}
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
        <span class="module-tag">${admin ? t.adminBadge : t.customerBadge}</span>
      </div>
      <p class="muted">${t.desc}</p>

      ${errorText ? `<div class="alert-box error">${escapeHtml(errorText)}</div>` : ""}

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
        </div>
      </div>

      ${admin ? `<div class="scan-summary">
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
      </div>` : ""}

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
                maxlength="120"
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
                maxlength="200"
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
                maxlength="200"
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
              maxlength="4000"
              rows="3"
              placeholder="${t.messagePlaceholder}"
              required
            ></textarea>
          </div>

          <div class="hp-field" aria-hidden="true">
            <label for="client-website">Website</label>
            <input type="text" id="client-website" tabindex="-1" autocomplete="off" />
          </div>

          <p class="muted small">${t.privacy}</p>

          <div class="form-actions">
            <button type="submit" class="btn-primary" ${isSubmitting || !cloudEnabled ? "disabled" : ""}>
              ${isSubmitting ? t.submittingBtn : t.submitBtn}
            </button>
          </div>
        </form>
      </div>

      ${admin ? `<div class="orders-list">${ticketsHtml}</div>` : `<p class="muted small">${t.adminOnlyList}</p>`}
    `;

    bindEvents();

    if (userEmail()) { const em = container.querySelector("#client-email"); if (em && !em.value) em.value = userEmail(); }
    const pf = takeClientPrefill();
    if (pf) {
      const set = (id, v) => { const el = container.querySelector(id); if (el && v) el.value = v; };
      set("#client-topic", pf.topic);
      set("#client-message", pf.message);
      set("#client-priority", pf.priority);
      container.querySelector("#client-name")?.focus();
    }
  }

  function bindEvents() {
    const form = container.querySelector("#client-ticket-form");
    const statusSelects = container.querySelectorAll(".ticket-status-select");
    const deleteBtns = container.querySelectorAll(".delete-ticket-btn");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      const name = container.querySelector("#client-name").value.trim();
      const email = container.querySelector("#client-email").value.trim();
      const topic = container.querySelector("#client-topic").value.trim();
      const priority = container.querySelector("#client-priority").value;
      const message = container.querySelector("#client-message").value.trim();

      if (!name || !email || !topic || !message) return;
      if (container.querySelector("#client-website").value) return; // honeypot (bots)
      if (Date.now() - lastSubmit < COOLDOWN_MS) {
        errorText = t.waitMsg;
        paint();
        return;
      }

      const ticketId = randomId("TCK");
      const today = new Date().toISOString().slice(0, 10);

      const newTicket = {
        id: ticketId,
        name,
        email,
        topic,
        priority,
        status: "open",
        message,
        created_at: today,
      };

      isSubmitting = true;
      errorText = "";
      paint();

      try {
        await insertCloudTicket(newTicket);
        lastSubmit = Date.now();
        if (admin) tickets = await fetchCloudTickets();
        noticeText = `${t.submittedMsg} ${ticketId}`;
      } catch {
        errorText = t.cloudError;
      } finally {
        isSubmitting = false;
        paint();
      }
    });

    statusSelects.forEach((select) => {
      select.addEventListener("change", async (e) => {
        const card = e.target.closest(".ticket-card");
        const id = card?.dataset.id;
        const nextStatus = e.target.value;
        if (!id) return;

        try {
          errorText = "";
          await updateCloudTicketStatus(id, nextStatus);
          tickets = await fetchCloudTickets();
          paint();
        } catch {
          errorText = t.cloudError;
          paint();
        }
      });
    });

    deleteBtns.forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const card = e.target.closest(".ticket-card");
        const id = card?.dataset.id;
        if (!id) return;

        try {
          errorText = "";
          await deleteCloudTicket(id);
          tickets = await fetchCloudTickets();
          paint();
        } catch {
          errorText = t.cloudError;
          paint();
        }
      });
    });
  }

  initTickets();
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
