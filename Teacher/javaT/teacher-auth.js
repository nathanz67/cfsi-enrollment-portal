// teacher-auth.js - faculty log-in + shared student data
(function () {
  const TEACHERS = [
    {
      facultyId: "CFSI-T001",
      name: "Demo Teacher",
      email: "teacher@cfsi.edu.ph",
      salt: "c1f0a97e5b3d48e29a6d0b7f12e4c853",
      passHash: "32b517afec487d741b49bc92837e6999672c57449a558f21a0b6c8495b7d98e5"
    }
  ];

  const DEMO_TEACHER = {
    facultyId: "CFSI-T002",
    name: "CFSI Faculty",
    email: "teacher@cfsieducation.com",
    password: "cfimabalacat"
  };

  const STUDENTS = "cfsi_students";
  const SESSION = "cfsi_teacher_session";
  const DASHBOARD_PAGE = "./TeacherDash/dashboard.html";
  const LOGIN_PAGE = "../index.html";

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

  async function hash(password, salt) {
    if (!(window.crypto && crypto.subtle)) throw new Error("no-crypto");
    const buf = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(salt + ":" + password)
    );
    return [...new Uint8Array(buf)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function notify(type, title, message, callback) {
    const pOverlay = document.getElementById("alertOverlay");
    const pIcon = document.getElementById("alertIcon");
    const pTitle = document.getElementById("alertTitle");
    const pMessage = document.getElementById("alertMessage");
    const pClose = document.getElementById("alertClose");

    if (pOverlay && pIcon && pTitle && pMessage && pClose) {
      pIcon.className = "alert-icon " + type;
      pIcon.textContent = type === "success" ? "✓" : type === "error" ? "✕" : "!";
      pTitle.textContent = title;
      pMessage.textContent = message;
      pOverlay.classList.add("show");

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        pOverlay.classList.remove("show");
        pClose.removeEventListener("click", finish);
        pOverlay.removeEventListener("click", onBackdrop);
        document.removeEventListener("keydown", onEsc);
        if (callback) callback();
      };
      const onBackdrop = (e) => {
        if (e.target === pOverlay) finish();
      };
      const onEsc = (e) => {
        if (e.key === "Escape") finish();
      };

      pClose.addEventListener("click", finish);
      pOverlay.addEventListener("click", onBackdrop);
      document.addEventListener("keydown", onEsc);
      pClose.focus();
      return;
    }

    alert(title + ": " + message);
    if (callback) callback();
  }

  function currentTeacher() {
    const id = read(SESSION, null);
    if (!id) return null;
    if (id === DEMO_TEACHER.facultyId) return DEMO_TEACHER;
    return TEACHERS.find((t) => t.facultyId === id) || null;
  }

  function logOut() {
    localStorage.removeItem(SESSION);
  }

  function students() {
    return read(STUDENTS, []);
  }

  function setStatus(email, status) {
    const all = students();
    const s = all.find((x) => x.email === email);
    const t = currentTeacher();
    if (!s || !t) return false;
    if (status === "pending") {
      delete s.status;
      delete s.decidedBy;
      delete s.decidedAt;
    } else {
      s.status = status;
      s.decidedBy = t.facultyId;
      s.decidedAt = new Date().toISOString();
    }
    return write(STUDENTS, all);
  }

  function addDemoStudents(list) {
    const all = students();
    const taken = new Set(all.map((s) => s.email));
    const fresh = list.filter((s) => !taken.has(s.email));
    return write(STUDENTS, all.concat(fresh)) ? fresh.length : -1;
  }

  function clearDemoStudents() {
    const all = students();
    const keep = all.filter((s) => !s.demo);
    return write(STUDENTS, keep) ? all.length - keep.length : -1;
  }

  let busy = false;

  async function handleLoginSubmit(event) {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    busy = true;

    try {
      const form = event.currentTarget || event.target;
      const idInput = form.querySelector('input[name="facultyId"], input[type="text"]');
      const pwInput = form.querySelector('input[type="password"], input[name="password"]');
      const id = (idInput ? idInput.value : "").trim().toLowerCase();
      const password = pwInput ? pwInput.value : "";

      if (
        (id === DEMO_TEACHER.email.toLowerCase() ||
          id === DEMO_TEACHER.facultyId.toLowerCase()) &&
        password === DEMO_TEACHER.password
      ) {
        write(SESSION, DEMO_TEACHER.facultyId);
        return notify(
          "success",
          "Welcome back",
          "You're logged in, " + DEMO_TEACHER.name + ".",
          () => {
            window.location.href = DASHBOARD_PAGE;
          }
        );
      }

      const teacher = TEACHERS.find(
        (t) => t.facultyId.toLowerCase() === id || t.email.toLowerCase() === id
      );
      let ok = false;
      try {
        ok = !!teacher && (await hash(password, teacher.salt)) === teacher.passHash;
      } catch (_) {
        return notify(
          "error",
          "Can't check password",
          "Your browser blocked secure password checking. Try Chrome, Edge or Opera."
        );
      }

      if (!ok) {
        return notify("error", "Login failed", "Incorrect faculty ID/email or password.");
      }

      write(SESSION, teacher.facultyId);
      notify(
        "success",
        "Welcome back",
        "You're logged in, " + teacher.name + ".",
        () => {
          window.location.href = DASHBOARD_PAGE;
        }
      );
    } finally {
      busy = false;
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    const form = document.getElementById("teacherLoginForm");
    if (form) {
      form.addEventListener("submit", handleLoginSubmit);
    }
  });

  async function makeEntry(facultyId, name, email, password) {
    const a = new Uint8Array(16);
    crypto.getRandomValues(a);
    const salt = [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
    const entry = {
      facultyId,
      name,
      email,
      salt,
      passHash: await hash(password, salt)
    };
    console.log(JSON.stringify(entry, null, 2));
    return entry;
  }

  window.TeacherAuth = {
    currentTeacher,
    logOut,
    students,
    setStatus,
    addDemoStudents,
    clearDemoStudents,
    notify,
    makeEntry,
    LOGIN_PAGE
  };
})();
