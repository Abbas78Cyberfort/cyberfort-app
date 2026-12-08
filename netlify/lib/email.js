// E-mail via Resend (https://resend.com). Needs env RESEND_API_KEY and MAIL_FROM (e.g. "Cyberfort <alerts@cyberfortit.se>").
export async function sendEmail({ to, subject, text, html }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) return { ok: false, reason: "not configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
    });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, reason: "network" };
  }
}
