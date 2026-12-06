// scriptTeach.js - UI helpers for the teacher login page (index.html)
(function () {
  const EYE_OPEN =
    '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/>' +
      '<circle cx="12" cy="12" r="3"/>' +
    "</svg>";

  const EYE_CLOSED =
    '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M10.58 10.58a2 2 0 0 0 2.83 2.83"/>' +
      '<path d="M9.88 4.24A10.94 10.94 0 0 1 12 4c6.4 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19"/>' +
      '<path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3.6 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/>' +
      '<line x1="2" y1="2" x2="22" y2="22"/>' +
    "</svg>";

  document.addEventListener("click", function (event) {
    const btn = event.target.closest(".toggle-password");
    if (!btn) return;

    const targetId = btn.getAttribute("data-target");
    const input = targetId ? document.getElementById(targetId) : null;
    if (!input) return;

    const showingText = input.type === "password";
    input.type = showingText ? "text" : "password";
    btn.setAttribute("aria-label", showingText ? "Hide password" : "Show password");
    btn.innerHTML = showingText ? EYE_CLOSED : EYE_OPEN;
  });
})();
