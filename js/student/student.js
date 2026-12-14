// Shared code for the student pages

// Sends students with no exam yet to onboarding
async function loadStudent() {
  const res = await apiRequest("/users/me");
  const user = res.data.user;
  saveUser(user);

  if (!user.target_exam && !window.location.pathname.includes("onboarding")) {
    window.location.replace("/student/onboarding.html");
    return null;
  }
  return user;
}

function firstName(user) {
  return (user.full_name || "").split(" ")[0];
}

const SUBJECT_ICONS = {
  english: "book-outline",
  mathematics: "calculator-outline",
  physics: "flash-outline",
  chemistry: "flask-outline",
  biology: "leaf-outline",
  economics: "bar-chart-outline"
};

function subjectIcon(subject) {
  return icon(SUBJECT_ICONS[subject.code] || "library-outline");
}

function subjectName(subjectId) {
  const user = getUser();
  if (!user || !user.selected_subjects) return "Subject";
  const found = user.selected_subjects.find(function (s) { return s._id === subjectId; });
  return found ? found.name : "Subject";
}

// 754 seconds becomes "12:34"
function formatClock(totalSeconds) {
  const s = Math.max(0, totalSeconds);
  const mins = String(Math.floor(s / 60)).padStart(2, "0");
  const secs = String(s % 60).padStart(2, "0");
  return mins + ":" + secs;
}

function scoreColour(percentage) {
  if (percentage >= 70) return "#16a34a";
  if (percentage >= 50) return "#f59e0b";
  return "#dc2626";
}

// The free limit error gets a Go Premium link
function showPageError(err) {
  const box = document.getElementById("page-alert");
  showAlert(box, errorText(err));
  if (box && err.code === "QUOTA_EXCEEDED") {
    const link = document.createElement("a");
    link.href = "/student/go-premium.html";
    link.textContent = " Go Premium";
    box.appendChild(link);
  }
}

function optionsHtml(question) {
  let html = '<div class="option-list">';
  question.options.forEach(function (opt) {
    html += `
      <button type="button" class="card quiz-opt" data-label="${escapeHtml(opt.label)}">
        <span class="opt-letter">${escapeHtml(opt.label)}</span>
        <span>${escapeHtml(opt.text)}</span>
      </button>`;
  });
  html += "</div>";
  return html;
}

// "C: 4"
function optionText(question, label) {
  const opt = question.options.find(function (o) { return o.label === label; });
  return opt ? label + ": " + opt.text : label;
}

// the same request adds or removes it
async function toggleBookmark(questionId, button) {
  try {
    const res = await apiRequest("/questions/" + questionId + "/bookmark", "POST");
    button.innerHTML = res.data.bookmarked ? icon("bookmark") + " Bookmarked" : icon("bookmark-outline") + " Bookmark";
  } catch (err) {
    showPageError(err);
  }
}

function reportFormHtml() {
  return `
    <form class="report-form" style="display: none; margin-top: 12px;">
      <textarea name="reason" class="field" rows="2" maxlength="1000" placeholder="What is wrong with this question?"></textarea>
      <button type="submit" class="btn btn-navy btn-small">Send report</button>
      <button type="button" class="link-btn report-cancel" style="margin-left: 10px;">Cancel</button>
    </form>`;
}

function setupReport(card, questionId) {
  const openBtn = card.querySelector(".report-open");
  const form = card.querySelector(".report-form");
  if (!openBtn || !form) return;

  openBtn.addEventListener("click", function () {
    form.style.display = "block";
    form.reason.focus();
  });
  form.querySelector(".report-cancel").addEventListener("click", function () {
    form.style.display = "none";
  });

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const reason = form.reason.value.trim();
    if (!reason) return;
    try {
      const res = await apiRequest("/questions/" + questionId + "/report", "POST", { reason: reason });
      form.style.display = "none";
      form.reason.value = "";
      openBtn.textContent = "Reported";
      openBtn.disabled = true;
      showAlert(document.getElementById("page-alert"), res.message, "success");
    } catch (err) {
      showPageError(err);
    }
  });
}

function applyFocusMode() {
  const user = getUser();
  if (user && user.focus_mode_enabled) {
    document.body.classList.add("focus-on");
  }
}

// read only question, for the question bank and bookmarks
function browseCardHtml(q, topLine, bookmarkText) {
  return `
    <p class="muted" style="margin-bottom: 8px;">${topLine}</p>
    <h2 style="font-size: 17px; line-height: 1.5; margin-bottom: 14px;">${escapeHtml(q.stem_text)}</h2>
    ${optionsHtml(q)}
    <div style="display: flex; gap: 16px; flex-wrap: wrap; margin-top: 14px;">
      <button type="button" class="link-btn bookmark-btn">${bookmarkText}</button>
      <button type="button" class="link-btn report-open">${icon("flag-outline")} Report a problem</button>
      ${q.topic ? `<a class="link-btn" style="text-decoration: none;" href="/student/practice.html?subject_id=${q.subject._id}&topic_id=${q.topic._id}">Practise this topic ${icon("arrow-forward")}</a>` : ""}
    </div>
    ${reportFormHtml()}`;
}

function disableOptions(card) {
  card.querySelectorAll(".quiz-opt").forEach(function (b) { b.disabled = true; });
}
