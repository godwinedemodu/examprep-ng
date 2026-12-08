// Shared code for the admin pages

function showPageError(err) {
  showAlert(document.getElementById("page-alert"), errorText(err));
}

function plural(count, word) {
  return count + " " + word + (count === 1 ? "" : "s");
}

function roleBadge(role) {
  if (role === "admin") return '<span class="badge badge-red">Admin</span>';
  if (role === "teacher") return '<span class="badge">Teacher</span>';
  return '<span class="badge badge-yellow">Student</span>';
}

function activeBadge(isActive) {
  return isActive ? '<span class="badge badge-green">Active</span>' : '<span class="badge badge-grey">Turned off</span>';
}

const TEACHER_BADGES = {
  pending: '<span class="badge badge-yellow">Pending</span>',
  approved: '<span class="badge badge-green">Approved</span>',
  rejected: '<span class="badge badge-red">Rejected</span>'
};

function updatePager(page, pages) {
  document.getElementById("page-text").textContent = "Page " + page + " of " + pages;
  document.getElementById("prev-page").disabled = page <= 1;
  document.getElementById("next-page").disabled = page >= pages;
}
