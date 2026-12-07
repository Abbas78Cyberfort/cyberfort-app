import { renderSecurity } from "./modules/security.js";
import { renderClient } from "./modules/client.js";
import { renderBusiness } from "./modules/business.js";
import { renderScanner } from "./modules/scanner.js";
import { renderAcademy } from "./modules/academy.js";

const modules = {
  security: renderSecurity,
  client: renderClient,
  business: renderBusiness,
  scanner: renderScanner,
  academy: renderAcademy,
};

const container = document.getElementById("module-container");
const buttons = document.querySelectorAll(".nav-btn");

function loadModule(moduleKey) {
  const renderer = modules[moduleKey] || renderSecurity;
  container.innerHTML = "";
  renderer(container);

  buttons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.module === moduleKey);
  });
}

buttons.forEach((btn) => {
  btn.addEventListener("click", () => {
    loadModule(btn.dataset.module);
  });
});

// بارگذاری بخش اول در شروع برنامه
loadModule("security");
