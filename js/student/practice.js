// Practice: set it up, then answer one question at a time

let student = null;
let usage = [];
let session = null;
let current = 0;

// ---------- Setup ----------

async function showSetup() {
  document.getElementById("setup").style.display = "block";

  student = await loadStudent();
  if (!student) return;
  const usageRes = await apiRequest("/users/me/usage");
  usage = usageRes.data.practice;

  const subjectSelect = document.getElementById("subject-select");
  student.selected_subjects.forEach(function (s) {
    subjectSelect.innerHTML += `<option value="${s._id}">${escapeHtml(s.name)}</option>`;
  });

  const fromLink = getQueryParam("subject_id");
  if (fromLink) subjectSelect.value = fromLink;

  subjectSelect.addEventListener("change", function () { loadFilters(null); });
  await loadFilters(getQueryParam("topic_id"));

  // can't pick a topic and weak topics together
  const weakBox = document.getElementById("weak-only");
  weakBox.addEventListener("change", function () {
    document.getElementById("topic-select").disabled = weakBox.checked;
  });
  if (getQueryParam("weak") === "1") {
    weakBox.checked = true;
    document.getElementById("topic-select").disabled = true;
  }

  document.getElementById("setup-form").addEventListener("submit", startPractice);
}

async function loadFilters(topicToPick) {
  const subjectId = document.getElementById("subject-select").value;
  const topicSelect = document.getElementById("topic-select");
  const yearSelect = document.getElementById("year-select");

  topicSelect.innerHTML = '<option value="">Any topic</option>';
  yearSelect.innerHTML = '<option value="">Any year</option>';
  showLeftToday(subjectId);

  try {
    const results = await Promise.all([
      apiRequest("/topics?subject_id=" + subjectId),
      apiRequest("/years?exam_id=" + student.target_exam._id + "&subject_id=" + subjectId)
    ]);

    results[0].data.forEach(function (t) {
      topicSelect.innerHTML += `<option value="${t._id}">${escapeHtml(t.name)}</option>`;
    });
    if (topicToPick) topicSelect.value = topicToPick;

    const years = results[1].data;
    years.forEach(function (y) {
      yearSelect.innerHTML += `<option value="${y}">${y}</option>`;
    });
    // hide the year box if no questions have a year
    document.getElementById("year-field").style.display = years.length ? "block" : "none";
  } catch (err) {
    showPageError(err);
  }
}

function showLeftToday(subjectId) {
  const note = document.getElementById("left-today");
  const today = usage.find(function (u) { return u.subject_id === subjectId; });
  if (!today || today.limit === null) {
    note.textContent = "";
  } else {
    note.textContent = "You have " + today.remaining + " of " + today.limit + " free questions left today in this subject.";
  }
}

async function startPractice(e) {
  e.preventDefault();
  hideAlert(document.getElementById("page-alert"));

  const form = e.target;
  const btn = form.querySelector("button[type='submit']");
  const body = {
    mode: "practice",
    exam_id: student.target_exam._id,
    subject_id: form.subject.value,
    question_count: Number(form.question_count.value)
  };
  if (form.weak_only.checked) {
    body.weak_topics = true;
  } else if (form.topic.value) {
    body.topic_id = form.topic.value;
  }
  if (form.year.value) body.year = Number(form.year.value);

  try {
    setLoading(btn, true, "Starting...");
    const res = await apiRequest("/sessions", "POST", body);
    session = res.data.session;
    // so a refresh carries on
    history.replaceState(null, "", "/student/practice.html?session=" + session._id);
    startRunner();
  } catch (err) {
    showPageError(err);
    setLoading(btn, false);
  }
}

// ---------- Answering ----------

async function openSession(id) {
  try {
    student = await loadStudent();
    if (!student) return;
    const res = await apiRequest("/sessions/" + id);
    session = res.data.session;
  } catch (err) {
    showPageError(err);
    return;
  }

  if (session.mode === "cbt") {
    window.location.replace("/student/mock.html?session=" + session._id);
    return;
  }
  if (session.status !== "in_progress") {
    window.location.replace("/student/quiz-result.html?session=" + session._id);
    return;
  }
  startRunner();
}

function startRunner() {
  document.getElementById("setup").style.display = "none";
  document.getElementById("runner").style.display = "block";
  applyFocusMode();

  const firstOpen = session.questions.findIndex(function (q) { return !q.selected_option; });
  current = firstOpen === -1 ? session.questions.length - 1 : firstOpen;
  showQuestion();
}

function answeredCount() {
  return session.questions.filter(function (q) { return q.selected_option; }).length;
}

function showQuestion() {
  const q = session.questions[current];
  const total = session.questions.length;

  document.getElementById("q-count").textContent = "Question " + q.number + " of " + total;
  document.getElementById("q-progress").textContent = answeredCount() + " answered";

  let details = subjectName(session.subject);
  if (q.topic) details += " · " + q.topic.name;
  if (q.year) details += " · " + q.year;

  const card = document.getElementById("q-card");
  card.innerHTML = `
    <p class="muted" style="margin-bottom: 8px;">${escapeHtml(details)}</p>
    <h1 style="font-size: 20px; line-height: 1.5; margin-bottom: 24px;">${escapeHtml(q.stem_text)}</h1>
    ${optionsHtml(q)}
    <div style="display: flex; gap: 16px; margin-top: 16px;">
      <button type="button" class="link-btn bookmark-btn">${icon("bookmark-outline")} Bookmark</button>
      <button type="button" class="link-btn report-open">${icon("flag-outline")} Report a problem</button>
    </div>
    ${reportFormHtml()}`;

  card.querySelector(".bookmark-btn").addEventListener("click", function (e) {
    toggleBookmark(q._id, e.target);
  });
  setupReport(card, q._id);

  const buttons = card.querySelectorAll(".quiz-opt");
  buttons.forEach(function (btn) {
    if (q.selected_option) {
      btn.disabled = true;
      if (btn.dataset.label === q.correct_option) btn.classList.add("correct");
      else if (btn.dataset.label === q.selected_option) btn.classList.add("wrong");
    } else {
      btn.addEventListener("click", function () { answer(btn.dataset.label); });
    }
  });

  showFeedback(q);

  document.getElementById("prev-btn").disabled = current === 0;
  document.getElementById("next-btn").innerHTML = current === total - 1 ? "Finish Practice" : "Next Question " + icon("arrow-forward");
}

function showFeedback(q) {
  const panel = document.getElementById("feedback");
  if (!q.selected_option) {
    panel.style.display = "none";
    return;
  }

  panel.style.display = "block";
  if (q.is_correct) {
    panel.style.background = "#dcfce7";
    panel.style.borderColor = "#bbf7d0";
  } else {
    panel.style.background = "#fee2e2";
    panel.style.borderColor = "#fecaca";
  }

  panel.innerHTML = `
    <h2 style="color: ${q.is_correct ? "#16a34a" : "#dc2626"}; font-size: 20px; margin-bottom: 8px;">
      ${q.is_correct ? icon("checkmark-circle-outline") + " Correct!" : icon("close-circle-outline") + " Incorrect!"}
    </h2>
    <p style="font-size: 15px; font-weight: 600; padding-bottom: 12px; border-bottom: 1px solid #cbd5e1; margin-bottom: 12px;">
      The correct answer is ${escapeHtml(optionText(q, q.correct_option))}.
    </p>
    <p style="color: #0066eb; font-weight: 700; margin-bottom: 6px;">${icon("bulb-outline")} Why?</p>
    <p style="font-size: 14px; line-height: 1.6; white-space: pre-line;">${escapeHtml(q.explanation_text || "No explanation for this question yet.")}</p>`;
}

async function answer(label) {
  const q = session.questions[current];
  hideAlert(document.getElementById("page-alert"));
  document.querySelectorAll("#q-card .quiz-opt").forEach(function (b) { b.disabled = true; });

  try {
    const res = await apiRequest("/sessions/" + session._id + "/answer", "PATCH", {
      question_id: q._id,
      selected_option: label
    });
    q.selected_option = label;
    q.is_correct = res.data.is_correct;
    q.correct_option = res.data.correct_option;
    q.explanation_text = res.data.explanation_text;
    showQuestion();
  } catch (err) {
    showPageError(err);
    showQuestion();
  }
}

async function finishPractice() {
  const left = session.questions.length - answeredCount();
  const message = left > 0
    ? "You have " + left + " unanswered question(s). They'll count as skipped."
    : "You've answered every question. Ready to see your result?";
  const ok = await askConfirm(message, { title: "Finish this practice?", okText: "Finish" });
  if (!ok) return;

  const btn = document.getElementById("finish-btn");
  try {
    setLoading(btn, true, "Finishing...");
    await apiRequest("/sessions/" + session._id + "/submit", "POST");
    window.location.href = "/student/quiz-result.html?session=" + session._id;
  } catch (err) {
    showPageError(err);
    setLoading(btn, false);
  }
}

document.addEventListener("DOMContentLoaded", function () {
  document.getElementById("prev-btn").addEventListener("click", function () {
    if (current > 0) {
      current--;
      showQuestion();
    }
  });

  document.getElementById("next-btn").addEventListener("click", function () {
    if (current < session.questions.length - 1) {
      current++;
      showQuestion();
    } else {
      finishPractice();
    }
  });

  document.getElementById("finish-btn").addEventListener("click", finishPractice);

  const sessionId = getQueryParam("session");
  if (sessionId) {
    openSession(sessionId);
  } else {
    showSetup().catch(showPageError);
  }
});
