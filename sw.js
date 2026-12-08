// Minimal offline shell. API calls (Supabase, /.netlify/functions) are NEVER cached.
const CACHE = "cyberfort-shell-v10";
const SHELL = ["/", "/index.html", "/styles.css", "/app.js", "/supabase-config.js", "/logo.png", "/manifest.webmanifest", "/privacy.html", "/privacy.js",
  "/modules/security.js", "/modules/client.js", "/modules/business.js", "/modules/academy.js", "/modules/account.js", "/modules/api.js", "/modules/history.js", "/modules/pdf.js", "/modules/report.js", "/modules/scan-account.js", "/modules/auth.js", "/modules/state.js", "/modules/findings-ui.js", "/modules/dashboard.js", "/modules/scan.js", "/modules/scan-web.js", "/modules/scan-mail.js", "/modules/scan-password.js", "/modules/scan-link.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/.netlify/")) return;
  // network first, fall back to cache when offline
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match("/index.html")))
  );
});
