// auth.js - client-side sign-up + log-in backed by localStorage
(function () {
  const USERS = "cfsi_students";
  const SESSION = "cfsi_session";
  const DASHBOARD_PAGE = "MainStudent/dashboard.html";

  function read(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function randomSalt() {
    const a = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) {
      crypto.getRandomValues(a);
    } else {
      a.forEach((_, i) => (a[i] = Math.floor(Math.random() * 256)));
    }
    return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  async function hash(password, salt) {
    const text = salt + ":" + password;
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }

  function notify(type, title, message, callback) {
    let overlay = document.getElementById("alertOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.className = "alert-overlay";
      overlay.id = "alertOverlay";
      overlay.innerHTML =
        '<div class="alert-box" role="alertdialog" aria-modal="true" aria-labelledby="alertTitle">' +
        '<div class="alert-icon" id="alertIcon">!</div><h3 id="alertTitle"></h3>' +
        '<p id="alertMessage"></p><button type="button" id="alertClose">Continue</button></div>';
      document.body.appendChild(overlay);
    }

    const icon = document.getElementById("alertIcon");
    icon.className = "alert-icon " + type;
    icon.textContent = type === "success" ? "✓" : type === "error" ? "✕" : "!";
    document.getElementById("alertTitle").textContent = title;
    document.getElementById("alertMessage").textContent = message;
    overlay.classList.add("show");

    const closeBtn = document.getElementById("alertClose");
    let closed = false;

    function close() {
      if (closed) return;
      closed = true;
      overlay.classList.remove("show");
      closeBtn.removeEventListener("click", close);
      overlay.removeEventListener("click", onBackdrop);
      document.removeEventListener("keydown", onKey);
      if (callback) callback();
    }

    function onBackdrop(e) {
      if (e.target === overlay) close();
    }

    function onKey(e) {
      if (e.key === "Escape") close();
    }

    closeBtn.addEventListener("click", close);
    overlay.addEventListener("click", onBackdrop);
    document.addEventListener("keydown", onKey);
    closeBtn.focus();
  }

  function currentUser() {
    const email = read(SESSION, null);
    return email ? read(USERS, []).find((u) => u.email === email) || null : null;
  }

  function updateUser(change) {
    const users = read(USERS, []);
    const user = users.find((u) => u.email === read(SESSION, null));
    if (!user) return false;
    change(user);
    return write(USERS, users);
  }

  function logOut() {
    localStorage.removeItem(SESSION);
  }

  async function signUp(form) {
    const f = Object.fromEntries(new FormData(form));
    const email = String(f.email || "").trim().toLowerCase();
    const password = String(f.password || "");

    if (password.length < 8) {
      return notify("error", "Password too short", "Use at least 8 characters.");
    }
    if (password !== f.confirmPassword) {
      return notify("error", "Passwords don't match", "Re-enter your password in both fields.");
    }

    const users = read(USERS, []);
    if (users.some((u) => u.email === email)) {
      return notify("error", "Email already used", "An account with this email already exists. Try logging in.");
    }
    if (f.lrn && users.some((u) => u.lrn === f.lrn)) {
      return notify("error", "LRN already registered", "This LRN already has an account.");
    }

    const salt = randomSalt();
    users.push({
      firstName: String(f.firstName || "").trim(),
      middleName: String(f.middleName || "").trim(),
      lastName: String(f.lastName || "").trim(),
      birthDate: f.birthDate || "",
      lrn: f.lrn || "",
      mobile: f.mobile || "",
      gradeLevel: f.gradeLevel || "",
      strand: f.strand || "",
      email,
      salt,
      passHash: await hash(password, salt),
      docs: {},
      createdAt: new Date().toISOString()
    });

    if (!write(USERS, users) || !write(SESSION, email)) {
      return notify("error", "Couldn't save", "Your browser is blocking storage. Allow site data and try again.");
    }

    notify(
      "success",
      "Account created",
      "Welcome, " + (f.firstName || "student") + "! Taking you to your student dashboard.",
      () => {
        form.reset();
        location.href = DASHBOARD_PAGE;
      }
    );
  }

  async function logIn(form) {
    const emailInput = form.querySelector('input[name="email"], input[type="email"]');
    const pwInput = form.querySelector('input[name="password"], input[type="password"]');
    const email = (emailInput ? emailInput.value : "").trim().toLowerCase();
    const password = pwInput ? pwInput.value : "";

    const user = read(USERS, []).find((u) => u.email === email);
    const ok = user && (await hash(password, user.salt)) === user.passHash;
    if (!ok) {
      return notify("error", "Login failed", "Incorrect email or password.");
    }

    write(SESSION, user.email);
    notify("success", "Welcome back", "You're logged in, " + user.firstName + ".", () => {
      location.href = DASHBOARD_PAGE;
    });
  }

  let busy = false;
  document.addEventListener(
    "submit",
    async (e) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      const isSignup = form.id === "signupForm" || !!form.querySelector('[name="confirmPassword"]');
      const hasPassword = !!form.querySelector('input[type="password"], input[name="password"]');
      if (!isSignup && !hasPassword) return;

      if (isSignup) {
        const step2 = form.querySelector("#step2");
        if (step2 && !step2.classList.contains("active")) return;
      }

      e.preventDefault();
      e.stopPropagation();
      if (busy) return;
      busy = true;
      try {
        await (isSignup ? signUp(form) : logIn(form));
      } finally {
        busy = false;
      }
    },
    true
  );

  window.Auth = { currentUser, updateUser, logOut };
})();
