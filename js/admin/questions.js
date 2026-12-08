let page = 1;
let status = getQueryParam("status") || "";
let subjectId = "";
let search = "";
let searchTimer = null;

const SOURCE_NAMES = { manual: "Typed in", csv: "CSV", ai: "AI" };

async function loadQuestions() {
  const list = document.getElementById("question-list");
  let url = "/admin/questions?limit=20&page=" + page;
  if (status) url += "&status=" + status;
  if (subjectId) url += "&subject_id=" + subjectId;
  if (search) url += "&search=" + encodeURIComponent(search);

  try {
    const res = await apiRequest(url);
    document.getElementById("question-total").textContent = plural(res.pagination.total, "question");

    list.innerHTML = "";
    if (!res.data.length) {
      list.innerHTML = '<p class="card empty-box">No questions match these filters.</p>';
    }

    res.data.forEach(function (q) {
      const row = document.createElement("article");
      row.className = "card table-row";
      row.style.gridTemplateColumns = "2.6fr 1.1fr 0.9fr 0.7fr 0.7fr";
      row.innerHTML = `
        <div>
          <p style="font-weight: 600; margin-bottom: 4px;">${escapeHtml(shortText(q.stem_text, 120))}</p>
          <p class="muted">${q.topic ? escapeHtml(q.topic.name) : "No topic yet"}${q.year ? " · " + q.year : ""}${q.version > 1 ? " · v" + q.version : ""}</p>
        </div>
        <span>${escapeHtml(q.subject.name)}<br /><span class="muted">${escapeHtml(q.exam.code)}</span></span>
        <span>${QUESTION_BADGES[q.status] || ""}</span>
        <span class="muted">${SOURCE_NAMES[q.source] || q.source}</span>
        <a href="/admin/question.html?id=${q._id}" class="btn btn-outline btn-small">Open</a>`;
      list.appendChild(row);
    });

    updatePager(page, res.pagination.pages || 1);
  } catch (err) {
    showPageError(err);
  }
}

async function loadSubjects() {
  try {
    const res = await apiRequest("/subjects");
    fillSelect(document.getElementById("subject-filter"), res.data, "All subjects");
  } catch (err) {
    showPageError(err);
  }
}

document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll("#status-pills .pill").forEach(function (pill) {
    pill.classList.toggle("active", pill.dataset.status === status);
    pill.addEventListener("click", function () {
      document.querySelectorAll("#status-pills .pill").forEach(function (p) { p.classList.remove("active"); });
      pill.classList.add("active");
      status = pill.dataset.status;
      page = 1;
      loadQuestions();
    });
  });

  document.getElementById("subject-filter").addEventListener("change", function (e) {
    subjectId = e.target.value;
    page = 1;
    loadQuestions();
  });

  document.getElementById("question-search").addEventListener("input", function (e) {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      search = e.target.value.trim();
      page = 1;
      loadQuestions();
    }, 400);
  });

  document.getElementById("prev-page").addEventListener("click", function () { page--; loadQuestions(); });
  document.getElementById("next-page").addEventListener("click", function () { page++; loadQuestions(); });

  loadSubjects();
  loadQuestions();
});
