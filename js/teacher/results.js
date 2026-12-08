// Results page

let classId = null;
let page = 1;

const STATUS_BADGES = {
  not_started: '<span class="badge badge-grey">Not started</span>',
  in_progress: '<span class="badge badge-yellow">In progress</span>',
  completed: '<span class="badge badge-green">Completed</span>',
  missed: '<span class="badge badge-red">Missed</span>'
};

function studentRows(students) {
  if (!students.length) return '<p class="muted" style="padding: 10px 0;">No students in this class yet.</p>';

  let html = `
    <div class="table-head table-row" style="grid-template-columns: 1.6fr 1fr 1fr 1fr 1.2fr; border-radius: 10px; margin-top: 12px;">
      <span>Student</span><span>Status</span><span>Score</span><span>Percentage</span><span>Submitted</span>
    </div>`;

  students.forEach(function (s) {
    const done = s.status === "completed";
    html += `
      <div class="table-row" style="grid-template-columns: 1.6fr 1fr 1fr 1fr 1.2fr; border-bottom: 1px solid #e2e8f0;">
        <strong>${escapeHtml(s.full_name)}</strong>
        <span>${STATUS_BADGES[s.status] || ""}</span>
        <span>${done ? s.raw_score + "/" + s.total_questions : "-"}</span>
        <span>${done ? `<strong style="color: ${scoreColour(s.percentage)};">${Math.round(s.percentage)}%</strong>` : "-"}</span>
        <span class="muted">${done ? formatDateTime(s.submitted_at) : "-"}</span>
      </div>`;
  });
  return html;
}

function showWeakTopics(weak, studentCount) {
  const box = document.getElementById("weak-topics");
  if (!weak.length) {
    box.innerHTML = '<p class="muted">No weak topics yet. They show once students have answered enough questions.</p>';
    return;
  }
  box.innerHTML = "";
  weak.forEach(function (w) {
    box.innerHTML += `
      <div style="display: flex; justify-content: space-between; gap: 10px; font-size: 14px;">
        <span><strong>${escapeHtml(w.topic.name)}</strong> <span class="muted">${escapeHtml(w.subject.name)}</span></span>
        <span>${w.weak_count} of ${studentCount} students weak</span>
      </div>`;
  });
}

async function loadResults() {
  const list = document.getElementById("result-list");
  try {
    const res = await apiRequest("/classes/" + classId + "/results?limit=5&page=" + page);
    const data = res.data;
    const pages = res.pagination.pages || 1;

    document.getElementById("result-title").textContent = "Results for " + data.class.name;
    document.getElementById("result-sub").textContent = plural(data.student_count, "student") + " · " + plural(res.pagination.total, "assignment");
    showWeakTopics(data.weak_topics, data.student_count);

    list.innerHTML = "";
    if (!data.assignments.length) {
      list.innerHTML = '<p class="card empty-box">No assignments yet. <a href="/teacher/assign.html?class_id=' + classId + '">Set one</a></p>';
    }

    data.assignments.forEach(function (a) {
      const avg = a.average_percentage === null ? "-" : Math.round(a.average_percentage) + "%";
      list.innerHTML += `
        <article class="card">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap;">
            <div>
              <h2 style="font-size: 17px; margin-bottom: 4px;">${escapeHtml(a.title)} ${modeBadge(a.mode)}</h2>
              <p class="muted">${escapeHtml(a.subject.name)}${a.topic ? " · " + escapeHtml(a.topic.name) : ""} · ${a.question_count} questions · Due ${formatDateTime(a.deadline)}</p>
            </div>
            <div style="display: flex; gap: 18px; text-align: center;">
              <div><p style="font-size: 20px; font-weight: 800;">${a.completed_count}/${a.student_count}</p><p class="muted">Completed</p></div>
              <div><p style="font-size: 20px; font-weight: 800;">${avg}</p><p class="muted">Average</p></div>
            </div>
          </div>
          ${studentRows(a.students)}
        </article>`;
    });

    document.getElementById("page-text").textContent = "Page " + page + " of " + pages;
    document.getElementById("prev-page").disabled = page <= 1;
    document.getElementById("next-page").disabled = page >= pages;
  } catch (err) {
    showPageError(err);
  }
}

// the CSV needs the login token, so a plain link won't work
async function downloadCsv() {
  const btn = document.getElementById("csv-btn");
  try {
    setLoading(btn, true, "Downloading...");
    const response = await fetch(API_BASE + "/classes/" + classId + "/results/export", {
      headers: { Authorization: "Bearer " + localStorage.getItem("examprep_token") }
    });
    if (!response.ok) throw new Error("Could not download the results. Try again.");

    const disposition = response.headers.get("content-disposition") || "";
    const match = disposition.match(/filename="(.+)"/);
    const blob = await response.blob();

    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = match ? match[1] : "class-results.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  } catch (err) {
    showPageError(err);
  } finally {
    setLoading(btn, false);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  const select = document.getElementById("class-select");
  document.getElementById("csv-btn").addEventListener("click", downloadCsv);
  document.getElementById("prev-page").addEventListener("click", function () { page--; loadResults(); });
  document.getElementById("next-page").addEventListener("click", function () { page++; loadResults(); });
  select.addEventListener("change", function () {
    classId = select.value;
    page = 1;
    history.replaceState(null, "", "/teacher/submissions.html?class_id=" + classId);
    loadResults();
  });

  try {
    const user = await loadTeacher();
    if (!user) return;

    const classes = await fillClassSelect(select, getQueryParam("class_id"));
    if (!classes.length) {
      document.getElementById("results-area").style.display = "none";
      showAlert(document.getElementById("page-alert"), "No classes yet. Create a class to see results here.", "info");
      return;
    }
    classId = select.value;
    loadResults();
  } catch (err) {
    showPageError(err);
  }
});
