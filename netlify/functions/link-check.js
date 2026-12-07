// Link safety heuristics + redirect chain (no page content is downloaded or executed).
import { followRedirects, reply, guard } from "../../lib/safenet.js";
import { analyzeLink } from "../../lib/link-analysis.js";

export async function handler(event) {
  const stop = guard(event, "link", 12);
  if (stop) return stop;

  const raw = (event.queryStringParameters?.url || "").trim();
  if (!raw || raw.length > 600) return reply(event, 400, { error: "Missing or invalid link" });

  let u;
  try {
    u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return reply(event, 400, { error: "Invalid link" });
  }
  if (!/^https?:$/.test(u.protocol)) return reply(event, 400, { error: "Only http/https links can be checked" });

  let hops = [];
  let reachable = true;
  // links with credentials or non-standard ports are analysed but never fetched
  if (!u.username && !u.password) {
    try {
      hops = (await followRedirects(u, { max: 6 })).hops;
    } catch (err) {
      reachable = !/not allowed|Only/.test(err.message) ? false : true;
      if (/not allowed|Only|Too many/.test(err.message)) hops = [];
    }
  }
  const { findings, risk } = analyzeLink(u.toString(), hops);
  return reply(event, 200, { input: u.toString(), hops, reachable, risk, findings, checkedAt: new Date().toISOString() });
}
