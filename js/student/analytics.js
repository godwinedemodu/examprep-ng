// Analytics page

let finished = [];
let masteryBySubject = [];
let trendMode = "all";
let shownSubject = null;

const STATUS_BADGES = {
  weak: '<span class="badge badge-red">Weak</span>',
  developing: '<span class="badge badge-yellow">Developing</span>',
  strong: '<span class="badge badge-green">Strong</span>',
  unrated: '<span class="badge badge-grey">Not rated yet</span>'
};

function average(list) {
  if (!list.length) return 0;
  const total = list.reduce(function (sum, s) { return sum + (s.percentage || 0); }, 0);
  return Math.round(total / list.length);
}

function showCards() {
  const mocks = finished.filter(function (s) { return s.mode === "cbt"; });
  const best = finished.reduce(function (top, s) { return Math.max(top, s.percentage || 0); }, 0);

  document.getElementById("stat-average").textContent = average(finished) + "%";
  document.getElementById("stat-sessions").textContent = finished.length;
  document.getElementById("stat-best").textContent = Math.round(best) + "%";
  document.getElementById("stat-mocks").textContent = mocks.length ? average(mocks) + "%" : "-";
}

// last 15 scores, oldest first
function showTrend() {
  const box = document.getElementById("trend");
  let list = finished;
  if (trendMode !== "all") {
    list = finished.filter(function (s) { return s.mode === trendMode; });
  }
  const recent = list.slice(0, 15).reverse();

  if (recent.length < 2) {
    box.innerHTML = '<p class="empty-box">Finish at least 2 sessions to see a trend.</p>';
    return;
  }

  const step = 280 / (recent.length - 1);
  let points = "";
  let dots = "";
  recent.forEach(function (s, i) {
    const x = 20 + i * step;
    const y = 110 - (s.percentage || 0) * 0.95;
    points += x + "," + y + " ";
    dots += `<circle cx="${x}" cy="${y}" r="4" fill="#0066eb"><title>${Math.round(s.percentage)}% in ${escapeHtml(s.subject.name)}</title></circle>`;
  });

  const first = new Date(recent[0].submitted_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const last = new Date(recent[recent.length - 1].submitted_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  box.innerHTML = `
    <svg viewBox="0 0 320 120" style="width: 100%; height: 140px;">
      <line x1="20" y1="62" x2="300" y2="62" stroke="#e2e8f0" stroke-dasharray="4" />
      <polyline fill="none" stroke="#0066eb" stroke-width="3" points="${points}" />
      ${dots}
    </svg>
    <div style="display: flex; justify-content: space-between; font-size: 12px; color: #64748b;">
      <span>${first}</span><span>The dashed line is 50%</span><span>${last}</span>
    </div>`;
}

function showWeakTopics(recommended) {
  const list = document.getElementById("weak-list");

  if (!recommended.length) {
    list.innerHTML = '<p class="muted">No weak topics right now. Topics need a few answers before they get a rating.</p>';
    return;
  }

  list.innerHTML = "";
  recommended.forEach(function (r) {
    list.innerHTML += `
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px;">
        <div>
          <strong>${escapeHtml(r.topic.name)}</strong>
          <p class="muted">${escapeHtml(r.subject.name)} · ${Math.round(r.weighted_accuracy)}%</p>
        </div>
        <a href="/student/practice.html?subject_id=${r.subject._id}&topic_id=${r.topic._id}" class="btn btn-blue btn-small">Practise</a>
      </div>`;
  });
}

function showSubjectPills() {
  const row = document.getElementById("subject-pills");
  row.innerHTML = "";

  masteryBySubject.forEach(function (m) {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "pill" + (m.subject._id === shownSubject ? " active" : "");
    pill.textContent = m.subject.name;
    pill.addEventListener("click", function () {
      shownSubject = m.subject._id;
      showSubjectPills();
      showTopics();
    });
    row.appendChild(pill);
  });
}

function showTopics() {
  const m = masteryBySubject.find(function (x) { return x.subject._id === shownSubject; });
  const list = document.getElementById("topic-list");
  if (!m) {
    list.innerHTML = '<p class="muted">No subjects yet.</p>';
    return;
  }

  document.getElementById("topic-summary").textContent =
    m.summary.strong + " strong, " + m.summary.developing + " developing, " +
    m.summary.weak + " weak, " + m.summary.unrated + " not rated yet";

  document.getElementById("weak-practice-link").href =
    "/student/practice.html?subject_id=" + m.subject._id + "&weak=1";
  document.getElementById("weak-practice-link").style.display = m.summary.weak ? "inline-block" : "none";

  list.innerHTML = "";
  m.topics.forEach(function (t) {
    const pct = t.weighted_accuracy === null ? 0 : Math.round(t.weighted_accuracy);
    let colour = "#0066eb";
    if (t.status === "weak") colour = "#dc2626";
    if (t.status === "developing") colour = "#f59e0b";
    if (t.status === "strong") colour = "#16a34a";

    list.innerHTML += `
      <div>
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 6px;">
          <span style="font-weight: 600; font-size: 14px;">${escapeHtml(t.topic.name)}</span>
          <span style="display: flex; gap: 8px; align-items: center;">
            <span class="muted">${t.attempts_count} answered</span>
            ${STATUS_BADGES[t.status] || ""}
          </span>
        </div>
        <div class="bar"><div style="width: ${pct}%; background: ${colour};"></div></div>
      </div>`;
  });
}

document.addEventListener("DOMContentLoaded", async function () {
  document.querySelectorAll("#trend-pills .pill").forEach(function (pill) {
    pill.addEventListener("click", function () {
      document.querySelectorAll("#trend-pills .pill").forEach(function (p) { p.classList.remove("active"); });
      pill.classList.add("active");
      trendMode = pill.dataset.mode;
      showTrend();
    });
  });

  try {
    const user = await loadStudent();
    if (!user) return;

    const results = await Promise.all([
      apiRequest("/sessions/history?limit=100"),
      apiRequest("/analytics/mastery")
    ]);
    finished = results[0].data.filter(function (s) { return s.status !== "in_progress"; });
    masteryBySubject = results[1].data.subjects;
    if (masteryBySubject.length) shownSubject = masteryBySubject[0].subject._id;

    showCards();
    showTrend();
    showWeakTopics(results[1].data.recommended_topics);
    showSubjectPills();
    showTopics();
  } catch (err) {
    showPageError(err);
  }
});
