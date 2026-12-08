// E-mail / DNS passive check (used by the interactive checker AND the scheduled monitor).
import dns from "node:dns/promises";
import { analyzeMail } from "./mail-analysis.js";

const DKIM_SELECTORS = ["default", "google", "selector1", "selector2", "k1", "k2", "s1", "s2", "mail", "dkim", "smtp", "mandrill"];
const EMPTY = new Set(["ENODATA", "ENOTFOUND"]);
export class DomainNotFound extends Error {}

async function txt(name) {
  try {
    return (await dns.resolveTxt(name)).map((r) => r.join(""));
  } catch (err) {
    if (EMPTY.has(err.code)) return [];
    throw err;
  }
}
const soft = (p) => p.catch((err) => (EMPTY.has(err.code) ? [] : Promise.reject(err)));

async function dnssec(domain) {
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 4000);
    const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=A&do=1`, { signal: c.signal, headers: { accept: "application/dns-json" } });
    clearTimeout(t);
    if (!res.ok) return null;
    return (await res.json()).AD === true;
  } catch {
    return null;
  }
}

/** Throws DomainNotFound or a DNS error. */
export async function scanMail(domain) {
  try {
    await dns.resolveNs(domain);
  } catch (err) {
    if (EMPTY.has(err.code)) throw new DomainNotFound();
    throw err;
  }
  const [spf, dmarc, mtaSts, mx, caa, ds] = await Promise.all([
    txt(domain), txt(`_dmarc.${domain}`), txt(`_mta-sts.${domain}`), soft(dns.resolveMx(domain)), soft(dns.resolveCaa(domain)), dnssec(domain),
  ]);
  const dkim = await Promise.all(DKIM_SELECTORS.map(async (s) => ((await txt(`${s}._domainkey.${domain}`)).some((r) => /v=DKIM1|k=rsa|p=/i.test(r)) ? s : null)));
  const { findings, score } = analyzeMail({ spf, dmarc, mtaSts, caa, dnssec: ds, dkimFound: dkim.filter(Boolean) });
  return { target: domain, hasMx: mx.length > 0, score, findings, scannedAt: new Date().toISOString() };
}
