// Builds ./www for Capacitor: copies the app and injects a Content-Security-Policy <meta>
// (the Netlify _headers file does not exist inside a native app).
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "www");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

const siteUrl = /SITE_URL\s*=\s*"([^"]+)"/.exec(read("modules/env.js"))[1];
const supabase = /SUPABASE_URL\s*=\s*"([^"]+)"/.exec(read("supabase-config.js"))[1];

const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data:",
  `connect-src 'self' ${siteUrl} ${supabase} https://api.pwnedpasswords.com`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join("; ");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const item of ["index.html", "privacy.html", "privacy.js", "app.js", "styles.css", "supabase-config.js", "logo.png", "icons", "modules"]) {
  fs.cpSync(path.join(root, item), path.join(out, item), { recursive: true });
}
for (const page of ["index.html", "privacy.html"]) {
  const file = path.join(out, page);
  let html = fs.readFileSync(file, "utf8");
  html = html
    .replace(/\s*<link rel="manifest"[^>]*>/, "") // no PWA manifest / service worker inside the store app
    .replace(/<meta charset="UTF-8"\s*\/?>/i, (m) => `${m}\n  <meta http-equiv="Content-Security-Policy" content="${csp}" />`);
  if (!html.includes("Content-Security-Policy")) throw new Error(`CSP injection failed for ${page}`);
  fs.writeFileSync(file, html);
}
console.log(`www ready (API: ${siteUrl}, DB: ${supabase})`);
