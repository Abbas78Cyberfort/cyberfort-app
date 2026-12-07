const lang = (() => { try { return localStorage.getItem("cyberfort_lang") === "en" ? "en" : "sv"; } catch { return "sv"; } })();
function setLang(l) {
  document.documentElement.lang = l;
  document.querySelectorAll("[data-l]").forEach((el) => { el.hidden = el.dataset.l !== l; });
  document.querySelectorAll(".lang-btn").forEach((b) => b.classList.toggle("active", b.dataset.lang === l));
  try { localStorage.setItem("cyberfort_lang", l); } catch { /* ignore */ }
}
document.querySelectorAll(".lang-btn").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.lang)));
setLang(lang);
