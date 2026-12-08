// Domain ownership check: looks for TXT  _cyberfort-verify.<domain>  =  cyberfort-verify=<token>
// The token belongs to the signed-in user's own row (read with THEIR JWT, so RLS applies).
// Marking the domain verified goes through a DB function that needs VERIFY_SECRET (known only to this function).
import dns from "node:dns/promises";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../../supabase-config.js";
import { corsHeaders, rateLimited } from "../lib/safenet.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (event, status, body) => ({ statusCode: status, headers: corsHeaders(event), body: JSON.stringify(body) });

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: corsHeaders(event), body: "" };
  if (event.httpMethod !== "POST") return json(event, 405, { error: "Method not allowed" });
  if (rateLimited(event, "verify", 10)) return json(event, 429, { error: "Too many requests, try again in a minute" });

  const auth = event.headers?.authorization || event.headers?.Authorization || "";
  if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth)) return json(event, 401, { error: "Not signed in" });

  let id;
  try { id = JSON.parse(event.body || "{}").id; } catch { /* ignore */ }
  if (!UUID.test(id || "")) return json(event, 400, { error: "Invalid request" });

  const secret = process.env.VERIFY_SECRET;
  if (!secret) return json(event, 500, { error: "Verification is not configured" });

  const headers = { apikey: SUPABASE_ANON_KEY, Authorization: auth, "Content-Type": "application/json" };

  // 1) own row only (RLS)
  const rowRes = await fetch(`${SUPABASE_URL}/rest/v1/domains?id=eq.${id}&select=domain,verify_token,verified_at`, { headers });
  if (!rowRes.ok) return json(event, 401, { error: "Not signed in" });
  const row = (await rowRes.json())[0];
  if (!row) return json(event, 404, { error: "Domain not found" });
  if (row.verified_at) return json(event, 200, { verified: true });

  // 2) DNS TXT
  let records = [];
  try {
    records = (await dns.resolveTxt(`_cyberfort-verify.${row.domain}`)).map((r) => r.join("").trim());
  } catch (err) {
    if (!["ENODATA", "ENOTFOUND"].includes(err.code)) return json(event, 502, { error: "DNS lookup failed, please try again" });
  }
  if (!records.includes(`cyberfort-verify=${row.verify_token}`)) return json(event, 200, { verified: false });

  // 3) mark verified (needs the secret)
  const mark = await fetch(`${SUPABASE_URL}/rest/v1/rpc/mark_domain_verified`, {
    method: "POST",
    headers,
    body: JSON.stringify({ p_id: id, p_secret: secret }),
  });
  if (!mark.ok) return json(event, 500, { error: "Could not save verification" });
  return json(event, 200, { verified: true });
}
