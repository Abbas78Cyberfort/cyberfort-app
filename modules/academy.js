const copy = {
  sv: {
    title: "Cyberfort Academy",
    tag: "Utbildning",
    desc: "Praktiska lektioner i cybersäkerhet och ett snabbt kunskapstest.",
    lessonsTitle: "Utbildningsmoduler",
    quizTitle: "Snabbkontroll",
    quizQuestion: "Vilken åtgärd ger starkast skydd om ett lösenord läcker?",
    checkAnswerBtn: "Kontrollera svar",
    selectPrompt: "Välj ett alternativ först.",
    correctMsg: "Rätt! MFA och unika lösenord minskar risken kraftigt även vid dataläckor.",
    wrongMsg: "Inte riktigt. Unika lösenord kombinerat med MFA är mest effektivt.",
    lessons: [
      {
        code: "MOD-01",
        level: "Grund",
        title: "Nätfiske (Phishing) & falska länkar",
        summary: "Kontrollera alltid avsändarens faktiska domän och var försiktig med brådskande meddelanden.",
      },
      {
        code: "MOD-02",
        level: "Grund",
        title: "HTTPS, TLS & säkerhetshuvuden",
        summary: "Krypterad trafik och tydliga HTTP-huvuden skyddar besökare mot manipulering och intrång.",
      },
      {
        code: "MOD-03",
        level: "Praktik",
        title: "Åtkomstkontroll & principen om minsta privilegium",
        summary: "Ge användare och system endast de behörigheter som faktiskt krävs för uppgiften.",
      },
    ],
    options: [
      { id: "a", text: "Unikt lösenord + multifaktorautentisering (MFA)" },
      { id: "b", text: "Samma lösenord på alla konton men längre namn" },
      { id: "c", text: "Stänga av brandvägg och uppdateringar" },
    ],
    correctOptionId: "a",
  },
  en: {
    title: "Cyberfort Academy",
    tag: "Training",
    desc: "Practical cybersecurity lessons and a quick knowledge check.",
    lessonsTitle: "Training Modules",
    quizTitle: "Quick Knowledge Check",
    quizQuestion: "Which measure provides the strongest protection if a password is exposed in a breach?",
    checkAnswerBtn: "Check Answer",
    selectPrompt: "Please select an option first.",
    correctMsg: "Correct! Unique passwords paired with MFA significantly reduce breach impact.",
    wrongMsg: "Not quite. Unique passwords combined with MFA offer the strongest defense.",
    lessons: [
      {
        code: "MOD-01",
        level: "Foundations",
        title: "Phishing Awareness & Lookalike Domains",
        summary: "Verify the actual sender domain and treat urgent requests for credentials with caution.",
      },
      {
        code: "MOD-02",
        level: "Foundations",
        title: "HTTPS, TLS & HTTP Security Headers",
        summary: "Encrypted transport and security headers help protect users from tampering and downgrade risks.",
      },
      {
        code: "MOD-03",
        level: "Applied",
        title: "Access Control & Least Privilege",
        summary: "Grant accounts and services only the permissions strictly required for their role.",
      },
    ],
    options: [
      { id: "a", text: "Unique password + Multi-Factor Authentication (MFA)" },
      { id: "b", text: "Reusing the same password across all accounts" },
      { id: "c", text: "Disabling updates and firewall rules" },
    ],
    correctOptionId: "a",
  },
};

export function renderAcademy(container, lang = "sv") {
  const t = copy[lang] || copy.sv;
  let selectedId = "";
  let feedback = null;

  function paint() {
    const lessonsHtml = t.lessons
      .map(
        (lesson) => `
        <article class="lesson-card">
          <div class="lesson-top">
            <span class="order-id">${escapeHtml(lesson.code)}</span>
            <span class="module-tag">${escapeHtml(lesson.level)}</span>
          </div>
          <h4 class="order-client">${escapeHtml(lesson.title)}</h4>
          <p class="order-service">${escapeHtml(lesson.summary)}</p>
        </article>
      `
      )
      .join("");

    const optionsHtml = t.options
      .map(
        (opt) => `
        <label class="quiz-option ${selectedId === opt.id ? "is-selected" : ""}">
          <input
            type="radio"
            name="academy-quiz"
            value="${escapeHtml(opt.id)}"
            ${selectedId === opt.id ? "checked" : ""}
          />
          <span>${escapeHtml(opt.text)}</span>
        </label>
      `
      )
      .join("");

    const feedbackHtml = feedback
      ? `<div class="alert-box ${feedback.type}">${escapeHtml(feedback.text)}</div>`
      : "";

    container.innerHTML = `
      <div class="module-header-row">
        <h2>${t.title}</h2>
        <span class="module-tag">${t.tag}</span>
      </div>
      <p class="muted">${t.desc}</p>

      <div class="card-box">
        <h3 class="section-heading">${t.lessonsTitle}</h3>
        <div class="lessons-grid">${lessonsHtml}</div>
      </div>

      <div class="card-box">
        <h3 class="section-heading">${t.quizTitle}</h3>
        <p class="quiz-question">${escapeHtml(t.quizQuestion)}</p>
        <div class="quiz-options">${optionsHtml}</div>
        <div class="form-actions">
          <button type="button" id="academy-check-btn" class="btn-primary">${t.checkAnswerBtn}</button>
        </div>
        ${feedbackHtml}
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    container.querySelectorAll('input[name="academy-quiz"]').forEach((radio) => {
      radio.addEventListener("change", (e) => {
        selectedId = e.target.value;
        feedback = null;
      });
    });

    const checkBtn = container.querySelector("#academy-check-btn");
    checkBtn.addEventListener("click", () => {
      if (!selectedId) {
        feedback = { type: "info", text: t.selectPrompt };
        paint();
        return;
      }

      if (selectedId === t.correctOptionId) {
        feedback = { type: "success", text: t.correctMsg };
      } else {
        feedback = { type: "error", text: t.wrongMsg };
      }
      paint();
    });
  }

  paint();
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
