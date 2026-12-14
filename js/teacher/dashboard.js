// Teacher dashboard

function showWaiting(user) {
  const box = document.getElementById("approval-box");
  box.style.display = "block";

  // the other pages need approval, so hide their links
  document.querySelectorAll("#sidebar .nav-link").forEach(function (link) {
    const keep = link.id === "logout-link" || link.getAttribute("href") === "/teacher/";
    if (!keep) link.style.display = "none";
  });

  if (user.teacher_status === "rejected") {
    document.getElementById("approval-title").textContent = "Your teacher account was not approved";
    document.getElementById("approval-text").textContent =
      "An admin looked at your account and did not approve it. Kindly contact support if you think this is a mistake.";
  }
}

function showUpcoming(assignments) {
  const list = document.getElementById("upcoming-list");
  const open = assignments
    .filter(function (a) { return a.is_open; })
    .sort(function (a, b) { return new Date(a.deadline) - new Date(b.deadline); })
    .slice(0, 5);

  if (!open.length) {
    list.innerHTML = '<p class="card empty-box">No open assignments. <a href="/teacher/assign.html">Set one</a></p>';
    return;
  }

  list.innerHTML = "";
  open.forEach(function (a) {
    list.innerHTML += `
      <article class="card" style="display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;">
        <div style="display: flex; align-items: center; gap: 14px;">
          <span style="width: 36px; height: 36px; border-radius: 50%; background: #dbeafe; color: #0066eb; display: grid; place-items: center;">${icon("clipboard-outline")}</span>
          <div>
            <p style="font-weight: 700;">${escapeHtml(a.title)} ${modeBadge(a.mode)}</p>
            <p class="muted">${escapeHtml(a.className)} · Due ${formatDateTime(a.deadline)}</p>
          </div>
        </div>
        <span style="font-weight: 700; font-size: 14px;">${a.completed_count} of ${a.student_count} done</span>
      </article>`;
  });
}

document.addEventListener("DOMContentLoaded", async function () {
  try {
    const user = await loadTeacher();
    if (!user) return;
    document.getElementById("welcome").textContent = "Welcome " + user.full_name;

    if (user.teacher_status !== "approved") {
      showWaiting(user);
      return;
    }
    document.getElementById("teacher-home").style.display = "block";
    // the tour waits until the teacher is approved, before that there's nothing to show
    maybeStartTour("teacher");

    const classRes = await apiRequest("/classes");
    const classes = classRes.data;

    const results = await Promise.all(classes.map(function (c) {
      return apiRequest("/classes/" + c._id + "/results?limit=100");
    }));

    let assignments = [];
    results.forEach(function (r, i) {
      r.data.assignments.forEach(function (a) {
        a.className = classes[i].name;
        assignments.push(a);
      });
    });

    const students = classes.reduce(function (sum, c) { return sum + c.student_count; }, 0);
    const scored = assignments.filter(function (a) { return a.average_percentage !== null; });
    let average = "-";
    if (scored.length) {
      const total = scored.reduce(function (sum, a) { return sum + a.average_percentage; }, 0);
      average = Math.round(total / scored.length) + "%";
    }

    document.getElementById("stat-classes").textContent = classes.length;
    document.getElementById("stat-students").textContent = students;
    document.getElementById("stat-assignments").textContent = assignments.length;
    document.getElementById("stat-average").textContent = average;

    showUpcoming(assignments);
  } catch (err) {
    showPageError(err);
  }
});
