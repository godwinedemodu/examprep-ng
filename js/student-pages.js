// Student pages

document.addEventListener("DOMContentLoaded", function () {
  const token = localStorage.getItem("examprep_token");
  const page = (window.location.pathname.split("/").pop() || "index").replace(".html", "");

  // =========================================================
  // 4. USER GREETING (dashboard.html & syllabus.html)
  // =========================================================
  const welcomeText = document.getElementById("welcome-text");
  const helloHeading = document.getElementById("hello-heading");
  const savedUser = localStorage.getItem("examprep_user");

  if (welcomeText && savedUser) {
    welcomeText.textContent = "Track your learning journey, " + savedUser + ".";
  }
  if (helloHeading && savedUser) {
    const firstName = savedUser.split(" ")[0];
    helloHeading.textContent = "Hello, " + firstName + "!";
  }

  if (token && (welcomeText || helloHeading)) {
    apiRequest("/users/me")
      .then(function (res) {
        if (res.data && res.data.user) {
          const user = res.data.user;
          localStorage.setItem("examprep_user_data", JSON.stringify(user));
          localStorage.setItem("examprep_user", user.full_name);

          if (welcomeText) {
            welcomeText.textContent = "Track your learning journey, " + user.full_name + ".";
          }
          if (helloHeading) {
            helloHeading.textContent = "Hello, " + user.full_name.split(" ")[0] + "!";
          }
        }
      })
      .catch(function () {});
  }

  // =========================================================
  // 5. DASHBOARD REAL STATS (dashboard.html)
  // =========================================================
  if (token && page === "index") {
    const statCards = document.querySelectorAll("main .grid-4 article");

    // Reset top 4 cards to 0 immediately
    if (statCards.length >= 4) {
      const progressNum = statCards[0].querySelectorAll("p")[1];
      const progressFill = statCards[0].querySelector("div div");
      if (progressNum) progressNum.textContent = "0% 🏆";
      if (progressFill) progressFill.style.width = "0%";

      const doneNum = statCards[1].querySelectorAll("p")[1];
      const doneSub = statCards[1].querySelectorAll("p")[2];
      if (doneNum) doneNum.textContent = "0/20";
      if (doneSub) doneSub.textContent = "20 practices to go";

      const avgNum = statCards[2].querySelectorAll("p")[1];
      if (avgNum) avgNum.textContent = "0%";

      const streakNum = statCards[3].querySelectorAll("p")[1];
      if (streakNum) streakNum.textContent = "0";
    }

    const latestSpan = document.querySelector("main .grid-2 article span");
    if (latestSpan) {
      latestSpan.textContent = "Latest: 0%";
    }

    // Reset hardcoded Subject Performance bars to 0% immediately
    const subjectListBox = document.querySelector("main .grid-2 > article > div");
    const focusNote = document.querySelector("main .grid-2 > article > p:last-of-type");
    if (subjectListBox) {
      const barRows = subjectListBox.querySelectorAll(":scope > div");
      barRows.forEach(function (row) {
        const spans = row.querySelectorAll("span");
        const fill = row.querySelector("div div");
        if (spans[1]) spans[1].textContent = "0%";
        if (fill) fill.style.width = "0%";
      });
    }
    if (focusNote) {
      focusNote.textContent = "Complete a practice session to see your focus areas";
    }

    // Fetch real completed sessions
    apiRequest("/sessions/history?limit=30")
      .then(function (res) {
        const allSessions = res.data || [];
        const completed = [];

        allSessions.forEach(function (s) {
          if (s.status === "submitted" || s.status === "auto_submitted") {
            completed.push(s);
          }
        });

        const count = completed.length;
        let totalPct = 0;
        completed.forEach(function (s) {
          totalPct = totalPct + (s.percentage || 0);
        });

        let avgPct = 0;
        if (count > 0) {
          avgPct = Math.round(totalPct / count);
        }

        const goal = 20;
        let overallPct = Math.round((count / goal) * 100);
        if (overallPct > 100) overallPct = 100;

        if (statCards.length >= 4) {
          const progressNum = statCards[0].querySelectorAll("p")[1];
          const progressFill = statCards[0].querySelector("div div");
          if (progressNum) progressNum.textContent = overallPct + "% 🏆";
          if (progressFill) progressFill.style.width = overallPct + "%";

          const doneNum = statCards[1].querySelectorAll("p")[1];
          const doneSub = statCards[1].querySelectorAll("p")[2];
          const remaining = Math.max(0, goal - count);
          if (doneNum) doneNum.textContent = count + "/" + goal;
          if (doneSub) doneSub.textContent = remaining + " practices to go";

          const avgNum = statCards[2].querySelectorAll("p")[1];
          if (avgNum) avgNum.textContent = avgPct + "%";

          const streakNum = statCards[3].querySelectorAll("p")[1];
          if (streakNum) streakNum.textContent = count > 0 ? "1" : "0";
        }

        if (latestSpan) {
          const latestScore = count > 0 ? (completed[0].percentage || 0) : 0;
          latestSpan.textContent = "Latest: " + latestScore + "%";
        }
      })
      .catch(function () {});

    // Fetch real subject performance bars
    apiRequest("/analytics/mastery")
      .then(function (res) {
        if (!res.data || !res.data.subjects || res.data.subjects.length === 0) return;
        const subjects = res.data.subjects;

        if (subjectListBox) {
          let html = "";
          let weakestName = "";
          let weakestScore = 101;

          subjects.forEach(function (item) {
            const name = item.subject ? item.subject.name : "Subject";
            const topics = item.topics || [];
            let sum = 0;
            let ratedCount = 0;

            topics.forEach(function (t) {
              if (t.attempts_count > 0) {
                sum = sum + (t.weighted_accuracy || 0);
                ratedCount = ratedCount + 1;
              }
            });

            const pct = ratedCount > 0 ? Math.round(sum / ratedCount) : 0;
            if (pct < weakestScore) {
              weakestScore = pct;
              weakestName = name;
            }

            const barColor = pct >= 50 ? "#0066eb" : "#f59e0b";
            html =
              html +
              "<div>" +
              '<div style="display: flex; justify-content: space-between; font-size: 14px; font-weight: 600; margin-bottom: 6px;">' +
              "<span>" + escapeHtml(name) + "</span><span>" + pct + "%</span>" +
              "</div>" +
              '<div style="height: 8px; background: #e2e8f0; border-radius: 99px;">' +
              '<div style="width: ' + pct + '%; height: 100%; background: ' + barColor + '; border-radius: 99px;"></div>' +
              "</div>" +
              "</div>";
          });

          subjectListBox.innerHTML = html;

          if (focusNote && weakestName !== "") {
            focusNote.textContent = weakestName + " needs the most attention";
          }

          const nextStepCard = document.querySelector("main .grid-2 > div > article:nth-child(2)");
          if (nextStepCard && weakestName !== "") {
            const h3 = nextStepCard.querySelector("h3");
            const desc = nextStepCard.querySelectorAll("p")[1];
            const btn = nextStepCard.querySelector("a");
            if (h3) h3.textContent = "Practice " + weakestName;
            if (desc) desc.textContent = "Your " + weakestName + " score is " + weakestScore + "%. Start a quick session.";
            if (btn) {
              btn.textContent = "Practice " + weakestName + " →";
              btn.href = "/student/subjects.html";
            }
          }
        }
      })
      .catch(function () {});
  }

  // =========================================================
  // 6. SUBJECTS & SYLLABUS PAGES (subjects.html & syllabus.html)
  // =========================================================
  const syllabusList = document.getElementById("syllabus-subject-list");
  if (token && syllabusList) {
    apiRequest("/subjects")
      .then(function (res) {
        const subjects = res.data || [];
        if (subjects.length === 0) return;

        let html = "";
        subjects.forEach(function (sub) {
          html =
            html +
            '<a href="/student/practice.html?subject_id=' + sub._id + "&subject=" + encodeURIComponent(sub.name) + '" class="syllabus-pill subject-tile">' +
            "<span>📘 " + escapeHtml(sub.name) + '</span><span class="pill-arrow">→</span>' +
            "</a>";
        });
        syllabusList.innerHTML = html;
      })
      .catch(function () {});
  }

  const subjectGrid = document.getElementById("subject-grid");
  if (subjectGrid) {
    const staticTiles = subjectGrid.querySelectorAll("a.subject-tile");
    staticTiles.forEach(function (tile) {
      const h2 = tile.querySelector("h2");
      if (h2) {
        const name = h2.textContent.trim();
        tile.href = "/student/practice.html?subject=" + encodeURIComponent(name);
      }
    });

    if (token) {
      apiRequest("/subjects")
        .then(function (res) {
          const subjects = res.data || [];
          if (subjects.length === 0) return;

          let html = "";
          subjects.forEach(function (sub) {
            const lower = sub.name.toLowerCase();
            let icon = "📘";
            if (lower.includes("math")) icon = "🧮";
            else if (lower.includes("bio")) icon = "🌱";
            else if (lower.includes("chem")) icon = "🧪";
            else if (lower.includes("phys")) icon = "⚛️";
            else if (lower.includes("econ")) icon = "📊";
            else if (lower.includes("gov")) icon = "🏛️";
            else if (lower.includes("eng")) icon = "🗣️";

            html =
              html +
              '<a href="/student/practice.html?subject_id=' + sub._id + "&subject=" + encodeURIComponent(sub.name) + '" class="card subject-tile" style="text-align: center; text-decoration: none; color: inherit; padding: 28px 16px;">' +
              '<div style="font-size: 32px; margin-bottom: 10px;">' + icon + "</div>" +
              '<h2 style="font-size: 17px; margin-bottom: 4px;">' + escapeHtml(sub.name) + "</h2>" +
              '<p style="font-size: 13px; color: #64748b;">Practice Questions</p>' +
              "</a>";
          });
          subjectGrid.innerHTML = html;
        })
        .catch(function () {});
    }
  }

  // Subject search bar filter
  const subjectSearch = document.getElementById("subject-search");
  if (subjectSearch) {
    subjectSearch.addEventListener("input", function () {
      const query = subjectSearch.value.toLowerCase();
      const tiles = document.querySelectorAll(".subject-tile");
      tiles.forEach(function (tile) {
        const text = tile.textContent.toLowerCase();
        if (text.includes(query)) {
          tile.style.display = "";
        } else {
          tile.style.display = "none";
        }
      });
    });
  }

  // =========================================================
  // 7. PRACTICE QUIZ PAGE (practice.html) -> POST /sessions
  // =========================================================
  const quizOptionsEl = document.getElementById("quiz-options");
  if (token && quizOptionsEl) {
    const params = new URLSearchParams(window.location.search);
    let subjectId = params.get("subject_id");
    const subjectName = params.get("subject");
    const topicId = params.get("topic_id");
    const mode = params.get("mode") || "practice";

    const headerCounter = document.querySelector("header strong");
    const questionHeading = document.querySelector("main h1");
    const feedbackPanel = document.getElementById("feedback-panel");
    const feedbackTitle = document.getElementById("feedback-title");
    const feedbackParas = feedbackPanel ? feedbackPanel.querySelectorAll("p") : [];
    const nextActionLink = document.querySelector('main a[href="/student/quiz-result.html"]');

    let activeSession = null;
    let currentIndex = 0;

    if (questionHeading) {
      questionHeading.textContent = "Loading " + (subjectName || "practice") + " questions...";
    }
    quizOptionsEl.innerHTML = "";
    if (feedbackPanel) {
      feedbackPanel.style.display = "none";
    }

    function renderQuestion() {
      const q = activeSession.questions[currentIndex];
      if (!q) return;

      if (headerCounter) {
        const labelPrefix = subjectName ? subjectName + " · " : "";
        headerCounter.textContent = labelPrefix + "Question " + (currentIndex + 1) + " of " + activeSession.questions.length;
      }

      if (questionHeading) {
        questionHeading.textContent = q.stem_text;
      }

      if (feedbackPanel) {
        if (q.correct_option) {
          feedbackPanel.style.display = "block";
          if (q.is_correct) {
            feedbackPanel.style.background = "#dcfce7";
            feedbackPanel.style.borderColor = "#86efac";
            if (feedbackTitle) {
              feedbackTitle.style.color = "#16a34a";
              feedbackTitle.textContent = "✔ Correct!";
            }
          } else {
            feedbackPanel.style.background = "#fee2e2";
            feedbackPanel.style.borderColor = "#fecaca";
            if (feedbackTitle) {
              feedbackTitle.style.color = "#dc2626";
              feedbackTitle.textContent = "✖ Incorrect!";
            }
          }

          if (feedbackParas[0]) {
            feedbackParas[0].textContent = "The correct answer is " + q.correct_option + ".";
          }
          if (feedbackParas[2]) {
            feedbackParas[2].textContent = q.explanation_text || "No explanation provided.";
          }
        } else {
          feedbackPanel.style.display = "none";
        }
      }

      if (nextActionLink) {
        if (currentIndex === activeSession.questions.length - 1) {
          nextActionLink.textContent = "Submit Quiz ✓";
        } else {
          nextActionLink.textContent = "Next Question →";
        }
      }

      let buttonsHtml = "";
      q.options.forEach(function (opt) {
        let style = "display: flex; align-items: center; gap: 14px; text-align: left; cursor: pointer; padding: 14px 18px;";

        if (q.correct_option && opt.label === q.correct_option) {
          style = style + " border: 2px solid #22c55e; background: #f0fdf4;";
        } else if (q.correct_option && q.selected_option === opt.label && !q.is_correct) {
          style = style + " border: 2px solid #ef4444; background: #fef2f2;";
        } else if (q.selected_option === opt.label) {
          style = style + " border: 2px solid #0066eb; background: #eff6ff;";
        }

        buttonsHtml =
          buttonsHtml +
          '<button type="button" class="card quiz-opt" data-label="' + opt.label + '" style="' + style + '">' +
          '<span style="width: 28px; height: 28px; border-radius: 50%; border: 1px solid #94a3b8; display: grid; place-items: center; font-weight: 700;">' + opt.label + "</span>" +
          "<strong>" + escapeHtml(opt.text) + "</strong>" +
          "</button>";
      });

      quizOptionsEl.innerHTML = buttonsHtml;

      const optionButtons = quizOptionsEl.querySelectorAll(".quiz-opt");
      optionButtons.forEach(function (btn) {
        btn.addEventListener("click", async function () {
          const chosenLabel = btn.getAttribute("data-label");
          try {
            const ansRes = await apiRequest("/sessions/" + activeSession._id + "/answer", "PATCH", {
              question_id: q._id,
              selected_option: chosenLabel
            });

            q.selected_option = chosenLabel;
            if (ansRes.data && ansRes.data.correct_option) {
              q.is_correct = ansRes.data.is_correct;
              q.correct_option = ansRes.data.correct_option;
              q.explanation_text = ansRes.data.explanation_text;
            }
            renderQuestion();
          } catch (err) {
            alert(err.message);
          }
        });
      });
    }

    async function startQuizSession() {
      try {
        const examsRes = await apiRequest("/exams");
        const exams = examsRes.data || [];
        let examId = params.get("exam_id");
        if (!examId && exams.length > 0) {
          examId = exams[0]._id;
        }

        const subRes = await apiRequest("/subjects");
        const subjects = subRes.data || [];

        if (!subjectId && subjectName) {
          subjects.forEach(function (s) {
            if (s.name.toLowerCase() === subjectName.toLowerCase()) {
              subjectId = s._id;
            }
          });
        }
        if (!subjectId && subjects.length > 0) {
          subjectId = subjects[0]._id;
        }

        const meRes = await apiRequest("/users/me");
        const user = meRes.data ? meRes.data.user : null;
        if (user && !user.target_exam && examId && subjects.length >= 4) {
          const pickedIds = [];
          subjects.slice(0, 5).forEach(function (s) {
            pickedIds.push(s._id);
          });
          if (subjectId && pickedIds.indexOf(subjectId) === -1) {
            pickedIds[0] = subjectId;
          }
          await apiRequest("/users/me/onboarding", "PATCH", {
            exam_id: examId,
            subject_ids: pickedIds
          }).catch(function () {});
        }

        const payload = {
          mode: mode,
          exam_id: examId,
          subject_id: subjectId,
          question_count: mode === "cbt" ? 40 : 5
        };
        if (topicId) payload.topic_id = topicId;

        const sessionRes = await apiRequest("/sessions", "POST", payload);
        if (sessionRes.data && sessionRes.data.session) {
          activeSession = sessionRes.data.session;
          if (activeSession.questions && activeSession.questions.length > 0) {
            renderQuestion();
          } else if (questionHeading) {
            questionHeading.textContent = "No questions uploaded yet for " + (subjectName || "this subject") + ".";
          }
        }
      } catch (err) {
        if (questionHeading) {
          questionHeading.textContent = "Could not load " + (subjectName || "subject") + ": " + err.message;
        }
      }
    }

    startQuizSession();

    if (nextActionLink) {
      nextActionLink.addEventListener("click", async function (e) {
        if (!activeSession) return;
        e.preventDefault();

        if (currentIndex < activeSession.questions.length - 1) {
          currentIndex = currentIndex + 1;
          renderQuestion();
        } else {
          try {
            const subRes = await apiRequest("/sessions/" + activeSession._id + "/submit", "POST");
            localStorage.setItem("examprep_last_result", JSON.stringify(subRes.data.result));
            window.location.href = "/student/quiz-result.html";
          } catch (err) {
            alert(err.message);
          }
        }
      });
    }
  }

  // Static Practice fallback if user is not logged in
  if (!token) {
    const quizOpts = document.querySelectorAll(".quiz-opt");
    const feedbackPanel = document.getElementById("feedback-panel");
    const feedbackTitle = document.getElementById("feedback-title");

    quizOpts.forEach(function (btn) {
      btn.addEventListener("click", function () {
        quizOpts.forEach(function (b) {
          b.style.background = "#fff";
        });
        const ok = btn.dataset.correct === "true";
        btn.style.background = ok ? "#dcfce7" : "#dbeafe";

        if (feedbackPanel && feedbackTitle) {
          feedbackPanel.style.background = ok ? "#dcfce7" : "#fee2e2";
          feedbackPanel.style.borderColor = ok ? "#86efac" : "#fecaca";
          feedbackTitle.style.color = ok ? "#16a34a" : "#dc2626";
          feedbackTitle.textContent = ok ? "✔ Correct!" : "✖ Incorrect!";
        }
      });
    });
  }

  const pauseBtn = document.getElementById("pause-btn");
  if (pauseBtn) {
    pauseBtn.addEventListener("click", function () {
      if (pauseBtn.textContent === "Resume") {
        pauseBtn.textContent = "Pause";
      } else {
        pauseBtn.textContent = "Resume";
      }
    });
  }

  // =========================================================
  // 8. QUIZ RESULT PAGE (quiz-result.html)
  // =========================================================
  const scoreHeadingEl = document.getElementById("score-heading");
  const savedResult = JSON.parse(localStorage.getItem("examprep_last_result") || "null");

  if (scoreHeadingEl && savedResult) {
    const pct = savedResult.percentage || 0;
    scoreHeadingEl.textContent = "You Scored " + pct + "%";

    const svgText = document.querySelector("main svg text");
    const svgCircles = document.querySelectorAll("main svg circle");
    if (svgText) {
      svgText.textContent = pct + "%";
    }
    if (svgCircles[1]) {
      const offset = Math.round(214 * (1 - pct / 100));
      svgCircles[1].setAttribute("stroke-dashoffset", offset);
    }

    const pills = document.querySelectorAll("main span.card");
    if (pills[0]) pills[0].textContent = "Correct: " + (savedResult.correct || 0);
    if (pills[1]) pills[1].textContent = "Incorrect: " + (savedResult.wrong || 0);
    if (pills[2]) pills[2].textContent = "Skipped: " + (savedResult.skipped || 0);
  }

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
  // 11. CBT EXAM PAGE (cbt-exam.html)
  // =========================================================
  const cbtStartLink = document.querySelector('main a[href="/student/practice.html"]');
  if (page === "cbt-exam" && cbtStartLink) {
    cbtStartLink.href = "/student/practice.html?mode=cbt";

    if (token) {
      apiRequest("/exams")
        .then(function (res) {
          const exams = res.data || [];
          if (exams.length === 0) return;

          const exam = exams[0];
          const titleEl = document.querySelector("main article h2");
          const listItems = document.querySelectorAll("main article ul li");

          if (titleEl) titleEl.textContent = exam.name + " CBT Mock Exam";
          if (listItems[0]) listItems[0].textContent = "🕒 Total Questions: " + exam.cbt_question_count;
          if (listItems[1]) listItems[1].textContent = "🕒 Duration: " + exam.cbt_duration_minutes + " Minutes";
          cbtStartLink.href = "/student/practice.html?mode=cbt&exam_id=" + exam._id;
        })
        .catch(function () {});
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
