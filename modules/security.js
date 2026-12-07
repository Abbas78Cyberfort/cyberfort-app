const STORAGE_KEY = "cyberfort_security_checklist_v1";

const copy = {
  sv: {
    title: "Cyberfort Security",
    tag: "Enhet & Nätverk",
    desc: "Interaktiv säkerhetschecklista för enhet och nätverk samt grundläggande anslutningsstatus.",
    progressLabel: "Genomförd säkerhetschecklista",
    resetBtn: "Återställ checklista",
    envTitle: "Grundläggande session & nätverk",
    protocolLabel: "Anslutning",
    platformLabel: "Plattform",
    onlineLabel: "Nätverksläge",
    onlineYes: "Online",
    onlineNo: "Offline",
    checklistTitle: "Rekommenderade säkerhetssteg",
    items: [
      {
        id: "os-updates",
        title: "Håll operativsystem och appar uppdaterade",
        detail: "Installera säkerhetsuppdateringar löpande för att täppa till kända sårbarheter.",
      },
      {
        id: "mfa-enabled",
        title: "Aktivera multifaktorautentisering (MFA)",
        detail: "Använd autentiseringsapp eller säkerhetsnyckel på e-post, moln och adminkonton.",
      },
      {
        id: "password-manager",
        title: "Använd unika, starka lösenord och lösenordshanterare",
        detail: "Återanvänd aldrig samma lösenord på flera tjänster eller webbplatser.",
      },
      {
        id: "wifi-router",
        title: "Säkra Wi-Fi och nätverksrouter",
        detail: "Använd WPA2/WPA3, byt standardlösenord på routern och håll firmware uppdaterad.",
      },
      {
        id: "backups-tested",
        title: "Ha regelbundna och testade säkerhetskopior",
        detail: "Spara viktiga filer och konfigurationer på minst två oberoende platser.",
      },
    ],
  },
  en: {
    title: "Cyberfort Security",
    tag: "Device & Network",
    desc: "Interactive device and network hardening checklist plus baseline connection status.",
    progressLabel: "Checklist completion",
    resetBtn: "Reset checklist",
    envTitle: "Baseline Session & Network Info",
    protocolLabel: "Protocol",
    platformLabel: "Platform",
    onlineLabel: "Network state",
    onlineYes: "Online",
    onlineNo: "Offline",
    checklistTitle: "Recommended Security Controls",
    items: [
      {
        id: "os-updates",
        title: "Keep operating system and apps updated",
        detail: "Apply security patches promptly to reduce exposure to known vulnerabilities.",
      },
      {
        id: "mfa-enabled",
        title: "Enable Multi-Factor Authentication (MFA)",
        detail: "Protect email, cloud accounts, and admin panels with an authenticator or passkey.",
      },
      {
        id: "password-manager",
        title: "Use unique strong passwords with a password manager",
        detail: "Never reuse passwords across business or personal accounts.",
      },
      {
        id: "wifi-router",
        title: "Secure Wi-Fi and network router",
        detail: "Use WPA2/WPA3 encryption, change default admin credentials, and update firmware.",
      },
      {
        id: "backups-tested",
        title: "Maintain regular, tested backups",
        detail: "Keep critical data and configurations backed up across separate locations.",
      },
    ],
  },
};

function loadCheckedIds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCheckedIds(ids) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

export function renderSecurity(container, lang = "sv") {
  const t = copy[lang] || copy.sv;
  let checkedIds = loadCheckedIds();

  function paint() {
    const total = t.items.length;
    const done = t.items.filter((item) => checkedIds.includes(item.id)).length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    const protocol = window.location.protocol.replace(":", "").toUpperCase() || "UNKNOWN";
    const platform = navigator.platform || "Web";
    const isOnline = navigator.onLine ? t.onlineYes : t.onlineNo;

    const listHtml = t.items
      .map((item) => {
        const checked = checkedIds.includes(item.id);
        return `
          <label class="check-item ${checked ? "is-checked" : ""}">
            <input
              type="checkbox"
              class="security-check-input"
              value="${escapeHtml(item.id)}"
              ${checked ? "checked" : ""}
            />
            <span class="check-content">
              <strong>${escapeHtml(item.title)}</strong>
              <small>${escapeHtml(item.detail)}</small>
            </span>
          </label>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="module-header-row">
        <h2>${t.title}</h2>
        <span class="module-tag">${t.tag}</span>
      </div>
      <p class="muted">${t.desc}</p>

      <div class="card-box">
        <div class="progress-header">
          <strong>${t.progressLabel}: ${done} / ${total} (${pct}%)</strong>
          <button type="button" id="reset-security-btn" class="btn-secondary">${t.resetBtn}</button>
        </div>
        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" data-pct="${pct}"></div>
        </div>
      </div>

      <div class="card-box">
        <h3 class="section-heading">${t.envTitle}</h3>
        <div class="contact-grid">
          <div class="contact-item">
            <span class="stat-label">${t.protocolLabel}</span>
            <strong class="contact-text">${escapeHtml(protocol)}</strong>
          </div>
          <div class="contact-item">
            <span class="stat-label">${t.platformLabel}</span>
            <strong class="contact-text">${escapeHtml(platform)}</strong>
          </div>
          <div class="contact-item">
            <span class="stat-label">${t.onlineLabel}</span>
            <strong class="contact-text">${escapeHtml(isOnline)}</strong>
          </div>
        </div>
      </div>

      <div class="card-box">
        <h3 class="section-heading">${t.checklistTitle}</h3>
        <div class="checklist-stack">${listHtml}</div>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    const fill = container.querySelector(".progress-fill");
    if (fill) fill.style.width = `${Number(fill.dataset.pct) || 0}%`; // CSSOM is CSP-safe
    container.querySelectorAll(".security-check-input").forEach((input) => {
      input.addEventListener("change", (e) => {
        const id = e.target.value;
        if (e.target.checked) {
          if (!checkedIds.includes(id)) checkedIds.push(id);
        } else {
          checkedIds = checkedIds.filter((item) => item !== id);
        }
        saveCheckedIds(checkedIds);
        paint();
      });
    });

    const resetBtn = container.querySelector("#reset-security-btn");
    resetBtn.addEventListener("click", () => {
      checkedIds = [];
      saveCheckedIds(checkedIds);
      paint();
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
