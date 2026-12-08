import { signIn, signUp, signOut, requestPasswordReset, setNewPassword, takeRecoveryToken, deleteAccount, isLoggedIn, isAdminSession, userEmail, authConfigured } from "./auth.js";
import { listDomains, addDomain, removeDomain, setMonitor, verifyDomain, listScans, latestScan, exportAll, isValidDomain } from "./history.js";
import { buildReport, downloadPdf } from "./report.js";
import { pwnedCount } from "./scan-password.js";
import { setScanRequest, openModule } from "./state.js";
import { esc, normalizeDomainInput } from "./findings-ui.js";

const copy = {
  sv: {
    title: "Mitt konto", tag: "Konto",
    desc: "Kunder behöver inget konto för att skanna eller få hjälp. Med konto sparar du domäner och historik och kan ladda ner PDF-rapporter.",
    login: "Logga in", register: "Skapa konto", email: "E-post", password: "Lösenord", remember: "Håll mig inloggad på den här enheten",
    forgot: "Glömt lösenord?", reset: "Skicka återställningslänk", resetSent: "Om adressen finns skickade vi en länk. Kolla din e-post.",
    newPw: "Nytt lösenord", saveNewPw: "Spara nytt lösenord", pwChanged: "Lösenordet är ändrat. Logga in.",
    confirm: "Kolla din e-post och bekräfta kontot, logga sedan in.", pwShort: "Lösenordet måste vara minst 10 tecken.",
    pwLeaked: "Det lösenordet finns i kända dataläckor. Välj ett annat.", bad: "Fel e-post eller lösenord.", exists: "Det går inte att skapa kontot. Prova att logga in.",
    generic: "Något gick fel. Försök igen om en stund.", tooMany: "För många försök. Vänta en stund.", notConf: "Tjänsten är inte ansluten ännu.",
    signedIn: "Inloggad som", adminNote: "Administratör", logout: "Logga ut",
    domains: "Mina domäner", addPh: "t.ex. cyberfortit.se", add: "Lägg till", noDomains: "Inga domäner sparade än. Lägg till en eller skanna en domän medan du är inloggad.",
    verified: "Verifierad", unverified: "Ej verifierad", scanWeb: "Skanna webb", scanMail: "Skanna e-post", report: "PDF-rapport", history: "Historik", hide: "Dölj",
    verifyBtn: "Verifiera ägarskap", verifyHow: "Lägg till denna TXT-post hos din DNS-leverantör, vänta några minuter och klicka sedan på Verifiera nu:",
    host: "Värdnamn", value: "Värde", verifyNow: "Verifiera nu", notYet: "Posten hittades inte ännu. DNS kan ta en stund – försök igen.", verifiedOk: "Ägarskap verifierat!",
    remove: "Ta bort", confirmRemove: "Ta bort domänen och dess historik?", badDomain: "Ange en giltig domän, t.ex. example.com.", dup: "Domänen finns redan.", limit: "Du kan spara högst 10 domäner.",
    noScans: "Ingen historik ännu.", web: "Webb", mail: "E-post", noScanToReport: "Kör en skanning först för att skapa en rapport.",
    data: "Din data", exportBtn: "Ladda ner min data (JSON)", del: "Radera mitt konto", delWarn: "Detta raderar ditt konto, dina domäner och all historik permanent. Skriv RADERA för att bekräfta.", delWord: "RADERA", delBtn: "Radera permanent",
    adminDelNote: "Administratörskonton kan inte raderas härifrån.",
    monitor: "Daglig övervakning med e-postvarning", monitorNeedVerify: "Verifiera ägarskap för att aktivera övervakning.", monitorOn: "Övervakas", lastCheck: "Senast kontrollerad", notYetChecked: "Första kontrollen sker inom en timme.",
    monitorFail: "Kunde inte ändra övervakningen.",
  },
  en: {
    title: "My account", tag: "Account",
    desc: "Customers need no account to scan or get help. With an account you save domains and history and can download PDF reports.",
    login: "Sign in", register: "Create account", email: "Email", password: "Password", remember: "Keep me signed in on this device",
    forgot: "Forgot password?", reset: "Send reset link", resetSent: "If the address exists we sent a link. Check your email.",
    newPw: "New password", saveNewPw: "Save new password", pwChanged: "Password changed. Please sign in.",
    confirm: "Check your email and confirm the account, then sign in.", pwShort: "Password must be at least 10 characters.",
    pwLeaked: "That password appears in known data breaches. Choose another.", bad: "Wrong email or password.", exists: "The account could not be created. Try signing in.",
    generic: "Something went wrong. Try again shortly.", tooMany: "Too many attempts. Please wait a moment.", notConf: "The service is not connected yet.",
    signedIn: "Signed in as", adminNote: "Administrator", logout: "Sign out",
    domains: "My domains", addPh: "e.g. cyberfortit.se", add: "Add", noDomains: "No domains saved yet. Add one, or scan a domain while signed in.",
    verified: "Verified", unverified: "Not verified", scanWeb: "Scan website", scanMail: "Scan e-mail", report: "PDF report", history: "History", hide: "Hide",
    verifyBtn: "Verify ownership", verifyHow: "Add this TXT record at your DNS provider, wait a few minutes, then click Verify now:",
    host: "Host", value: "Value", verifyNow: "Verify now", notYet: "Record not found yet. DNS can take a while – try again.", verifiedOk: "Ownership verified!",
    remove: "Remove", confirmRemove: "Remove the domain and its history?", badDomain: "Enter a valid domain, e.g. example.com.", dup: "Domain already added.", limit: "You can save at most 10 domains.",
    noScans: "No history yet.", web: "Web", mail: "E-mail", noScanToReport: "Run a scan first to create a report.",
    data: "Your data", exportBtn: "Download my data (JSON)", del: "Delete my account", delWarn: "This permanently deletes your account, domains and all history. Type DELETE to confirm.", delWord: "DELETE", delBtn: "Delete permanently",
    adminDelNote: "Administrator accounts cannot be deleted from here.",
    monitor: "Daily monitoring with e-mail alerts", monitorNeedVerify: "Verify ownership to enable monitoring.", monitorOn: "Monitored", lastCheck: "Last checked", notYetChecked: "The first check runs within an hour.",
    monitorFail: "Could not change monitoring.",
  },
};

export function renderAccount(container, lang = "sv") {
  const t = copy[lang] || copy.sv;
  const recoveryToken = takeRecoveryToken() || null;
  let mode = recoveryToken ? "recover" : "login"; // login | register | forgot | recover
  let msg = { kind: "", text: "" };

  const note = () => (msg.text ? `<div class="alert-box ${msg.kind}" role="${msg.kind === "error" ? "alert" : "status"}" id="acc-msg"></div>` : "");
  const fillNote = () => { const n = container.querySelector("#acc-msg"); if (n) n.textContent = msg.text; };
  const head = `<div class="module-header-row"><h2>${t.title}</h2><span class="module-tag">${t.tag}</span></div>`;

  function mapError(err) {
    if (err.message === "NOT_CONFIGURED") return t.notConf;
    if (err.status === 429) return t.tooMany;
    if (err.status === 400 || err.status === 401) return mode === "register" ? t.exists : t.bad;
    if (err.status === 422) return t.exists;
    return t.generic;
  }

  // ------------------------------------------------------------ signed out
  function paintAuth() {
    const tabs = mode === "login" || mode === "register"
      ? `<div class="tabs" role="tablist"><button type="button" class="tab-btn ${mode === "login" ? "active" : ""}" data-mode="login">${t.login}</button><button type="button" class="tab-btn ${mode === "register" ? "active" : ""}" data-mode="register">${t.register}</button></div>`
      : "";
    const form = mode === "forgot"
      ? `<form id="acc-form" class="business-form acc-form"><div class="field-group"><label for="acc-email">${t.email}</label><input id="acc-email" class="text-input" type="email" autocomplete="email" required maxlength="200" /></div><div class="form-actions"><button class="btn-primary" type="submit">${t.reset}</button><button type="button" class="btn-secondary" data-mode="login">${t.login}</button></div></form>`
      : mode === "recover"
      ? `<form id="acc-form" class="business-form acc-form"><div class="field-group"><label for="acc-pw">${t.newPw}</label><input id="acc-pw" class="text-input" type="password" autocomplete="new-password" required minlength="10" maxlength="128" /></div><div class="form-actions"><button class="btn-primary" type="submit">${t.saveNewPw}</button></div></form>`
      : `<form id="acc-form" class="business-form acc-form">
           <div class="field-group"><label for="acc-email">${t.email}</label><input id="acc-email" class="text-input" type="email" autocomplete="username" required maxlength="200" /></div>
           <div class="field-group"><label for="acc-pw">${t.password}</label><input id="acc-pw" class="text-input" type="password" autocomplete="${mode === "register" ? "new-password" : "current-password"}" required ${mode === "register" ? 'minlength="10"' : ""} maxlength="128" /></div>
           <label class="check-inline"><input type="checkbox" id="acc-remember" checked /> <span>${t.remember}</span></label>
           <div class="form-actions"><button class="btn-primary" type="submit">${mode === "register" ? t.register : t.login}</button>
           ${mode === "login" ? `<button type="button" class="btn-secondary" data-mode="forgot">${t.forgot}</button>` : ""}</div>
         </form>`;
    container.innerHTML = `${head}<p class="muted">${t.desc}</p><div class="card-box">${tabs}${note()}${form}</div>`;
    fillNote();
    container.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => { mode = b.dataset.mode; msg = { kind: "", text: "" }; paintAuth(); }));
    container.querySelector("#acc-form").addEventListener("submit", onSubmit);
  }

  async function onSubmit(e) {
    e.preventDefault();
    const btn = e.target.querySelector("button[type=submit]");
    const email = container.querySelector("#acc-email")?.value.trim();
    const pw = container.querySelector("#acc-pw")?.value;
    const remember = container.querySelector("#acc-remember")?.checked ?? true;
    btn.disabled = true;
    try {
      if (mode === "forgot") {
        await requestPasswordReset(email).catch(() => {});
        msg = { kind: "success", text: t.resetSent };
        paintAuth();
        return;
      }
      if (mode === "recover") {
        if (pw.length < 10) { msg = { kind: "error", text: t.pwShort }; paintAuth(); return; }
        await setNewPassword(recoveryToken, pw);
        mode = "login";
        msg = { kind: "success", text: t.pwChanged };
        paintAuth();
        return;
      }
      if (mode === "register") {
        if (pw.length < 10) { msg = { kind: "error", text: t.pwShort }; paintAuth(); return; }
        try { if ((await pwnedCount(pw)) > 0) { msg = { kind: "error", text: t.pwLeaked }; paintAuth(); return; } } catch { /* offline check is optional */ }
        const r = await signUp(email, pw, remember);
        if (!r.confirmed) { mode = "login"; msg = { kind: "success", text: t.confirm }; paintAuth(); }
        return; // confirmed => cf-auth event repaints
      }
      await signIn(email, pw, remember); // cf-auth event repaints
    } catch (err) {
      msg = { kind: "error", text: mapError(err) };
      paintAuth();
    }
  }

  // ------------------------------------------------------------ signed in
  let domains = [];
  const open = new Set(); // domain ids with history or verify panel open
  let busy = "";

  async function loadDomains() {
    try { domains = await listDomains(); } catch { domains = []; msg = { kind: "error", text: t.generic }; }
    paintAccount();
  }

  function domainCard(d) {
    const verified = Boolean(d.verified_at);
    return `
      <article class="domain-card card-box" data-id="${esc(d.id)}">
        <div class="domain-head">
          <strong class="domain-name">${esc(d.domain)}</strong>
          <span class="status-chip ${verified ? "ok" : "off"}">${verified ? "✓ " + t.verified : t.unverified}</span>
        </div>
        <div class="form-actions">
          <button type="button" class="btn-secondary" data-act="web">${t.scanWeb}</button>
          <button type="button" class="btn-secondary" data-act="mail">${t.scanMail}</button>
          <button type="button" class="btn-secondary" data-act="report">${t.report}</button>
          <button type="button" class="btn-secondary" data-act="history">${t.history}</button>
          ${verified ? "" : `<button type="button" class="btn-secondary" data-act="verify">${t.verifyBtn}</button>`}
          <button type="button" class="btn-danger" data-act="remove">${t.remove}</button>
        </div>
        ${verified
          ? `<label class="check-inline monitor-row"><input type="checkbox" class="monitor-toggle" ${d.monitor ? "checked" : ""} /> <span>${t.monitor}</span></label>
             ${d.monitor ? `<p class="muted small">${d.last_checked_at ? `${t.lastCheck}: ${esc(new Date(d.last_checked_at).toLocaleString(lang === "en" ? "en-GB" : "sv-SE", { dateStyle: "short", timeStyle: "short" }))}${d.monitor_state && d.monitor_state.web != null ? ` · ${t.web} ${Number(d.monitor_state.web)}/100` : ""}${d.monitor_state && d.monitor_state.mail != null ? ` · ${t.mail} ${Number(d.monitor_state.mail)}/100` : ""}` : t.notYetChecked}</p>` : ""}`
          : `<p class="muted small">${t.monitorNeedVerify}</p>`}
        <div class="domain-panel" data-panel="${esc(d.id)}"></div>
      </article>`;
  }

  function paintAccount() {
    container.innerHTML = `
      ${head}
      <div class="card-box">
        <p>${t.signedIn} <strong id="acc-who"></strong>${isAdminSession() ? ` <span class="status-chip ok">${t.adminNote}</span>` : ""}</p>
        <div class="form-actions"><button type="button" class="btn-secondary" id="acc-logout">${t.logout}</button></div>
      </div>
      ${note()}
      <div class="card-box">
        <h3 class="section-heading">${t.domains}</h3>
        <form id="dom-form" class="scanner-form">
          <input id="dom-input" class="text-input" type="text" inputmode="url" autocapitalize="off" autocomplete="off" maxlength="253" placeholder="${t.addPh}" aria-label="${t.addPh}" required />
          <button type="submit" class="btn-primary">${t.add}</button>
        </form>
      </div>
      <div id="dom-list">${domains.length ? domains.map(domainCard).join("") : `<p class="muted">${t.noDomains}</p>`}</div>
      <div class="card-box">
        <h3 class="section-heading">${t.data}</h3>
        <div class="form-actions"><button type="button" class="btn-secondary" id="acc-export">${t.exportBtn}</button></div>
        ${isAdminSession() ? `<p class="muted small">${t.adminDelNote}</p>` : `
        <details class="danger-zone"><summary>${t.del}</summary>
          <p class="muted">${t.delWarn}</p>
          <div class="pw-row"><input id="del-word" class="text-input" type="text" autocomplete="off" aria-label="${t.delWord}" /><button type="button" class="btn-danger" id="del-btn" disabled>${t.delBtn}</button></div>
        </details>`}
      </div>`;
    container.querySelector("#acc-who").textContent = userEmail();
    fillNote();
    bindAccount();
    open.forEach((id) => renderPanel(id));
  }

  function bindAccount() {
    container.querySelector("#acc-logout").addEventListener("click", () => signOut());
    container.querySelector("#dom-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const d = normalizeDomainInput(container.querySelector("#dom-input").value).toLowerCase();
      if (!isValidDomain(d)) { msg = { kind: "error", text: t.badDomain }; paintAccount(); return; }
      try { await addDomain(d); msg = { kind: "", text: "" }; await loadDomains(); }
      catch (err) { msg = { kind: "error", text: err.status === 409 ? t.dup : /limit/i.test(String(err.message)) || err.status === 400 ? t.limit : t.generic }; paintAccount(); }
    });
    container.querySelectorAll(".domain-card [data-act]").forEach((b) =>
      b.addEventListener("click", () => onDomainAction(b.closest(".domain-card").dataset.id, b.dataset.act))
    );
    container.querySelectorAll(".monitor-toggle").forEach((box) =>
      box.addEventListener("change", async () => {
        const id = box.closest(".domain-card").dataset.id;
        box.disabled = true;
        try { await setMonitor(id, box.checked, lang); await loadDomains(); }
        catch { box.checked = !box.checked; box.disabled = false; msg = { kind: "error", text: t.monitorFail }; fillNote(); }
      })
    );
    container.querySelector("#acc-export").addEventListener("click", async () => {
      try {
        const data = await exportAll();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
        a.download = "cyberfort-my-data.json";
        document.body.appendChild(a); a.click(); a.remove();
      } catch { msg = { kind: "error", text: t.generic }; paintAccount(); }
    });
    const word = container.querySelector("#del-word");
    if (word) {
      const btn = container.querySelector("#del-btn");
      word.addEventListener("input", () => { btn.disabled = word.value.trim().toUpperCase() !== t.delWord; });
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try { await deleteAccount(); } catch { msg = { kind: "error", text: t.generic }; paintAccount(); }
      });
    }
  }

  async function onDomainAction(id, act) {
    const d = domains.find((x) => x.id === id);
    if (!d) return;
    if (act === "web" || act === "mail") { setScanRequest({ tab: act, domain: d.domain, auto: true }); openModule("scan"); return; }
    if (act === "remove") { if (confirm(t.confirmRemove)) { try { await removeDomain(id); open.delete(id); await loadDomains(); } catch { msg = { kind: "error", text: t.generic }; paintAccount(); } } return; }
    if (act === "report") {
      try {
        const [web, mail] = await Promise.all([latestScan(d.domain, "web"), latestScan(d.domain, "mail")]);
        if (!web && !mail) { msg = { kind: "error", text: t.noScanToReport }; paintAccount(); return; }
        downloadPdf(buildReport({ domain: d.domain, verified: Boolean(d.verified_at), web, mail, lang }), `cyberfort-report-${d.domain}.pdf`);
      } catch { msg = { kind: "error", text: t.generic }; paintAccount(); }
      return;
    }
    const key = `${act}:${id}`;
    if (open.has(key)) open.delete(key); else open.add(key);
    renderPanel(key);
  }

  async function renderPanel(key) {
    const [act, id] = key.includes(":") ? key.split(":") : ["", key];
    if (!act) { open.delete(key); return; }
    const d = domains.find((x) => x.id === id);
    const panel = container.querySelector(`[data-panel="${CSS.escape(id)}"]`);
    if (!d || !panel) return;
    // only one panel per domain at a time
    ["history", "verify"].filter((a) => a !== act).forEach((a) => open.delete(`${a}:${id}`));
    if (!open.has(key)) { panel.innerHTML = ""; return; }

    if (act === "verify") {
      panel.innerHTML = `
        <p class="muted">${t.verifyHow}</p>
        <dl class="txt-box"><dt>TXT ${t.host}</dt><dd><code id="v-host"></code></dd><dt>TXT ${t.value}</dt><dd><code id="v-val"></code></dd></dl>
        <div class="form-actions"><button type="button" class="btn-primary" id="v-now">${t.verifyNow}</button></div><p class="muted small" id="v-msg" aria-live="polite"></p>`;
      panel.querySelector("#v-host").textContent = `_cyberfort-verify.${d.domain}`;
      panel.querySelector("#v-val").textContent = `cyberfort-verify=${d.verify_token}`;
      panel.querySelector("#v-now").addEventListener("click", async (e) => {
        e.target.disabled = true;
        const out = panel.querySelector("#v-msg");
        try {
          const r = await verifyDomain(id);
          if (r.verified) { msg = { kind: "success", text: t.verifiedOk }; await loadDomains(); return; }
          out.textContent = t.notYet;
        } catch { out.textContent = t.generic; }
        e.target.disabled = false;
      });
    } else if (act === "history") {
      panel.textContent = "…";
      try {
        const rows = await listScans(d.domain);
        panel.innerHTML = rows.length
          ? `<ul class="history">${rows.map((r) => `<li><span class="muted">${esc(new Date(r.created_at).toLocaleString(lang === "en" ? "en-GB" : "sv-SE", { dateStyle: "short", timeStyle: "short" }))}</span> <span>${r.kind === "web" ? t.web : t.mail}</span> <strong class="${r.score >= 75 ? "good" : r.score >= 45 ? "warn" : "bad"}">${Number(r.score)}/100</strong></li>`).join("")}</ul>`
          : `<p class="muted">${t.noScans}</p>`;
      } catch { panel.textContent = t.generic; }
    }
  }

  // ------------------------------------------------------------ boot
  if (!authConfigured()) { container.innerHTML = `${head}<div class="alert-box error">${t.notConf}</div>`; return; }
  if (isLoggedIn()) { paintAccount(); loadDomains(); }
  else paintAuth();
}
