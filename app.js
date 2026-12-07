import { renderSecurity } from "./modules/security.js";
import { renderClient } from "./modules/client.js";
import { renderBusiness } from "./modules/business.js";
import { renderScanner } from "./modules/scanner.js";
import { renderAcademy } from "./modules/academy.js";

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

quickClientBtn.addEventListener("click", openClientModule);
floatingHelpBtn.addEventListener("click", openClientModule);

applyShellLanguage();
renderActiveModule();
