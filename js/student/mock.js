// Timed mock exam. The score only shows at the end.

let session = null;
let current = 0;
let endTime = 0;
let timerId = null;
let finishing = false;

function goToResult() {
  window.location.replace("/student/quiz-result.html?session=" + session._id);
}

// time already ran out on the server
function isOverError(err) {
  return err.code === "SESSION_EXPIRED" || err.code === "SESSION_FINISHED";
}

// ---------- Timer ----------

function startTimer() {
  // use the end time so the clock stays right if the tab sleeps
  endTime = Date.now() + session.seconds_remaining * 1000;
  tick();
  timerId = setInterval(tick, 1000);
}

function tick() {
  const left = Math.round((endTime - Date.now()) / 1000);
  const box = document.getElementById("timer");
  box.innerHTML = icon("timer-outline") + " " + formatClock(left);
  box.classList.toggle("low", left <= 300);

  if (left <= 0) {
    clearInterval(timerId);
    submitMock(true);
  }
}

// ---------- Questions ----------

function showQuestion() {
  const q = session.questions[current];
  const total = session.questions.length;

  document.getElementById("q-count").textContent = "Question " + q.number + " of " + total;

  const card = document.getElementById("q-card");
  card.innerHTML = `
    ${q.is_flagged_for_review ? '<span class="badge badge-yellow" style="margin-bottom: 10px;">Flagged for review</span>' : ""}
    <h1 style="font-size: 20px; line-height: 1.5; margin-bottom: 24px;">${escapeHtml(q.stem_text)}</h1>
    ${optionsHtml(q)}`;

  card.querySelectorAll(".quiz-opt").forEach(function (btn) {
    if (btn.dataset.label === q.selected_option) btn.classList.add("selected");
    btn.addEventListener("click", function () { choose(btn.dataset.label); });
  });

  document.getElementById("prev-btn").disabled = current === 0;
  document.getElementById("next-btn").disabled = current === total - 1;
  document.getElementById("flag-btn").innerHTML = q.is_flagged_for_review ? icon("flag") + " Unflag" : icon("flag-outline") + " Flag for review";
  document.getElementById("clear-btn").disabled = !q.selected_option;

  showGrid();
}

function showGrid() {
  const grid = document.getElementById("q-grid");
  grid.innerHTML = "";

  session.questions.forEach(function (q, i) {
    const box = document.createElement("button");
    box.type = "button";
    box.textContent = q.number;
    if (q.selected_option) box.classList.add("answered");
    if (q.is_flagged_for_review) box.classList.add("flagged");
    if (i === current) box.classList.add("current");
    box.addEventListener("click", function () {
      current = i;
      showQuestion();
    });
    grid.appendChild(box);
  });

  const answered = session.questions.filter(function (q) { return q.selected_option; }).length;
  document.getElementById("answered-count").textContent = answered + " of " + session.questions.length + " answered";
}

// puts the old value back if saving fails
async function saveChange(q, change, undo) {
  try {
    await apiRequest("/sessions/" + session._id + "/answer", "PATCH", Object.assign({ question_id: q._id }, change));
  } catch (err) {
    if (isOverError(err)) {
      goToResult();
      return;
    }
    undo();
    showQuestion();
    showPageError(err);
  }
}

function choose(label) {
  const q = session.questions[current];
  const old = q.selected_option;
  if (old === label) return;

  q.selected_option = label;
  showQuestion();
  saveChange(q, { selected_option: label }, function () { q.selected_option = old; });
}

function clearAnswer() {
  const q = session.questions[current];
  const old = q.selected_option;
  q.selected_option = null;
  showQuestion();
  saveChange(q, { selected_option: null }, function () { q.selected_option = old; });
}

function toggleFlag() {
  const q = session.questions[current];
  q.is_flagged_for_review = !q.is_flagged_for_review;
  showQuestion();
  saveChange(q, { is_flagged_for_review: q.is_flagged_for_review }, function () {
    q.is_flagged_for_review = !q.is_flagged_for_review;
  });
}

// ---------- Submitting ----------

async function submitMock(timeUp) {
  if (finishing) return;

  if (!timeUp) {
    const unanswered = session.questions.filter(function (q) { return !q.selected_option; }).length;
    const flagged = session.questions.filter(function (q) { return q.is_flagged_for_review; }).length;
    let message = "You can't change your answers after you submit.";
    if (unanswered) message += "\n" + unanswered + " question(s) not answered.";
    if (flagged) message += "\n" + flagged + " question(s) flagged for review.";
    const ok = await askConfirm(message, { title: "Submit your mock?", okText: "Submit" });
    // the timer may have submitted it while the box was open
    if (!ok || finishing) return;
  }

  finishing = true;
  clearInterval(timerId);
  const btn = document.getElementById("submit-btn");
  setLoading(btn, true, timeUp ? "Time up..." : "Submitting...");

  try {
    await apiRequest("/sessions/" + session._id + "/submit", "POST");
    goToResult();
  } catch (err) {
    if (isOverError(err)) {
      goToResult();
      return;
    }
    finishing = false;
    setLoading(btn, false);
    showPageError(err);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  const id = getQueryParam("session");
  if (!id) {
    window.location.replace("/student/cbt-exam.html");
    return;
  }

  document.getElementById("prev-btn").addEventListener("click", function () {
    current--;
    showQuestion();
  });
  document.getElementById("next-btn").addEventListener("click", function () {
    current++;
    showQuestion();
  });
  document.getElementById("flag-btn").addEventListener("click", toggleFlag);
  document.getElementById("clear-btn").addEventListener("click", clearAnswer);
  document.getElementById("submit-btn").addEventListener("click", function () { submitMock(false); });

  try {
    await loadStudent();
    const res = await apiRequest("/sessions/" + id);
    session = res.data.session;
  } catch (err) {
    if (isOverError(err)) {
      window.location.replace("/student/quiz-result.html?session=" + id);
      return;
    }
    showPageError(err);
    return;
  }

  if (session.mode !== "cbt") {
    window.location.replace("/student/practice.html?session=" + session._id);
    return;
  }
  if (session.status !== "in_progress") {
    goToResult();
    return;
  }

  applyFocusMode();
  document.getElementById("mock-subject").textContent = subjectName(session.subject) + " Mock";
  document.getElementById("mock-area").style.display = "block";
  startTimer();
  showQuestion();
});
