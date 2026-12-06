const API_BASE = "https://examprep-ng-api.onrender.com/api/v1";

// Helper function to send requests to the backend API
async function apiRequest(endpoint, method = "GET", body = null) {
  const token = localStorage.getItem("examprep_token");
  const headers = {
    "Content-Type": "application/json"
  };

  if (token) {
    headers["Authorization"] = "Bearer " + token;
  }

  const options = {
    method: method,
    headers: headers
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(API_BASE + endpoint, options);
  const result = await response.json();

  if (!response.ok) {
    let message = "Something went wrong";
    if (result.error && result.error.message) {
      message = result.error.message;
    }
    const err = new Error(message);
    if (result.error && result.error.code) {
      err.code = result.error.code;
    }
    throw err;
  }

  return result;
}

// Send user to the right dashboard based on their role
function redirectByRole(role) {
  if (role === "admin") {
    window.location.href = "./admin-dashboard.html";
  } else if (role === "teacher") {
    window.location.href = "./teacher-dashboard.html";
  } else {
    window.location.href = "./dashboard.html";
  }
}

document.addEventListener("DOMContentLoaded", function () {
  const token = localStorage.getItem("examprep_token");

  // 1. SIGN UP -> POST /auth/register
  const signupForm = document.getElementById("signup-form");
  if (signupForm) {
    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = signupForm.querySelector("button[type='submit']");
      const full_name = (signupForm.full_name?.value || signupForm.username?.value || "").trim();
      const email = signupForm.email?.value.trim();
      const password = signupForm.password?.value;
      const phone = signupForm.phone?.value.trim();
      const role = signupForm.role?.value || "student";

      const payload = { full_name, email, password, role };
      if (phone) payload.phone = phone;

      try {
        if (btn) { btn.disabled = true; btn.textContent = "Creating account..."; }
        await apiRequest("/auth/register", "POST", payload);

        localStorage.setItem("examprep_pending_email", email);
        localStorage.setItem("examprep_user", full_name);
        window.location.href = "./verify-email.html";
      } catch (err) {
        alert(err.message);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Create Account"; }
      }
    });
}

  // =========================================================
  // 2. EMAIL VERIFICATION PAGE (verify-email.html)
  // =========================================================
  const otpInputs = document.querySelectorAll(".otp-row input");
  otpInputs.forEach(function (input, index) {
    input.addEventListener("input", function () {
      if (input.value && otpInputs[index + 1]) {
        otpInputs[index + 1].focus();
      }
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "Backspace" && !input.value && otpInputs[index - 1]) {
        otpInputs[index - 1].focus();
      }
    });
  });

  const otpForm = document.getElementById("otp-form");
  if (otpForm) {
    otpForm.addEventListener("submit", async function (e) {
      e.preventDefault();

      const submitBtn = otpForm.querySelector("button[type='submit']");
      const email = localStorage.getItem("examprep_pending_email");
      let code = "";
      otpInputs.forEach(function (input) {
        code = code + input.value.trim();
      });

      if (!email) {
        alert("Missing email session. Please sign up or log in again.");
        return;
      }
      if (code.length !== 6) {
        alert("Please enter all 6 digits of your verification code.");
        return;
      }

      try {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Verifying...";
        }

        const res = await apiRequest("/auth/verify-otp", "POST", {
          email: email,
          code: code
        });

        localStorage.setItem("examprep_token", res.data.token);
        localStorage.setItem("examprep_user_data", JSON.stringify(res.data.user));
        localStorage.setItem("examprep_user", res.data.user.full_name);
        localStorage.removeItem("examprep_pending_email");

        window.location.href = "./email-verified.html";
      } catch (err) {
        alert(err.message);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Verify";
        }
      }
    });
  }

  const resendBtn = document.getElementById("resend-otp-btn");
  if (resendBtn) {
    resendBtn.addEventListener("click", async function () {
      const email = localStorage.getItem("examprep_pending_email");
      if (!email) {
        alert("No pending email found. Please sign up again.");
        return;
      }

      try {
        resendBtn.disabled = true;
        const res = await apiRequest("/auth/resend-otp", "POST", { email: email });
        alert(res.message || "A new verification code has been sent.");
      } catch (err) {
        alert(err.message);
      } finally {
        setTimeout(function () {
          resendBtn.disabled = false;
        }, 5000);
      }
    });
  }

  // =========================================================
  // 3. LOGIN PAGE (login.html) -> POST /auth/login
  // =========================================================
  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async function (e) {
      e.preventDefault();

      const submitBtn = loginForm.querySelector("button[type='submit']");
      const email = loginForm.email.value.trim();
      const password = loginForm.password.value;

      try {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Logging in...";
        }

        const res = await apiRequest("/auth/login", "POST", {
          email: email,
          password: password
        });

        localStorage.setItem("examprep_token", res.data.token);
        localStorage.setItem("examprep_user_data", JSON.stringify(res.data.user));
        localStorage.setItem("examprep_user", res.data.user.full_name);

        redirectByRole(res.data.user.role);
      } catch (err) {
        if (err.code === "ACCOUNT_NOT_VERIFIED") {
          localStorage.setItem("examprep_pending_email", email);
          alert(err.message);
          window.location.href = "./verify-email.html";
          return;
        }
        alert(err.message);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Sign In";
        }
      }
    });
  }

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
  if (token && window.location.pathname.endsWith("dashboard.html")) {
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
              "<span>" + name + "</span><span>" + pct + "%</span>" +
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
              btn.href = "./subjects.html";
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
            '<a href="./practice.html?subject_id=' + sub._id + "&subject=" + encodeURIComponent(sub.name) + '" class="syllabus-pill subject-tile">' +
            "<span>📘 " + sub.name + '</span><span class="pill-arrow">→</span>' +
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
        tile.href = "./practice.html?subject=" + encodeURIComponent(name);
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
              '<a href="./practice.html?subject_id=' + sub._id + "&subject=" + encodeURIComponent(sub.name) + '" class="card subject-tile" style="text-align: center; text-decoration: none; color: inherit; padding: 28px 16px;">' +
              '<div style="font-size: 32px; margin-bottom: 10px;">' + icon + "</div>" +
              '<h2 style="font-size: 17px; margin-bottom: 4px;">' + sub.name + "</h2>" +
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
    const nextActionLink = document.querySelector('main a[href="./quiz-result.html"]');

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
          "<strong>" + opt.text + "</strong>" +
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
            window.location.href = "./quiz-result.html";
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
              "<span>" + name + "</span><span>" + pct + "%</span>" +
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
        const practiceUrl = "./practice.html?subject_id=" + subjectId + "&subject=" + encodeURIComponent(subjectName);

        html =
          html +
          '<article class="card" style="display: flex; justify-content: space-between; align-items: center; gap: 16px;">' +
          '<div style="display: flex; gap: 12px; align-items: flex-start;">' +
          '<span style="color: #facc15; font-size: 20px;">🔖</span>' +
          "<div>" +
          '<h2 style="font-size: 16px; margin-bottom: 4px;">' + (idx + 1) + ". " + q.stem_text + "</h2>" +
          '<p style="font-size: 12px; color: #475569;">• ' + subjectName + "</p>" +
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
  const cbtStartLink = document.querySelector('main a[href="./practice.html"]');
  if (window.location.pathname.endsWith("cbt-exam.html") && cbtStartLink) {
    cbtStartLink.href = "./practice.html?mode=cbt";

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
          cbtStartLink.href = "./practice.html?mode=cbt&exam_id=" + exam._id;
        })
        .catch(function () {});
    }
  }

  // =========================================================
  // 12. TEACHER DASHBOARD & SUBMISSIONS (teacher-dashboard.html & submissions.html)
  // =========================================================
  if (token && window.location.pathname.endsWith("teacher-dashboard.html")) {
    const heading = document.querySelector("main h1");
    const statValues = document.querySelectorAll("main .grid-4 article p:first-of-type");
    const createClassBtn = document.querySelector('main a[href="./submissions.html"]');
    const classListBox = document.querySelector("main > section:last-of-type");

    apiRequest("/users/me")
      .then(function (res) {
        if (res.data && res.data.user && heading) {
          heading.textContent = "Welcome " + res.data.user.full_name + " 👋";
        }
      })
      .catch(function () {});

    apiRequest("/classes")
      .then(function (res) {
        const classes = res.data || [];
        if (statValues[0]) statValues[0].textContent = classes.length;

        let totalStudents = 0;
        classes.forEach(function (c) {
          totalStudents = totalStudents + (c.student_count || 0);
        });
        if (statValues[1]) statValues[1].textContent = totalStudents;

        if (classes.length > 0 && classListBox) {
          let html = "";
          classes.forEach(function (c) {
            const subName = c.subject ? c.subject.name : "General";
            html =
              html +
              '<article class="card" style="display: flex; justify-content: space-between; align-items: center;">' +
              '<div style="display: flex; align-items: center; gap: 14px;">' +
              '<span style="width: 36px; height: 36px; border-radius: 50%; background: #dbeafe; color: #0066eb; display: grid; place-items: center; font-weight: 700;">🏫</span>' +
              "<div>" +
              '<p style="font-weight: 700;">' + c.name + " (" + subName + ")</p>" +
              '<p style="font-size: 12px; color: #64748b;">Join Code: <strong>' + (c.join_code || "—") + "</strong> • " + (c.student_count || 0) + " students</p>" +
              "</div>" +
              "</div>" +
              '<a href="./submissions.html?class_id=' + c._id + '" style="font-size: 13px; color: #0066eb; font-weight: 700; text-decoration: none;">View Results →</a>' +
              "</article>";
          });
          classListBox.innerHTML = html;
        }
      })
      .catch(function () {});

    if (createClassBtn) {
      createClassBtn.textContent = "Create Class +";
      createClassBtn.addEventListener("click", async function (e) {
        e.preventDefault();
        const className = prompt("Enter new class name (e.g., SS3 Mathematics):");
        if (!className || className.trim() === "") return;

        try {
          const subRes = await apiRequest("/subjects");
          const subjects = subRes.data || [];
          if (subjects.length === 0) {
            alert("No active subjects found.");
            return;
          }

          const created = await apiRequest("/classes", "POST", {
            name: className.trim(),
            subject_id: subjects[0]._id
          });
          alert("Class created! Share join code: " + created.data.join_code);
          window.location.reload();
        } catch (err) {
          alert(err.message);
        }
      });
    }
  }

  if (token && window.location.pathname.endsWith("submissions.html")) {
    const titleEl = document.querySelector("main h1");
    const tableSection = document.querySelector("main > section");
    const params = new URLSearchParams(window.location.search);
    let classId = params.get("class_id");

    async function loadSubmissions() {
      try {
        if (!classId) {
          const classesRes = await apiRequest("/classes");
          const list = classesRes.data || [];
          if (list.length > 0) classId = list[0]._id;
        }
        if (!classId) return;

        const res = await apiRequest("/classes/" + classId + "/results");
        const assignments = res.data.assignments || [];
        if (assignments.length === 0 || !tableSection) return;

        const firstAssignment = assignments[0];
        if (titleEl) {
          titleEl.textContent = "Submissions - " + firstAssignment.title;
        }

        const students = firstAssignment.students || [];
        let html =
          '<header class="card" style="background: #eff6ff; display: grid; grid-template-columns: 1.5fr 1fr 1fr 1fr 1fr; font-weight: 700; padding: 14px 20px;">' +
          "<span>Student</span><span>Score</span><span>Questions</span><span>Status</span><span>Action</span>" +
          "</header>";

        students.forEach(function (st) {
          const isDone = st.status !== "not_started";
          const scoreText = isDone && typeof st.percentage === "number" ? st.percentage + "%" : "—";
          const qText = isDone ? (st.raw_score || 0) + "/" + (st.total_questions || 0) : "—";
          const statusLabel = isDone ? "Received" : "Pending";
          const badgeStyle = isDone ? "background: #dcfce7; color: #16a34a;" : "background: #fef9c3; color: #ca8a04;";

          html =
            html +
            '<article class="card" style="display: grid; grid-template-columns: 1.5fr 1fr 1fr 1fr 1fr; align-items: center; padding: 14px 20px;">' +
            "<strong>" + st.full_name + "</strong>" +
            "<span>" + scoreText + "</span>" +
            "<span>" + qText + "</span>" +
            '<span><span style="' + badgeStyle + ' padding: 4px 12px; border-radius: 99px; font-size: 12px; font-weight: 700;">' + statusLabel + "</span></span>" +
            '<span><a href="./quiz-result.html" style="background: #eff6ff; color: #0066eb; padding: 6px 16px; border-radius: 99px; font-size: 12px; font-weight: 700; text-decoration: none;">View</a></span>' +
            "</article>";
        });

        tableSection.innerHTML = html;
      } catch (err) {
        console.warn(err.message);
      }
    }

    loadSubmissions();
  }

  // =========================================================
  // 13. ADMIN DASHBOARD & MANAGE USERS (admin-dashboard.html & manage-users.html)
  // =========================================================
  if (token && window.location.pathname.endsWith("admin-dashboard.html")) {
    apiRequest("/admin/analytics")
      .then(function (res) {
        const d = res.data;
        if (!d || !d.users) return;

        const cards = document.querySelectorAll("main .grid-4 article p:first-of-type");
        const byRole = d.users.by_role || {};
        const total = (byRole.student || 0) + (byRole.teacher || 0) + (byRole.admin || 0);

        if (cards[0]) cards[0].textContent = total;
        if (cards[1]) cards[1].textContent = byRole.teacher || 0;
        if (cards[2]) cards[2].textContent = byRole.student || 0;
      })
      .catch(function () {});
  }

  if (token && window.location.pathname.endsWith("manage-users.html")) {
    const inviteBtn = document.querySelector("main > div:first-of-type button");
    const roleBtns = document.querySelectorAll("main > div:nth-of-type(2) button");
    const usersSection = document.querySelector("main > section");
    let currentRole = "student";

    async function loadUsers(role) {
      currentRole = role;
      try {
        const res = await apiRequest("/admin/users?role=" + role + "&limit=50");
        const users = res.data || [];
        if (!usersSection) return;

        let html =
          '<header class="card" style="background: #eff6ff; display: grid; grid-template-columns: 1.2fr 2fr 1fr 1fr 1fr; font-weight: 700; padding: 14px 20px;">' +
          "<span>Name</span><span>Email</span><span>Role</span><span>Status</span><span>Action</span>" +
          "</header>";

        users.forEach(function (u) {
          let statusText = u.is_active ? "Active" : "Suspended";
          let actionLabel = u.is_active ? "Suspend" : "Activate";

          if (u.role === "teacher" && u.teacher_status === "pending") {
            statusText = "Pending";
            actionLabel = "Approve";
          }

          html =
            html +
            '<article class="card" style="display: grid; grid-template-columns: 1.2fr 2fr 1fr 1fr 1fr; align-items: center; padding: 14px 20px;">' +
            "<strong>" + u.full_name + "</strong>" +
            "<span>" + u.email + "</span>" +
            '<span><span style="background: #fef9c3; color: #854d0e; padding: 4px 12px; border-radius: 99px; font-size: 12px; font-weight: 700;">' + u.role + "</span></span>" +
            '<span><span style="background: #eff6ff; color: #0066eb; padding: 4px 12px; border-radius: 99px; font-size: 12px; font-weight: 700;">' + statusText + "</span></span>" +
            '<button type="button" class="admin-user-action" data-id="' + u._id + '" data-role="' + u.role + '" data-pending="' + (u.teacher_status === "pending") + '" data-active="' + u.is_active + '" style="background: #eff6ff; border: none; color: #0066eb; padding: 6px 12px; border-radius: 99px; font-size: 12px; font-weight: 700; cursor: pointer;">' + actionLabel + "</button>" +
            "</article>";
        });

        usersSection.innerHTML = html;

        const actionBtns = usersSection.querySelectorAll(".admin-user-action");
        actionBtns.forEach(function (btn) {
          btn.addEventListener("click", async function () {
            const id = btn.getAttribute("data-id");
            const isPending = btn.getAttribute("data-role") === "teacher" && btn.getAttribute("data-pending") === "true";
            const isActive = btn.getAttribute("data-active") === "true";

            try {
              if (isPending) {
                await apiRequest("/admin/teachers/" + id + "/approval", "PATCH", { decision: "approved" });
              } else {
                await apiRequest("/admin/users/" + id, "PATCH", { is_active: !isActive });
              }
              loadUsers(currentRole);
            } catch (err) {
              alert(err.message);
            }
          });
        });
      } catch (err) {
        console.warn(err.message);
      }
    }

    loadUsers("student");

    if (roleBtns.length >= 3) {
      const roles = ["student", "teacher", "admin"];
      roleBtns.forEach(function (btn, index) {
        btn.addEventListener("click", function () {
          loadUsers(roles[index]);
        });
      });
    }

    if (inviteBtn) {
      inviteBtn.addEventListener("click", async function () {
        const email = prompt("Enter email address to invite as Admin:");
        if (!email || email.trim() === "") return;
        try {
          const res = await apiRequest("/admin/invites", "POST", { email: email.trim() });
          alert(res.message || "Admin invite sent!");
        } catch (err) {
          alert(err.message);
        }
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
  if (window.location.pathname.endsWith("payment-processing.html")) {
    setTimeout(function () {
      window.location.href = "./payment-success.html";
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

  const logoutLinks = document.querySelectorAll('a[href="./login.html"]');
  logoutLinks.forEach(function (link) {
    link.addEventListener("click", function () {
      localStorage.removeItem("examprep_token");
      localStorage.removeItem("examprep_user_data");
      localStorage.removeItem("examprep_user");
    });
  });
});