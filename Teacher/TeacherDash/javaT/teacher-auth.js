// teacher-auth.js - faculty log-in + shared student data (for TeacherDash)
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
  const DASHBOARD_PAGE = "dashboard.html";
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
    if (!document.getElementById("tpStyle")) {
      const s = document.createElement("style");
      s.id = "tpStyle";
      s.textContent =
        ".tp-overlay{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(14,8,26,.75);backdrop-filter:blur(5px)}" +
        ".tp-box{width:100%;max-width:330px;padding:28px 24px;border:1px solid #4b3a6b;border-radius:15px;background:#231934;color:#fff;text-align:center;box-shadow:0 15px 50px rgba(0,0,0,.4);font-family:Manrope,'Segoe UI',system-ui,sans-serif}" +
        ".tp-icon{display:flex;align-items:center;justify-content:center;width:48px;height:48px;margin:0 auto 15px;border-radius:50%;background:#3a2c55;color:#d3c2f2;font-size:24px;font-weight:700}" +
        ".tp-icon.success{background:#29463b;color:#83d6ad}.tp-icon.error{background:#4b303b;color:#f19aab}" +
        ".tp-box h3{margin:0 0 8px;font-family:Fraunces,Georgia,serif;font-size:19px}" +
        ".tp-box p{margin:0 0 22px;color:#bdb2d3;font-size:13px;line-height:1.6}" +
        ".tp-btn{width:100%;padding:12px;border:0;border-radius:7px;background:#a98bda;color:#1a1029;font-size:13px;font-weight:700;cursor:pointer}.tp-btn:hover{background:#bfa6e8}";
      document.head.appendChild(s);
    }

    const overlay = document.createElement("div");
    overlay.className = "tp-overlay";
    overlay.innerHTML =
      '<div class="tp-box" role="alertdialog" aria-modal="true"><div class="tp-icon"></div><h3></h3><p></p><button type="button" class="tp-btn">Continue</button></div>';
    const icon = overlay.querySelector(".tp-icon");
    icon.className = "tp-icon " + type;
    icon.textContent = type === "success" ? "✓" : type === "error" ? "✕" : "!";
    overlay.querySelector("h3").textContent = title;
    overlay.querySelector("p").textContent = message;
    document.body.appendChild(overlay);

    const btn = overlay.querySelector("button");
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener("keydown", onKey);
      overlay.remove();
      if (callback) callback();
    }
    function onKey(e) {
      if (e.key === "Escape") close();
    }
    btn.addEventListener("click", close);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });
    document.addEventListener("keydown", onKey);
    btn.focus();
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
    LOGIN_PAGE,
    DASHBOARD_PAGE
  };
})();
