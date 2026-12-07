// Pure heuristic analysis of a link and its redirect chain (unit-testable).
const F = (id, severity, sv, en) => ({ id, severity, title: { sv, en } });

const SHORTENERS = new Set(["bit.ly", "t.co", "tinyurl.com", "goo.gl", "ow.ly", "is.gd", "cutt.ly", "rebrand.ly", "buff.ly", "shorturl.at", "t.ly"]);
const RISKY_TLDS = new Set(["tk", "ml", "ga", "cf", "gq", "zip", "mov", "top", "click", "loan", "work", "rest", "country", "kim"]);
const BRANDS = {
  paypal: ["paypal.com"], microsoft: ["microsoft.com", "live.com", "office.com"], google: ["google.com", "google.se", "gmail.com"],
  apple: ["apple.com", "icloud.com"], amazon: ["amazon.com", "amazon.se"], facebook: ["facebook.com", "fb.com"],
  instagram: ["instagram.com"], netflix: ["netflix.com"], bankid: ["bankid.com"], swish: ["swish.nu"], dhl: ["dhl.com", "dhl.se"],
  postnord: ["postnord.se", "postnord.com"], skatteverket: ["skatteverket.se"], nordea: ["nordea.se", "nordea.com"],
  swedbank: ["swedbank.se"], handelsbanken: ["handelsbanken.se"], seb: ["seb.se"],
};

export function registrable(host) {
  const parts = host.toLowerCase().split(".");
  if (parts.length <= 2) return host.toLowerCase();
  const last2 = parts.slice(-2).join(".");
  return /^(co|com|org|net|gov|ac)\.[a-z]{2}$/.test(last2) ? parts.slice(-3).join(".") : last2;
}

function normalizeLeet(s) {
  return s.replace(/0/g, "o").replace(/1/g, "l").replace(/3/g, "e").replace(/5/g, "s").replace(/rn/g, "m").replace(/vv/g, "w");
}

export function analyzeLink(inputUrl, hops = []) {
  const f = [];
  let u;
  try { u = new URL(inputUrl); } catch { return { findings: [F("invalid", "high", "Ogiltig länk", "Invalid link")], risk: "high" }; }
  const host = u.hostname.toLowerCase();
  const final = hops.length ? new URL(hops[hops.length - 1].url) : u;

  if (u.username || u.password) f.push(F("userinfo", "high", "Länken innehåller användarnamn@ – ett vanligt trick för att dölja verklig adress", "Link contains user@ – a common trick to hide the real address"));
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) f.push(F("ip-host", "high", "Länken pekar på en IP-adress istället för ett domännamn", "Link points to an IP address instead of a domain name"));
  if (host.split(".").some((l) => l.startsWith("xn--"))) f.push(F("punycode", "high", "Domänen använder punycode (kan se ut som en annan adress)", "Domain uses punycode (may look like another address)"));
  if (u.protocol !== "https:") f.push(F("http", "medium", "Länken använder inte HTTPS", "Link does not use HTTPS"));
  const reg = registrable(host);
  if (SHORTENERS.has(reg)) f.push(F("shortener", "low", "Förkortad länk – målet är dolt", "Shortened link – the destination is hidden"));
  const tld = host.split(".").pop();
  if (RISKY_TLDS.has(tld)) f.push(F("tld", "medium", `Toppdomänen .${tld} är vanlig i nätfiske`, `The .${tld} TLD is common in phishing`));
  if (host.split(".").length - reg.split(".").length >= 3) f.push(F("subdomains", "low", "Ovanligt många underdomäner", "Unusually many subdomains"));

  // brand lookalikes (checked on every hostname in the chain)
  const hostsToCheck = new Set([host, ...hops.map((h) => new URL(h.url).hostname.toLowerCase())]);
  for (const hn of hostsToCheck) {
    const r = registrable(hn);
    const norm = normalizeLeet(hn);
    for (const [brand, official] of Object.entries(BRANDS)) {
      if (norm.includes(brand) && !official.includes(r)) {
        f.push(F("lookalike", "high", `Domänen ${hn} liknar "${brand}" men är inte deras officiella adress`, `Domain ${hn} resembles "${brand}" but is not their official address`));
        break;
      }
    }
  }

  if (hops.length >= 4) f.push(F("redirects", "low", `Många omdirigeringar (${hops.length - 1})`, `Many redirects (${hops.length - 1})`));
  if (hops.length && registrable(final.hostname) !== reg) f.push(F("domain-change", "info", `Länken leder till en annan domän: ${final.hostname}`, `The link leads to a different domain: ${final.hostname}`));

  const risk = f.some((x) => x.severity === "high") ? "high" : f.some((x) => x.severity === "medium") ? "medium" : f.some((x) => x.severity === "low") ? "low" : "none";
  return { findings: f, risk };
}
