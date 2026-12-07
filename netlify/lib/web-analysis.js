// Pure analysis of collected website data -> findings. No network access here (unit-testable).
import { scoreFrom } from "./safenet.js";

const F = (id, severity, sv, en, fixSv, fixEn) => ({ id, severity, title: { sv, en }, fix: { sv: fixSv, en: fixEn } });

export function analyzeWeb(d) {
  const f = [];
  const h = d.headers || {};

  // ---- HTTPS / certificate
  if (d.tlsError) {
    f.push(F("tls-invalid", "high", "Ogiltigt eller opålitligt TLS-certifikat", "Invalid or untrusted TLS certificate",
      "Installera ett giltigt certifikat (t.ex. Let's Encrypt) som matchar domänen och hela kedjan.",
      "Install a valid certificate (e.g. Let's Encrypt) matching the domain with the full chain."));
  } else if (!d.isHttps) {
    f.push(F("no-https", "high", "Webbplatsen använder inte HTTPS", "The site does not use HTTPS",
      "Aktivera HTTPS och omdirigera all trafik dit.", "Enable HTTPS and redirect all traffic to it."));
  } else if (d.tls && d.tls.validTo) {
    const days = Math.floor((d.tls.validTo - d.now) / 86400000);
    if (days < 0) f.push(F("tls-expired", "high", "TLS-certifikatet har gått ut", "TLS certificate has expired", "Förnya certifikatet omedelbart.", "Renew the certificate immediately."));
    else if (days < 14) f.push(F("tls-expiring", "high", `Certifikatet går ut om ${days} dagar`, `Certificate expires in ${days} days`, "Förnya certifikatet nu och aktivera automatisk förnyelse.", "Renew now and enable auto-renewal."));
    else if (days < 30) f.push(F("tls-expiring", "medium", `Certifikatet går ut om ${days} dagar`, `Certificate expires in ${days} days`, "Planera förnyelse och aktivera automatisk förnyelse.", "Plan renewal and enable auto-renewal."));
    else f.push(F("tls-ok", "ok", `Giltigt certifikat (${days} dagar kvar)`, `Valid certificate (${days} days left)`, "", ""));
  }
  if (d.isHttps && d.httpRedirect === "none") {
    f.push(F("no-http-redirect", "medium", "HTTP omdirigeras inte till HTTPS", "HTTP is not redirected to HTTPS",
      "Lägg till en permanent (301) omdirigering från http:// till https://.", "Add a permanent (301) redirect from http:// to https://."));
  } else if (d.isHttps && d.httpRedirect === "ok") {
    f.push(F("http-redirect-ok", "ok", "HTTP omdirigeras till HTTPS", "HTTP redirects to HTTPS", "", ""));
  }

  // ---- headers
  const hsts = h["strict-transport-security"];
  if (d.isHttps) {
    if (!hsts) f.push(F("hsts-missing", "medium", "HSTS saknas", "HSTS is missing",
      "Lägg till Strict-Transport-Security: max-age=31536000; includeSubDomains", "Add Strict-Transport-Security: max-age=31536000; includeSubDomains"));
    else {
      const m = /max-age=(\d+)/i.exec(hsts);
      if (!m || Number(m[1]) < 15552000) f.push(F("hsts-weak", "low", "HSTS har kort giltighetstid", "HSTS max-age is short", "Sätt max-age till minst 15552000 (180 dagar).", "Set max-age to at least 15552000 (180 days)."));
      else f.push(F("hsts-ok", "ok", "HSTS är aktivt", "HSTS is enabled", "", ""));
    }
  }
  const csp = h["content-security-policy"];
  if (!csp) f.push(F("csp-missing", "medium", "Content-Security-Policy saknas", "Content-Security-Policy is missing",
    "Inför en CSP som begränsar var skript och resurser får laddas från (börja med default-src 'self').", "Add a CSP limiting where scripts/resources load from (start with default-src 'self')."));
  else if (/(script-src|default-src)[^;]*('unsafe-inline'|'unsafe-eval'|\s\*(\s|;|$))/i.test(csp))
    f.push(F("csp-weak", "low", "CSP är för tillåtande (unsafe-inline/eval eller *)", "CSP is too permissive (unsafe-inline/eval or *)",
      "Ta bort 'unsafe-inline'/'unsafe-eval' och jokertecken; använd nonce eller hash.", "Remove 'unsafe-inline'/'unsafe-eval' and wildcards; use nonces or hashes."));
  else f.push(F("csp-ok", "ok", "CSP är konfigurerad", "CSP is configured", "", ""));

  if (!h["x-frame-options"] && !/frame-ancestors/i.test(csp || ""))
    f.push(F("clickjacking", "low", "Skydd mot clickjacking saknas", "No clickjacking protection",
      "Lägg till X-Frame-Options: DENY eller CSP frame-ancestors 'none'.", "Add X-Frame-Options: DENY or CSP frame-ancestors 'none'."));
  if ((h["x-content-type-options"] || "").toLowerCase() !== "nosniff")
    f.push(F("nosniff", "low", "X-Content-Type-Options saknas", "X-Content-Type-Options is missing", "Lägg till X-Content-Type-Options: nosniff", "Add X-Content-Type-Options: nosniff"));
  if (!h["referrer-policy"])
    f.push(F("referrer", "low", "Referrer-Policy saknas", "Referrer-Policy is missing", "Lägg till Referrer-Policy: strict-origin-when-cross-origin", "Add Referrer-Policy: strict-origin-when-cross-origin"));
  if (!h["permissions-policy"])
    f.push(F("permissions", "info", "Permissions-Policy saknas", "Permissions-Policy is missing", "Begränsa webbläsarfunktioner (kamera, mikrofon, plats) som sidan inte behöver.", "Restrict browser features (camera, mic, location) the site does not need."));

  // ---- information disclosure
  const banner = [h.server, h["x-powered-by"]].filter(Boolean).join(" ");
  if (/\d+\.\d+/.test(banner))
    f.push(F("banner", "low", "Serverns versionsnummer avslöjas", "Server version number is disclosed", "Dölj versionsinformation i Server/X-Powered-By.", "Hide version information in Server/X-Powered-By."));

  // ---- cookies
  const cookies = d.setCookies || [];
  if (cookies.length) {
    const noSecure = d.isHttps && cookies.some((c) => !/;\s*secure/i.test(c));
    const noHttpOnly = cookies.some((c) => !/;\s*httponly/i.test(c));
    const noSameSite = cookies.some((c) => !/;\s*samesite=/i.test(c));
    if (noSecure) f.push(F("cookie-secure", "medium", "Cookies utan Secure-flagga", "Cookies without Secure flag", "Sätt Secure på alla cookies så att de aldrig skickas över HTTP.", "Set Secure on all cookies so they are never sent over HTTP."));
    if (noHttpOnly) f.push(F("cookie-httponly", "low", "Cookies utan HttpOnly-flagga", "Cookies without HttpOnly flag", "Sätt HttpOnly på sessions-cookies så skript inte kan läsa dem.", "Set HttpOnly on session cookies so scripts cannot read them."));
    if (noSameSite) f.push(F("cookie-samesite", "low", "Cookies utan SameSite", "Cookies without SameSite", "Sätt SameSite=Lax (eller Strict) för skydd mot CSRF.", "Set SameSite=Lax (or Strict) to protect against CSRF."));
  }

  // ---- security.txt
  if (d.securityTxt === false)
    f.push(F("security-txt", "info", "security.txt saknas", "security.txt is missing", "Publicera /.well-known/security.txt så att forskare vet hur de rapporterar sårbarheter.", "Publish /.well-known/security.txt so researchers know how to report vulnerabilities."));

  return { findings: f, score: scoreFrom(f) };
}
