let page = 1;
let status = "open";

const REPORT_BADGES = {
  open: '<span class="badge badge-yellow">Open</span>',
  resolved: '<span class="badge badge-green">Resolved</span>',
  rejected: '<span class="badge badge-grey">Rejected</span>'
};

function questionHtml(q) {
  if (!q) return '<p class="muted">This question has been removed.</p>';

  const options = q.options.map(function (o) {
    const right = o.label === q.correct_option;
    return `<li style="${right ? "color: #16a34a; font-weight: 700;" : ""}">${o.label}. ${escapeHtml(o.text)}${right ? " " + icon("checkmark") + " marked correct" : ""}</li>`;
  }).join("");

  return `
    <div style="background: #f8fafc; border-radius: 12px; padding: 14px 16px; margin: 12px 0;">
      <p class="muted" style="margin-bottom: 6px;">${escapeHtml(q.subject.name)} · ${escapeHtml(q.exam.code)} ${QUESTION_BADGES[q.status] || ""}</p>
      <p style="font-weight: 600;">${escapeHtml(q.stem_text)}</p>
      <ul style="list-style: none; margin: 8px 0; display: flex; flex-direction: column; gap: 4px;">${options}</ul>
      <p class="muted">${q.explanation_text ? escapeHtml(q.explanation_text) : "No explanation yet."}</p>
      <a href="/admin/question.html?id=${q._id}" class="link-btn" style="display: inline-block; margin-top: 8px;">Edit this question ${icon("arrow-forward")}</a>
    </div>`;
}

async function closeReport(report, action, card) {
  const alertBox = document.getElementById("page-alert");
  const note = card.querySelector(".resolution-input").value.trim();
  hideAlert(alertBox);

  if (!note) {
    showAlert(alertBox, "Add a short note on what was done. The student gets it in an email.");
    return;
  }

  const ok = action === "resolve"
    ? await askConfirm("The student will get an email with your note.", { title: "Resolve this report?", okText: "Resolve" })
    : await askConfirm("The student will get an email with your note saying the question is correct.", { title: "Reject this report?", okText: "Reject", danger: true });
  if (!ok) return;

  const btn = card.querySelector(action === "resolve" ? ".resolve-btn" : ".reject-btn");
  try {
    setLoading(btn, true, "Saving...");
    const res = await apiRequest("/admin/reports/" + report._id, "PATCH", { action: action, resolution: note });
    let message = res.message + ".";
    if (res.data.question_status === "published" && report.question && report.question.status === "flagged") {
      message += " The question is back with students.";
    }
    showAlert(alertBox, message, res.data.email_sent ? "success" : "info");
    loadReports();
  } catch (err) {
    showPageError(err);
    setLoading(btn, false);
  }
}

async function loadReports() {
  const list = document.getElementById("report-list");
  try {
    const res = await apiRequest("/admin/reports?limit=10&status=" + status + "&page=" + page);
    // closing the last report on a page leaves it empty, so go back one
    if (!res.data.length && page > 1) {
      page--;
      loadReports();
      return;
    }
    document.getElementById("report-total").textContent = plural(res.pagination.total, "report");

    list.innerHTML = "";
    if (!res.data.length) {
      list.innerHTML = `<p class="card empty-box">No ${status} reports.</p>`;
    }

    res.data.forEach(function (r) {
      const card = document.createElement("article");
      card.className = "card";
      const reporter = r.reporter ? r.reporter.full_name + " (" + r.reporter.email + ")" : "A student";

      let bottom;
      if (r.status === "open") {
        bottom = `
          <label class="field-label">What did you do?</label>
          <textarea class="field resolution-input" rows="2" maxlength="1000" placeholder="For example: fixed option C, thanks for spotting it"></textarea>
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <button type="button" class="btn btn-blue btn-small resolve-btn">Resolve</button>
            <button type="button" class="btn btn-outline btn-small reject-btn">Reject</button>
          </div>`;
      } else {
        const by = r.resolved_by ? r.resolved_by.full_name : "an admin";
        bottom = `
          <p><strong>Note to student:</strong> ${escapeHtml(r.resolution)}</p>
          <p class="muted" style="margin-top: 4px;">Closed by ${escapeHtml(by)} on ${formatDateTime(r.resolved_at)}</p>`;
      }

      card.innerHTML = `
        <div style="display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
          <p><strong>${escapeHtml(reporter)}</strong> <span class="muted">reported on ${formatDateTime(r.created_at)}</span></p>
          ${REPORT_BADGES[r.status]}
        </div>
        <p style="margin-top: 10px; padding-left: 12px; border-left: 3px solid #f59e0b;">"${escapeHtml(r.reason)}"</p>
        ${questionHtml(r.question)}
        ${bottom}`;

      if (r.status === "open") {
        card.querySelector(".resolve-btn").addEventListener("click", function () { closeReport(r, "resolve", card); });
        card.querySelector(".reject-btn").addEventListener("click", function () { closeReport(r, "reject", card); });
      }
      list.appendChild(card);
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
      loadReports();
    });
  });

  document.getElementById("prev-page").addEventListener("click", function () { page--; loadReports(); });
  document.getElementById("next-page").addEventListener("click", function () { page++; loadReports(); });

  loadReports();
});
