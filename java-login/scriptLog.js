document.addEventListener("DOMContentLoaded", () => {
  const overlay = document.getElementById("alertOverlay");
  const alertIcon = document.getElementById("alertIcon");
  const alertTitle = document.getElementById("alertTitle");
  const alertMessage = document.getElementById("alertMessage");
  const alertClose = document.getElementById("alertClose");

  const EYE_OPEN =
    '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
  const EYE_OFF =
    '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6A17.3 17.3 0 0 0 2 12s3.6 7 10 7c1.9 0 3.5-.5 4.9-1.2"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>';

  let onAlertClose = null;

  /* ---------- Alert Modal ---------- */
  function showAlert(type, title, message, callback) {
    alertIcon.className = "alert-icon " + type;
    alertIcon.textContent = type === "success" ? "✓" : type === "error" ? "✕" : "!";
    alertTitle.textContent = title;
    alertMessage.textContent = message;
    onAlertClose = callback || null;
    overlay.classList.add("show");
    alertClose.focus();
  }

  function hideAlert() {
    overlay.classList.remove("show");
    if (onAlertClose) {
      onAlertClose();
      onAlertClose = null;
    }
  }

  if (alertClose && overlay) {
    alertClose.addEventListener("click", hideAlert);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) hideAlert();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && overlay.classList.contains("show")) hideAlert();
    });
  }

  /* ---------- Show / Hide Password ---------- */
  document.querySelectorAll(".toggle-password").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.querySelector("svg").innerHTML = show ? EYE_OFF : EYE_OPEN;
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
  });

  /* ---------- Date Placeholder Toggle ---------- */
  document.querySelectorAll(".date-field").forEach((field) => {
    field.addEventListener("focus", () => {
      field.type = "date";
    });
    field.addEventListener("blur", () => {
      if (!field.value) field.type = "text";
    });
  });

  /* ---------- Sign-Up Form (Two-Step Flow) ---------- */
  const signupForm = document.getElementById("signupForm");
  if (signupForm) {
    const step1 = document.getElementById("step1");
    const step2 = document.getElementById("step2");
    const nextBtn = document.getElementById("nextBtn");
    const backBtn = document.getElementById("backBtn");
    const stepBars = document.querySelectorAll(".step-bar");
    const stepLabel = document.getElementById("stepLabel");

    function goToStep(stepNumber) {
      const isStep1 = stepNumber === 1;
      step1.classList.toggle("active", isStep1);
      step2.classList.toggle("active", !isStep1);
      stepBars[1]?.classList.toggle("done", !isStep1);
      if (stepLabel) stepLabel.textContent = `Step ${stepNumber} of 2`;
    }

    nextBtn?.addEventListener("click", () => {
      const step1Inputs = step1.querySelectorAll("input, select");
      for (const field of step1Inputs) {
        if (!field.checkValidity()) {
          field.reportValidity();
          return;
        }
      }
      goToStep(2);
    });

    backBtn?.addEventListener("click", () => goToStep(1));

    signupForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const password = document.getElementById("password").value;
      const confirmPassword = document.getElementById("confirmPassword").value;

      if (password !== confirmPassword) {
        showAlert("error", "Password Mismatch", "Your passwords do not match. Please try again.");
        return;
      }

      const data = new FormData(signupForm);
      showAlert(
        "success",
        "Account Created",
        `Welcome to CFSI, ${data.get("firstName")}! Your enrollment account is ready.`,
        () => {
          signupForm.reset();
          goToStep(1);
        }
      );
    });
  }

  /* ---------- Log-In Form ---------- */
  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(loginForm);
      showAlert(
        "success",
        "Welcome Back",
        `You are now logged in as ${data.get("email")}.`,
        () => loginForm.reset()
      );
    });
  }
});
