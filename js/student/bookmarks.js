// Bookmarks page

let page = 1;
let subjectFilter = "";

async function loadBookmarks() {
  const list = document.getElementById("bookmark-list");
  let url = "/bookmarks?limit=10&page=" + page;
  if (subjectFilter) url += "&subject_id=" + subjectFilter;

  try {
    const res = await apiRequest(url);
    const pages = res.pagination.pages || 1;

    // the last one on this page was removed
    if (!res.data.length && page > 1) {
      page--;
      loadBookmarks();
      return;
    }

    list.innerHTML = "";
    if (!res.data.length) {
      list.innerHTML = '<p class="card empty-box">No bookmarks yet. Tap ' + icon("bookmark-outline") + ' Bookmark on any question to save it here.</p>';
    }

    res.data.forEach(function (b) {
      const q = b.question;
      let topLine = escapeHtml(q.subject.name);
      if (q.topic) topLine += " · " + escapeHtml(q.topic.name);
      topLine += " · Saved " + formatDate(b.bookmarked_at);

      const card = document.createElement("article");
      card.className = "card";
      card.innerHTML = browseCardHtml(q, topLine, "Remove bookmark");
      disableOptions(card);

      card.querySelector(".bookmark-btn").addEventListener("click", async function () {
        const ok = await askConfirm("This question will be removed from your bookmarks.", {
          title: "Remove bookmark?",
          okText: "Remove",
          danger: true
        });
        if (!ok) return;
        try {
          await apiRequest("/questions/" + q._id + "/bookmark", "POST");
          loadBookmarks();
        } catch (err) {
          showPageError(err);
        }
      });
      setupReport(card, q._id);
      list.appendChild(card);
    });

    document.getElementById("bookmark-count").textContent =
      res.pagination.total + (res.pagination.total === 1 ? " question" : " questions");
    document.getElementById("page-text").textContent = "Page " + page + " of " + pages;
    document.getElementById("prev-page").disabled = page <= 1;
    document.getElementById("next-page").disabled = page >= pages;
  } catch (err) {
    showPageError(err);
  }
}

function showSubjectPills(subjects) {
  const row = document.getElementById("subject-pills");
  const all = [{ _id: "", name: "All" }].concat(subjects);

  row.innerHTML = "";
  all.forEach(function (s) {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "pill" + (s._id === subjectFilter ? " active" : "");
    pill.textContent = s.name;
    pill.addEventListener("click", function () {
      subjectFilter = s._id;
      page = 1;
      showSubjectPills(subjects);
      loadBookmarks();
    });
    row.appendChild(pill);
  });
}

document.addEventListener("DOMContentLoaded", async function () {
  document.getElementById("prev-page").addEventListener("click", function () { page--; loadBookmarks(); });
  document.getElementById("next-page").addEventListener("click", function () { page++; loadBookmarks(); });

  try {
    const user = await loadStudent();
    if (!user) return;
    showSubjectPills(user.selected_subjects);
    loadBookmarks();
  } catch (err) {
    showPageError(err);
  }
});
