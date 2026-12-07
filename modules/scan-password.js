import { esc } from "./findings-ui.js";
import { saveResult } from "./state.js";

const copy = {
  sv: {
    desc: "Kontrollera om ett lösenord förekommit i kända dataläckor och hur starkt det är. Lösenordet lämnar aldrig din enhet – bara de fem första tecknen i dess hash skickas (k-anonymitet via Have I Been Pwned).",
    label: "Lösenord", show: "Visa", hide: "Dölj", check: "Kontrollera läckor", checking: "Kontrollerar…",
    strength: ["Mycket svagt", "Svagt", "Okej", "Starkt", "Mycket starkt"],
    leaked: (n) => `Detta lösenord har setts ${n.toLocaleString("sv-SE")} gånger i dataläckor. Använd det aldrig.`,
    clean: "Inte funnet i kända läckor. Det betyder inte att det är säkert – använd unika lösenord och MFA.",
    failed: "Kunde inte kontrollera just nu. Försök igen.",
    genTitle: "Skapa starkt lösenord", gen: "Generera", copy: "Kopiera", copied: "Kopierat", length: "Längd",
    tip: "Tips: använd en lösenordshanterare och aktivera MFA.",
  },
  en: {
    desc: "Check whether a password has appeared in known data breaches and how strong it is. The password never leaves your device – only the first five characters of its hash are sent (k-anonymity via Have I Been Pwned).",
    label: "Password", show: "Show", hide: "Hide", check: "Check for leaks", checking: "Checking…",
    strength: ["Very weak", "Weak", "Fair", "Strong", "Very strong"],
    leaked: (n) => `This password has been seen ${n.toLocaleString("en-GB")} times in data breaches. Never use it.`,
    clean: "Not found in known breaches. That does not make it safe – use unique passwords and MFA.",
    failed: "Could not check right now. Try again.",
    genTitle: "Generate a strong password", gen: "Generate", copy: "Copy", copied: "Copied", length: "Length",
    tip: "Tip: use a password manager and enable MFA.",
  },
};

const COMMON = ["password", "lösenord", "losenord", "qwerty", "admin", "welcome", "sverige", "sommar", "summer", "letmein", "123456", "iloveyou"];

export function estimateBits(pw) {
  if (!pw) return 0;
  let pool = 0;
  if (/[a-zåäö]/.test(pw)) pool += 29;
  if (/[A-ZÅÄÖ]/.test(pw)) pool += 29;
  if (/\d/.test(pw)) pool += 10;
  if (/[^A-Za-z0-9åäöÅÄÖ]/.test(pw)) pool += 33;
  let bits = pw.length * Math.log2(pool || 1);
  if (new Set(pw).size <= Math.max(2, pw.length / 4)) bits *= 0.4;
  if (/(.)\1{2,}/.test(pw)) bits -= 8;
  if (/(0123|1234|2345|3456|abcd|bcde|qwer|asdf|zxcv)/i.test(pw)) bits -= 12;
  if (COMMON.some((w) => pw.toLowerCase().includes(w))) bits -= 20;
  return Math.max(0, bits);
}

export function strengthLevel(bits) {
  return bits < 28 ? 0 : bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
}

async function sha1Hex(text) {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export async function pwnedCount(password) {
  const hash = await sha1Hex(password);
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`);
  if (!res.ok) throw new Error("http");
  const text = await res.text();
  for (const line of text.split("\n")) {
    const [s, c] = line.trim().split(":");
    if (s === suffix) return Number(c) || 0;
  }
  return 0;
}

export function generatePassword(len = 20) {
  const sets = ["abcdefghijkmnopqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789", "!@#$%^&*-_=+?"];
  const all = sets.join("");
  const rand = (n) => {
    const max = Math.floor(0x100000000 / n) * n;
    const a = new Uint32Array(1);
    do { crypto.getRandomValues(a); } while (a[0] >= max);
    return a[0] % n;
  };
  const chars = sets.map((s) => s[rand(s.length)]); // at least one of each class
  while (chars.length < len) chars.push(all[rand(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = rand(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join("");
}

export function mountPassword(el, lang) {
  const t = copy[lang] || copy.sv;
  el.innerHTML = `
    <p class="muted">${t.desc}</p>
    <div class="card-box">
      <div class="field-group">
        <label for="pw-input">${t.label}</label>
        <div class="pw-row">
          <input id="pw-input" class="text-input" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="128" />
          <button type="button" class="btn-secondary" id="pw-toggle">${t.show}</button>
        </div>
      </div>
      <div class="meter" aria-hidden="true"><div class="meter-fill" id="pw-meter" data-pct="0"></div></div>
      <p class="muted small" id="pw-level" aria-live="polite">&nbsp;</p>
      <div class="form-actions"><button type="button" class="btn-primary" id="pw-check">${t.check}</button></div>
      <div id="pw-out" aria-live="polite"></div>
    </div>
    <div class="card-box">
      <h3 class="section-heading">${t.genTitle}</h3>
      <div class="pw-row">
        <input id="gen-out" class="text-input" type="text" readonly aria-label="${t.genTitle}" />
        <button type="button" class="btn-secondary" id="gen-copy">${t.copy}</button>
      </div>
      <div class="form-actions gen-row">
        <label class="muted small" for="gen-len">${t.length}: <span id="gen-len-v">20</span></label>
        <input type="range" id="gen-len" min="12" max="40" value="20" />
        <button type="button" class="btn-primary" id="gen-btn">${t.gen}</button>
      </div>
      <p class="muted small">${t.tip}</p>
    </div>`;
  const $ = (s) => el.querySelector(s);
  const input = $("#pw-input"), meter = $("#pw-meter"), level = $("#pw-level"), out = $("#pw-out");

  input.addEventListener("input", () => {
    const bits = estimateBits(input.value);
    const lv = strengthLevel(bits);
    meter.dataset.pct = String(input.value ? Math.min(100, Math.round((bits / 90) * 100)) : 0);
    meter.style.width = `${meter.dataset.pct}%`;
    meter.className = `meter-fill lv-${lv}`;
    level.textContent = input.value ? t.strength[lv] : "";
    out.innerHTML = "";
  });
  $("#pw-toggle").addEventListener("click", (e) => {
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    e.target.textContent = show ? t.hide : t.show;
  });
  $("#pw-check").addEventListener("click", async (e) => {
    const pw = input.value;
    if (!pw) return;
    e.target.disabled = true;
    e.target.textContent = t.checking;
    try {
      const n = await pwnedCount(pw);
      saveResult("password", { leaked: n > 0 });
      out.innerHTML = n > 0
        ? `<div class="alert-box error" role="alert">${esc(t.leaked(n))}</div>`
        : `<div class="alert-box success">${esc(t.clean)}</div>`;
    } catch {
      out.innerHTML = `<div class="alert-box error" role="alert">${esc(t.failed)}</div>`;
    } finally {
      e.target.disabled = false;
      e.target.textContent = t.check;
    }
  });

  const gen = () => { $("#gen-out").value = generatePassword(Number($("#gen-len").value)); };
  $("#gen-btn").addEventListener("click", gen);
  $("#gen-len").addEventListener("input", (e) => { $("#gen-len-v").textContent = e.target.value; gen(); });
  $("#gen-copy").addEventListener("click", async (e) => {
    try { await navigator.clipboard.writeText($("#gen-out").value); e.target.textContent = t.copied; setTimeout(() => (e.target.textContent = t.copy), 1500); } catch { /* ignore */ }
  });
  gen();
}
