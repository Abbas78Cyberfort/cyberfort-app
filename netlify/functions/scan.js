export async function handler(event) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  const rawUrl = (event.queryStringParameters?.url || "").trim();
  if (!rawUrl) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: "Missing target URL" }),
    };
  }

  let targetUrl = rawUrl;
  if (!/^https?:\/\//i.test(targetUrl)) {
    targetUrl = `https://${targetUrl}`;
  }

  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: "Invalid URL format" }),
    };
  }

  const securityHeadersList = [
    {
      key: "strict-transport-security",
      label: "HSTS (Strict-Transport-Security)",
      weight: 25,
    },
    {
      key: "content-security-policy",
      label: "CSP (Content-Security-Policy)",
      weight: 25,
    },
    {
      key: "x-frame-options",
      label: "X-Frame-Options (Clickjacking)",
      weight: 15,
    },
    {
      key: "x-content-type-options",
      label: "X-Content-Type-Options (MIME Sniffing)",
      weight: 15,
    },
    {
      key: "referrer-policy",
      label: "Referrer-Policy",
      weight: 10,
    },
    {
      key: "permissions-policy",
      label: "Permissions-Policy",
      weight: 10,
    },
  ];

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Cyberfort-Scanner/1.0",
      },
    });

    clearTimeout(timeout);

    const finalUrl = response.url || parsed.toString();
    const isHttps = finalUrl.startsWith("https://");
    let score = 0;

    const checks = securityHeadersList.map((item) => {
      const val = response.headers.get(item.key);
      const present = Boolean(val);
      if (present) score += item.weight;
      return {
        name: item.label,
        present,
        value: val ? val.slice(0, 120) : null,
      };
    });

    if (!isHttps) {
      score = Math.max(0, score - 30);
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        target: parsed.hostname,
        finalUrl,
        status: response.status,
        isHttps,
        score,
        checks,
        scannedAt: new Date().toISOString(),
      }),
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({
        error: "Could not reach target website",
        details: err.name === "AbortError" ? "Request timed out" : err.message,
      }),
    };
  }
}
