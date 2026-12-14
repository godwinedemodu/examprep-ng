// Question bank page. Answers only show in a practice.

let student = null;
let page = 1;

async function loadTopicsAndYears() {
  const subjectId = document.getElementById("qb-subject").value;
  const examId = document.getElementById("qb-exam").value;
  const topicSelect = document.getElementById("qb-topic");
  const yearSelect = document.getElementById("qb-year");

  topicSelect.innerHTML = '<option value="">All topics</option>';
  yearSelect.innerHTML = '<option value="">All years</option>';

  const results = await Promise.all([
    apiRequest("/topics?subject_id=" + subjectId),
    apiRequest("/years?exam_id=" + examId + "&subject_id=" + subjectId)
  ]);
  results[0].data.forEach(function (t) {
    topicSelect.innerHTML += `<option value="${t._id}">${escapeHtml(t.name)}</option>`;
  });
  results[1].data.forEach(function (y) {
    yearSelect.innerHTML += `<option value="${y}">${y}</option>`;
  });
  yearSelect.style.display = results[1].data.length ? "" : "none";
}

async function loadQuestions() {
  const list = document.getElementById("qb-list");
  let url = "/questions?limit=10&page=" + page +
    "&exam_id=" + document.getElementById("qb-exam").value +
    "&subject_id=" + document.getElementById("qb-subject").value;
  const topic = document.getElementById("qb-topic").value;
  const year = document.getElementById("qb-year").value;
  if (topic) url += "&topic_id=" + topic;
  if (year) url += "&year=" + year;

  try {
    const res = await apiRequest(url);
    const pages = res.pagination.pages || 1;
    document.getElementById("qb-total").textContent = res.pagination.total + " questions";

    list.innerHTML = "";
    if (!res.data.length) {
      list.innerHTML = '<p class="card empty-box">No questions match these filters.</p>';
    }

    res.data.forEach(function (q, i) {
      let topLine = "Question " + ((page - 1) * 10 + i + 1);
      if (q.topic) topLine += " · " + escapeHtml(q.topic.name);
      if (q.year) topLine += " · " + q.year;

      const card = document.createElement("article");
      card.className = "card";
      card.innerHTML = browseCardHtml(q, topLine, q.is_bookmarked ? icon("bookmark") + " Bookmarked" : icon("bookmark-outline") + " Bookmark");
      disableOptions(card);
      card.querySelector(".bookmark-btn").addEventListener("click", function (e) {
        toggleBookmark(q._id, e.target);
      });
      setupReport(card, q._id);
      list.appendChild(card);
    });

    document.getElementById("page-text").textContent = "Page " + page + " of " + pages;
    document.getElementById("prev-page").disabled = page <= 1;
    document.getElementById("next-page").disabled = page >= pages;
  } catch (err) {
    showPageError(err);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  try {
    student = await loadStudent();
    if (!student) return;

    const examRes = await apiRequest("/exams");
    const examSelect = document.getElementById("qb-exam");
    examRes.data.forEach(function (e) {
      examSelect.innerHTML += `<option value="${e._id}">${escapeHtml(e.name)}</option>`;
    });
    examSelect.value = student.target_exam._id;

    const subjectSelect = document.getElementById("qb-subject");
    student.selected_subjects.forEach(function (s) {
      subjectSelect.innerHTML += `<option value="${s._id}">${escapeHtml(s.name)}</option>`;
    });

    await loadTopicsAndYears();
    await loadQuestions();
  } catch (err) {
    showPageError(err);
    return;
  }

  function filtersChanged() {
    page = 1;
    loadQuestions();
  }
  document.getElementById("qb-exam").addEventListener("change", function () {
    loadTopicsAndYears().then(filtersChanged).catch(showPageError);
  });
  document.getElementById("qb-subject").addEventListener("change", function () {
    loadTopicsAndYears().then(filtersChanged).catch(showPageError);
  });
  document.getElementById("qb-topic").addEventListener("change", filtersChanged);
  document.getElementById("qb-year").addEventListener("change", filtersChanged);
  document.getElementById("prev-page").addEventListener("click", function () { page--; loadQuestions(); });
  document.getElementById("next-page").addEventListener("click", function () { page++; loadQuestions(); });
});
