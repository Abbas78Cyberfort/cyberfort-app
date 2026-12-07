// Security-header scanner. Hardened against SSRF:
//  - only http/https on ports 80/443, no credentials in URL
//  - hostname is resolved and every address must be public (no localhost, private, link-local, metadata)
//  - redirects are followed manually (max 4) and each hop is validated again
//  - strict timeout, body is never read, simple per-IP rate limit, no wildcard CORS
import dns from "node:dns/promises";
import net from "node:net";
import http from "node:http";
import https from "node:https";

const MAX_REDIRECTS = 4;
const TIMEOUT_MS = 6000;
const RATE_LIMIT = 10; // requests
const RATE_WINDOW_MS = 60_000;
const hits = new Map();

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export function isBlockedIp(ip) {
  const v = net.isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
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
  if (!host || host.toLowerCase() === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new Error("Host not allowed");
  }
  if (net.isIP(host)) {
    if (isBlockedIp(host)) throw new Error("Address not allowed");
    return { address: host, family: net.isIP(host) };
  }
  const addrs = await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isBlockedIp(a.address))) throw new Error("Address not allowed");
  return { address: addrs[0].address, family: addrs[0].family };
}

// Connect to the IP we already validated (no second DNS lookup => no DNS rebinding).
// Hostname stays in the URL so Host header, SNI and certificate checks still work.
function requestPinned(url, pinned) {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(
      url,
      {
        method: "GET",
        timeout: TIMEOUT_MS,
        headers: { "User-Agent": "Cyberfort-Scanner/1.2", Accept: "*/*" },
        lookup: (_host, opts, cb) =>
          opts && opts.all ? cb(null, [{ address: pinned.address, family: pinned.family }]) : cb(null, pinned.address, pinned.family),
      },
      (res) => {
        const out = { status: res.statusCode, headers: new Headers() };
        for (const [k, v] of Object.entries(res.headers)) out.headers.set(k, Array.isArray(v) ? v.join(", ") : String(v));
        res.destroy(); // never read the body
        resolve(out);
      }
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    req.end();
  });
}

function corsHeaders(event) {
  const origin = event.headers?.origin || event.headers?.Origin || "";
  const h = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Origin",
  };
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Headers"] = "Content-Type";
  }
  return h;
}

function rateLimited(event) {
  const ip = event.headers?.["x-nf-client-connection-ip"] || event.headers?.["x-forwarded-for"]?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > RATE_LIMIT;
}

const SECURITY_HEADERS = [
  { key: "strict-transport-security", label: "HSTS (Strict-Transport-Security)", weight: 25 },
  { key: "content-security-policy", label: "CSP (Content-Security-Policy)", weight: 25 },
  { key: "x-frame-options", label: "X-Frame-Options (Clickjacking)", weight: 15 },
  { key: "x-content-type-options", label: "X-Content-Type-Options (MIME Sniffing)", weight: 15 },
  { key: "referrer-policy", label: "Referrer-Policy", weight: 10 },
  { key: "permissions-policy", label: "Permissions-Policy", weight: 10 },
];

async function fetchValidated(startUrl) {
  let current = startUrl;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const pinned = await assertPublicTarget(current);
    const response = await requestPinned(current, pinned);
    const loc = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && loc) {
      current = new URL(loc, current);
      continue;
    }
    return { response, finalUrl: current };
  }
  throw new Error("Too many redirects");
}

export async function handler(event) {
  const headers = corsHeaders(event);

  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers, body: "" };
  if (event.httpMethod !== "GET") return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  if (rateLimited(event)) return { statusCode: 429, headers, body: JSON.stringify({ error: "Too many requests, try again in a minute" }) };

  const rawUrl = (event.queryStringParameters?.url || "").trim();
  if (!rawUrl || rawUrl.length > 300) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Missing or invalid target URL" }) };
  }

  let parsed;
  try {
    parsed = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid URL format" }) };
  }

  try {
    await assertPublicTarget(parsed);
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "This address cannot be scanned" }) };
  }

  try {
    const { response, finalUrl } = await fetchValidated(parsed);
    const isHttps = finalUrl.protocol === "https:";
    let score = 0;
    const checks = SECURITY_HEADERS.map((item) => {
      const val = response.headers.get(item.key);
      if (val) score += item.weight;
      return { name: item.label, present: Boolean(val), value: val ? val.slice(0, 120) : null };
    });
    if (!isHttps) score = Math.max(0, score - 30);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        target: parsed.hostname,
        finalUrl: finalUrl.toString(),
        status: response.status,
        isHttps,
        score,
        checks,
        scannedAt: new Date().toISOString(),
      }),
    };
  } catch (err) {
    const blocked = /not allowed|Too many redirects|Only/.test(err.message);
    return {
      statusCode: blocked ? 400 : 502,
      headers,
      body: JSON.stringify({ error: blocked ? "This address cannot be scanned" : "Could not reach target website" }),
    };
  }
}
