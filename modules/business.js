import { SUPABASE_URL, isSupabaseConfigured } from "../supabase-config.js";
import { authHeaders, isAdminSession, randomId } from "./auth.js";

const copy = {
  sv: {
    title: "Cyberfort Business",
    tag: "Företag & Beställningar",
    desc: "Hantera kundbeställningar, säkerhetsrevisioner och leveransstatus på ett ställe.",
    cloudBadge: "Molnansluten (Supabase)",
    localBadge: "Lokalt läge (ej kopplad till moln)",
    statTotal: "Totalt antal uppdrag",
    statActive: "Pågående / Nya",
    statDone: "Slutförda",
    formTitle: "Lägg till ny kundbeställning",
    clientLabel: "Kund / Företag",
    clientPlaceholder: "t.ex. Uppsala Kafferosteri AB",
    serviceLabel: "Tjänst / Paket",
    servicePlaceholder: "t.ex. Säkerhetsgenomgång & HTTPS-härdning",
    priorityLabel: "Prioritet",
    notesLabel: "Anteckningar / Krav",
    notesPlaceholder: "Kort beskrivning av omfattning, domän eller leveransdatum...",
    submitBtn: "Spara beställning",
    submittingBtn: "Sparar...",
    clearBtn: "Återställ lokala exempel",
    addedMsg: "Beställning sparad i molnet med order-ID:",
    addedLocalMsg: "Beställning sparad lokalt med order-ID:",
    emptyState: "Inga beställningar registrerade ännu. Lägg till en ovan för att testa.",
    statusLabel: "Status",
    deleteBtn: "Ta bort",
    cloudError: "Åtgärden misslyckades. Kontrollera inloggning och försök igen.",
    lockedTitle: "Endast för Cyberfort IT:s personal",
    lockedDesc: "Beställningar hanteras internt. Är du kund? Använd Cyberfort Client för att skicka en förfrågan.",
    lockedBtn: "Admin-inloggning",
    notConfigured: "Databasen är inte ansluten.",
    priorities: {
      high: "Hög",
      medium: "Medel",
      low: "Låg",
    },
    statuses: {
      new: "Ny",
      in_progress: "Pågående",
      completed: "Slutförd",
    },
  },
  en: {
    title: "Cyberfort Business",
    tag: "Business & Orders",
    desc: "Manage client orders, security audits, and delivery status in one workspace.",
    cloudBadge: "Cloud Connected (Supabase)",
    localBadge: "Local Mode (not linked to cloud)",
    statTotal: "Total orders",
    statActive: "New / In progress",
    statDone: "Completed",
    formTitle: "Add New Client Order",
    clientLabel: "Client / Company",
    clientPlaceholder: "e.g. Nordic Roastery AB",
    serviceLabel: "Service / Package",
    servicePlaceholder: "e.g. Security Audit & HTTPS Hardening",
    priorityLabel: "Priority",
    notesLabel: "Notes / Scope",
    notesPlaceholder: "Brief summary of scope, domain, or target delivery...",
    submitBtn: "Save Order",
    submittingBtn: "Saving...",
    clearBtn: "Reset local samples",
    addedMsg: "Order saved to cloud with order ID:",
    addedLocalMsg: "Order saved locally with order ID:",
    emptyState: "No orders yet. Add one above to test the workflow.",
    statusLabel: "Status",
    deleteBtn: "Delete",
    cloudError: "The action failed. Check your sign-in and try again.",
    lockedTitle: "Cyberfort IT staff only",
    lockedDesc: "Orders are handled internally. Are you a customer? Use Cyberfort Client to send a request.",
    lockedBtn: "Admin sign-in",
    notConfigured: "The database is not connected.",
    priorities: {
      high: "High",
      medium: "Medium",
      low: "Low",
    },
    statuses: {
      new: "New",
      in_progress: "In Progress",
      completed: "Completed",
    },
  },
};

async function fetchCloudOrders() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?select=*&order=created_at.desc`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function insertCloudOrder(order) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders`, {
    method: "POST",
    headers: await authHeaders("return=minimal"),
    body: JSON.stringify(order),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

async function updateCloudOrderStatus(id, status) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: await authHeaders("return=minimal"),
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

async function deleteCloudOrder(id) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: await authHeaders("return=minimal"),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export function renderBusiness(container, lang = "sv") {
  const t = copy[lang] || copy.sv;
  const cloudEnabled = isSupabaseConfigured();

  if (!isAdminSession()) {
    container.innerHTML = `
      <div class="module-header-row"><h2>${t.title}</h2><span class="module-tag">${t.lockedTitle}</span></div>
      <div class="card-box locked-box">
        <h3 class="section-heading">${t.lockedTitle}</h3>
        <p class="muted">${t.lockedDesc}</p>
        <div class="form-actions"><button type="button" id="goto-admin" class="btn-primary">${t.lockedBtn}</button></div>
      </div>`;
    container.querySelector("#goto-admin").addEventListener("click", () =>
      window.dispatchEvent(new CustomEvent("cf-open-module", { detail: "account" }))
    );
    return;
  }

  let orders = [];
  let noticeText = "";
  let errorText = "";
  let isSubmitting = false;

  async function initOrders() {
    if (!cloudEnabled) {
      errorText = t.notConfigured;
      paint();
      return;
    }
    try {
      errorText = "";
      orders = await fetchCloudOrders();
    } catch {
      errorText = t.cloudError;
      orders = [];
    }
    paint();
  }

  function paint() {
    const totalCount = orders.length;
    const activeCount = orders.filter(
      (item) => item.status === "new" || item.status === "in_progress"
    ).length;
    const completedCount = orders.filter((item) => item.status === "completed").length;

    const ordersHtml = orders.length
      ? orders
          .map((item) => {
            const statusOptions = Object.entries(t.statuses)
              .map(
                ([key, label]) =>
                  `<option value="${key}" ${item.status === key ? "selected" : ""}>${label}</option>`
              )
              .join("");

            return `
              <article class="order-card" data-id="${escapeHtml(item.id)}">
                <div class="order-header">
                  <div>
                    <span class="order-id">${escapeHtml(item.id)}</span>
                    <h4 class="order-client">${escapeHtml(item.client)}</h4>
                    <p class="ticket-meta">${escapeHtml(item.service)}</p>
                  </div>
                  <span class="priority-pill prio-${escapeHtml(item.priority)}">
                    ${escapeHtml(t.priorities[item.priority] || item.priority)}
                  </span>
                </div>

                ${
                  item.notes
                    ? `<p class="order-notes">${escapeHtml(item.notes)}</p>`
                    : ""
                }

                <div class="order-actions">
                  <select class="select-input order-status-select" aria-label="${t.statusLabel}">
                    ${statusOptions}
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
        <span class="module-tag">${t.cloudBadge}</span>
      </div>
      <p class="muted">${t.desc}</p>

      ${errorText ? `<div class="alert-box error">${escapeHtml(errorText)}</div>` : ""}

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
          <strong class="stat-value good">${completedCount}</strong>
        </div>
      </div>

      <div class="card-box">
        <h3 class="section-heading">${t.formTitle}</h3>
        ${noticeText ? `<div class="alert-box success">${escapeHtml(noticeText)}</div>` : ""}

        <form id="business-order-form" class="business-form">
          <div class="form-grid">
            <div class="field-group">
              <label for="order-client">${t.clientLabel}</label>
              <input
                type="text"
                id="order-client"
                class="text-input"
                placeholder="${t.clientPlaceholder}"
                required
              />
            </div>

            <div class="field-group">
              <label for="order-service">${t.serviceLabel}</label>
              <input
                type="text"
                id="order-service"
                class="text-input"
                placeholder="${t.servicePlaceholder}"
                required
              />
            </div>

            <div class="field-group">
              <label for="order-priority">${t.priorityLabel}</label>
              <select id="order-priority" class="select-input">
                <option value="high">${t.priorities.high}</option>
                <option value="medium" selected>${t.priorities.medium}</option>
                <option value="low">${t.priorities.low}</option>
              </select>
            </div>
          </div>

          <div class="field-group">
            <label for="order-notes">${t.notesLabel}</label>
            <textarea
              id="order-notes"
              class="textarea-input"
              rows="2"
              placeholder="${t.notesPlaceholder}"
            ></textarea>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn-primary" ${isSubmitting ? "disabled" : ""}>
              ${isSubmitting ? t.submittingBtn : t.submitBtn}
            </button>
          </div>
        </form>
      </div>

      <div class="orders-list">${ordersHtml}</div>
    `;

    bindEvents();
  }

  function bindEvents() {
    const form = container.querySelector("#business-order-form");
    const statusSelects = container.querySelectorAll(".order-status-select");
    const deleteBtns = container.querySelectorAll(".delete-order-btn");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      const client = container.querySelector("#order-client").value.trim();
      const service = container.querySelector("#order-service").value.trim();
      const priority = container.querySelector("#order-priority").value;
      const notes = container.querySelector("#order-notes").value.trim();

      if (!client || !service) return;

      const orderId = randomId("ORD");

      const newOrder = {
        id: orderId,
        client,
        service,
        priority,
        status: "new",
        notes,
        created_at: new Date().toISOString(),
      };

      isSubmitting = true;
      errorText = "";
      paint();

      try {
        await insertCloudOrder(newOrder);
        orders = await fetchCloudOrders();
        noticeText = `${t.addedMsg} ${orderId}`;
      } catch {
        errorText = t.cloudError;
      } finally {
        isSubmitting = false;
        paint();
      }
    });

    statusSelects.forEach((select) => {
      select.addEventListener("change", async (e) => {
        const card = e.target.closest(".order-card");
        const id = card?.dataset.id;
        const nextStatus = e.target.value;
        if (!id) return;

        try {
          errorText = "";
          await updateCloudOrderStatus(id, nextStatus);
          orders = await fetchCloudOrders();
          paint();
        } catch {
          errorText = t.cloudError;
          paint();
        }
      });
    });

    deleteBtns.forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const card = e.target.closest(".order-card");
        const id = card?.dataset.id;
        if (!id) return;

        try {
          errorText = "";
          await deleteCloudOrder(id);
          orders = await fetchCloudOrders();
          paint();
        } catch {
          errorText = t.cloudError;
          paint();
        }
      });
    });
  }

  initOrders();
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
