// Shared code for the teacher pages

// teachers waiting for approval only see the dashboard
async function loadTeacher() {
  const res = await apiRequest("/users/me");
  const user = res.data.user;
  saveUser(user);

  const onDashboard = window.location.pathname === "/teacher/" || window.location.pathname.endsWith("/teacher/index.html");
  if (user.teacher_status !== "approved" && !onDashboard) {
    window.location.replace("/teacher/");
    return null;
  }
  return user;
}

function showPageError(err) {
  showAlert(document.getElementById("page-alert"), errorText(err));
}

function scoreColour(percentage) {
  if (percentage >= 70) return "#16a34a";
  if (percentage >= 50) return "#f59e0b";
  return "#dc2626";
}

// "1 student", "3 students"
function plural(count, word) {
  return count + " " + word + (count === 1 ? "" : "s");
}

function modeBadge(mode) {
  return mode === "cbt" ? '<span class="badge">Timed</span>' : '<span class="badge badge-grey">Practice</span>';
}

function copyCode(code, button) {
  navigator.clipboard.writeText(code).then(function () {
    button.innerHTML = "Copied " + icon("checkmark");
    setTimeout(function () { button.textContent = "Copy"; }, 1500);
  }).catch(function () {
    prompt("Copy this join code:", code);
  });
}

async function fillClassSelect(select, pickId) {
  const res = await apiRequest("/classes");
  select.innerHTML = "";
  res.data.forEach(function (c) {
    select.innerHTML += `<option value="${c._id}">${escapeHtml(c.name)}</option>`;
  });
  if (pickId) select.value = pickId;
  return res.data;
}
