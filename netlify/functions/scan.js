// Website security scan (passive): HTTPS/TLS, redirects, headers, cookies, security.txt.
import { assertPublicTarget, isBlockedIp, followRedirects, requestPinned, reply, guard } from "../../lib/safenet.js";
import { analyzeWeb } from "../../lib/web-analysis.js";
```[cite: 23]

export { isBlockedIp, assertPublicTarget };

const TLS_ERRORS = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ALTNAME|ERR_TLS|DEPTH_ZERO/i;

export async function handler(event) {
  const stop = guard(event, "scan", 8);
  if (stop) return stop;

  const rawUrl = (event.queryStringParameters?.url || "").trim();
  if (!rawUrl || rawUrl.length > 300) return reply(event, 400, { error: "Missing or invalid target URL" });

  let parsed;
  try {
    parsed = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
  } catch {
    return reply(event, 400, { error: "Invalid URL format" });
  }
  try {
    await assertPublicTarget(parsed);
  } catch {
    return reply(event, 400, { error: "This address cannot be scanned" });
  }

  const data = { now: Date.now(), tlsError: false, isHttps: false, headers: {}, setCookies: [], tls: null, httpRedirect: "unknown", securityTxt: null };
  let final = null;
  let hops = [];

  try {
    const httpsStart = new URL(parsed.toString());
    httpsStart.protocol = "https:";
    httpsStart.port = "";
    try {
      const r = await followRedirects(httpsStart);
      final = r;
      hops = r.hops;
    } catch (err) {
      if (TLS_ERRORS.test(err.code || "") || TLS_ERRORS.test(err.message)) data.tlsError = true;
      else if (/not allowed|Too many redirects|Only/.test(err.message)) throw err;
      else {
        // HTTPS unreachable: fall back to plain HTTP so we can report that
        const httpStart = new URL(parsed.toString());
        httpStart.protocol = "http:";
        httpStart.port = "";
        final = await followRedirects(httpStart);
        hops = final.hops;
      }
    }

    if (final) {
      data.isHttps = final.finalUrl.protocol === "https:";
      data.headers = final.response.headers;
      data.setCookies = final.response.setCookies;
      const firstHttps = hops.length ? await tlsOfHost(httpsStart) : null;
      data.tls = final.response.tls || firstHttps;
    }

    // HTTP -> HTTPS redirect check (only the first hop, not followed)
    try {
      const httpUrl = new URL(parsed.toString());
      httpUrl.protocol = "http:";
      httpUrl.port = "";
      const pinned = await assertPublicTarget(httpUrl);
      const resp = await requestPinned(httpUrl, pinned);
      const loc = resp.headers.location || "";
      data.httpRedirect = resp.status >= 300 && resp.status < 400 && /^https:/i.test(new URL(loc, httpUrl).toString()) ? "ok" : "none";
    } catch {
      data.httpRedirect = "unknown";
    }

    // security.txt
    if (data.isHttps) {
      try {
        const st = new URL("/.well-known/security.txt", final.finalUrl);
        const pinned = await assertPublicTarget(st);
        const resp = await requestPinned(st, pinned);
        data.securityTxt = resp.status === 200;
      } catch {
        data.securityTxt = null;
      }
    }
  } catch (err) {
    const blocked = /not allowed|Too many redirects|Only/.test(err.message);
    return reply(event, blocked ? 400 : 502, { error: blocked ? "This address cannot be scanned" : "Could not reach target website" });
  }

  const { findings, score } = analyzeWeb(data);
  return reply(event, 200, {
    target: parsed.hostname,
    finalUrl: final ? final.finalUrl.toString() : null,
    status: final ? final.response.status : null,
    isHttps: data.isHttps,
    tls: data.tls ? { protocol: data.tls.protocol, issuer: data.tls.issuer, validTo: data.tls.validTo } : null,
    score,
    findings,
    scannedAt: new Date().toISOString(),
  });
}

async function tlsOfHost(httpsUrl) {
  try {
    const u = new URL(httpsUrl.toString());
    const pinned = await assertPublicTarget(u);
    const r = await requestPinned(u, pinned);
    return r.tls;
  } catch {
    return null;
  }
}
