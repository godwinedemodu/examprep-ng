// Settings page

function showProfile(user) {
  document.getElementById("set-name").textContent = user.full_name;
  document.getElementById("set-email").textContent = user.email;
  document.getElementById("set-joined").textContent = formatDate(user.created_at);
  document.getElementById("set-exam").textContent = user.target_exam.name;
  document.getElementById("set-subjects").textContent =
    user.selected_subjects.map(function (s) { return s.name; }).join(", ");
  document.getElementById("focus-toggle").checked = user.focus_mode_enabled;

  const isPro = user.plan_tier === "pro";
  document.getElementById("set-plan").innerHTML = isPro
    ? '<span class="badge badge-green">Pro</span>'
    : '<span class="badge badge-grey">Free</span>';
  document.getElementById("plan-link").href = isPro ? "/student/manage-subscription.html" : "/student/go-premium.html";
  document.getElementById("plan-link").innerHTML = isPro ? "Manage subscription" : "Go Premium " + icon("arrow-forward");
}

function showUsage(usage) {
  const list = document.getElementById("usage-list");
  list.innerHTML = "";

  usage.practice.forEach(function (p) {
    const text = p.limit === null ? p.answered + " answered" : p.answered + " of " + p.limit + " questions";
    list.innerHTML += `
      <div style="display: flex; justify-content: space-between; gap: 10px; font-size: 14px;">
        <span>${escapeHtml(p.subject_name)}</span><strong>${text}</strong>
      </div>`;
  });

  const mocks = usage.mocks.limit === null
    ? usage.mocks.started + " started"
    : usage.mocks.limit - usage.mocks.remaining + " of " + usage.mocks.limit + " subjects";
  list.innerHTML += `
    <div style="display: flex; justify-content: space-between; gap: 10px; font-size: 14px; border-top: 1px solid #e2e8f0; padding-top: 10px;">
      <span>Mock exams</span><strong>${mocks}</strong>
    </div>`;
}

document.addEventListener("DOMContentLoaded", async function () {
  const toggle = document.getElementById("focus-toggle");

  toggle.addEventListener("change", async function () {
    const alertBox = document.getElementById("page-alert");
    hideAlert(alertBox);
    try {
      const res = await apiRequest("/users/me/settings", "PATCH", { focus_mode_enabled: toggle.checked });
      saveUser(res.data.user);
      showAlert(alertBox, toggle.checked ? "Focus mode is on." : "Focus mode is off.", "success");
    } catch (err) {
      toggle.checked = !toggle.checked;
      showPageError(err);
    }
  });

  document.getElementById("logout-btn").addEventListener("click", confirmLogout);

  try {
    const user = await loadStudent();
    if (!user) return;
    showProfile(user);
    const usageRes = await apiRequest("/users/me/usage");
    showUsage(usageRes.data);
  } catch (err) {
    showPageError(err);
  }
});
