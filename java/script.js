// Shared UI behavior for sign-up and login pages
const form = document.getElementById("signupForm");
const password = document.getElementById("password");
const confirmPassword = document.getElementById("confirmPassword");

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

function showAlert(type, title, message, callback) {
  if (!overlay) return;
  alertIcon.className = "alert-icon " + type;
  alertIcon.textContent = type === "success" ? "✓" : type === "error" ? "✕" : "!";
  alertTitle.textContent = title;
  alertMessage.textContent = message;
  onAlertClose = callback || null;
  overlay.classList.add("show");
  alertClose?.focus();
}

function hideAlert() {
  if (!overlay) return;
  overlay.classList.remove("show");
  if (onAlertClose) {
    onAlertClose();
    onAlertClose = null;
  }
}

alertClose?.addEventListener("click", hideAlert);
overlay?.addEventListener("click", (e) => {
  if (e.target === overlay) hideAlert();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && overlay?.classList.contains("show")) hideAlert();
});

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

if (form) {
  const dateField = form.querySelector(".date-field");
  dateField?.addEventListener("focus", () => {
    dateField.type = "date";
    dateField.max = new Date().toISOString().split("T")[0];
    if (dateField.showPicker) {
      try {
        dateField.showPicker();
      } catch (_) {}
    }
  });
  dateField?.addEventListener("blur", () => {
    if (!dateField.value) dateField.type = "text";
  });

  form.elements.lrn?.addEventListener("input", (e) => {
    e.target.value = e.target.value.replace(/\D/g, "").slice(0, 12);
  });

  const steps = [...form.querySelectorAll(".form-step")];
  const bars = [...form.querySelectorAll(".step-bar")];
  const stepLabel = document.getElementById("stepLabel");
  const nextBtn = document.getElementById("nextBtn");
  const backBtn = document.getElementById("backBtn");
  let currentStep = 0;

  function goToStep(index, focus = true) {
    currentStep = index;
    steps.forEach((el, i) => el.classList.toggle("active", i === index));
    bars.forEach((bar, i) => bar.classList.toggle("done", i <= index));
    if (stepLabel) stepLabel.textContent = "Step " + (index + 1) + " of " + steps.length;
    if (focus) {
      const first = steps[index]?.querySelector("input, select");
      if (first) first.focus({ preventScroll: true });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function stepIsValid(index) {
    const fields = steps[index]?.querySelectorAll("input, select") || [];
    for (const field of fields) {
      if (!field.checkValidity()) {
        field.reportValidity();
        return false;
      }
    }
    return true;
  }

  nextBtn?.addEventListener("click", () => {
    if (stepIsValid(0)) goToStep(1);
  });

  backBtn?.addEventListener("click", () => goToStep(0));

  form.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && currentStep === 0 && e.target.tagName === "INPUT") {
      e.preventDefault();
      nextBtn?.click();
    }
  });

  form.addEventListener("submit", (e) => {
    if (currentStep === 0) {
      e.preventDefault();
      nextBtn?.click();
    }
  });
}
