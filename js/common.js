// Shared code for every page. Load this first.

const API_BASE = "https://examprep-ng-api.onrender.com/api/v1";

// Where each role lands after logging in
const HOME_PAGES = {
  student: "/student/",
  teacher: "/teacher/",
  admin: "/admin/"
};

// Calls the API and throws an error if it fails
async function apiRequest(endpoint, method = "GET", body = null) {
  const token = localStorage.getItem("examprep_token");
  const headers = {};

  // a file upload sends FormData and the browser sets its own Content-Type
  const isForm = body instanceof FormData;
  if (body !== null && !isForm) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = "Bearer " + token;
  }

  const options = { method: method, headers: headers };
  if (body !== null) {
    options.body = isForm ? body : JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(API_BASE + endpoint, options);
  } catch (networkError) {
    throw new Error("Could not reach the server. Check your internet connection and try again.");
  }

  // the CSV export is not JSON
  let result = {};
  const type = response.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    result = await response.json();
  }

  if (!response.ok) {
    let message = "Something went wrong";
    if (result.error && result.error.message) {
      message = result.error.message;
    }

    // token expired, so log in again
    if (response.status === 401 && token && !endpoint.startsWith("/auth/")) {
      clearLogin();
      window.location.href = "/login.html";
    }

    const err = new Error(message);
    err.status = response.status;
    if (result.error) {
      err.code = result.error.code;
      err.details = result.error.details;
    }
    throw err;
  }

  return result;
}

// Use this on any API text before putting it in innerHTML
function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ---------- Login details ----------

function saveLogin(token, user) {
  localStorage.setItem("examprep_token", token);
  saveUser(user);
}

function saveUser(user) {
  localStorage.setItem("examprep_user_data", JSON.stringify(user));
  localStorage.setItem("examprep_user", user.full_name);
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("examprep_user_data") || "null");
  } catch (e) {
    return null;
  }
}

function clearLogin() {
  localStorage.removeItem("examprep_token");
  localStorage.removeItem("examprep_user_data");
  localStorage.removeItem("examprep_user");
  localStorage.removeItem("examprep_last_result");
}

async function logout() {
  try {
    await apiRequest("/auth/logout", "POST");
  } catch (e) {
    // log out here anyway
  }
  clearLogin();
  window.location.href = "/login.html";
}

function homeFor(role) {
  return HOME_PAGES[role] || "/login.html";
}

// ---------- Page guards ----------

// Sends you to login, or to your own area if this page is for another role
function requireRole(role) {
  const token = localStorage.getItem("examprep_token");
  const user = getUser();

  if (!token || !user) {
    window.location.replace("/login.html");
    return false;
  }
  if (user.role !== role) {
    window.location.replace(homeFor(user.role));
    return false;
  }
  return true;
}

// Used on login and sign up pages
function redirectIfLoggedIn() {
  const token = localStorage.getItem("examprep_token");
  const user = getUser();
  if (token && user) {
    window.location.replace(homeFor(user.role));
  }
}

// ---------- Sidebar ----------

const SIDEBAR_LINKS = {
  student: [
    { key: "dashboard", label: "Dashboard", href: "/student/" },
    { key: "practice", label: "Practice", href: "/student/subjects.html" },
    { key: "mock", label: "Mock Exam", href: "/student/cbt-exam.html" },
    { key: "questions", label: "Question Bank", href: "/student/questions.html" },
    { key: "history", label: "History", href: "/student/history.html" },
    { key: "analytics", label: "Analytics", href: "/student/analytics.html" },
    { key: "bookmarks", label: "Bookmarks", href: "/student/bookmarks.html" },
    { key: "classes", label: "Classes", href: "/student/classes.html" },
    { key: "focus", label: "Focus Mode", href: "/student/focus-mode.html" },
    { key: "settings", label: "Settings", href: "/student/settings.html" },
    { key: "premium", label: "Go Premium", href: "/student/go-premium.html" }
  ],
  teacher: [
    { key: "dashboard", label: "Dashboard", href: "/teacher/" },
    { key: "classes", label: "Classes", href: "/teacher/classes.html" },
    { key: "assign", label: "Set Assignment", href: "/teacher/assign.html" },
    { key: "results", label: "Results", href: "/teacher/submissions.html" }
  ],
  admin: [
    { key: "dashboard", label: "Dashboard", href: "/admin/" },
    { key: "questions", label: "Questions", href: "/admin/questions.html" },
    { key: "reports", label: "Reports", href: "/admin/reports.html" },
    { key: "users", label: "Users", href: "/admin/users.html" },
    { key: "teachers", label: "Teachers", href: "/admin/teachers.html" },
    { key: "invite", label: "Invite Admin", href: "/admin/invite.html" }
  ]
};

function buildSidebar(role, activeKey) {
  const sidebar = document.getElementById("sidebar");
  if (!sidebar) return;

  let html = '<a href="' + homeFor(role) + '"><img src="/Asset/examprep-logo.png" alt="ExamPrep NG" class="logo" /></a>';
  html += '<nav class="nav-list">';
  SIDEBAR_LINKS[role].forEach(function (link) {
    const active = link.key === activeKey ? " active" : "";
    html += '<a href="' + link.href + '" class="nav-link' + active + '">' + link.label + "</a>";
  });
  html += '<a href="#" class="nav-link" id="logout-link">Logout</a>';
  html += "</nav>";

  sidebar.innerHTML = html;

  document.getElementById("logout-link").addEventListener("click", function (e) {
    e.preventDefault();
    logout();
  });
}

// ---------- Small helpers ----------

// type is "error", "success" or "info"
function showAlert(box, message, type) {
  if (!box) {
    alert(message);
    return;
  }
  box.className = "alert alert-" + (type || "error");
  box.textContent = message;
}

function hideAlert(box) {
  if (box) box.className = "alert";
}

function errorText(err) {
  if (err.details && err.details.length > 1) {
    return err.details.map(function (d) { return d.message; }).join(". ");
  }
  return err.message;
}

function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function formatDateTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function setLoading(button, isLoading, loadingText) {
  if (!button) return;
  if (isLoading) {
    button.dataset.text = button.textContent;
    button.textContent = loadingText || "Please wait...";
    button.disabled = true;
  } else {
    button.textContent = button.dataset.text || button.textContent;
    button.disabled = false;
  }
}

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}
