// Review answers page

let questions = [];
let filter = "all";

const OUTCOME_BADGES = {
  correct: '<span class="badge badge-green">Correct</span>',
  wrong: '<span class="badge badge-red">Wrong</span>',
  skipped: '<span class="badge badge-grey">Skipped</span>'
};

function showQuestions() {
  const list = document.getElementById("review-list");
  list.innerHTML = "";

  const shown = questions.filter(function (q) {
    if (filter === "flagged") return q.is_flagged_for_review;
    if (filter === "all") return true;
    return q.outcome === filter;
  });

  if (!shown.length) {
    list.innerHTML = '<p class="card empty-box">No questions here.</p>';
    return;
  }

  shown.forEach(function (q) {
    const card = document.createElement("article");
    card.className = "card";

    let yourAnswer = "You skipped this one.";
    if (q.selected_option) yourAnswer = "Your answer: " + optionText(q, q.selected_option);

    // the API hides answers to skipped practice questions
    let why = escapeHtml(q.explanation_text || "No explanation for this question yet.");
    if (!q.correct_option) why = "Skipped practice questions keep their answer hidden. Answer it in a practice to see it.";

    card.innerHTML = `
      <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 10px;">
        <strong>Question ${q.number}</strong>
        ${OUTCOME_BADGES[q.outcome] || ""}
        ${q.is_flagged_for_review ? '<span class="badge badge-yellow">Flagged</span>' : ""}
        ${q.topic ? '<span class="muted">' + escapeHtml(q.topic.name) + "</span>" : ""}
      </div>
      <h2 style="font-size: 17px; line-height: 1.5; margin-bottom: 16px;">${escapeHtml(q.stem_text)}</h2>
      ${optionsHtml(q)}
      <p style="font-size: 14px; font-weight: 600; margin: 14px 0 10px;">${escapeHtml(yourAnswer)}</p>
      <div class="explain-box">
        <strong style="color: #0066eb;">${icon("bulb-outline")} Why?</strong>
        <p style="white-space: pre-line;">${why}</p>
      </div>
      <div style="display: flex; gap: 16px; margin-top: 12px;">
        <button type="button" class="link-btn bookmark-btn">${icon("bookmark-outline")} Bookmark</button>
        <button type="button" class="link-btn report-open">${icon("flag-outline")} Report a problem</button>
      </div>
      ${reportFormHtml()}`;

    card.querySelectorAll(".quiz-opt").forEach(function (btn) {
      btn.disabled = true;
      if (btn.dataset.label === q.correct_option) btn.classList.add("correct");
      else if (btn.dataset.label === q.selected_option) btn.classList.add("wrong");
    });

    card.querySelector(".bookmark-btn").addEventListener("click", function (e) {
      toggleBookmark(q._id, e.target);
    });
    setupReport(card, q._id);

    list.appendChild(card);
  });
}

document.addEventListener("DOMContentLoaded", async function () {
  const id = getQueryParam("session");
  if (!id) {
    window.location.replace("/student/history.html");
    return;
  }
  document.getElementById("back-link").href = "/student/quiz-result.html?session=" + id;

  document.querySelectorAll(".pill").forEach(function (pill) {
    pill.addEventListener("click", function () {
      document.querySelectorAll(".pill").forEach(function (p) { p.classList.remove("active"); });
      pill.classList.add("active");
      filter = pill.dataset.filter;
      showQuestions();
    });
  });

  try {
    await loadStudent();
    const res = await apiRequest("/sessions/" + id + "/review");
    const result = res.data.result;
    questions = res.data.questions;

    document.getElementById("review-title").textContent =
      (result.mode === "cbt" ? "Mock" : "Practice") + " review";
    document.getElementById("review-sub").textContent =
      result.raw_score + " of " + result.total_questions + " correct (" + Math.round(result.percentage) + "%)";

    showQuestions();
  } catch (err) {
    showPageError(err);
  }
});
