// Shared network-safety helpers for all Cyberfort functions.
// SSRF protection: public addresses only, ports 80/443, validated IP is pinned for the connection
// (no second DNS lookup => no DNS rebinding), redirects are followed manually and re-validated.
import dns from "node:dns/promises";
import net from "node:net";
import http from "node:http";
import https from "node:https";

export const TIMEOUT_MS = 6000;
export const MAX_REDIRECTS = 4;
const RATE_WINDOW_MS = 60_000;
const hits = new Map();

// Capacitor apps run from https://localhost (Android) and capacitor://localhost (iOS)
const ALLOWED_ORIGINS = ["https://localhost", "capacitor://localhost", ...(process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean)];

export function isBlockedIp(ip) {
  const v = net.isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (v === 6) {
    const l = ip.toLowerCase();
    if (l === "::" || l === "::1") return true;
    if (l.startsWith("::ffff:")) {
      const tail = l.slice(7);
      return net.isIP(tail) === 4 ? isBlockedIp(tail) : true;
    }
    return /^f[cd]/.test(l) || /^fe[89ab]/.test(l) || l.startsWith("ff") || l.startsWith("64:ff9b") || l.startsWith("2001:db8");
  }
  return true;
}

export async function assertPublicTarget(url) {
  if (!/^https?:$/.test(url.protocol)) throw new Error("Only http/https allowed");
  if (url.username || url.password) throw new Error("Credentials in URL not allowed");
  const port = url.port || (url.protocol === "https:" ? "443" : "80");
  if (port !== "80" && port !== "443") throw new Error("Only ports 80 and 443 are allowed");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host || host.toLowerCase() === "localhost" || /\.(localhost|internal|local)$/i.test(host)) throw new Error("Host not allowed");
  if (net.isIP(host)) {
    if (isBlockedIp(host)) throw new Error("Address not allowed");
    return { address: host, family: net.isIP(host) };
  }
  const addrs = await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isBlockedIp(a.address))) throw new Error("Address not allowed");
  return { address: addrs[0].address, family: addrs[0].family };
}

/** One GET to the pinned IP. Never reads the body. Returns status, headers, set-cookie list and TLS info. */
export function requestPinned(url, pinned, { method = "GET" } = {}) {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(
      url,
      {
        method,
        timeout: TIMEOUT_MS,
        headers: { "User-Agent": "Cyberfort-Scanner/2.0 (+https://cyberfortit.se)", Accept: "*/*" },
        lookup: (_h, opts, cb) =>
          opts && opts.all ? cb(null, [{ address: pinned.address, family: pinned.family }]) : cb(null, pinned.address, pinned.family),
      },
      (res) => {
        const headers = {};
        for (const [k, v] of Object.entries(res.headers)) if (k !== "set-cookie") headers[k] = Array.isArray(v) ? v.join(", ") : String(v);
        let tls = null;
        if (url.protocol === "https:" && res.socket && typeof res.socket.getPeerCertificate === "function") {
          const cert = res.socket.getPeerCertificate();
          tls = {
            protocol: res.socket.getProtocol ? res.socket.getProtocol() : null,
            validTo: cert && cert.valid_to ? Date.parse(cert.valid_to) : null,
            issuer: cert && cert.issuer ? cert.issuer.O || cert.issuer.CN || null : null,
          };
        }
        const out = { status: res.statusCode, headers, setCookies: res.headers["set-cookie"] || [], tls };
        res.destroy();
        resolve(out);
      }
    );
    req.on("timeout", () => req.destroy(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" })));
    req.on("error", reject);
    req.end();
  });
}

/** Follow redirects manually; every hop is validated and pinned. Returns hops and the last response. */
export async function followRedirects(startUrl, { max = MAX_REDIRECTS } = {}) {
  const hops = [];
  let current = startUrl;
  for (let i = 0; i <= max; i++) {
    const pinned = await assertPublicTarget(current);
    const response = await requestPinned(current, pinned);
    hops.push({ url: current.toString(), status: response.status });
    const loc = response.headers.location;
    if (response.status >= 300 && response.status < 400 && loc) {
      current = new URL(loc, current);
      continue;
    }
    return { hops, response, finalUrl: current };
  }
  throw new Error("Too many redirects");
}

export function corsHeaders(event) {
  const origin = event.headers?.origin || event.headers?.Origin || "";
  const h = { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", Vary: "Origin" };
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Headers"] = "Content-Type, Authorization";
  }
  return h;
}

export function rateLimited(event, bucket, limit = 10) {
  const ip = event.headers?.["x-nf-client-connection-ip"] || event.headers?.["x-forwarded-for"]?.split(",")[0]?.trim() || "unknown";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return list.length > limit;
}

export function reply(event, status, body) {
  return { statusCode: status, headers: corsHeaders(event), body: JSON.stringify(body) };
}

/** Standard guards for a GET function. Returns a response object when the request must stop. */
export function guard(event, bucket, limit) {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: corsHeaders(event), body: "" };
  if (event.httpMethod !== "GET") return reply(event, 405, { error: "Method not allowed" });
  if (rateLimited(event, bucket, limit)) return reply(event, 429, { error: "Too many requests, try again in a minute" });
  return null;
}

export const SEVERITY_WEIGHT = { high: 20, medium: 10, low: 4, info: 0, ok: 0 };

export function scoreFrom(findings) {
  const loss = findings.reduce((n, f) => n + (SEVERITY_WEIGHT[f.severity] || 0), 0);
  return Math.max(0, 100 - loss);
}
