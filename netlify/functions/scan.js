// Website security scan (passive) – HTTP wrapper around lib/web-scan.
import { isBlockedIp, assertPublicTarget, reply, guard } from "../lib/safenet.js";
import { scanWeb } from "../lib/web-scan.js";

export { isBlockedIp, assertPublicTarget };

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
    return reply(event, 200, await scanWeb(parsed));
  } catch (err) {
    const blocked = /not allowed|Too many redirects|Only|ENOTFOUND/.test(err.message + (err.code || ""));
    return reply(event, blocked ? 400 : 502, { error: blocked ? "This address cannot be scanned" : "Could not reach target website" });
  }
}
