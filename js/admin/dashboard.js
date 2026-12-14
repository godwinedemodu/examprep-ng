let days = 7;

function setText(id, value) {
  document.getElementById(id).textContent = value;
}

function showQuestionBars(byStatus) {
  const box = document.getElementById("question-bars");
  const total = Object.values(byStatus).reduce(function (a, b) { return a + b; }, 0) || 1;
  const colours = { published: "#16a34a", reviewed: "#0066eb", draft: "#94a3b8", flagged: "#dc2626" };

  box.innerHTML = "";
  ["published", "reviewed", "draft", "flagged"].forEach(function (status) {
    const count = byStatus[status] || 0;
    box.innerHTML += `
      <div>
        <div style="display: flex; justify-content: space-between; font-size: 14px; font-weight: 600; margin-bottom: 6px;">
          <span style="text-transform: capitalize;">${status}</span><span>${count}</span>
        </div>
        <div class="bar"><div style="width: ${(count / total) * 100}%; background: ${colours[status]};"></div></div>
      </div>`;
  });
}

function showAttention(d) {
  const list = document.getElementById("attention-list");
  const items = [];

  if (d.users.pending_teachers) {
    items.push(`<a href="/admin/teachers.html" class="card" style="display: flex; justify-content: space-between; text-decoration: none; color: inherit; padding: 14px 18px;">
      <span>${icon("hourglass-outline")} ${plural(d.users.pending_teachers, "teacher")} waiting for approval</span><strong style="color: #0066eb; white-space: nowrap;">Review ${icon("arrow-forward")}</strong></a>`);
  }
  if (d.content.open_reports) {
    items.push(`<a href="/admin/reports.html" class="card" style="display: flex; justify-content: space-between; text-decoration: none; color: inherit; padding: 14px 18px;">
      <span>${icon("flag-outline")} ${plural(d.content.open_reports, "open report")} from students</span><strong style="color: #0066eb; white-space: nowrap;">Review ${icon("arrow-forward")}</strong></a>`);
  }
  if (d.content.questions_by_status.flagged) {
    items.push(`<a href="/admin/questions.html?status=flagged" class="card" style="display: flex; justify-content: space-between; text-decoration: none; color: inherit; padding: 14px 18px;">
      <span>${icon("flag")} ${plural(d.content.questions_by_status.flagged, "flagged question")} hidden from students</span><strong style="color: #0066eb; white-space: nowrap;">View ${icon("arrow-forward")}</strong></a>`);
  }

  list.innerHTML = items.length ? items.join("") : '<p class="muted">Nothing needs your attention right now.</p>';
}

async function loadAnalytics() {
  try {
    const res = await apiRequest("/admin/analytics?days=" + days);
    const d = res.data;
    const roles = d.users.by_role;

    setText("stat-students", roles.student || 0);
    setText("stat-teachers", roles.teacher || 0);
    setText("stat-admins", roles.admin || 0);
    setText("stat-new", d.users.new_in_period);

    setText("act-students", d.activity.active_students);
    setText("act-practice", d.activity.practice_sessions_completed);
    setText("act-mocks", d.activity.cbt_mocks_completed);
    setText("act-answers", d.activity.questions_answered);
    setText("north-star", d.north_star.practice_sessions_per_active_student);
    setText("act-classes", d.classes.active_classes);
    setText("act-assignments", d.classes.assignments_created_in_period);

    setText("period-text", "From " + formatDate(d.period.from) + " to " + formatDate(d.period.to));
    showQuestionBars(d.content.questions_by_status);
    showAttention(d);
  } catch (err) {
    showPageError(err);
  }
}

document.addEventListener("DOMContentLoaded", function () {
  const user = getUser();
  if (user) setText("welcome", "Welcome " + user.full_name.split(" ")[0]);

  document.querySelectorAll("#period-pills .pill").forEach(function (pill) {
    pill.addEventListener("click", function () {
      document.querySelectorAll("#period-pills .pill").forEach(function (p) { p.classList.remove("active"); });
      pill.classList.add("active");
      days = Number(pill.dataset.days);
      loadAnalytics();
    });
  });

  loadAnalytics();
  maybeStartTour("admin");
});
