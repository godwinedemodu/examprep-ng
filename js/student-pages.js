// Student pages

document.addEventListener("DOMContentLoaded", function () {
  const token = localStorage.getItem("examprep_token");
  const page = (window.location.pathname.split("/").pop() || "index").replace(".html", "");

  // =========================================================
  // 9. ANALYTICS PAGE (analytics.html)
  // =========================================================
  const analyticsLineEl = document.getElementById("analytics-line");
  if (token && analyticsLineEl) {
    const topCardValues = document.querySelectorAll("main .grid-4 article p:first-of-type");

    apiRequest("/sessions/history?limit=30")
      .then(function (historyRes) {
        const sessions = historyRes.data || [];
        const completed = [];
        sessions.forEach(function (s) {
          if (s.status === "submitted" || s.status === "auto_submitted") {
            completed.push(s);
          }
        });

        if (topCardValues[1]) {
          topCardValues[1].textContent = completed.length;
        }

        if (completed.length > 0) {
          let sum = 0;
          completed.forEach(function (s) {
            sum = sum + (s.percentage || 0);
          });
          if (topCardValues[0]) {
            topCardValues[0].textContent = Math.round(sum / completed.length) + "%";
          }
        } else {
          if (topCardValues[0]) topCardValues[0].textContent = "0%";
          if (topCardValues[2]) topCardValues[2].textContent = "0m";
        }
      })
      .catch(function () {});

    apiRequest("/analytics/mastery")
      .then(function (masteryRes) {
        if (!masteryRes.data || !masteryRes.data.subjects) return;
        const subjects = masteryRes.data.subjects;
        const subjectBarsContainer = document.querySelector("main .grid-2 article:nth-child(2) > div");
        const focusNoteEl = document.querySelector("main .grid-2 article:nth-child(2) > p:last-of-type");

        if (subjectBarsContainer) {
          let html = "";
          let weakestName = "";
          let weakestScore = 101;

          subjects.forEach(function (entry) {
            const name = entry.subject ? entry.subject.name : "Subject";
            const topics = entry.topics || [];
            let sum = 0;
            let count = 0;

            topics.forEach(function (t) {
              if (t.attempts_count > 0) {
                sum = sum + (t.weighted_accuracy || 0);
                count = count + 1;
              }
            });

            const pct = count > 0 ? Math.round(sum / count) : 0;
            if (pct < weakestScore) {
              weakestScore = pct;
              weakestName = name;
            }

            let color = "#ef4444";
            if (pct >= 75) color = "#0066eb";
            else if (pct >= 55) color = "#facc15";

            html =
              html +
              "<div>" +
              '<div style="display: flex; justify-content: space-between; font-size: 14px; font-weight: 600; margin-bottom: 6px;">' +
              "<span>" + escapeHtml(name) + "</span><span>" + pct + "%</span>" +
              "</div>" +
              '<div style="height: 8px; background: #e2e8f0; border-radius: 99px;">' +
              '<div style="width: ' + pct + '%; height: 100%; background: ' + color + '; border-radius: 99px;"></div>' +
              "</div>" +
              "</div>";
          });

          subjectBarsContainer.innerHTML = html;
          if (focusNoteEl && weakestName !== "") {
            focusNoteEl.textContent = weakestName + " needs the most attention";
          }
        }
      })
      .catch(function () {});
  }

  // =========================================================
  // 10. BOOKMARKS PAGE (bookmarks.html)
  // =========================================================
  const clearBookmarks = document.getElementById("clear-bookmarks");
  const bookmarkList = document.getElementById("bookmark-list");

  if (token && bookmarkList) {
    let allBookmarks = [];

    function renderBookmarks(items) {
      if (items.length === 0) {
        bookmarkList.innerHTML = '<p style="color:#64748b;font-weight:600;">No bookmarks saved yet.</p>';
        return;
      }

      let html = "";
      items.forEach(function (item, idx) {
        const q = item.question;
        const subjectName = q.subject ? q.subject.name : "General";
        const subjectId = q.subject ? q.subject._id : "";
        const practiceUrl = "/student/practice.html?subject_id=" + subjectId + "&subject=" + encodeURIComponent(subjectName);

        html =
          html +
          '<article class="card" style="display: flex; justify-content: space-between; align-items: center; gap: 16px;">' +
          '<div style="display: flex; gap: 12px; align-items: flex-start;">' +
          '<span style="color: #facc15; font-size: 20px;">🔖</span>' +
          "<div>" +
          '<h2 style="font-size: 16px; margin-bottom: 4px;">' + (idx + 1) + ". " + escapeHtml(q.stem_text) + "</h2>" +
          '<p style="font-size: 12px; color: #475569;">• ' + escapeHtml(subjectName) + "</p>" +
          "</div>" +
          "</div>" +
          '<div style="display: flex; gap: 8px; align-items: center;">' +
          '<button type="button" class="unbookmark-btn" data-id="' + q._id + '" style="background: none; border: none; color: #ef4444; font-weight: 700; cursor: pointer; font-size: 13px;">Remove</button>' +
          '<a href="' + practiceUrl + '" class="btn btn-outline" style="width: auto; padding: 8px 18px; font-size: 13px; color: #0066eb;">Go to Question</a>' +
          "</div>" +
          "</article>";
      });

      bookmarkList.innerHTML = html;

      const removeBtns = bookmarkList.querySelectorAll(".unbookmark-btn");
      removeBtns.forEach(function (btn) {
        btn.addEventListener("click", async function () {
          const qid = btn.getAttribute("data-id");
          try {
            await apiRequest("/questions/" + qid + "/bookmark", "POST");
            allBookmarks = allBookmarks.filter(function (b) {
              return b.question._id !== qid;
            });
            renderBookmarks(allBookmarks);
          } catch (err) {
            alert(err.message);
          }
        });
      });
    }

    apiRequest("/bookmarks")
      .then(function (res) {
        allBookmarks = res.data || [];
        renderBookmarks(allBookmarks);
      })
      .catch(function () {});

    if (clearBookmarks) {
      clearBookmarks.addEventListener("click", async function () {
        for (let i = 0; i < allBookmarks.length; i++) {
          const qid = allBookmarks[i].question._id;
          await apiRequest("/questions/" + qid + "/bookmark", "POST").catch(function () {});
        }
        allBookmarks = [];
        renderBookmarks([]);
      });
    }
  }

  // =========================================================
  // 14. FOCUS MODE TIMER (focus-mode.html)
  // =========================================================
  const startFocusBtn = document.getElementById("start-focus-btn");
  const focusClock = document.getElementById("focus-clock");

  if (startFocusBtn && focusClock) {
    let seconds = 25 * 60;
    let timerId = null;

    startFocusBtn.addEventListener("click", function () {
      if (token) {
        apiRequest("/users/me/settings", "PATCH", { focus_mode_enabled: true }).catch(function () {});
      }

      if (timerId) {
        clearInterval(timerId);
        timerId = null;
        startFocusBtn.textContent = "▶ Start Focus";
        return;
      }

      startFocusBtn.textContent = "⏸ Pause Focus";
      timerId = setInterval(function () {
        if (seconds <= 0) {
          clearInterval(timerId);
          return;
        }
        seconds = seconds - 1;
        const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
        const secs = String(seconds % 60).padStart(2, "0");
        focusClock.textContent = mins + ":" + secs;
      }, 1000);
    });
  }

  // =========================================================
  // 15. PAYMENT REDIRECT & LOGOUT CLEANUP
  // =========================================================
  if (page === "payment-processing") {
    setTimeout(function () {
      window.location.href = "/student/payment-success.html";
    }, 2500);
  }

  const cancelSubBtn = document.getElementById("cancel-sub-btn");
  if (cancelSubBtn) {
    cancelSubBtn.addEventListener("click", function () {
      if (confirm("Are you sure you want to cancel your Premium subscription?")) {
        alert("Your subscription has been scheduled for cancellation.");
      }
    });
  }
});
