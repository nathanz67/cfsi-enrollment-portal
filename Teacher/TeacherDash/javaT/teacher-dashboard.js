// Teacher dashboard: shows the students who signed up, lets teachers review, approve, or reject with a reason.
(function () {
  // Only logged-in teachers can see this page
  const teacher = window.TeacherAuth && TeacherAuth.currentTeacher();
  if (!teacher) {
    location.replace("../index.html");
    return;
  }

  const REQUIREMENTS = [
    "PSA Birth Certificate",
    "Report Card (Form 138)",
    "Good Moral Certificate",
    "2x2 ID Photo"
  ];
  const STRANDS = { ICT: "ICT", ABM: "ABM", HUMSS: "HUMSS" };

  const $ = (id) => document.getElementById(id);
  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- helpers ---------- */
  const docsCount = (s) => Object.keys(s.docs || {}).length;
  const fullName = (s) => [s.firstName, s.middleName, s.lastName].filter(Boolean).join(" ");
  const isPhotosApproved = (s) => docsCount(s) >= REQUIREMENTS.length && Boolean(s.photosApproved);

  function sanitizeFilenamePart(value) {
    return String(value || "")
      .replace(/[\\/:*?"<>|]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function getFileExtension(doc) {
    const rawName = String(doc?.name || "").trim();
    const match = rawName.match(/(\.[a-zA-Z0-9]{2,5})$/);
    if (match) return match[1].toLowerCase();

    const mime = String(doc?.type || "").toLowerCase();
    if (mime.includes("png")) return ".png";
    if (mime.includes("webp")) return ".webp";
    if (mime.includes("gif")) return ".gif";
    if (mime.includes("pdf")) return ".pdf";
    if (doc?.dataUrl && doc.dataUrl.startsWith("data:image/png")) return ".png";
    if (doc?.dataUrl && doc.dataUrl.startsWith("data:application/pdf")) return ".pdf";
    return ".jpg";
  }

  function buildDownloadFilename(student, requirementName, doc) {
    const studentLabel = sanitizeFilenamePart(fullName(student)) || "Student";
    const reqLabel = sanitizeFilenamePart(requirementName) || "Requirement";
    const ext = getFileExtension(doc);
    return `${studentLabel} ${reqLabel}${ext}`;
  }

  function normalizeDoc(entry) {
    if (!entry) return null;
    if (typeof entry === "string") {
      return { name: entry, type: "", dataUrl: "" };
    }
    return {
      name: entry.name || "Uploaded file",
      type: entry.type || "",
      dataUrl: entry.dataUrl || ""
    };
  }

  function isImageDoc(doc) {
    if (!doc) return false;
    if (doc.type && doc.type.startsWith("image/")) return true;
    if (doc.dataUrl && doc.dataUrl.startsWith("data:image/")) return true;
    return /\.(png|jpe?g|gif|webp)$/i.test(doc.name || "");
  }

  function saveRejectionReason(email, reason) {
    try {
      const studentsList = JSON.parse(localStorage.getItem("cfsi_students") || "[]");
      if (Array.isArray(studentsList)) {
        const idx = studentsList.findIndex((item) => item.email === email);
        if (idx !== -1) {
          if (reason) {
            studentsList[idx].rejectionReason = reason;
          } else {
            delete studentsList[idx].rejectionReason;
          }
          localStorage.setItem("cfsi_students", JSON.stringify(studentsList));
        }
      }
    } catch (_) {}
  }

  function statusOf(s) {
    if (s.status === "approved") return { key: "approved", label: "Approved" };
    if (s.status === "rejected") return { key: "rejected", label: "Rejected" };
    if (docsCount(s) < REQUIREMENTS.length) {
      return { key: "waiting", label: "Waiting for documents" };
    }
    if (!s.photosApproved) {
      return { key: "waiting", label: "Waiting for approval" };
    }
    return { key: "ready", label: "Ready for review" };
  }

  let toastTimer;
  function toast(message) {
    const t = $("toast");
    t.textContent = message;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
  }

  function decide(email, status, rejectionReason = "") {
    const s = TeacherAuth.students().find((x) => x.email === email);
    if (!s) return;
    if (!TeacherAuth.setStatus(email, status)) return toast("Couldn't save. Check that browser storage is allowed.");
    saveRejectionReason(email, status === "rejected" ? rejectionReason.trim() : "");
    const word = { approved: "Approved", rejected: "Rejected", pending: "Moved back to pending:" }[status];
    toast(word + " " + fullName(s));
    render();
    if ($("modal").classList.contains("show")) openDetail(email, false);
  }

  /* ---------- header ---------- */
  $("teacherName").textContent = teacher.name;
  $("userChip").textContent = teacher.facultyId;
  $("logoutLink").addEventListener("click", () => TeacherAuth.logOut());

  /* ---------- table + numbers ---------- */
  function filtered() {
    const q = $("search").value.trim().toLowerCase();
    const st = $("statusFilter").value;
    const gr = $("gradeFilter").value;
    return TeacherAuth.students()
      .filter((s) => {
        const text = (fullName(s) + " " + s.lrn + " " + s.email).toLowerCase();
        return (!q || text.includes(q)) && (!st || statusOf(s).key === st) && (!gr || s.gradeLevel === gr);
      })
      .sort((a, b) => (a.lastName + a.firstName).localeCompare(b.lastName + b.firstName));
  }

  function render() {
    const all = TeacherAuth.students();
    const count = (key) => all.filter((s) => statusOf(s).key === key).length;
    $("statTotal").textContent = all.length;
    $("statWaiting").textContent = count("waiting");
    $("statReady").textContent = count("ready");
    $("statApproved").textContent = count("approved");

    const list = filtered();
    const body = $("rows");
    body.textContent = "";

    list.forEach((s) => {
      const st = statusOf(s);
      const tr = el("tr");

      const nameCell = el("td");
      nameCell.append(el("div", "name", fullName(s)), el("div", "email", s.email));

      const lrn = el("td", "", s.lrn);
      const grade = el("td", "", "Grade " + s.gradeLevel + " · " + (STRANDS[s.strand] || s.strand));
      const docs = el("td", "", docsCount(s) + "/" + REQUIREMENTS.length);
      const status = el("td");
      status.append(el("span", "badge " + st.key, st.label));

      const actions = el("td");
      const box = el("div", "actions");
      const view = el("button", "btn ghost small", "View");
      view.type = "button";
      view.addEventListener("click", () => openDetail(s.email, false));

      const approve = el("button", "btn small", "Approve");
      approve.type = "button";
      approve.disabled = st.key === "approved" || !isPhotosApproved(s);
      approve.title =
        docsCount(s) < REQUIREMENTS.length
          ? "All 4 requirements must be uploaded first"
          : !s.photosApproved
            ? "Student must click APPROVE PHOTOS first"
            : "";
      approve.addEventListener("click", () => decide(s.email, "approved"));

      const reject = el("button", "btn danger small", "Reject");
      reject.type = "button";
      reject.disabled = st.key === "rejected";
      reject.addEventListener("click", () => openDetail(s.email, true));

      box.append(view, approve, reject);
      actions.append(box);
      tr.append(nameCell, lrn, grade, docs, status, actions);
      body.append(tr);
    });

    $("empty").textContent = list.length
      ? ""
      : all.length
        ? "No students match your search."
        : "No students have signed up yet. They'll appear here after they create an account in the student portal.";
  }

  ["search", "statusFilter", "gradeFilter"].forEach((id) => $(id).addEventListener("input", render));

  /* ---------- student details popup ---------- */
  function openDetail(email, startRejectMode = false) {
    const s = TeacherAuth.students().find((x) => x.email === email);
    if (!s) return;
    const st = statusOf(s);

    $("mTitle").textContent = fullName(s);

    const profile = $("mProfile");
    profile.textContent = "";
    const profileRows = [
      ["LRN", s.lrn],
      ["Grade level", "Grade " + s.gradeLevel],
      ["Strand", s.strand],
      ["Email", s.email],
      ["Mobile", s.mobile],
      ["Birth date", s.birthDate],
      ["Status", st.label]
    ];
    if (s.status === "rejected" && s.rejectionReason) {
      profileRows.push(["Rejection note", s.rejectionReason]);
    }
    profileRows.forEach(([k, v]) => profile.append(el("dt", "", k), el("dd", "", v || "-")));

    const docs = $("mDocs");
    docs.textContent = "";
    REQUIREMENTS.forEach((name, i) => {
      const doc = normalizeDoc((s.docs || {})[i]);
      const li = el("li", doc ? "ok" : "missing");

      const row = el("div", "td-doc-row");
      const meta = el("div", "td-doc-meta");
      meta.append(el("span", "td-doc-status " + (doc ? "ok" : "missing"), doc ? "✓" : "•"));

      if (doc && doc.dataUrl && isImageDoc(doc)) {
        const img = document.createElement("img");
        img.className = "td-doc-preview";
        img.src = doc.dataUrl;
        img.alt = name + " preview";
        meta.append(img);
      }

      const textBox = el("div", "td-doc-text");
      textBox.append(
        el("div", "td-doc-title", name),
        el("div", "td-doc-filename", doc ? doc.name : "Not uploaded")
      );
      meta.append(textBox);

      const actionBox = el("div", "td-doc-actions");
      if (doc && doc.dataUrl) {
        const dl = document.createElement("a");
        dl.className = "td-download-btn";
        dl.href = doc.dataUrl;
        dl.download = buildDownloadFilename(s, name, doc);
        dl.textContent = "Download";
        actionBox.append(dl);
      } else if (doc) {
        actionBox.append(el("span", "td-doc-empty", "No file data"));
      } else {
        actionBox.append(el("span", "td-doc-empty", "Not uploaded"));
      }

      row.append(meta, actionBox);
      li.append(row);
      docs.append(li);
    });

    const actions = $("mActions");
    actions.textContent = "";

    const approve = el("button", "btn", "Approve");
    approve.disabled = st.key === "approved" || !isPhotosApproved(s);
    approve.addEventListener("click", () => decide(s.email, "approved"));

    const reject = el("button", "btn danger", "Reject");
    reject.disabled = st.key === "rejected";

    const rejectBox = el("div", "td-reject-box");
    rejectBox.hidden = !startRejectMode;

    const rejectInput = document.createElement("input");
    rejectInput.type = "text";
    rejectInput.className = "td-reject-input";
    rejectInput.placeholder = "reason of rejection";
    rejectInput.value = s.rejectionReason || "";

    const confirmRejectBtn = el("button", "btn danger small", "Submit Rejection");
    confirmRejectBtn.type = "button";
    confirmRejectBtn.addEventListener("click", () => {
      const reason = rejectInput.value.trim();
      if (!reason) {
        rejectInput.focus();
        toast("Please enter a reason of rejection.");
        return;
      }
      decide(s.email, "rejected", reason);
    });

    const cancelRejectBtn = el("button", "btn ghost small", "Cancel");
    cancelRejectBtn.type = "button";
    cancelRejectBtn.addEventListener("click", () => {
      rejectBox.hidden = true;
    });

    reject.addEventListener("click", () => {
      rejectBox.hidden = false;
      rejectInput.focus();
      rejectBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    actions.append(approve, reject);

    if (s.status) {
      const back = el("button", "btn ghost", "Back to pending");
      back.addEventListener("click", () => decide(s.email, "pending"));
      actions.append(back);
    }

    const close = el("button", "btn ghost", "Close");
    close.addEventListener("click", closeDetail);
    actions.append(close);

    rejectBox.append(rejectInput, confirmRejectBtn, cancelRejectBtn);
    actions.append(rejectBox);

    $("modal").classList.add("show");
    $("modal").setAttribute("aria-hidden", "false");
    if (startRejectMode) {
      rejectInput.focus();
    } else {
      close.focus();
    }
  }

  function closeDetail() {
    $("modal").classList.remove("show");
    $("modal").setAttribute("aria-hidden", "true");
  }
  $("modal").addEventListener("click", (e) => { if (e.target === $("modal")) closeDetail(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDetail(); });

  /* ---------- export to CSV ---------- */
  function csvCell(value) {
    let v = String(value == null ? "" : value);
    if (/^[=+\-@]/.test(v)) v = "'" + v;
    return '"' + v.replace(/"/g, '""') + '"';
  }

  $("exportBtn").addEventListener("click", () => {
    const list = filtered();
    if (!list.length) return toast("Nothing to export.");
    const rows = [["Last name", "First name", "Middle name", "LRN", "Grade", "Strand", "Email", "Mobile", "Documents", "Status"]];
    list.forEach((s) => rows.push([
      s.lastName, s.firstName, s.middleName, s.lrn, s.gradeLevel, s.strand, s.email, s.mobile,
      docsCount(s) + "/" + REQUIREMENTS.length, statusOf(s).label
    ]));
    const csv = "\ufeff" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    link.download = "cfsi-students.csv";
    document.body.append(link);
    link.click();
    link.remove();
    toast("Exported " + list.length + " student" + (list.length > 1 ? "s" : ""));
  });

  /* ---------- demo students ---------- */
  const DOC_FILES = ["psa-birth-certificate.pdf", "report-card-form-138.pdf", "good-moral-certificate.pdf", "id-photo-2x2.jpg"];
  function demoStudent(i, first, last, grade, strand, docCount, decision, photosApproved = docCount >= 4, rejectionReason = "") {
    const docs = {};
    for (let d = 0; d < docCount; d++) docs[d] = DOC_FILES[d];
    const s = {
      demo: true,
      firstName: first, middleName: "", lastName: last,
      birthDate: "200" + (7 + (i % 3)) + "-0" + (1 + (i % 9)) + "-1" + (i % 9),
      lrn: "9000000000" + String(10 + i),
      mobile: "091700000" + String(10 + i),
      gradeLevel: grade, strand: strand,
      email: (first + "." + last).toLowerCase().replace(/ /g, "") + "@demo.cfsi.test",
      docs: docs,
      photosApproved: photosApproved,
      createdAt: new Date().toISOString()
    };
    if (decision) {
      s.status = decision;
      s.decidedBy = teacher.facultyId;
      s.decidedAt = new Date().toISOString();
      if (decision === "rejected" && rejectionReason) s.rejectionReason = rejectionReason;
    }
    return s;
  }

  $("demoBtn").addEventListener("click", () => {
    const added = TeacherAuth.addDemoStudents([
      demoStudent(1, "Maria", "Santos", "11", "ABM", 4, null, true),
      demoStudent(2, "Joshua", "Reyes", "12", "ICT", 4, "approved", true),
      demoStudent(3, "Angela", "Cruz", "11", "HUMSS", 2, null, false),
      demoStudent(4, "Miguel", "Dela Cruz", "12", "ABM", 1, null, false),
      demoStudent(5, "Sofia", "Mendoza", "12", "HUMSS", 4, null, false),
      demoStudent(6, "Carlo", "Villanueva", "11", "ICT", 4, "rejected", true, "Blurry Form 138 scan, please re-upload a clearer copy.")
    ]);
    if (added < 0) return toast("Couldn't save. Check that browser storage is allowed.");
    toast(added ? "Added " + added + " demo students" : "Demo students are already loaded");
    render();
  });

  let clearArmed = false;
  $("clearDemoBtn").addEventListener("click", () => {
    const btn = $("clearDemoBtn");
    if (!TeacherAuth.students().some((s) => s.demo)) return toast("There's no demo data to clear.");
    if (!clearArmed) {
      clearArmed = true;
      btn.textContent = "Click again to confirm";
      setTimeout(() => { clearArmed = false; btn.textContent = "Clear demo data"; }, 3000);
      return;
    }
    clearArmed = false;
    btn.textContent = "Clear demo data";
    const removed = TeacherAuth.clearDemoStudents();
    toast(removed < 0 ? "Couldn't clear the demo data." : "Removed " + removed + " demo students");
    render();
  });

  window.addEventListener("focus", render);
  render();
})();
