import { Pdf, PDF_PAGE } from "./pdf.js";

const { W, M } = PDF_PAGE;
const T = {
  sv: {
    title: "Säkerhetsrapport", domain: "Domän", date: "Datum", owner: "Ägarskap", verified: "Verifierad ägare (DNS)", unverified: "Ej verifierad ägare",
    summary: "Sammanfattning", web: "Webbsäkerhet", mail: "E-post & DNS", none: "Ingen kontroll gjord", issues: "Problem att åtgärda", noIssues: "Inga problem hittades.",
    tips: "Tips", fix: "Åtgärd", sev: { high: "HÖG", medium: "MEDEL", low: "LÅG", info: "INFO" },
    disclaimer: "Rapporten bygger på passiva kontroller av publika inställningar (HTTPS, certifikat, säkerhetshuvuden, cookies, SPF/DMARC/DKIM m.m.) vid angivet datum. Den ersätter inte ett penetrationstest eller en fullständig säkerhetsgranskning.",
    contact: "Behöver du hjälp att åtgärda detta? Kontakta Cyberfort IT: info@cyberfortit.se",
  },
  en: {
    title: "Security report", domain: "Domain", date: "Date", owner: "Ownership", verified: "Verified owner (DNS)", unverified: "Owner not verified",
    summary: "Summary", web: "Website security", mail: "E-mail & DNS", none: "No check run", issues: "Issues to fix", noIssues: "No issues found.",
    tips: "Tips", fix: "Fix", sev: { high: "HIGH", medium: "MEDIUM", low: "LOW", info: "INFO" },
    disclaimer: "This report is based on passive checks of public settings (HTTPS, certificate, security headers, cookies, SPF/DMARC/DKIM etc.) at the stated date. It does not replace a penetration test or a full security review.",
    contact: "Need help fixing this? Contact Cyberfort IT: info@cyberfortit.se",
  },
};
const COLOR = { high: [0.85, 0.15, 0.25], medium: [0.8, 0.55, 0.05], low: [0.1, 0.5, 0.85], info: [0.4, 0.45, 0.5] };

function scoreColor(s) { return s >= 75 ? [0.1, 0.65, 0.4] : s >= 45 ? [0.85, 0.6, 0.05] : [0.85, 0.15, 0.25]; }

/** web / mail: { score, findings, created_at } | null */
export function buildReport({ domain, verified, web, mail, lang = "sv", now = new Date() }) {
  const t = T[lang] || T.sv;
  const pdf = new Pdf();
  const p = pdf.cur;
  pdf.rect(0, 842 - 90, W, 90, [0.01, 0.04, 0.09]);
  pdf.textAt(M, 842 - 40, "CYBERFORT IT", { size: 18, bold: true, color: [0.18, 0.7, 1] });
  pdf.textAt(M, 842 - 62, t.title.toUpperCase(), { size: 11, bold: true, color: [1, 1, 1] });
  p.y = 842 - 120;

  pdf.para(domain, { size: 20, bold: true, gap: 6 });
  pdf.para(`${t.date}: ${now.toISOString().slice(0, 10)}   |   ${t.owner}: ${verified ? t.verified : t.unverified}`, { size: 10, color: [0.35, 0.4, 0.45], gap: 14 });

  pdf.para(t.summary, { size: 13, bold: true, gap: 6 });
  for (const [label, scan] of [[t.web, web], [t.mail, mail]]) {
    pdf.need(26);
    pdf.cur.y -= 16;
    pdf.textAt(M, pdf.cur.y, label, { size: 11, bold: true });
    if (scan) {
      pdf.rect(M + 150, pdf.cur.y - 2, 220, 10, [0.9, 0.92, 0.95]);
      pdf.rect(M + 150, pdf.cur.y - 2, Math.max(2, 2.2 * scan.score), 10, scoreColor(scan.score));
      pdf.textAt(M + 380, pdf.cur.y, `${scan.score}/100`, { size: 11, bold: true, color: scoreColor(scan.score) });
    } else pdf.textAt(M + 150, pdf.cur.y, t.none, { size: 10, color: [0.5, 0.5, 0.5] });
    pdf.cur.y -= 8;
  }
  pdf.space(10);

  for (const [label, scan] of [[t.web, web], [t.mail, mail]]) {
    if (!scan) continue;
    pdf.para(`${label} - ${t.issues}`, { size: 13, bold: true, gap: 6 });
    const probs = scan.findings.filter((f) => ["high", "medium", "low"].includes(f.severity));
    const infos = scan.findings.filter((f) => f.severity === "info");
    if (!probs.length) pdf.para(t.noIssues, { size: 10, color: [0.1, 0.55, 0.35] });
    for (const f of probs) {
      pdf.need(34);
      pdf.para(`[${t.sev[f.severity]}] ${f.title[lang] || f.title.sv}`, { size: 10.5, bold: true, color: COLOR[f.severity], gap: 1 });
      const fix = f.fix && (f.fix[lang] || f.fix.sv);
      if (fix) pdf.para(`${t.fix}: ${fix}`, { size: 9.5, indent: 12, color: [0.25, 0.3, 0.35], gap: 6 });
    }
    if (infos.length) {
      pdf.para(t.tips, { size: 10.5, bold: true, color: COLOR.info, gap: 2 });
      for (const f of infos) pdf.para(`- ${f.title[lang] || f.title.sv}`, { size: 9.5, indent: 12, color: [0.35, 0.4, 0.45], gap: 2 });
    }
    pdf.space(10);
  }

  pdf.space(6);
  pdf.para(t.disclaimer, { size: 8.5, color: [0.4, 0.45, 0.5], gap: 8 });
  pdf.para(t.contact, { size: 10, bold: true });
  return pdf.bytes();
}

export function downloadPdf(bytes, filename) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
