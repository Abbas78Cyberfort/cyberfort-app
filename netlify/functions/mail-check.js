// E-mail & DNS security check (passive DNS lookups only).
import dns from "node:dns/promises";
import net from "node:net";
import { reply, guard } from "../../lib/safenet.js";
import { analyzeMail } from "../../lib/mail-analysis.js";
```[cite: 21]

const DKIM_SELECTORS = ["default", "google", "selector1", "selector2", "k1", "k2", "s1", "s2", "mail", "dkim", "smtp", "mandrill"];
const DOMAIN_RE = /^(?=.{3,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/i;

const EMPTY = new Set(["ENODATA", "ENOTFOUND"]);

// "no record" => [], but a real DNS failure must not be reported as "record missing"
async function txt(name) {
  try {
    const rows = await dns.resolveTxt(name);
    return rows.map((r) => r.join(""));
  } catch (err) {
    if (EMPTY.has(err.code)) return [];
    throw err;
  }
}

async function dnssec(domain) {
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 4000);
    const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=A&do=1`, { signal: c.signal, headers: { accept: "application/dns-json" } });
    clearTimeout(t);
    if (!res.ok) return null;
    const j = await res.json();
    return j.AD === true;
  } catch {
    return null;
  }
}

export async function handler(event) {
  const stop = guard(event, "mail", 8);
  if (stop) return stop;

  let domain = (event.queryStringParameters?.domain || "").trim().toLowerCase();
  domain = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
  if (!DOMAIN_RE.test(domain) || net.isIP(domain)) return reply(event, 400, { error: "Enter a valid domain, e.g. example.com" });

  let spfAll, dmarc, mtaSts, mx, caa, ds, dkimChecks;
  try {
    // the domain must exist at all
    try {
      await dns.resolveNs(domain);
    } catch (err) {
      if (EMPTY.has(err.code)) return reply(event, 404, { error: "Domain not found" });
      throw err;
    }
    const soft = (p) => p.catch((err) => (EMPTY.has(err.code) ? [] : Promise.reject(err)));
    [spfAll, dmarc, mtaSts, mx, caa, ds] = await Promise.all([
      txt(domain),
      txt(`_dmarc.${domain}`),
      txt(`_mta-sts.${domain}`),
      soft(dns.resolveMx(domain)),
      soft(dns.resolveCaa(domain)),
      dnssec(domain),
    ]);
    dkimChecks = await Promise.all(DKIM_SELECTORS.map(async (s) => ((await txt(`${s}._domainkey.${domain}`)).some((r) => /v=DKIM1|k=rsa|p=/i.test(r)) ? s : null)));
  } catch {
    return reply(event, 502, { error: "DNS lookup failed, please try again" });
  }

  const { findings, score } = analyzeMail({
    spf: spfAll,
    dmarc,
    mtaSts,
    caa,
    dnssec: ds,
    dkimFound: dkimChecks.filter(Boolean),
  });

  return reply(event, 200, { target: domain, hasMx: mx.length > 0, score, findings, scannedAt: new Date().toISOString() });
}
