// One class page

let classId = null;
let studentPage = 1;

async function loadStudents() {
  const list = document.getElementById("student-list");
  try {
    const res = await apiRequest("/classes/" + classId + "/students?limit=20&page=" + studentPage);
    const pages = res.pagination.pages || 1;
    document.getElementById("student-total").textContent = res.pagination.total;

    list.innerHTML = "";
    if (!res.data.length) {
      list.innerHTML = '<p class="muted">No students yet. Share the join code with your class.</p>';
    }
    res.data.forEach(function (s, i) {
      list.innerHTML += `
        <div style="display: flex; justify-content: space-between; gap: 10px; padding: 10px 0; border-bottom: 1px solid #e2e8f0; font-size: 14px;">
          <span>${(studentPage - 1) * 20 + i + 1}. <strong>${escapeHtml(s.full_name)}</strong></span>
          <span class="muted">Joined ${formatDate(s.joined_at)}</span>
        </div>`;
    });

    document.getElementById("student-pager").style.display = pages > 1 ? "flex" : "none";
    document.getElementById("student-page-text").textContent = "Page " + studentPage + " of " + pages;
    document.getElementById("student-prev").disabled = studentPage <= 1;
    document.getElementById("student-next").disabled = studentPage >= pages;
  } catch (err) {
    showPageError(err);
  }
}

async function loadAssignments() {
  const list = document.getElementById("assignment-list");
  try {
    const res = await apiRequest("/classes/" + classId + "/assignments?limit=50");
    list.innerHTML = "";

    if (!res.data.length) {
      list.innerHTML = '<p class="muted">No assignments yet.</p>';
    }
    res.data.forEach(function (a) {
      let details = escapeHtml(a.subject.name);
      if (a.topic) details += " · " + escapeHtml(a.topic.name);
      details += " · " + a.question_count + " questions";
      if (a.duration_minutes) details += " · " + a.duration_minutes + " minutes";

      list.innerHTML += `
        <article class="card" style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px 18px;">
          <div>
            <p style="font-weight: 700;">${escapeHtml(a.title)} ${modeBadge(a.mode)}
              ${a.is_open ? '<span class="badge badge-green">Open</span>' : '<span class="badge badge-grey">Closed</span>'}</p>
            <p class="muted">${details}</p>
            <p class="muted">Due ${formatDateTime(a.deadline)}</p>
          </div>
          <strong style="font-size: 14px;">${a.completed_count} of ${a.student_count} done</strong>
        </article>`;
    });
  } catch (err) {
    showPageError(err);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  classId = getQueryParam("id");
  if (!classId) {
    window.location.replace("/teacher/classes.html");
    return;
  }

  if (getQueryParam("created") === "1") {
    showAlert(document.getElementById("page-alert"), "Assignment set. Your students have been emailed.", "success");
  }

  document.getElementById("assign-link").href = "/teacher/assign.html?class_id=" + classId;
  document.getElementById("results-link").href = "/teacher/submissions.html?class_id=" + classId;
  document.getElementById("student-prev").addEventListener("click", function () { studentPage--; loadStudents(); });
  document.getElementById("student-next").addEventListener("click", function () { studentPage++; loadStudents(); });

  try {
    const user = await loadTeacher();
    if (!user) return;

    const res = await apiRequest("/classes");
    const found = res.data.find(function (c) { return c._id === classId; });
    if (!found) {
      showAlert(document.getElementById("page-alert"), "This class was not found.");
      return;
    }
    document.getElementById("class-name").textContent = found.name;
    document.getElementById("class-subject").textContent = found.subject ? found.subject.name : "All subjects";
    document.getElementById("join-code").textContent = found.join_code;
    document.getElementById("copy-btn").addEventListener("click", function (e) {
      copyCode(found.join_code, e.target);
    });

    loadStudents();
    loadAssignments();
  } catch (err) {
    showPageError(err);
  }
});
