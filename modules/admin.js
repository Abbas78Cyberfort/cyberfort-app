import { signIn, signOut, isAdminSession, adminEmail } from "./auth.js";

const copy = {
  sv: {
    title: "Admin-inloggning",
    desc: "Endast för Cyberfort IT:s personal. Kunder behöver inte logga in – de kan skicka ärenden via Cyberfort Client.",
    email: "E-post",
    password: "Lösenord",
    login: "Logga in",
    loggingIn: "Loggar in…",
    logout: "Logga ut",
    signedIn: "Inloggad som",
    badLogin: "Fel e-post eller lösenord.",
    notAdmin: "Det här kontot har inte administratörsbehörighet.",
    generic: "Det gick inte att logga in. Försök igen om en stund.",
    tooMany: "För många försök. Vänta en stund och försök igen.",
    session: "Sessionen avslutas när du stänger fliken eller appen.",
  },
  en: {
    title: "Admin sign-in",
    desc: "For Cyberfort IT staff only. Customers do not need to sign in – they can send requests through Cyberfort Client.",
    email: "Email",
    password: "Password",
    login: "Sign in",
    loggingIn: "Signing in…",
    logout: "Sign out",
    signedIn: "Signed in as",
    badLogin: "Wrong email or password.",
    notAdmin: "This account does not have administrator access.",
    generic: "Could not sign in. Please try again shortly.",
    tooMany: "Too many attempts. Please wait a moment and try again.",
    session: "The session ends when you close the tab or the app.",
  },
};

export function renderAdmin(container, lang = "sv") {
  const t = copy[lang] || copy.sv;
  let errorText = "";
  let busy = false;

  function paint() {
    if (isAdminSession()) {
      container.innerHTML = `
        <div class="module-header-row"><h2>${t.title}</h2></div>
        <div class="card-box">
          <p>${t.signedIn} <strong id="admin-who"></strong></p>
          <p class="muted">${t.session}</p>
          <div class="form-actions"><button type="button" id="admin-logout" class="btn-secondary">${t.logout}</button></div>
        </div>`;
      container.querySelector("#admin-who").textContent = adminEmail();
      container.querySelector("#admin-logout").addEventListener("click", () => signOut());
      return;
    }

    container.innerHTML = `
      <div class="module-header-row"><h2>${t.title}</h2></div>
      <p class="muted">${t.desc}</p>
      <div class="card-box">
        ${errorText ? `<div class="alert-box error" role="alert" id="admin-error"></div>` : ""}
        <form id="admin-form" class="business-form" autocomplete="on">
          <div class="field-group">
            <label for="admin-email">${t.email}</label>
            <input type="email" id="admin-email" class="text-input" autocomplete="username" required maxlength="200" />
          </div>
          <div class="field-group">
            <label for="admin-password">${t.password}</label>
            <input type="password" id="admin-password" class="text-input" autocomplete="current-password" required maxlength="200" />
          </div>
          <div class="form-actions">
            <button type="submit" class="btn-primary" ${busy ? "disabled" : ""}>${busy ? t.loggingIn : t.login}</button>
          </div>
        </form>
      </div>`;
    if (errorText) container.querySelector("#admin-error").textContent = errorText;

    container.querySelector("#admin-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy) return;
      const email = container.querySelector("#admin-email").value.trim();
      const password = container.querySelector("#admin-password").value;
      busy = true;
      errorText = "";
      paint();
      try {
        await signIn(email, password);
        // app.js reacts to the "cf-auth" event and opens the admin dashboard
      } catch (err) {
        busy = false;
        if (err.message === "NOT_ADMIN") errorText = t.notAdmin;
        else if (err.status === 400 || err.status === 401) errorText = t.badLogin;
        else if (err.status === 429) errorText = t.tooMany;
        else errorText = t.generic;
        paint();
      }
    });
  }

  paint();
  const onAuth = () => {
    if (container.isConnected && container.querySelector("#admin-form, #admin-logout")) paint();
  };
  window.addEventListener("cf-auth", onAuth, { once: true });
}
