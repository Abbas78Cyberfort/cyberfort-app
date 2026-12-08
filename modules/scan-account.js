// Shown under every scan result: history saving / "save domain" for signed-in users, a hint for others.
import { isLoggedIn } from "./auth.js";
import { saveScan, listDomains, addDomain, isValidDomain } from "./history.js";
import { esc } from "./findings-ui.js";
import { openModule } from "./state.js";

const copy = {
  sv: { saved: "Sparad i din historik.", save: "Spara domän", saving: "Sparar…", added: "Domänen är sparad.", fail: "Kunde inte spara. Försök igen.",
    hint: "Skapa ett gratis konto för att spara historik, följa utvecklingen och ladda ner PDF-rapport.", login: "Logga in / skapa konto", mine: "Mitt konto" },
  en: { saved: "Saved to your history.", save: "Save domain", saving: "Saving…", added: "Domain saved.", fail: "Could not save. Try again.",
    hint: "Create a free account to keep history, track progress and download a PDF report.", login: "Sign in / create account", mine: "My account" },
};

export async function afterScan(out, kind, d, lang) {
  const t = copy[lang] || copy.sv;
  const box = document.createElement("div");
  box.className = "card-box account-note";
  out.appendChild(box);

  if (!isLoggedIn()) {
    box.innerHTML = `<p class="muted">${esc(t.hint)}</p><div class="form-actions"><button type="button" class="btn-secondary" id="an-login">${esc(t.login)}</button></div>`;
    box.querySelector("#an-login").addEventListener("click", () => openModule("account"));
    return;
  }
  const ok = await saveScan(kind, d);
  let known = true;
  try { known = (await listDomains()).some((x) => x.domain === d.target); } catch { /* ignore */ }
  box.innerHTML = `<p class="muted">${ok ? esc(t.saved) : ""}</p>${
    !known && isValidDomain(d.target) ? `<div class="form-actions"><button type="button" class="btn-secondary" id="an-save">${esc(t.save)}</button></div><p class="muted small" id="an-msg"></p>` : ""}`;
  const btn = box.querySelector("#an-save");
  if (btn) {
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      btn.textContent = t.saving;
      try {
        await addDomain(d.target);
        box.querySelector("#an-msg").textContent = t.added;
        btn.remove();
      } catch {
        box.querySelector("#an-msg").textContent = t.fail;
        btn.disabled = false;
        btn.textContent = t.save;
      }
    });
  }
}
