import { isNative } from "./modules/env.js";
import { renderDashboard } from "./modules/dashboard.js";
import { renderScan } from "./modules/scan.js";
import { renderClient } from "./modules/client.js";
import { renderBusiness } from "./modules/business.js";
import { renderAcademy } from "./modules/academy.js";
import { renderAccount } from "./modules/account.js";
import { isAdminSession, isLoggedIn } from "./modules/auth.js";

const shellCopy = {
  sv: {
    nav: { dashboard: "Översikt", scan: "Skanna", academy: "Lär dig", client: "Hjälp", business: "Business" },
    cta: "FÅ HJÄLP",
    trustCyber: "Cybersäkerhet",
    trustRegion: "Support",
    kicker: "SKYDD • ÖVERVAKNING • KONTROLL",
    heroHtml: 'Din digitala <span class="hl-cyan">säkerhet</span>, <span class="hl-cyan">under kontroll.</span>',
    heroSub: "Skanna, skydda och få hjälp – direkt i appen.",
  },
  en: {
    nav: { dashboard: "Overview", scan: "Scan", academy: "Learn", client: "Help", business: "Business" },
    cta: "GET HELP",
    trustCyber: "Cybersecurity",
    trustRegion: "Support",
    kicker: "PROTECT • MONITOR • CONTROL",
    heroHtml: 'Your digital <span class="hl-cyan">security</span>, <span class="hl-cyan">under control.</span>',
    heroSub: "Scan, protect and get help – right in the app.",
  },
};

const modules = {
  dashboard: renderDashboard,
  scan: renderScan,
  academy: renderAcademy,
  client: renderClient,
  business: renderBusiness,
  account: renderAccount,
};

let currentLang = localStorage.getItem("cyberfort_lang") || "sv";
let currentModule = "dashboard";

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
const adminBtn = document.getElementById("admin-btn");

function updateAdminUi() {
  const on = isAdminSession();
  const li = isLoggedIn();
  const en = currentLang === "en";
  adminBtn.textContent = li ? (en ? "ACCOUNT ✓" : "KONTO ✓") : en ? "SIGN IN" : "LOGGA IN";
  adminBtn.classList.toggle("is-on", li);
  adminBtn.setAttribute("aria-label", li ? "Account (signed in)" : "Sign in");
  // Business is a management panel: only shown once an admin is signed in.
  document.querySelector('.nav-btn[data-module="business"]').hidden = !on;
}

function applyShellLanguage() {
  const copy = shellCopy[currentLang] || shellCopy.sv;
  document.documentElement.lang = currentLang;
  document.documentElement.dir = "ltr";

  ctaLabelEl.textContent = copy.cta;
  navButtons.forEach((b) => { b.textContent = copy.nav[b.dataset.module] || b.textContent; });
  trustCyberEl.textContent = copy.trustCyber;
  trustRegionEl.textContent = copy.trustRegion;
  heroPillEl.textContent = copy.kicker;
  heroTitleEl.innerHTML = copy.heroHtml;
  heroSubEl.textContent = copy.heroSub;

  langButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === currentLang);
  });
  const en = currentLang === "en";
  document.getElementById("privacy-link").textContent = en ? "Privacy Policy" : "Integritetspolicy";
  const del = document.getElementById("delete-link");
  del.textContent = en ? "Delete my data" : "Radera mina uppgifter";
  del.href = `mailto:info@cyberfortit.se?subject=${encodeURIComponent(en ? "Delete my data" : "Radera mina uppgifter")}`;
}

function renderActiveModule() {
  const renderer = modules[currentModule] || renderDashboard;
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
    updateAdminUi();
    renderActiveModule();
  });
});

adminBtn.addEventListener("click", () => {
  currentModule = "account";
  renderActiveModule();
});

window.addEventListener("cf-open-module", (e) => {
  if (modules[e.detail]) {
    currentModule = e.detail;
    renderActiveModule();
    container.scrollIntoView({ behavior: "smooth", block: "start" });
  }
});

window.addEventListener("cf-auth", () => {
  updateAdminUi();
  if (isAdminSession()) currentModule = "business"; // staff land in the management panel
  else if (currentModule === "business") currentModule = isLoggedIn() ? "account" : "dashboard";
  renderActiveModule();
});

quickClientBtn.addEventListener("click", openClientModule);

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

if ("serviceWorker" in navigator && location.protocol === "https:" && !isNative()) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}

// Matrix rain (same idea as cyberfortit.se) – low opacity, paused when tab hidden / reduced motion
(function matrixRain() {
  const canvas = document.getElementById("matrix-canvas");
  if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ctx = canvas.getContext("2d");
  const chars = "01ABCDEFGHIJKLMNOPQRSTUVWXYZ#$%";
  const size = 14;
  let cols = [];
  function resize() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    cols = Array.from({ length: Math.ceil(innerWidth / size) }, () => Math.random() * -50);
  }
  resize();
  window.addEventListener("resize", resize);
  let last = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (document.hidden || t - last < 70) return;
    last = t;
    ctx.fillStyle = "rgba(2, 6, 16, 0.14)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `${size - 2}px "DM Mono", monospace`;
    ctx.fillStyle = "#00ff55";
    cols.forEach((y, i) => {
      ctx.fillText(chars[(Math.random() * chars.length) | 0], i * size, y * size);
      cols[i] = y * size > canvas.height && Math.random() > 0.975 ? 0 : y + 1;
    });
  }
  requestAnimationFrame(frame);
})();
