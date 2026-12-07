// Pure analysis of e-mail / DNS records -> findings (unit-testable).
import { scoreFrom } from "./safenet.js";

const F = (id, severity, sv, en, fixSv, fixEn) => ({ id, severity, title: { sv, en }, fix: { sv: fixSv, en: fixEn } });

export function analyzeMail(d) {
  const f = [];

  // ---- SPF
  const spf = (d.spf || []).filter((r) => /^v=spf1(\s|$)/i.test(r));
  if (spf.length === 0) {
    f.push(F("spf-missing", "high", "SPF saknas", "SPF is missing", "Publicera en SPF-post, t.ex. v=spf1 include:<din-leverantör> -all", "Publish an SPF record, e.g. v=spf1 include:<your-provider> -all"));
  } else if (spf.length > 1) {
    f.push(F("spf-multiple", "high", "Flera SPF-poster (ogiltigt)", "Multiple SPF records (invalid)", "Slå ihop till en enda SPF-post.", "Merge into a single SPF record."));
  } else {
    const r = spf[0];
    const all = /(?:^|\s)([+\-~?]?)all\b/i.exec(r);
    if (!all) f.push(F("spf-noall", "medium", "SPF saknar avslutande 'all'", "SPF has no terminating 'all'", "Avsluta med -all (eller ~all under övergång).", "End with -all (or ~all during transition)."));
    else if (all[1] === "+" || all[1] === "?" || all[1] === "") {
      f.push(F("spf-open", "high", "SPF tillåter vem som helst att skicka som din domän", "SPF lets anyone send as your domain", "Byt till -all.", "Change to -all."));
    } else if (all[1] === "~") f.push(F("spf-soft", "low", "SPF använder ~all (softfail)", "SPF uses ~all (softfail)", "Byt till -all när du verifierat dina avsändare.", "Switch to -all once your senders are verified."));
    else f.push(F("spf-ok", "ok", "SPF med -all", "SPF with -all", "", ""));
    const lookups = (r.match(/\b(include:|a\b|mx\b|ptr\b|exists:|redirect=)/gi) || []).length;
    if (lookups > 10) f.push(F("spf-lookups", "medium", "SPF har fler än 10 DNS-uppslag", "SPF exceeds 10 DNS lookups", "Förenkla SPF (ta bort onödiga include).", "Simplify SPF (remove unneeded includes)."));
    if (/\bptr\b/i.test(r)) f.push(F("spf-ptr", "low", "SPF använder föråldrade 'ptr'", "SPF uses deprecated 'ptr'", "Ta bort ptr-mekanismen.", "Remove the ptr mechanism."));
  }

  // ---- DMARC
  const dmarc = (d.dmarc || []).filter((r) => /^v=DMARC1/i.test(r));
  if (dmarc.length === 0) {
    f.push(F("dmarc-missing", "high", "DMARC saknas", "DMARC is missing", "Publicera _dmarc-post: v=DMARC1; p=quarantine; rua=mailto:dmarc@dindomän", "Publish a _dmarc record: v=DMARC1; p=quarantine; rua=mailto:dmarc@yourdomain"));
  } else {
    const r = dmarc[0];
    const p = (/(?:^|;)\s*p=(\w+)/i.exec(r) || [])[1]?.toLowerCase();
    if (p === "none") f.push(F("dmarc-none", "medium", "DMARC har policy p=none (övervakar bara)", "DMARC policy is p=none (monitor only)", "Gå vidare till p=quarantine och sedan p=reject.", "Move to p=quarantine, then p=reject."));
    else if (p === "quarantine") f.push(F("dmarc-quarantine", "low", "DMARC använder p=quarantine", "DMARC uses p=quarantine", "Överväg p=reject för starkast skydd.", "Consider p=reject for the strongest protection."));
    else if (p === "reject") f.push(F("dmarc-ok", "ok", "DMARC med p=reject", "DMARC with p=reject", "", ""));
    const pct = /pct=(\d+)/i.exec(r);
    if (pct && Number(pct[1]) < 100) f.push(F("dmarc-pct", "low", `DMARC gäller bara ${pct[1]} % av mejlen`, `DMARC applies to only ${pct[1]}% of mail`, "Sätt pct=100.", "Set pct=100."));
    if (!/rua=/i.test(r)) f.push(F("dmarc-rua", "info", "DMARC saknar rapportadress (rua)", "DMARC has no report address (rua)", "Lägg till rua=mailto:... för att få rapporter.", "Add rua=mailto:... to receive reports."));
  }

  // ---- DKIM (selector unknown -> only a hint)
  if ((d.dkimFound || []).length) f.push(F("dkim-ok", "ok", `DKIM hittad (${d.dkimFound.join(", ")})`, `DKIM found (${d.dkimFound.join(", ")})`, "", ""));
  else f.push(F("dkim-unknown", "info", "DKIM kunde inte bekräftas med vanliga selektorer", "DKIM could not be confirmed with common selectors", "Kontrollera i din e-postleverantörs inställningar att DKIM är aktiverat.", "Check in your mail provider's settings that DKIM is enabled."));

  // ---- others
  if (!(d.mtaSts || []).some((r) => /^v=STSv1/i.test(r))) f.push(F("mta-sts", "info", "MTA-STS saknas", "MTA-STS is missing", "Inför MTA-STS för att tvinga krypterad mejlleverans.", "Add MTA-STS to enforce encrypted mail delivery."));
  if (!(d.caa || []).length) f.push(F("caa", "low", "CAA-post saknas", "CAA record is missing", "Lägg till CAA för att begränsa vilka som får utfärda certifikat för domänen.", "Add CAA to limit who may issue certificates for the domain."));
  if (d.dnssec === false) f.push(F("dnssec", "low", "DNSSEC är inte aktiverat", "DNSSEC is not enabled", "Aktivera DNSSEC hos din domänregistrar/DNS-leverantör.", "Enable DNSSEC at your registrar/DNS provider."));
  else if (d.dnssec === true) f.push(F("dnssec-ok", "ok", "DNSSEC är aktivt", "DNSSEC is enabled", "", ""));

  return { findings: f, score: scoreFrom(f) };
}
