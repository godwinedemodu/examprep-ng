// Approve or reject teacher accounts

let page = 1;
let status = "pending";

async function review(teacher, decision, button) {
  const alertBox = document.getElementById("page-alert");
  hideAlert(alertBox);
  const ok = decision === "approved"
    ? await askConfirm(teacher.full_name + " will be able to create classes and set assignments. They'll get an email.", { title: "Approve this teacher?", okText: "Approve" })
    : await askConfirm(teacher.full_name + " won't be able to create classes. They'll get an email.", { title: "Reject this teacher?", okText: "Reject", danger: true });
  if (!ok) return;

  try {
    setLoading(button, true, "Saving...");
    const res = await apiRequest("/admin/teachers/" + teacher._id + "/approval", "PATCH", { decision: decision });
    // the API says when the email to the teacher failed
    showAlert(alertBox, res.message + ": " + teacher.full_name, res.data.email_sent ? "success" : "info");
    loadTeachers();
  } catch (err) {
    showPageError(err);
    setLoading(button, false);
  }
}

async function loadTeachers() {
  const list = document.getElementById("teacher-list");
  try {
    const res = await apiRequest("/admin/teachers?limit=20&status=" + status + "&page=" + page);

    list.innerHTML = "";
    if (!res.data.length) {
      list.innerHTML = '<p class="card empty-box">No ' + status + " teachers.</p>";
    }

    res.data.forEach(function (t) {
      const row = document.createElement("article");
      row.className = "card table-row";
      row.style.gridTemplateColumns = "1.3fr 1.8fr 1fr 0.9fr 1.6fr";

      let buttons = "";
      if (t.teacher_status !== "approved") buttons += '<button type="button" class="btn btn-blue btn-small approve-btn">Approve</button>';
      if (t.teacher_status !== "rejected") buttons += '<button type="button" class="btn btn-outline btn-small reject-btn" style="color: #dc2626;">Reject</button>';

      row.innerHTML = `
        <strong>${escapeHtml(t.full_name)}</strong>
        <span style="word-break: break-all;">${escapeHtml(t.email)}</span>
        <span class="muted">Joined ${formatDate(t.created_at)}</span>
        <span>${TEACHER_BADGES[t.teacher_status] || ""}</span>
        <span style="display: flex; gap: 8px; flex-wrap: wrap;">${buttons}</span>`;

      const approveBtn = row.querySelector(".approve-btn");
      if (approveBtn) approveBtn.addEventListener("click", function () { review(t, "approved", approveBtn); });
      const rejectBtn = row.querySelector(".reject-btn");
      if (rejectBtn) rejectBtn.addEventListener("click", function () { review(t, "rejected", rejectBtn); });

      list.appendChild(row);
    });

    updatePager(page, res.pagination.pages || 1);
  } catch (err) {
    showPageError(err);
  }
}

document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll("#status-pills .pill").forEach(function (pill) {
    pill.addEventListener("click", function () {
      document.querySelectorAll("#status-pills .pill").forEach(function (p) { p.classList.remove("active"); });
      pill.classList.add("active");
      status = pill.dataset.status;
      page = 1;
      loadTeachers();
    });
  });

  document.getElementById("prev-page").addEventListener("click", function () { page--; loadTeachers(); });
  document.getElementById("next-page").addEventListener("click", function () { page++; loadTeachers(); });

  loadTeachers();
});
