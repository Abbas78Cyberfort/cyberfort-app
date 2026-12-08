// Full passive website scan (used by the interactive scanner AND the scheduled monitor).
import { assertPublicTarget, followRedirects, requestPinned } from "./safenet.js";
import { analyzeWeb } from "./web-analysis.js";

const TLS_ERRORS = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ALTNAME|ERR_TLS|DEPTH_ZERO/i;

async function tlsOfHost(httpsUrl) {
  try {
    const pinned = await assertPublicTarget(httpsUrl);
    return (await requestPinned(httpsUrl, pinned)).tls;
  } catch {
    return null;
  }
}

/** parsed: URL. Throws Error("... not allowed ...") for blocked targets, other errors for unreachable sites. */
export async function scanWeb(parsed) {
  await assertPublicTarget(parsed);
  const data = { now: Date.now(), tlsError: false, isHttps: false, headers: {}, setCookies: [], tls: null, httpRedirect: "unknown", securityTxt: null };
  let final = null;
  let hops = [];

  const httpsStart = new URL(parsed.toString());
  httpsStart.protocol = "https:";
  httpsStart.port = "";
  try {
    final = await followRedirects(httpsStart);
    hops = final.hops;
  } catch (err) {
    if (TLS_ERRORS.test(err.code || "") || TLS_ERRORS.test(err.message)) data.tlsError = true;
    else if (/not allowed|Too many redirects|Only/.test(err.message)) throw err;
    else {
      const httpStart = new URL(parsed.toString());
      httpStart.protocol = "http:";
      httpStart.port = "";
      final = await followRedirects(httpStart); // throws if the site is down
      hops = final.hops;
    }
  }

  if (final) {
    data.isHttps = final.finalUrl.protocol === "https:";
    data.headers = final.response.headers;
    data.setCookies = final.response.setCookies;
    data.tls = final.response.tls || (hops.length ? await tlsOfHost(httpsStart) : null);
  }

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

  if (data.isHttps) {
    try {
      const st = new URL("/.well-known/security.txt", final.finalUrl);
      const pinned = await assertPublicTarget(st);
      data.securityTxt = (await requestPinned(st, pinned)).status === 200;
    } catch {
      data.securityTxt = null;
    }
  }

  const { findings, score } = analyzeWeb(data);
  return {
    target: parsed.hostname,
    finalUrl: final ? final.finalUrl.toString() : null,
    status: final ? final.response.status : null,
    isHttps: data.isHttps,
    tls: data.tls ? { protocol: data.tls.protocol, issuer: data.tls.issuer, validTo: data.tls.validTo } : null,
    score,
    findings,
    scannedAt: new Date().toISOString(),
  };
}
