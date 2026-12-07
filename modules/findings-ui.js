// Shared rendering helpers for scan results. Every dynamic string is escaped.
export function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function scoreClass(score) {
  return score >= 75 ? "good" : score >= 45 ? "warn" : "bad";
}

export function ring(score, label) {
  const s = Math.max(0, Math.min(100, Number(score) || 0));
  return `
    <div class="score-ring-wrap card-box">
      <svg class="score-ring ${scoreClass(s)}" viewBox="0 0 120 120" role="img" aria-label="${esc(label)} ${s} / 100">
        <circle class="ring-bg" cx="60" cy="60" r="52" />
        <circle class="ring-fg" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="${s} 100" transform="rotate(-90 60 60)" />
        <text x="60" y="58" class="ring-num" text-anchor="middle">${s}</text>
        <text x="60" y="76" class="ring-sub" text-anchor="middle">/ 100</text>
      </svg>
      <div class="ring-label">${esc(label)}</div>
    </div>`;
}

const SEV = {
  sv: { high: "HÖG", medium: "MEDEL", low: "LÅG", info: "INFO", ok: "OK" },
  en: { high: "HIGH", medium: "MEDIUM", low: "LOW", info: "INFO", ok: "OK" },
};

function item(f, lang) {
  const t = (f.title && (f.title[lang] || f.title.sv)) || "";
  const fix = f.fix ? f.fix[lang] || f.fix.sv : "";
  return `
    <li class="finding sev-${esc(f.severity)}">
      <span class="sev-pill">${SEV[lang][f.severity] || ""}</span>
      <div>
        <strong>${esc(t)}</strong>
        ${fix ? `<p class="fix">${esc(fix)}</p>` : ""}
      </div>
    </li>`;
}

export function findingsHtml(findings, lang, copy) {
  const problems = findings.filter((f) => ["high", "medium", "low"].includes(f.severity));
  const info = findings.filter((f) => f.severity === "info");
  const ok = findings.filter((f) => f.severity === "ok");
  return `
    <div class="card-box">
      <h3 class="section-heading">${esc(copy.issues)} (${problems.length})</h3>
      ${problems.length ? `<ul class="findings">${problems.map((f) => item(f, lang)).join("")}</ul>` : `<p class="muted">${esc(copy.noIssues)}</p>`}
    </div>
    ${info.length ? `<details class="card-box"><summary>${esc(copy.tips)} (${info.length})</summary><ul class="findings">${info.map((f) => item(f, lang)).join("")}</ul></details>` : ""}
    ${ok.length ? `<details class="card-box"><summary>${esc(copy.passed)} (${ok.length})</summary><ul class="findings">${ok.map((f) => item(f, lang)).join("")}</ul></details>` : ""}`;
}

export function errorMessage(status, copy) {
  if (status === 429) return copy.tooMany;
  if (status === 400 || status === 404) return copy.badTarget;
  return copy.failed;
}

export function normalizeDomainInput(v) {
  return v.trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "").replace(/^www\./i, "");
}
