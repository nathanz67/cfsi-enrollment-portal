// Student portal behavior: profile details, editable profile, requirement uploads + preview, photo approval + cancel, status tracker + decision box
(() => {
  const STRAND_LABELS = {
    ICT: "ICT – Information & Communications Technology",
    ABM: "ABM – Accountancy, Business & Management",
    HUMSS: "HUMSS – Humanities & Social Sciences"
  };

  const REQUIREMENTS = [
    "PSA Birth Certificate",
    "Report Card (Form 138)",
    "Good Moral Certificate",
    "2x2 ID Photo"
  ];

  const MAX_MB = 5;
  const MAX_IMAGE_DIM = 900;
  const $ = (id) => document.getElementById(id);

  function setText(id, value) {
    const el = $(id);
    if (el) el.textContent = value ?? "";
  }

  const auth = window.Auth || {};
  let sessionUser = typeof auth.currentUser === "function" ? auth.currentUser() : null;

  if (!sessionUser) {
    try {
      const studentsList = JSON.parse(localStorage.getItem("cfsi_students") || "[]");
      if (Array.isArray(studentsList) && studentsList.length === 1) {
        sessionUser = studentsList[0];
      }
    } catch (_) {}
  }

  if (!sessionUser) {
    window.location.href = "../Login.html";
    return;
  }

  let currentRecord = { ...sessionUser };
  const uploaded = { ...(currentRecord.docs || {}) };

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

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error || new Error("Failed to read file"));
      reader.readAsDataURL(file);
    });
  }

  function compressImageDataUrl(dataUrl, mimeType = "image/jpeg") {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > MAX_IMAGE_DIM || height > MAX_IMAGE_DIM) {
          if (width >= height) {
            height = Math.round((height * MAX_IMAGE_DIM) / width);
            width = MAX_IMAGE_DIM;
          } else {
            width = Math.round((width * MAX_IMAGE_DIM) / height);
            height = MAX_IMAGE_DIM;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(dataUrl);

        ctx.drawImage(img, 0, 0, width, height);
        const outType = mimeType === "image/png" ? "image/png" : "image/jpeg";
        const quality = outType === "image/jpeg" ? 0.78 : undefined;
        try {
          resolve(canvas.toDataURL(outType, quality));
        } catch (_) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  function syncLatestRecord() {
    if (typeof auth.currentUser === "function") {
      const latest = auth.currentUser();
      if (latest) {
        currentRecord = { ...currentRecord, ...latest };
      }
    }
    try {
      const studentsList = JSON.parse(localStorage.getItem("cfsi_students") || "[]");
      if (Array.isArray(studentsList)) {
        const match = studentsList.find((item) => item.email === currentRecord.email);
        if (match) {
          currentRecord = { ...currentRecord, ...match };
        }
      }
    } catch (_) {}
  }

  function syncStudentFieldsToStorage(fields) {
    currentRecord = { ...currentRecord, ...fields };

    if (typeof auth.updateUser === "function") {
      auth.updateUser((user) => {
        Object.assign(user, fields);
      });
    }

    try {
      const studentsList = JSON.parse(localStorage.getItem("cfsi_students") || "[]");
      if (Array.isArray(studentsList)) {
        const index = studentsList.findIndex((item) => item.email === currentRecord.email);
        if (index !== -1) {
          studentsList[index] = { ...studentsList[index], ...fields };
          localStorage.setItem("cfsi_students", JSON.stringify(studentsList));
        }
      }
    } catch (_) {}
  }

  function buildStudentViewModel(user) {
    const first = (user?.firstName || "").trim();
    const middle = (user?.middleName || "").trim();
    const last = (user?.lastName || "").trim();
    const combinedName = [first, middle, last].filter(Boolean).join(" ");
    const rawMobile = String(user?.mobile || user?.phone || "").trim();
    const gradeVal = String(user?.gradeLevel || user?.grade || "").trim();
    const rawStrand = String(user?.strand || "").trim().toUpperCase();

    return {
      firstName: first || "Student",
      middleName: middle,
      lastName: last,
      fullName: combinedName || "Student",
      lrn: (user?.lrn || "").trim() || "Not provided",
      rawLrn: (user?.lrn || "").trim(),
      mobile: rawMobile || "Not provided",
      rawMobile,
      grade: gradeVal,
      gradeText: gradeVal ? "Grade " + gradeVal : "Not set",
      rawStrand,
      strand: STRAND_LABELS[rawStrand] || user?.strand || "Not set",
      email: (user?.email || "").trim()
    };
  }

  function renderProfile() {
    const vm = buildStudentViewModel(currentRecord);
    setText("firstName", vm.firstName);
    setText("userChip", vm.fullName);

    document.querySelectorAll("[data-field]").forEach((el) => {
      el.textContent = vm[el.dataset.field] ?? "";
    });
  }

  function setEditMode(editing) {
    const view = $("profileView");
    const form = $("profileForm");
    const editBtn = $("editProfileBtn");
    const msg = $("profileMsg");

    if (!view || !form || !editBtn) return;

    if (editing) {
      const vm = buildStudentViewModel(currentRecord);
      if ($("editFirstName")) $("editFirstName").value = vm.firstName === "Student" && !currentRecord.firstName ? "" : vm.firstName;
      if ($("editMiddleName")) $("editMiddleName").value = vm.middleName;
      if ($("editLastName")) $("editLastName").value = vm.lastName;
      if ($("editLrn")) $("editLrn").value = vm.rawLrn;
      if ($("editMobile")) $("editMobile").value = vm.rawMobile;
      if ($("editGrade")) $("editGrade").value = vm.grade;
      if ($("editStrand")) $("editStrand").value = vm.rawStrand;
      if ($("editEmail")) $("editEmail").value = vm.email;
      if (msg) msg.textContent = "";

      view.hidden = true;
      form.hidden = false;
      editBtn.hidden = true;
      $("editFirstName")?.focus();
    } else {
      view.hidden = false;
      form.hidden = true;
      editBtn.hidden = false;
    }
  }

  function saveProfileChanges(updated) {
    const previousEmail = currentRecord.email;
    currentRecord = {
      ...currentRecord,
      ...updated
    };

    if (typeof auth.updateUser === "function") {
      auth.updateUser((user) => {
        Object.assign(user, updated);
      });
      const refreshed = typeof auth.currentUser === "function" ? auth.currentUser() : null;
      if (refreshed) {
        currentRecord = { ...refreshed };
      }
    }

    try {
      const studentsList = JSON.parse(localStorage.getItem("cfsi_students") || "[]");
      if (Array.isArray(studentsList)) {
        const index = studentsList.findIndex(
          (item) => item.email === previousEmail || item.email === currentRecord.email
        );
        if (index !== -1) {
          studentsList[index] = { ...studentsList[index], ...updated };
          localStorage.setItem("cfsi_students", JSON.stringify(studentsList));
        }
      }
    } catch (_) {}
  }

  function saveDocToStorage(index, docPayload) {
    let savedOk = true;
    if (typeof auth.updateUser === "function") {
      savedOk = auth.updateUser((user) => {
        user.docs = { ...(user.docs || {}), [index]: docPayload };
        user.photosApproved = false;
      });
    }
    if (!savedOk) {
      try {
        const studentsList = JSON.parse(localStorage.getItem("cfsi_students") || "[]");
        if (Array.isArray(studentsList)) {
          const idx = studentsList.findIndex((s) => s.email === currentRecord.email);
          if (idx !== -1) {
            studentsList[idx].docs = { ...(studentsList[idx].docs || {}), [index]: docPayload };
            studentsList[idx].photosApproved = false;
            localStorage.setItem("cfsi_students", JSON.stringify(studentsList));
            savedOk = true;
          }
        }
      } catch (_) {
        savedOk = false;
      }
    }
    currentRecord.photosApproved = false;
    return savedOk;
  }

  function findEnrollmentStatusCard() {
    const trackerEl = $("tracker");
    if (trackerEl) {
      const card = trackerEl.closest("section, .card, article, .status-card, .enrollment-status");
      if (card) return card;
    }
    const headings = [...document.querySelectorAll("h1, h2, h3, h4")];
    const statusHeading = headings.find((h) => /enrollment status/i.test(h.textContent || ""));
    if (statusHeading) {
      return statusHeading.closest("section, .card, article, div") || statusHeading.parentElement;
    }
    return null;
  }

  function renderDecisionBanner(decision, rejectionReason, progressState = {}) {
    const statusCard = findEnrollmentStatusCard();
    if (!statusCard || !statusCard.parentElement) return;

    let banner = $("decisionBannerBox");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "decisionBannerBox";
      banner.className = "decision-banner-box";
      banner.hidden = true;

      const badge = document.createElement("div");
      badge.id = "decisionBannerBadge";
      badge.className = "decision-banner-badge";

      const headline = document.createElement("div");
      headline.id = "decisionBannerHeadline";
      headline.className = "decision-banner-headline";

      const subtext = document.createElement("div");
      subtext.id = "decisionBannerSubtext";
      subtext.className = "decision-banner-subtext";

      banner.append(badge, headline, subtext);
      statusCard.insertAdjacentElement("afterend", banner);
    }

    const badgeEl = $("decisionBannerBadge");
    const headlineEl = $("decisionBannerHeadline");
    const subtextEl = $("decisionBannerSubtext");

    banner.hidden = false;

    if (decision === "approved") {
      banner.className = "decision-banner-box is-approved";
      badgeEl.textContent = "ENROLLMENT UPDATE";
      headlineEl.textContent = "APPROVED, Welcome to CFSI";
      subtextEl.textContent = "Your enrollment requirements have been verified and approved by the faculty.";
    } else if (decision === "rejected") {
      const reason = String(rejectionReason || "").trim() || "Please review your submitted documents and re-upload.";
      banner.className = "decision-banner-box is-rejected";
      badgeEl.textContent = "ENROLLMENT UPDATE";
      headlineEl.textContent = `REJECTED, ${reason}`;
      subtextEl.textContent = "Replace any flagged documents below and click APPROVE PHOTOS again to resubmit.";
    } else {
      banner.className = "decision-banner-box is-pending";
      badgeEl.textContent = "ENROLLMENT STATUS";
      headlineEl.textContent = "PENDING, Application under review";

      if (progressState.photosApproved) {
        subtextEl.textContent = "Your requirements are approved and submitted. Waiting for faculty review.";
      } else if (progressState.allUploaded) {
        subtextEl.textContent = "All 4 requirements are uploaded. Click APPROVE PHOTOS below to send for review.";
      } else {
        const left = Math.max(0, (progressState.total || 4) - (progressState.count || 0));
        subtextEl.textContent = `Pending submission: upload ${left} more requirement${left === 1 ? "" : "s"} to continue.`;
      }
    }
  }

  function renderApprovePhotosControl() {
    const listEl = $("docList");
    if (!listEl || !listEl.parentElement) return;

    let footer = $("approvePhotosFooter");
    if (!footer) {
      footer = document.createElement("div");
      footer.id = "approvePhotosFooter";
      footer.className = "approve-photos-footer";

      const btnRow = document.createElement("div");
      btnRow.id = "approvePhotosActions";
      btnRow.className = "approve-photos-actions";

      const btn = document.createElement("button");
      btn.id = "approvePhotosBtn";
      btn.type = "button";
      btn.className = "approve-photos-btn";

      const cancelBtn = document.createElement("button");
      cancelBtn.id = "cancelPhotosBtn";
      cancelBtn.type = "button";
      cancelBtn.className = "cancel-photos-btn";
      cancelBtn.textContent = "CANCEL";
      cancelBtn.hidden = true;

      const hint = document.createElement("div");
      hint.id = "approvePhotosHint";
      hint.className = "approve-photos-hint";

      btn.addEventListener("click", () => {
        const count = Object.keys(uploaded).length;
        if (count < REQUIREMENTS.length) return;
        const updates = { photosApproved: true };
        if (currentRecord.status === "rejected") {
          updates.status = undefined;
          updates.rejectionReason = "";
        }
        syncStudentFieldsToStorage(updates);
        updateStatus();
      });

      cancelBtn.addEventListener("click", () => {
        syncStudentFieldsToStorage({ photosApproved: false });
        updateStatus();
      });

      btnRow.append(btn, cancelBtn);
      footer.append(btnRow, hint);
      listEl.parentElement.appendChild(footer);
    }

    const total = REQUIREMENTS.length;
    const count = Object.keys(uploaded).length;
    const allUploaded = count >= total;
    const isApproved = Boolean(currentRecord.photosApproved) && allUploaded;

    const btnRow = $("approvePhotosActions");
    const btn = $("approvePhotosBtn");
    const cancelBtn = $("cancelPhotosBtn");
    const hint = $("approvePhotosHint");

    btnRow.classList.toggle("has-cancel", isApproved);
    btn.disabled = !allUploaded || isApproved;
    btn.textContent = isApproved ? "PHOTOS APPROVED ✓" : "APPROVE PHOTOS";
    btn.classList.toggle("is-approved", isApproved);

    cancelBtn.hidden = !isApproved;

    if (!allUploaded) {
      const left = total - count;
      hint.textContent = `Upload all ${total} requirements (${left} left) to enable photo approval.`;
    } else if (!isApproved) {
      hint.textContent = "Review your uploaded previews above, then click APPROVE PHOTOS to submit for review.";
    } else {
      hint.textContent = "Photos approved for review. Click CANCEL if you need to change or re-upload any file.";
    }
  }

  function updateTrackerLine(states) {
    const tracker = $("tracker");
    if (!tracker) return;

    let fillEl = tracker.querySelector(".tracker-line-fill");
    if (!fillEl) {
      fillEl = document.createElement("span");
      fillEl.className = "tracker-line-fill";
      fillEl.setAttribute("aria-hidden", "true");
      tracker.prepend(fillEl);
    }

    // Steps 1..4 sit at centers ~12.5%, ~37.5%, ~62.5%, ~87.5% across the 4-column grid.
    // Max span between step 1 and step 4 is 75% of the tracker width (from left: 12.5% to right: 12.5%).
    const activeIndices = states
      .map((st, idx) => (st === "done" || st === "current" ? idx : -1))
      .filter((idx) => idx >= 0);
    const highestStep = activeIndices.length ? Math.max(...activeIndices) : 0;
    const segmentsDone = Math.min(3, Math.max(0, highestStep));
    const fillPercent = (segmentsDone / 3) * 75;

    fillEl.style.width = fillPercent + "%";
  }

  function updateStatus() {
    syncLatestRecord();

    const total = REQUIREMENTS.length;
    const count = Object.keys(uploaded).length;
    const allUploaded = count === total;
    const photosApproved = allUploaded && Boolean(currentRecord.photosApproved);
    const decision = currentRecord.status || "pending";

    if ($("barFill")) $("barFill").style.width = (count / total) * 100 + "%";
    setText("docCount", count + " of " + total + " requirements uploaded");

    let states;
    let message;

    if (decision === "approved") {
      states = ["done", "done", "done", "done"];
      message = "Congratulations! Your enrollment has been approved and you are officially enrolled.";
    } else if (decision === "rejected") {
      states = ["done", photosApproved ? "done" : "current", photosApproved ? "current" : "", ""];
      message = "Your application was marked as rejected during review. See the faculty note below.";
    } else if (photosApproved) {
      states = ["done", "done", "current", ""];
      message = "All requirements approved and submitted. The registrar is now reviewing your documents.";
    } else if (allUploaded) {
      states = ["done", "current", "", ""];
      message = "All 4 files uploaded. Click APPROVE PHOTOS below to send your requirements for review.";
    } else {
      states = ["done", "current", "", ""];
      const left = total - count;
      message = "Upload the remaining " + left + " requirement" + (left > 1 ? "s" : "") + " to move on to review.";
    }

    const tracker = $("tracker");
    if (tracker) {
      const stepItems = [...tracker.children].filter((node) => node.tagName === "LI");
      stepItems.forEach((li, i) => {
        li.className = states[i] || "";
      });
      updateTrackerLine(states);
    }
    setText("statusText", message);
    renderDecisionBanner(decision, currentRecord.rejectionReason, {
      total,
      count,
      allUploaded,
      photosApproved
    });
    renderApprovePhotosControl();
  }

  function renderRequirements() {
    const listEl = $("docList");
    if (!listEl) return;
    listEl.innerHTML = "";

    REQUIREMENTS.forEach((name, i) => {
      const doc = normalizeDoc(uploaded[i]);
      const li = document.createElement("li");

      const leftGroup = document.createElement("div");
      leftGroup.className = "doc-left";

      if (doc && isImageDoc(doc) && doc.dataUrl) {
        const thumb = document.createElement("img");
        thumb.className = "doc-thumb";
        thumb.src = doc.dataUrl;
        thumb.alt = `${name} preview`;
        leftGroup.appendChild(thumb);
      }

      const info = document.createElement("div");
      const title = document.createElement("div");
      title.className = "doc-name";
      title.textContent = name;

      const file = document.createElement("div");
      file.className = "doc-file";
      file.textContent = doc ? doc.name : "Not uploaded";

      info.append(title, file);
      leftGroup.appendChild(info);

      const label = document.createElement("label");
      label.className = "upload";
      label.append(doc ? "Replace" : "Upload");

      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".pdf,.jpg,.jpeg,.png";
      label.append(input);

      input.addEventListener("change", async () => {
        const f = input.files[0];
        if (!f) return;

        if (f.size > MAX_MB * 1024 * 1024) {
          file.textContent = "File too large (max " + MAX_MB + " MB)";
          input.value = "";
          return;
        }

        file.textContent = "Processing " + f.name + "...";

        let dataUrl = "";
        try {
          dataUrl = await readFileAsDataUrl(f);
          if (f.type && f.type.startsWith("image/")) {
            dataUrl = await compressImageDataUrl(dataUrl, f.type);
          }
        } catch (_) {
          dataUrl = "";
        }

        const payload = {
          name: f.name,
          type: f.type || "",
          dataUrl
        };

        const stored = saveDocToStorage(i, payload);
        if (!stored && dataUrl) {
          const nameOnlyPayload = { name: f.name, type: f.type || "", dataUrl: "" };
          saveDocToStorage(i, nameOnlyPayload);
          uploaded[i] = nameOnlyPayload;
          file.textContent = f.name + " (preview skipped: storage full)";
        } else {
          uploaded[i] = payload;
          file.textContent = f.name;
        }

        label.firstChild.nodeValue = "Replace";
        renderRequirements();
        updateStatus();
      });

      li.append(leftGroup, label);
      listEl.appendChild(li);
    });
  }

  $("editProfileBtn")?.addEventListener("click", () => setEditMode(true));
  $("cancelProfileBtn")?.addEventListener("click", () => setEditMode(false));

  $("profileForm")?.addEventListener("submit", (e) => {
    e.preventDefault();

    const updated = {
      firstName: ($("editFirstName")?.value || "").trim(),
      middleName: ($("editMiddleName")?.value || "").trim(),
      lastName: ($("editLastName")?.value || "").trim(),
      lrn: ($("editLrn")?.value || "").trim(),
      mobile: ($("editMobile")?.value || "").trim(),
      gradeLevel: $("editGrade")?.value || "",
      grade: $("editGrade")?.value || "",
      strand: $("editStrand")?.value || "",
      email: ($("editEmail")?.value || "").trim()
    };

    if (!updated.firstName || !updated.lastName || !updated.email) {
      setText("profileMsg", "Please fill out first name, last name, and email.");
      return;
    }

    saveProfileChanges(updated);
    renderProfile();
    setEditMode(false);
  });

  document.querySelector(".logout")?.addEventListener("click", (e) => {
    e.preventDefault();
    if (typeof auth.logOut === "function") {
      auth.logOut();
    }
    window.location.href = "../Login.html";
  });

  window.addEventListener("focus", updateStatus);

  renderProfile();
  renderRequirements();
  updateStatus();
})();
