// Classes page

async function loadClasses() {
  const list = document.getElementById("class-list");
  try {
    const res = await apiRequest("/classes");
    list.innerHTML = "";

    if (!res.data.length) {
      list.innerHTML = '<p class="card empty-box" style="grid-column: 1 / -1;">No classes yet. Create one above and share its join code with your students.</p>';
      return;
    }

    res.data.forEach(function (c) {
      const card = document.createElement("article");
      card.className = "card";
      card.innerHTML = `
        <h2 style="font-size: 17px; margin-bottom: 4px;">${escapeHtml(c.name)}</h2>
        <p class="muted" style="margin-bottom: 12px;">${c.subject ? escapeHtml(c.subject.name) : "All subjects"} · ${plural(c.student_count, "student")}</p>
        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 16px;">
          <span class="muted">Join code</span>
          <strong style="font-size: 18px; letter-spacing: 2px;">${escapeHtml(c.join_code)}</strong>
          <button type="button" class="link-btn copy-btn">Copy</button>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <a href="/teacher/class.html?id=${c._id}" class="btn btn-blue btn-small">Open class</a>
          <a href="/teacher/submissions.html?class_id=${c._id}" class="btn btn-outline btn-small">Results</a>
        </div>`;

      card.querySelector(".copy-btn").addEventListener("click", function (e) {
        copyCode(c.join_code, e.target);
      });
      list.appendChild(card);
    });
  } catch (err) {
    showPageError(err);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  const form = document.getElementById("class-form");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const alertBox = document.getElementById("page-alert");
    const btn = form.querySelector("button[type='submit']");
    hideAlert(alertBox);

    const body = { name: form.name.value.trim() };
    if (form.subject.value) body.subject_id = form.subject.value;

    try {
      setLoading(btn, true, "Creating...");
      const res = await apiRequest("/classes", "POST", body);
      showAlert(alertBox, "Class created. Its join code is " + res.data.join_code + ".", "success");
      form.reset();
      loadClasses();
    } catch (err) {
      showPageError(err);
    } finally {
      setLoading(btn, false);
    }
  });

  try {
    const user = await loadTeacher();
    if (!user) return;

    const subjects = await apiRequest("/subjects");
    subjects.data.forEach(function (s) {
      form.subject.innerHTML += `<option value="${s._id}">${escapeHtml(s.name)}</option>`;
    });
    loadClasses();
  } catch (err) {
    showPageError(err);
  }
});
