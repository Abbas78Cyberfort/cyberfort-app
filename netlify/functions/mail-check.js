// E-mail & DNS security check (passive DNS lookups only) – HTTP wrapper around lib/mail-scan.
import net from "node:net";
import { reply, guard } from "../lib/safenet.js";
import { scanMail, DomainNotFound } from "../lib/mail-scan.js";

const DOMAIN_RE = /^(?=.{3,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/i;

export async function handler(event) {
  const stop = guard(event, "mail", 8);
  if (stop) return stop;

  let domain = (event.queryStringParameters?.domain || "").trim().toLowerCase();
  domain = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
  if (!DOMAIN_RE.test(domain) || net.isIP(domain)) return reply(event, 400, { error: "Enter a valid domain, e.g. example.com" });
  try {
    return reply(event, 200, await scanMail(domain));
  } catch (err) {
    if (err instanceof DomainNotFound) return reply(event, 404, { error: "Domain not found" });
    return reply(event, 502, { error: "DNS lookup failed, please try again" });
  }
}
