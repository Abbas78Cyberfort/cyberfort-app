const copy = {
  sv: {
    title: "Cyberfort Scanner",
    tag: "Molnskanner",
    desc: "Kontrollera HTTPS och viktiga säkerhetshuvuden på en webbplats via molnet.",
    placeholder: "Ange domän, t.ex. cyberfortit.se",
    btnIdle: "Starta skanning",
    btnLoading: "Skannar...",
    invalidUrl: "Ange en giltig domän eller webbadress.",
    errorPrefix: "Kunde inte slutföra skanningen:",
    scoreLabel: "Poäng för säkerhetshuvuden",
    httpsLabel: "HTTPS-status",
    httpsOk: "Aktiv (Krypterad)",
    httpsFail: "Saknas (Osäker)",
    httpStatus: "HTTP-status",
    headerCol: "Säkerhetshuvud",
    statusCol: "Status",
    present: "Aktiv",
    missing: "Saknas",
  },
  en: {
    title: "Cyberfort Scanner",
    tag: "Cloud Scanner",
    desc: "Inspect HTTPS and critical HTTP security headers of a website via cloud function.",
    placeholder: "Enter domain, e.g. cyberfortit.se",
    btnIdle: "Run Scan",
    btnLoading: "Scanning...",
    invalidUrl: "Please enter a valid domain or URL.",
    errorPrefix: "Scan failed:",
    scoreLabel: "Security Header Score",
    httpsLabel: "HTTPS Status",
    httpsOk: "Enabled (Encrypted)",
    httpsFail: "Missing (Unencrypted)",
    httpStatus: "HTTP Status",
    headerCol: "Security Header",
    statusCol: "Status",
    present: "Present",
    missing: "Missing",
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

    <form id="scanner-form" class="scanner-form">
      <input
        type="text"
        id="scanner-input"
        class="text-input"
        placeholder="${t.placeholder}"
        required
      />
      <button type="submit" id="scanner-submit" class="btn-primary">
        ${t.btnIdle}
      </button>
    </form>

    <div id="scanner-output"></div>
  `;

  const form = container.querySelector("#scanner-form");
  const input = container.querySelector("#scanner-input");
  const submitBtn = container.querySelector("#scanner-submit");
  const output = container.querySelector("#scanner-output");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const target = input.value.trim();
    if (!target) {
      output.innerHTML = `<div class="alert-box error">${t.invalidUrl}</div>`;
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = t.btnLoading;
    output.innerHTML = "";

    try {
      const res = await fetch(`/.netlify/functions/scan?url=${encodeURIComponent(target)}`);
      const data = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.details || data.error || "Unknown error");
      }

      const scoreClass = data.score >= 75 ? "good" : data.score >= 45 ? "warn" : "bad";

      const rowsHtml = data.checks
        .map(
          (item) => `
          <tr>
            <td>
              <strong>${item.name}</strong>
              ${item.value ? `<div class="header-val">${escapeHtml(item.value)}</div>` : ""}
            </td>
            <td>
              <span class="badge ${item.present ? "badge-ok" : "badge-miss"}">
                ${item.present ? t.present : t.missing}
              </span>
            </td>
          </tr>
        `
        )
        .join("");

      output.innerHTML = `
        <div class="score-ring-wrap card-box">
          <svg class="score-ring ${scoreClass}" viewBox="0 0 120 120" role="img" aria-label="${t.scoreLabel} ${Number(data.score)} / 100">
            <circle class="ring-bg" cx="60" cy="60" r="52" />
            <circle class="ring-fg" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${Math.max(0, Math.min(100, Number(data.score)))} 100" transform="rotate(-90 60 60)" />
            <text x="60" y="58" class="ring-num" text-anchor="middle">${Number(data.score)}</text>
            <text x="60" y="76" class="ring-sub" text-anchor="middle">/ 100</text>
          </svg>
          <div class="ring-label">${t.scoreLabel}</div>
        </div>
        <div class="scan-summary">
          <div class="stat-card">
            <span class="stat-label">${t.httpsLabel}</span>
            <strong class="stat-value ${data.isHttps ? "good" : "bad"}">
              ${data.isHttps ? t.httpsOk : t.httpsFail}
            </strong>
          </div>
          <div class="stat-card">
            <span class="stat-label">${t.httpStatus}</span>
            <strong class="stat-value">${data.status}</strong>
          </div>
        </div>

        <div class="card-box table-wrap">
          <table class="scan-table">
            <thead>
              <tr>
                <th>${t.headerCol}</th>
                <th>${t.statusCol}</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
    } catch (err) {
      output.innerHTML = `<div class="alert-box error">${t.errorPrefix} ${escapeHtml(err.message)}</div>`;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = t.btnIdle;
    }
  });
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
