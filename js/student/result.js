// Result page

// "6m 12s"
function timeTaken(start, end) {
  const seconds = Math.round((new Date(end) - new Date(start)) / 1000);
  const mins = Math.floor(seconds / 60);
  return mins + "m " + (seconds % 60) + "s";
}

document.addEventListener("DOMContentLoaded", async function () {
  const id = getQueryParam("session");
  if (!id) {
    window.location.replace("/student/history.html");
    return;
  }

  try {
    await loadStudent();
    const results = await Promise.all([
      apiRequest("/sessions/" + id + "/review"),
      apiRequest("/sessions/" + id)
    ]);
    const result = results[0].data.result;
    const session = results[1].data.session;
    const pct = Math.round(result.percentage);

    document.getElementById("result-icon").innerHTML = icon(pct >= 50 ? "trophy-outline" : "trending-up-outline", "icon-xl");
    document.getElementById("result-title").textContent =
      (result.mode === "cbt" ? "Mock" : "Practice") + " Completed!";
    document.getElementById("result-subject").textContent = subjectName(session.subject) +
      (result.status === "auto_submitted" ? " · Time ran out, so it was submitted for you" : "");
    document.getElementById("score-heading").textContent = "You Scored " + pct + "%";

    // 214 is the full circle
    const ring = document.getElementById("score-ring");
    ring.setAttribute("stroke-dashoffset", 214 - (214 * pct) / 100);
    ring.setAttribute("stroke", scoreColour(pct));
    document.getElementById("score-ring-text").textContent = pct + "%";

    document.getElementById("count-correct").textContent = "Correct: " + result.correct;
    document.getElementById("count-wrong").textContent = "Wrong: " + result.wrong;
    document.getElementById("count-skipped").textContent = "Skipped: " + result.skipped;
    document.getElementById("time-taken").textContent = "Time: " + timeTaken(session.started_at, result.submitted_at);

    document.getElementById("review-link").href = "/student/review.html?session=" + id;
    document.getElementById("again-link").href = result.mode === "cbt"
      ? "/student/cbt-exam.html"
      : "/student/practice.html?subject_id=" + session.subject;

    document.getElementById("result-box").style.display = "block";
  } catch (err) {
    showPageError(err);
  }
});
