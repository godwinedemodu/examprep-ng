// One class and its assignments

let classId = null;
let page = 1;

const PROGRESS_BADGES = {
  not_started: '<span class="badge badge-grey">Not started</span>',
  in_progress: '<span class="badge badge-yellow">In progress</span>',
  completed: '<span class="badge badge-green">Completed</span>',
  missed: '<span class="badge badge-red">Missed</span>'
};

function actionHtml(a) {
  const progress = a.my_progress;
  const runner = a.mode === "cbt" ? "mock" : "practice";

  if (progress.status === "completed") {
    return `<a href="/student/quiz-result.html?session=${progress.session_id}" class="btn btn-outline btn-small">View result</a>`;
  }
  if (progress.status === "in_progress") {
    return `<a href="/student/${runner}.html?session=${progress.session_id}" class="btn btn-blue btn-small">Continue</a>`;
  }
  if (progress.status === "not_started" && a.is_open) {
    return `<button type="button" class="btn btn-blue btn-small start-btn" data-id="${a._id}">Start</button>`;
  }
  return "";
}

async function startAssignment(btn) {
  hideAlert(document.getElementById("page-alert"));
  try {
    setLoading(btn, true, "Starting...");
    const res = await apiRequest("/sessions", "POST", { assignment_id: btn.dataset.id });
    const session = res.data.session;
    const runner = session.mode === "cbt" ? "mock" : "practice";
    window.location.href = "/student/" + runner + ".html?session=" + session._id;
  } catch (err) {
    showPageError(err);
    setLoading(btn, false);
  }
}

async function loadAssignments() {
  const list = document.getElementById("assignment-list");
  try {
    const res = await apiRequest("/classes/" + classId + "/assignments?limit=10&page=" + page);
    const pages = res.pagination.pages || 1;

    list.innerHTML = "";
    if (!res.data.length) {
      list.innerHTML = '<p class="card empty-box">No assignments yet.</p>';
    }

    res.data.forEach(function (a) {
      let details = escapeHtml(a.subject.name);
      if (a.topic) details += " · " + escapeHtml(a.topic.name);
      details += " · " + a.question_count + " questions";
      if (a.mode === "cbt" && a.duration_minutes) details += " · " + a.duration_minutes + " minutes";

      let score = "";
      if (a.my_progress.status === "completed") {
        score = `<strong style="color: ${scoreColour(a.my_progress.percentage)};">${Math.round(a.my_progress.percentage)}%</strong>`;
      }

      list.innerHTML += `
        <article class="card" style="display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap;">
          <div>
            <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 4px;">
              <strong style="font-size: 16px;">${escapeHtml(a.title)}</strong>
              ${a.mode === "cbt" ? '<span class="badge">Mock</span>' : '<span class="badge badge-grey">Practice</span>'}
              ${PROGRESS_BADGES[a.my_progress.status] || ""}
            </div>
            <p class="muted">${details}</p>
            <p class="muted">Due ${formatDateTime(a.deadline)}${a.is_open ? "" : " (closed)"}</p>
          </div>
          <div style="display: flex; gap: 14px; align-items: center;">${score}${actionHtml(a)}</div>
        </article>`;
    });

    list.querySelectorAll(".start-btn").forEach(function (btn) {
      btn.addEventListener("click", function () { startAssignment(btn); });
    });

    document.getElementById("page-text").textContent = "Page " + page + " of " + pages;
    document.getElementById("prev-page").disabled = page <= 1;
    document.getElementById("next-page").disabled = page >= pages;
  } catch (err) {
    showPageError(err);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  classId = getQueryParam("id");
  if (!classId) {
    window.location.replace("/student/classes.html");
    return;
  }

  document.getElementById("prev-page").addEventListener("click", function () { page--; loadAssignments(); });
  document.getElementById("next-page").addEventListener("click", function () { page++; loadAssignments(); });

  try {
    const user = await loadStudent();
    if (!user) return;

    // the class list has the name and teacher
    const res = await apiRequest("/classes");
    const found = res.data.find(function (c) { return c._id === classId; });
    if (found) {
      document.getElementById("class-name").textContent = found.name;
      document.getElementById("class-teacher").textContent =
        (found.subject ? found.subject.name + " · " : "") + "Teacher: " + found.teacher.full_name;
    }
    loadAssignments();
  } catch (err) {
    showPageError(err);
  }
});
