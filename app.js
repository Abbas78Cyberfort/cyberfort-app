import { renderSecurity } from "./modules/security.js";
import { renderClient } from "./modules/client.js";
import { renderBusiness } from "./modules/business.js";
import { renderScanner } from "./modules/scanner.js";
import { renderAcademy } from "./modules/academy.js";

const shellCopy = {
  sv: {
    subtitle: "Modulär plattform för säkerhet, kundkontakt, verksamhet, skanning och utbildning",
    version: "v0.1 Grund",
  },
  en: {
    subtitle: "Modular platform for security, client support, business operations, scanning, and training",
    version: "v0.1 Base",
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
const subtitleEl = document.getElementById("app-subtitle");
const versionEl = document.getElementById("version-pill");

function applyShellLanguage() {
  const copy = shellCopy[currentLang] || shellCopy.sv;
  document.documentElement.lang = currentLang;
  document.documentElement.dir = "ltr";
  subtitleEl.textContent = copy.subtitle;
  versionEl.textContent = copy.version;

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

applyShellLanguage();
renderActiveModule();
