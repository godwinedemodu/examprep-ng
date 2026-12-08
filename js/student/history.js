// History page

let page = 1;

async function loadHistory() {
  const list = document.getElementById("history-list");
  const mode = document.getElementById("mode-filter").value;
  const subject = document.getElementById("subject-filter").value;

  let url = "/sessions/history?limit=10&page=" + page;
  if (mode) url += "&mode=" + mode;
  if (subject) url += "&subject_id=" + subject;

  try {
    const res = await apiRequest(url);
    const sessions = res.data;
    const pages = res.pagination.pages || 1;

    list.innerHTML = "";
    if (!sessions.length) {
      list.innerHTML = '<p class="card empty-box">Nothing here yet. <a href="/student/subjects.html">Start a practice</a></p>';
    }

    sessions.forEach(function (s) {
      const isMock = s.mode === "cbt";
      const running = s.status === "in_progress";

      let score = "-";
      if (!running) {
        score = `<strong style="color: ${scoreColour(s.percentage)};">${Math.round(s.percentage)}%</strong>
                 <span class="muted">(${s.raw_score}/${s.total_questions})</span>`;
      }

      let action = `<a href="/student/quiz-result.html?session=${s._id}" class="btn btn-outline btn-small">View result</a>`;
      if (running) {
        action = `<a href="/student/${isMock ? "mock" : "practice"}.html?session=${s._id}" class="btn btn-blue btn-small">Continue</a>`;
      }

      list.innerHTML += `
        <article class="card table-row" style="grid-template-columns: 1.2fr 1.4fr 1fr 1fr 1fr;">
          <span>${formatDateTime(s.started_at)}</span>
          <strong>${escapeHtml(s.subject.name)}</strong>
          <span>${isMock ? '<span class="badge">Mock</span>' : '<span class="badge badge-grey">Practice</span>'}
                ${running ? '<span class="badge badge-yellow">In progress</span>' : ""}</span>
          <span>${score}</span>
          <span>${action}</span>
        </article>`;
    });

    document.getElementById("page-text").textContent = "Page " + page + " of " + pages;
    document.getElementById("prev-page").disabled = page <= 1;
    document.getElementById("next-page").disabled = page >= pages;
  } catch (err) {
    showPageError(err);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  try {
    const user = await loadStudent();
    if (!user) return;
    const select = document.getElementById("subject-filter");
    user.selected_subjects.forEach(function (s) {
      select.innerHTML += `<option value="${s._id}">${escapeHtml(s.name)}</option>`;
    });
  } catch (err) {
    showPageError(err);
  }

  document.getElementById("mode-filter").addEventListener("change", function () { page = 1; loadHistory(); });
  document.getElementById("subject-filter").addEventListener("change", function () { page = 1; loadHistory(); });
  document.getElementById("prev-page").addEventListener("click", function () { page--; loadHistory(); });
  document.getElementById("next-page").addEventListener("click", function () { page++; loadHistory(); });

  loadHistory();
});
