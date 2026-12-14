// Student dashboard

function isFinished(s) {
  return s.status !== "in_progress";
}

// days in a row with a finished session
function dayStreak(finished) {
  const days = new Set(finished.map(function (s) {
    return new Date(s.submitted_at).toDateString();
  }));

  let streak = 0;
  const day = new Date();
  // nothing yet today doesn't break the streak
  if (!days.has(day.toDateString())) day.setDate(day.getDate() - 1);

  while (days.has(day.toDateString())) {
    streak++;
    day.setDate(day.getDate() - 1);
  }
  return streak;
}

function showStats(finished, usage, user) {
  const scores = finished.map(function (s) { return s.percentage || 0; });
  let average = 0;
  if (scores.length) {
    average = Math.round(scores.reduce(function (a, b) { return a + b; }, 0) / scores.length);
  }
  const mocksDone = finished.filter(function (s) { return s.mode === "cbt"; }).length;
  const streak = dayStreak(finished);

  document.getElementById("avg-score").textContent = average + "%";
  document.getElementById("avg-bar").style.width = average + "%";

  document.getElementById("sessions-done").textContent = finished.length;
  document.getElementById("sessions-split").textContent =
    finished.length - mocksDone + " practice, " + mocksDone + " mock";

  document.getElementById("day-streak").textContent = streak;
  document.getElementById("streak-note").textContent =
    streak ? "Keep the momentum" : "Finish a session today to start one";

  const mocks = usage.mocks;
  if (mocks.limit === null) {
    document.getElementById("mocks-left").textContent = "Unlimited";
    document.getElementById("mocks-note").textContent = "Pro plan";
  } else {
    document.getElementById("mocks-left").textContent = mocks.remaining + " left";
    document.getElementById("mocks-note").textContent = "Free plan: 1 mock a day in each subject";
  }

  document.getElementById("plan-line").textContent =
    "Preparing for " + user.target_exam.name + " · " + (user.plan_tier === "pro" ? "Pro plan" : "Free plan");
}

function showUnfinished(history) {
  const open = history.find(function (s) { return s.status === "in_progress"; });
  if (!open) return;

  const box = document.getElementById("unfinished");
  const page = open.mode === "cbt" ? "mock" : "practice";
  const type = open.mode === "cbt" ? "mock exam" : "practice";
  box.innerHTML = `
    <div>
      <strong>You have an unfinished ${type} in ${escapeHtml(open.subject.name)}</strong>
      <p class="muted">Started ${formatDateTime(open.started_at)}</p>
    </div>
    <a href="/student/${page}.html?session=${open._id}" class="btn btn-blue btn-small">Continue ${icon("arrow-forward")}</a>`;
  box.style.display = "flex";
}

// last 7 scores, oldest first
function showTrend(finished) {
  const box = document.getElementById("trend");
  const recent = finished.slice(0, 7).reverse();

  if (!recent.length) {
    box.innerHTML = '<p class="empty-box">Your scores will show here after your first session.</p>';
    return;
  }

  document.getElementById("latest-score").textContent = "Latest: " + recent[recent.length - 1].percentage + "%";

  const step = recent.length > 1 ? 280 / (recent.length - 1) : 0;
  let points = "";
  let dots = "";
  let labels = "";
  let lastDay = "";
  recent.forEach(function (s, i) {
    const x = 20 + i * step;
    const y = 95 - (s.percentage || 0) * 0.85;
    points += x + "," + y + " ";
    dots += `<circle cx="${x}" cy="${y}" r="4" fill="#0066eb" />`;
    // show each date once
    const day = new Date(s.submitted_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    labels += "<span>" + (day === lastDay ? "" : day) + "</span>";
    lastDay = day;
  });

  box.innerHTML = `
    <svg viewBox="0 0 320 110" style="width: 100%; height: 120px;">
      <polyline fill="none" stroke="#0066eb" stroke-width="3" points="${points}" />
      ${dots}
    </svg>
    <div style="display: flex; justify-content: space-between; font-size: 12px; color: #64748b;">${labels}</div>`;
}

function showNextStep(mastery, finished) {
  const title = document.getElementById("next-title");
  const text = document.getElementById("next-text");
  const link = document.getElementById("next-link");
  const weak = mastery.recommended_topics[0];

  if (weak) {
    title.textContent = "Give " + weak.topic.name + " a boost";
    text.textContent = "Your " + weak.subject.name + " score in this topic is " +
      Math.round(weak.weighted_accuracy) + "%. A little practice can help.";
    link.innerHTML = "Practise " + escapeHtml(weak.topic.name) + " " + icon("arrow-forward");
    link.href = "/student/practice.html?subject_id=" + weak.subject._id + "&topic_id=" + weak.topic._id;
  } else if (!finished.length) {
    title.textContent = "Start your first practice";
    text.textContent = "Pick a subject and answer a few questions. You'll see the answer after each one.";
    link.innerHTML = "Choose a subject " + icon("arrow-forward");
    link.href = "/student/subjects.html";
  } else {
    title.textContent = "Try a timed mock";
    text.textContent = "No weak topics right now. A mock shows how ready you are under exam time.";
    link.innerHTML = "Start a mock " + icon("arrow-forward");
    link.href = "/student/cbt-exam.html";
  }
}

function mockText(mock) {
  if (mock.limit === null) return mock.started ? "Mocks today: " + mock.started : "No mock yet today";
  return mock.remaining === 0 ? "Mock done today" : "Mock available today";
}

function showUsage(usage) {
  const list = document.getElementById("usage-list");
  list.innerHTML = "";

  usage.practice.forEach(function (p) {
    const unlimited = p.limit === null;
    const width = unlimited ? 0 : Math.min(100, (p.answered / p.limit) * 100);
    const colour = !unlimited && p.remaining === 0 ? "#dc2626" : "#0066eb";
    list.innerHTML += `
      <div>
        <div style="display: flex; justify-content: space-between; gap: 10px; font-size: 14px; font-weight: 600; margin-bottom: 6px;">
          <span>${escapeHtml(p.subject_name)}</span>
          <span>${unlimited ? p.answered + " answered" : p.answered + "/" + p.limit}</span>
        </div>
        <div class="bar"><div style="width: ${width}%; background: ${colour};"></div></div>
        <p class="muted" style="font-size: 12px; margin-top: 6px;">${mockText(p.mock)}</p>
      </div>`;
  });

  if (!usage.practice.length) {
    list.innerHTML = '<p class="muted">No subjects yet.</p>';
  }

  const resets = new Date(usage.resets_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  document.getElementById("usage-note").textContent =
    usage.plan_tier === "pro" ? "Pro plan: no daily limit." : "Free plan limits reset at " + resets + ".";
}

document.addEventListener("DOMContentLoaded", async function () {
  try {
    const user = await loadStudent();
    if (!user) return;
    document.getElementById("hello").textContent = "Hello, " + firstName(user);

    const results = await Promise.all([
      apiRequest("/sessions/history?limit=50"),
      apiRequest("/users/me/usage"),
      apiRequest("/analytics/mastery")
    ]);
    const history = results[0].data;
    const usage = results[1].data;
    const mastery = results[2].data;
    const finished = history.filter(isFinished);

    showStats(finished, usage, user);
    showUnfinished(history);
    showTrend(finished);
    showNextStep(mastery, finished);
    showUsage(usage);
    maybeStartTour("student");
  } catch (err) {
    showPageError(err);
  }
});
