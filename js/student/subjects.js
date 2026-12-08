// Subjects page

document.addEventListener("DOMContentLoaded", async function () {
  const grid = document.getElementById("subject-grid");

  try {
    const user = await loadStudent();
    if (!user) return;
    const usageRes = await apiRequest("/users/me/usage");
    const usage = usageRes.data.practice;

    document.getElementById("exam-name").textContent = user.target_exam.name;

    grid.innerHTML = "";
    user.selected_subjects.forEach(function (subject) {
      const today = usage.find(function (u) { return u.subject_id === subject._id; });
      let note = "50 questions a day";
      if (today && today.limit === null) note = "No daily limit";
      else if (today) note = today.remaining + " of " + today.limit + " questions left today";

      grid.innerHTML += `
        <a href="/student/practice.html?subject_id=${subject._id}" class="card subject-tile" data-name="${escapeHtml(subject.name.toLowerCase())}"
           style="text-align: center; text-decoration: none; color: inherit; padding: 28px 16px;">
          <div style="font-size: 32px; margin-bottom: 10px;">${subjectIcon(subject)}</div>
          <h2 style="font-size: 17px; margin-bottom: 4px;">${escapeHtml(subject.name)}</h2>
          <p style="font-size: 13px; color: ${today && today.remaining === 0 ? "#dc2626" : "#64748b"};">${note}</p>
        </a>`;
    });
  } catch (err) {
    showPageError(err);
  }

  document.getElementById("subject-search").addEventListener("input", function (e) {
    const text = e.target.value.toLowerCase().trim();
    document.querySelectorAll(".subject-tile").forEach(function (tile) {
      tile.style.display = tile.dataset.name.includes(text) ? "" : "none";
    });
  });
});
