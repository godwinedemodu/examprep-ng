// Shared code for every page. Load this first.

const API_BASE = "https://examprep-ng-api.onrender.com/api/v1";

// Where each role lands after logging in
const HOME_PAGES = {
  student: "/student/",
  teacher: "/teacher/",
  admin: "/admin/"
};

// Calls the API and throws an error if it fails.
// GET requests are counted so loading placeholders know when the page has its data.
async function apiRequest(endpoint, method = "GET", body = null) {
  const counted = method === "GET";
  if (counted) startedLoad();
  try {
    return await sendRequest(endpoint, method, body);
  } finally {
    if (counted) finishedLoad();
  }
}

async function sendRequest(endpoint, method, body) {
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

// Draws one of the icons in /Asset/icons.svg (Ionicons, the same set as the mobile app).
// Use it inside innerHTML, e.g. icon("arrow-forward"). Icons take the colour and size of the text.
function icon(name, extraClass) {
  const cls = extraClass ? "icon " + extraClass : "icon";
  return `<svg class="${cls}" aria-hidden="true"><use href="/Asset/icons.svg#${name}"></use></svg>`;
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
  localStorage.setItem("examprep_last_active", Date.now());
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
  localStorage.removeItem("examprep_last_active");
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

async function confirmLogout() {
  const ok = await askConfirm("You're about to log out of ExamPrep NG. Do you want to continue?", {
    title: "Log out?",
    okText: "Log out",
    danger: true
  });
  if (ok) logout();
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
  startIdleWatch();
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
    html += '<a href="' + link.href + '" class="nav-link' + active + '" data-key="' + link.key + '">' + link.label + "</a>";
  });
  html += '<a href="' + homeFor(role) + '?tour=1" class="nav-link" id="tour-link" data-key="tour">Take the tour</a>';
  html += '<a href="#" class="nav-link" id="logout-link">Logout</a>';
  html += "</nav>";

  sidebar.innerHTML = html;

  // on the dashboard the tour plays right away, other pages go to the dashboard first
  document.getElementById("tour-link").addEventListener("click", function (e) {
    if (typeof startTour === "function") {
      e.preventDefault();
      startTour(role);
    }
  });

  document.getElementById("logout-link").addEventListener("click", function (e) {
    e.preventDefault();
    confirmLogout();
  });
}

// ---------- Confirm box ----------

// Styled confirm(). Use it with await. options: title, okText, cancelText, danger
function askConfirm(message, options) {
  options = options || {};

  return new Promise(function (resolve) {
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.innerHTML = `
      <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <h2 id="modal-title" class="modal-title"></h2>
        <p class="modal-text"></p>
        <div class="modal-actions">
          <button type="button" class="btn btn-outline modal-cancel"></button>
          <button type="button" class="btn ${options.danger ? "btn-danger" : "btn-blue"} modal-ok"></button>
        </div>
      </div>`;

    // textContent, so names from the API can't add HTML
    backdrop.querySelector(".modal-title").textContent = options.title || "Are you sure?";
    backdrop.querySelector(".modal-text").textContent = message;
    backdrop.querySelector(".modal-ok").textContent = options.okText || "Yes, continue";
    backdrop.querySelector(".modal-cancel").textContent = options.cancelText || "Cancel";

    function close(answer) {
      document.removeEventListener("keydown", onKey);
      backdrop.remove();
      resolve(answer);
    }
    function onKey(e) {
      if (e.key === "Escape") close(false);
    }

    backdrop.querySelector(".modal-ok").addEventListener("click", function () { close(true); });
    backdrop.querySelector(".modal-cancel").addEventListener("click", function () { close(false); });
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) close(false);
    });
    document.addEventListener("keydown", onKey);

    document.body.appendChild(backdrop);
    backdrop.querySelector(".modal-ok").focus();
  });
}

// ---------- Log out when idle ----------

// After 15 idle minutes we ask if you're still there, then log out after 1 more minute.
// The time is kept in localStorage so activity in any tab counts.
const IDLE_LIMIT = 15 * 60 * 1000;
const IDLE_COUNTDOWN = 60 * 1000;
let idleBox = null;
let lastSaved = 0;

function lastActive() {
  return Number(localStorage.getItem("examprep_last_active")) || 0;
}

function markActive() {
  if (idleBox) return; // only the button counts once the box is open
  const now = Date.now();
  // coming back after the limit doesn't count, the box shows first
  if (now - lastActive() >= IDLE_LIMIT) {
    checkIdle();
    return;
  }
  if (now - lastSaved < 5000) return;
  lastSaved = now;
  localStorage.setItem("examprep_last_active", now);
}

function showIdleBox() {
  idleBox = document.createElement("div");
  idleBox.className = "modal-backdrop";
  idleBox.innerHTML = `
    <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="idle-title" style="text-align: center;">
      <h2 id="idle-title" class="modal-title">Are you still there?</h2>
      <p class="modal-text">You haven't done anything for 15 minutes. For your safety you'll be logged out in</p>
      <p id="idle-count" class="idle-count">60</p>
      <div class="modal-actions" style="justify-content: center;">
        <button type="button" class="btn btn-outline" id="idle-logout">Log out now</button>
        <button type="button" class="btn btn-blue" id="idle-stay">I'm still here</button>
      </div>
    </div>`;
  document.body.appendChild(idleBox);

  idleBox.querySelector("#idle-stay").addEventListener("click", function () {
    lastSaved = Date.now();
    localStorage.setItem("examprep_last_active", lastSaved);
    hideIdleBox();
  });
  idleBox.querySelector("#idle-logout").addEventListener("click", function () {
    logout();
  });
  idleBox.querySelector("#idle-stay").focus();
}

function hideIdleBox() {
  if (idleBox) idleBox.remove();
  idleBox = null;
}

function checkIdle() {
  // logged out in another tab
  if (!localStorage.getItem("examprep_token")) {
    window.location.replace("/login.html");
    return;
  }

  const idleFor = Date.now() - lastActive();
  if (idleFor >= IDLE_LIMIT + IDLE_COUNTDOWN) {
    clearInterval(idleTimer);
    logout();
  } else if (idleFor >= IDLE_LIMIT) {
    if (!idleBox && document.body) showIdleBox();
    if (idleBox) {
      const secondsLeft = Math.ceil((IDLE_LIMIT + IDLE_COUNTDOWN - idleFor) / 1000);
      idleBox.querySelector("#idle-count").textContent = secondsLeft;
    }
  } else if (idleBox) {
    // "I'm still here" was clicked in another tab
    hideIdleBox();
  }
}

let idleTimer = null;

function startIdleWatch() {
  if (idleTimer) return;
  if (!lastActive()) localStorage.setItem("examprep_last_active", Date.now());

  ["mousemove", "mousedown", "keydown", "scroll", "touchstart"].forEach(function (name) {
    window.addEventListener(name, markActive, { passive: true });
  });
  // browsers slow timers in background tabs, so check as soon as the tab is back
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) checkIdle();
  });
  idleTimer = setInterval(checkIdle, 1000);
  checkIdle();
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
    // keep the HTML so a button's icon comes back afterwards
    button.dataset.html = button.innerHTML;
    button.textContent = loadingText || "Please wait...";
    button.disabled = true;
  } else {
    if (button.dataset.html) button.innerHTML = button.dataset.html;
    button.disabled = false;
  }
}

function getQueryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

// ---------- Loading placeholders ----------
// Put data-skeleton on a spot the page fills from the server and it shows as a grey
// block until then. data-skeleton="rows" shows a few bars for a list (data-rows sets
// how many) and data-skeleton="block" one tall block for a chart. A spot clears as soon
// as the page writes into it, and every spot clears once the first requests finish,
// so a failed request can never leave one stuck.
let pendingLoads = 0;
let loadsStarted = 0;
let skeletonsDone = false;

function startedLoad() {
  pendingLoads++;
  loadsStarted++;
}

function finishedLoad() {
  pendingLoads--;
  // wait a moment, since a page often starts its next request right after one finishes
  setTimeout(function () {
    if (pendingLoads === 0) clearSkeletons();
  }, 300);
}

function clearSkeleton(el) {
  el.removeAttribute("data-skeleton");
  el.querySelectorAll(":scope > .sk-bar").forEach(function (bar) { bar.remove(); });
}

function clearSkeletons() {
  if (skeletonsDone) return;
  skeletonsDone = true;
  document.querySelectorAll("[data-skeleton]").forEach(clearSkeleton);
}

function startSkeletons() {
  const marks = document.querySelectorAll("[data-skeleton]");
  marks.forEach(function (el) {
    // a block sits left by default, so keep it centred where its text would be
    if (!el.getAttribute("data-skeleton") && getComputedStyle(el).textAlign === "center") {
      el.style.marginInline = "auto";
    }
    if (el.getAttribute("data-skeleton") === "rows" && !el.querySelector(".sk-bar")) {
      const count = Number(el.dataset.rows) || 3;
      for (let i = 0; i < count; i++) {
        const bar = document.createElement("div");
        bar.className = "sk-bar";
        el.appendChild(bar);
      }
    }
    // the page wrote real content here, so show it straight away
    const watcher = new MutationObserver(function (changes) {
      const real = changes.some(function (change) {
        return [...change.addedNodes].some(function (node) {
          return !(node.classList && node.classList.contains("sk-bar"));
        }) || change.type === "characterData";
      });
      if (real && !/^\s*loading/i.test(el.textContent)) {
        clearSkeleton(el);
        watcher.disconnect();
      }
    });
    watcher.observe(el, { childList: true, characterData: true, subtree: true });
  });

  // pages that never ask the server, and a last resort for very slow ones
  setTimeout(function () {
    if (loadsStarted === 0) clearSkeletons();
  }, 1500);
  setTimeout(clearSkeletons, 30000);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startSkeletons);
} else {
  startSkeletons();
}
