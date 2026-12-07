import { renderSecurity } from "./modules/security.js";
import { renderClient } from "./modules/client.js";
import { renderBusiness } from "./modules/business.js";
import { renderScanner } from "./modules/scanner.js";
import { renderAcademy } from "./modules/academy.js";
import { renderAdmin } from "./modules/admin.js";
import { isAdminSession, signOut } from "./modules/auth.js";

const shellCopy = {
  sv: {
    cta: "BOKA RÅDGIVNING",
    trustCyber: "Cybersäkerhet",
    trustRegion: "Uppsala & Stockholm",
    kicker: "IT-TJÄNSTER • CYBERSÄKERHET • WEBBUTVECKLING",
    heroHtml: 'IT-support, <span class="hl-cyan">cybersäkerhet</span> &amp; <span class="hl-cyan">webbutveckling.</span>',
    heroSub: "På distans i hela Sverige – på plats i Uppsala & Stockholm.",
  },
  en: {
    cta: "BOOK ADVISORY",
    trustCyber: "Cybersecurity",
    trustRegion: "Uppsala & Stockholm",
    kicker: "IT SERVICES • CYBERSECURITY • WEB DEVELOPMENT",
    heroHtml: 'IT support, <span class="hl-cyan">cybersecurity</span> &amp; <span class="hl-cyan">web development.</span>',
    heroSub: "Remote across Sweden – on-site in Uppsala & Stockholm.",
  },
};

const modules = {
  security: renderSecurity,
  client: renderClient,
  business: renderBusiness,
  scanner: renderScanner,
  academy: renderAcademy,
  admin: renderAdmin,
};

let currentLang = localStorage.getItem("cyberfort_lang") || "sv";
let currentModule = "security";

const container = document.getElementById("module-container");
const navButtons = document.querySelectorAll(".nav-btn");
const langButtons = document.querySelectorAll(".lang-btn");
const ctaLabelEl = document.getElementById("cta-label");
const trustCyberEl = document.getElementById("trust-cyber");
const trustRegionEl = document.getElementById("trust-region");
const heroPillEl = document.getElementById("hero-pill");
const heroTitleEl = document.getElementById("hero-title");
const heroSubEl = document.getElementById("hero-sub");
const quickClientBtn = document.getElementById("quick-client-btn");
const floatingHelpBtn = document.getElementById("floating-help-btn");
const adminBtn = document.getElementById("admin-btn");

function updateAdminUi() {
  const on = isAdminSession();
  adminBtn.textContent = on ? "ADMIN ✓" : "ADMIN";
  adminBtn.classList.toggle("is-on", on);
  adminBtn.setAttribute("aria-label", on ? "Admin (signed in)" : "Admin sign-in");
  // Business is a management panel: only shown once an admin is signed in.
  document.querySelector('.nav-btn[data-module="business"]').hidden = !on;
}

function applyShellLanguage() {
  const copy = shellCopy[currentLang] || shellCopy.sv;
  document.documentElement.lang = currentLang;
  document.documentElement.dir = "ltr";

  ctaLabelEl.textContent = copy.cta;
  trustCyberEl.textContent = copy.trustCyber;
  trustRegionEl.textContent = copy.trustRegion;
  heroPillEl.textContent = copy.kicker;
  heroTitleEl.innerHTML = copy.heroHtml;
  heroSubEl.textContent = copy.heroSub;

  langButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === currentLang);
  });
}

function renderActiveModule() {
  const renderer = modules[currentModule] || renderSecurity;
  container.innerHTML = "";
  renderer(container, currentLang);

  navButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.module === currentModule);
  });
}

function openClientModule() {
  currentModule = "client";
  renderActiveModule();
  container.scrollIntoView({ behavior: "smooth", block: "start" });
}

navButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    currentModule = btn.dataset.module;
    renderActiveModule();
  });
});

langButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    currentLang = btn.dataset.lang;
    localStorage.setItem("cyberfort_lang", currentLang);
    applyShellLanguage();
    renderActiveModule();
  });
});

adminBtn.addEventListener("click", () => {
  currentModule = "admin";
  renderActiveModule();
});

window.addEventListener("cf-open-module", (e) => {
  if (modules[e.detail]) {
    currentModule = e.detail;
    renderActiveModule();
  }
});

window.addEventListener("cf-auth", () => {
  updateAdminUi();
  // after login go to the business dashboard, after logout leave admin-only views
  currentModule = isAdminSession() ? "business" : currentModule === "business" || currentModule === "admin" ? "security" : currentModule;
  renderActiveModule();
});

quickClientBtn.addEventListener("click", openClientModule);
floatingHelpBtn.addEventListener("click", openClientModule);

applyShellLanguage();
updateAdminUi();
renderActiveModule();

// CSP-safe logo handling (replaces inline onload/onerror)
const logoImg = document.getElementById("custom-logo-img");
const logoFallback = document.querySelector(".brand-fallback-shield");
function showLogo() { logoImg.classList.add("is-loaded"); logoFallback.classList.add("is-hidden"); }
function hideLogo() { logoImg.classList.remove("is-loaded"); logoFallback.classList.remove("is-hidden"); }
if (logoImg.complete && logoImg.naturalWidth > 0) showLogo();
logoImg.addEventListener("load", showLogo);
logoImg.addEventListener("error", hideLogo);

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
