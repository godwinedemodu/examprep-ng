// Classes page

async function loadClasses() {
  const list = document.getElementById("class-list");
  try {
    const res = await apiRequest("/classes");
    list.innerHTML = "";

    if (!res.data.length) {
      list.innerHTML = '<p class="card empty-box" style="grid-column: 1 / -1;">You are not in any class yet. Ask your teacher for a join code.</p>';
      return;
    }

    res.data.forEach(function (c) {
      list.innerHTML += `
        <a href="/student/class.html?id=${c._id}" class="card" style="text-decoration: none; color: inherit;">
          <div style="font-size: 28px; margin-bottom: 8px;">${c.subject ? subjectIcon(c.subject) : icon("easel-outline")}</div>
          <h2 style="font-size: 17px; margin-bottom: 4px;">${escapeHtml(c.name)}</h2>
          <p class="muted">${c.subject ? escapeHtml(c.subject.name) + " · " : ""}${escapeHtml(c.teacher.full_name)}</p>
          <p class="muted" style="margin-top: 8px;">Joined ${formatDate(c.joined_at)}</p>
        </a>`;
    });
  } catch (err) {
    showPageError(err);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  const form = document.getElementById("join-form");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const alertBox = document.getElementById("page-alert");
    const btn = form.querySelector("button[type='submit']");
    hideAlert(alertBox);

    try {
      setLoading(btn, true, "Joining...");
      const res = await apiRequest("/classes/join", "POST", { join_code: form.join_code.value.trim() });
      showAlert(alertBox, res.message, "success");
      form.reset();
      loadClasses();
    } catch (err) {
      showPageError(err);
    } finally {
      setLoading(btn, false);
    }
  });

  try {
    const user = await loadStudent();
    if (!user) return;
    loadClasses();
  } catch (err) {
    showPageError(err);
  }
});
