const API_BASE = "https://examprep-ng-api.onrender.com/api/v1";

// Reusable helper for all Swagger API calls
async function apiRequest(endpoint, method = "GET", body = null) {
  const token = localStorage.getItem("examprep_token");
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : null
  });

  const json = await res.json();
  if (!res.ok) {
    const err = new Error(json.error?.message || "Something went wrong");
    err.code = json.error?.code;
    throw err;
  }
  return json;
}

// Route user based on backend role
function redirectByRole(role) {
  if (role === "admin") window.location.href = "./admin-dashboard.html";
  else if (role === "teacher") window.location.href = "./teacher-dashboard.html";
  else window.location.href = "./dashboard.html";
}

document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("examprep_token");

 // 1. SIGN UP -> POST /auth/register

const signupForm = document.getElementById("signup-form");

if (signupForm) {
    signupForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const btn = signupForm.querySelector("button[type='submit']");

        const full_name = (
            signupForm.full_name?.value ||
            signupForm.username?.value ||
            ""
        ).trim();

        const email = signupForm.email?.value.trim();
        const password = signupForm.password?.value;
        const phone = signupForm.phone?.value.trim();
        const role = signupForm.role?.value || "student";

        const payload = {
            full_name,
            email,
            password,
            role
        };

        if (phone) payload.phone = phone;

        try {
            if (btn) {
                btn.disabled = true;
                btn.textContent = "Creating account...";
            }

            const res = await apiRequest(
                "/auth/register",
                "POST",
                payload
            );

            localStorage.setItem("examprep_pending_email", email);
            localStorage.setItem("examprep_user", full_name);

            if (res.data?.email_sent === false) {
                alert(
                    "Your account was created, but the verification email could not be sent. Please try resending your code in a few minutes."
                );
            } else {
                alert(
                    "Account created! Check your email for your 6-digit verification code."
                );
            }

            window.location.href = "./verify-email.html";

        } catch (err) {
            alert(err.message);

        } finally {
            if (btn) {
                btn.disabled = false;
                btn.textContent = "Create Account";
            }
        }
    });
}

  // 2. OTP AUTO-ADVANCE + VERIFY -> POST /auth/verify-otp + RESEND -> POST /auth/resend-otp
  const otpInputs = document.querySelectorAll(".otp-row input");
  otpInputs.forEach((input, idx) => {
    input.addEventListener("input", () => {
      if (input.value && otpInputs[idx + 1]) otpInputs[idx + 1].focus();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !input.value && otpInputs[idx - 1]) {
        otpInputs[idx - 1].focus();
      }
    });
  });

  const otpForm = document.getElementById("otp-form");
  if (otpForm) {
    otpForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = otpForm.querySelector("button[type='submit']");
      const email = localStorage.getItem("examprep_pending_email");
      const code = Array.from(otpInputs).map((i) => i.value.trim()).join("");

      if (!email) return alert("Missing email session. Please sign up or log in again.");
      if (code.length !== 6) return alert("Please enter all 6 digits of your verification code.");

      try {
        if (btn) { btn.disabled = true; btn.textContent = "Verifying..."; }
        const res = await apiRequest("/auth/verify-otp", "POST", { email, code });

        localStorage.setItem("examprep_token", res.data.token);
        localStorage.setItem("examprep_user_data", JSON.stringify(res.data.user));
        localStorage.setItem("examprep_user", res.data.user.full_name);
        localStorage.removeItem("examprep_pending_email");

        window.location.href = "./email-verified.html";
      } catch (err) {
        alert(err.message);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Verify"; }
      }
    });
  }

  const resendBtn = document.getElementById("resend-otp-btn");
  if (resendBtn) {
    resendBtn.addEventListener("click", async () => {
      const email = localStorage.getItem("examprep_pending_email");
      if (!email) return alert("No pending email found. Please sign up again.");
      try {
        resendBtn.disabled = true;
        const res = await apiRequest("/auth/resend-otp", "POST", { email });
        alert(res.message || "A new verification code has been sent.");
      } catch (err) {
        alert(err.message);
      } finally {
        setTimeout(() => (resendBtn.disabled = false), 5000);
      }
    });
  }

  // 3. LOGIN -> POST /auth/login
  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = loginForm.querySelector("button[type='submit']");
      const email = loginForm.email?.value.trim();
      const password = loginForm.password?.value;

      try {
        if (btn) { btn.disabled = true; btn.textContent = "Logging in..."; }
        const res = await apiRequest("/auth/login", "POST", { email, password });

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
        if (btn) { btn.disabled = false; btn.textContent = "Log in"; }
      }
    });
  }

  // 4. Personalize dashboard & syllabus greeting -> GET /users/me
  const welcomeText = document.getElementById("welcome-text");
  const helloHeading = document.getElementById("hello-heading");
  const savedUser = localStorage.getItem("examprep_user");
  if (welcomeText && savedUser) {
    welcomeText.textContent = `Track your learning journey, ${savedUser}.`;
  }
  if (helloHeading && savedUser) {
    helloHeading.textContent = `Hello, ${savedUser.split(" ")[0]}!`;
  }

  if (token && (welcomeText || helloHeading)) {
    apiRequest("/users/me")
      .then((res) => {
        const user = res.data?.user;
        if (!user) return;
        localStorage.setItem("examprep_user_data", JSON.stringify(user));
        localStorage.setItem("examprep_user", user.full_name);
        if (welcomeText) welcomeText.textContent = `Track your learning journey, ${user.full_name}.`;
        if (helloHeading) helloHeading.textContent = `Hello, ${user.full_name.split(" ")[0]}!`;
      })
      .catch(() => {});
  }

  // 4b. Load Active Subjects -> GET /subjects (for syllabus.html)
  const syllabusList = document.getElementById("syllabus-subject-list");
  if (token && syllabusList) {
    apiRequest("/subjects")
      .then((res) => {
        const subjects = res.data || [];
        if (!subjects.length) return;
        syllabusList.innerHTML = subjects
          .map(
            (sub) => `
            <a href="./practice.html?subject_id=${sub._id}&subject=${encodeURIComponent(sub.name)}" class="syllabus-pill subject-tile">
              <span>📘 ${sub.name}</span><span class="pill-arrow">→</span>
            </a>`
          )
          .join("");
      })
      .catch(() => {});
  }

  // 4c. LIVE PRACTICE SESSION & QUIZ RESULTS (practice.html & quiz-result.html)
  const quizOptionsEl = document.getElementById("quiz-options");
  if (token && quizOptionsEl) {
    const params = new URLSearchParams(window.location.search);
    const subjectId = params.get("subject_id");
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

    const payload = { mode, question_count: 10 };
    if (subjectId) payload.subject_id = subjectId;
    if (topicId) payload.topic_id = topicId;

    const renderQuestion = () => {
      const q = activeSession.questions[currentIndex];
      if (!q) return;

      if (headerCounter) {
        headerCounter.textContent = `Question ${currentIndex + 1} of ${activeSession.questions.length}`;
      }
      if (questionHeading) {
        questionHeading.textContent = q.stem_text;
      }

      if (feedbackPanel) {
        if (q.correct_option) {
          feedbackPanel.style.display = "block";
          feedbackPanel.style.background = q.is_correct ? "#dcfce7" : "#fee2e2";
          feedbackPanel.style.borderColor = q.is_correct ? "#86efac" : "#fecaca";
          if (feedbackTitle) {
            feedbackTitle.style.color = q.is_correct ? "#16a34a" : "#dc2626";
            feedbackTitle.textContent = q.is_correct ? "✔ Correct!" : "✖ Incorrect!";
          }
          if (feedbackParas[0]) {
            feedbackParas[0].style.borderBottomColor = q.is_correct ? "#86efac" : "#fca5a5";
            feedbackParas[0].textContent = `The correct answer is ${q.correct_option}.`;
          }
          if (feedbackParas[2]) {
            feedbackParas[2].textContent = q.explanation_text || "No explanation provided.";
          }
        } else {
          feedbackPanel.style.display = "none";
        }
      }

      if (nextActionLink) {
        const isLast = currentIndex === activeSession.questions.length - 1;
        nextActionLink.textContent = isLast ? "Submit Quiz ✓" : "Next Question →";
      }

      quizOptionsEl.innerHTML = q.options
        .map((opt) => {
          const isSelected = q.selected_option === opt.label;
          const isRight = q.correct_option && opt.label === q.correct_option;
          const isWrong = q.correct_option && isSelected && !q.is_correct;

          let style = "display: flex; align-items: center; gap: 14px; text-align: left; cursor: pointer; padding: 14px 18px;";
          if (isRight) style += " border: 2px solid #22c55e; background: #f0fdf4;";
          else if (isWrong) style += " border: 2px solid #ef4444; background: #fef2f2;";
          else if (isSelected) style += " border: 2px solid #0066eb; background: #eff6ff;";

          return `
            <button type="button" class="card quiz-opt" data-label="${opt.label}" style="${style}">
              <span style="width: 28px; height: 28px; border-radius: 50%; border: 1px solid #94a3b8; display: grid; place-items: center; font-weight: 700;">${opt.label}</span>
              <strong>${opt.text}</strong>
            </button>`;
        })
        .join("");

      quizOptionsEl.querySelectorAll(".quiz-opt").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const selected_option = btn.dataset.label;
          try {
            const ansRes = await apiRequest(`/sessions/${activeSession._id}/answer`, "PATCH", {
              question_id: q._id,
              selected_option
            });
            q.selected_option = selected_option;
            if (ansRes.data?.correct_option) {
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
    };

    apiRequest("/sessions", "POST", payload)
      .then((res) => {
        activeSession = res.data?.session;
        if (activeSession?.questions?.length) {
          renderQuestion();
        }
      })
      .catch((err) => {
        console.warn("Live session skipped:", err.message);
      });

    if (nextActionLink) {
      nextActionLink.addEventListener("click", async (e) => {
        if (!activeSession) return;
        e.preventDefault();

        if (currentIndex < activeSession.questions.length - 1) {
          currentIndex++;
          renderQuestion();
        } else {
          try {
            const subRes = await apiRequest(`/sessions/${activeSession._id}/submit`, "POST");
            localStorage.setItem("examprep_last_result", JSON.stringify(subRes.data.result));
            window.location.href = "./quiz-result.html";
          } catch (err) {
            alert(err.message);
          }
        }
      });
    }
  }

  // Render live score on quiz-result.html
  const scoreHeadingEl = document.getElementById("score-heading");
  const savedResult = JSON.parse(localStorage.getItem("examprep_last_result") || "null");
  if (scoreHeadingEl && savedResult) {
    const pct = savedResult.percentage ?? 0;
    scoreHeadingEl.textContent = `You Scored ${pct}%`;

    const svgText = document.querySelector("main svg text");
    const svgProgressCircle = document.querySelectorAll("main svg circle")[1];
    if (svgText) svgText.textContent = `${pct}%`;
    if (svgProgressCircle) {
      const circumference = 214;
      svgProgressCircle.setAttribute("stroke-dashoffset", Math.round(circumference * (1 - pct / 100)));
    }

    const pills = document.querySelectorAll("main span.card");
    if (pills[0]) pills[0].textContent = `Correct: ${savedResult.correct ?? 0}`;
    if (pills[1]) pills[1].textContent = `Incorrect: ${savedResult.wrong ?? 0}`;
    if (pills[2]) pills[2].textContent = `Skipped: ${savedResult.skipped ?? 0}`;
  }

  // 4d. LIVE ANALYTICS DATA (analytics.html)
  const analyticsLineEl = document.getElementById("analytics-line");
  if (token && analyticsLineEl) {
    Promise.all([
      apiRequest("/analytics/mastery").catch(() => null),
      apiRequest("/sessions/history?limit=30").catch(() => null)
    ]).then(([masteryRes, historyRes]) => {
      const topCardValues = document.querySelectorAll("main .grid-4 article p:first-of-type");

      if (historyRes?.data) {
        const sessions = historyRes.data;
        const completed = sessions.filter((s) => s.status === "submitted" || s.status === "auto_submitted");
        const totalQuizzes = historyRes.pagination?.total ?? completed.length;

        if (topCardValues[1]) topCardValues[1].textContent = totalQuizzes;

        if (completed.length > 0) {
          const avgScore = Math.round(
            completed.reduce((sum, s) => sum + (s.percentage || 0), 0) / completed.length
          );
          if (topCardValues[0]) topCardValues[0].textContent = `${avgScore}%`;

          const totalSecs = completed.reduce((sum, s) => {
            if (!s.started_at || !s.submitted_at) return sum;
            const diff = Math.max(0, (new Date(s.submitted_at) - new Date(s.started_at)) / 1000);
            return sum + diff;
          }, 0);
          if (topCardValues[2] && totalSecs > 0) {
            const hrs = Math.floor(totalSecs / 3600);
            const mins = Math.round((totalSecs % 3600) / 60);
            topCardValues[2].textContent = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
          }

          const recent = completed.slice(0, 7).reverse();
          if (recent.length > 1) {
            const stepX = 285 / (recent.length - 1);
            const points = recent
              .map((s, idx) => {
                const x = Math.round(20 + idx * stepX);
                const y = Math.round(105 - ((s.percentage || 0) / 100) * 85);
                return `${x},${y}`;
              })
              .join(" ");
            analyticsLineEl.setAttribute("points", points);
          }
        }
      }

      if (masteryRes?.data?.subjects?.length) {
        const subjects = masteryRes.data.subjects;
        const allTopics = subjects.flatMap((s) => s.topics || []);
        const attempted = allTopics.filter((t) => (t.attempts_count || 0) > 0);

        if (attempted.length > 0 && topCardValues[3]) {
          const overallAcc = Math.round(
            attempted.reduce((sum, t) => sum + (t.weighted_accuracy || 0), 0) / attempted.length
          );
          topCardValues[3].textContent = `${overallAcc}%`;
        }

        const subjectBarsContainer = document.querySelector("main .grid-2 article:nth-child(2) > div");
        const focusNoteEl = document.querySelector("main .grid-2 article:nth-child(2) > p:last-of-type");

        if (subjectBarsContainer) {
          let weakest = { name: "", score: 101 };

          subjectBarsContainer.innerHTML = subjects
            .map((entry) => {
              const name = entry.subject?.name || "Subject";
              const rated = (entry.topics || []).filter((t) => (t.attempts_count || 0) > 0);
              const pct = rated.length
                ? Math.round(rated.reduce((sum, t) => sum + (t.weighted_accuracy || 0), 0) / rated.length)
                : 0;

              if (pct < weakest.score) weakest = { name, score: pct };

              const color = pct >= 75 ? "#0066eb" : pct >= 55 ? "#facc15" : "#ef4444";
              return `
                <div>
                  <div style="display: flex; justify-content: space-between; font-size: 14px; font-weight: 600; margin-bottom: 6px;">
                    <span>${name}</span><span>${pct}%</span>
                  </div>
                  <div style="height: 8px; background: #e2e8f0; border-radius: 99px;">
                    <div style="width: ${pct}%; height: 100%; background: ${color}; border-radius: 99px;"></div>
                  </div>
                </div>`;
            })
            .join("");

          if (focusNoteEl && weakest.name) {
            focusNoteEl.textContent = `${weakest.name} needs the most attention`;
          }
        }
      }
    });
  }

  // 4e. LIVE BOOKMARKS (bookmarks.html)
  const clearBookmarks = document.getElementById("clear-bookmarks");
  const bookmarkList = document.getElementById("bookmark-list");
  if (token && bookmarkList) {
    let allBookmarks = [];

    const formatTimeAgo = (iso) => {
      if (!iso) return "";
      const mins = Math.max(1, Math.floor((Date.now() - new Date(iso)) / 60000));
      if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"} ago`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return `${hrs} hour${hrs === 1 ? "" : "s"} ago`;
      const days = Math.floor(hrs / 24);
      return `${days} day${days === 1 ? "" : "s"} ago`;
    };

    const renderBookmarks = (items, groupBySubject = false) => {
      if (!items.length) {
        bookmarkList.innerHTML = `<p style="color:#64748b;font-weight:600;">No bookmarks saved yet.</p>`;
        return;
      }

      const sorted = groupBySubject
        ? [...items].sort((a, b) =>
            (a.question?.subject?.name || "").localeCompare(b.question?.subject?.name || "")
          )
        : items;

      bookmarkList.innerHTML = sorted
        .map(({ bookmarked_at, question }, idx) => {
          const subjectName = question.subject?.name || "General";
          const subjectId = question.subject?._id || "";
          const topicId = question.topic?._id || "";
          const practiceUrl = `./practice.html?subject_id=${subjectId}${topicId ? `&topic_id=${topicId}` : ""}`;

          return `
            <article class="card" data-qid="${question._id}" style="display: flex; justify-content: space-between; align-items: center; gap: 16px;">
              <div style="display: flex; gap: 12px; align-items: flex-start;">
                <span style="color: #facc15; font-size: 20px;">🔖</span>
                <div>
                  <h2 style="font-size: 16px; margin-bottom: 4px;">${idx + 1}. ${question.stem_text}</h2>
                  <p style="font-size: 12px; color: #475569;">• ${subjectName} &nbsp;• ${formatTimeAgo(bookmarked_at)}</p>
                </div>
              </div>
              <div style="display: flex; gap: 8px; align-items: center;">
                <button type="button" class="unbookmark-btn" data-id="${question._id}" title="Remove bookmark" style="background: none; border: none; color: #ef4444; font-weight: 700; cursor: pointer; font-size: 13px;">Remove</button>
                <a href="${practiceUrl}" class="btn btn-outline" style="width: auto; padding: 8px 18px; font-size: 13px; color: #0066eb;">Go to Question</a>
              </div>
            </article>`;
        })
        .join("");

      bookmarkList.querySelectorAll(".unbookmark-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const qid = btn.dataset.id;
          try {
            const res = await apiRequest(`/questions/${qid}/bookmark`, "POST");
            if (!res.data?.bookmarked) {
              allBookmarks = allBookmarks.filter((b) => b.question?._id !== qid);
              renderBookmarks(allBookmarks);
            }
          } catch (err) {
            alert(err.message);
          }
        });
      });
    };

    apiRequest("/bookmarks")
      .then((res) => {
        allBookmarks = res.data || [];
        renderBookmarks(allBookmarks);
      })
      .catch(() => {});

    const filterBtns = document.querySelectorAll("main > div:nth-of-type(2) button");
    if (filterBtns.length >= 2) {
      filterBtns[0].addEventListener("click", () => {
        filterBtns[0].className = "btn btn-blue";
        filterBtns[1].className = "btn btn-outline";
        renderBookmarks(allBookmarks, false);
      });
      filterBtns[1].addEventListener("click", () => {
        filterBtns[1].className = "btn btn-blue";
        filterBtns[0].className = "btn btn-outline";
        renderBookmarks(allBookmarks, true);
      });
    }

    if (clearBookmarks) {
      clearBookmarks.addEventListener("click", async () => {
        const ids = allBookmarks.map((b) => b.question?._id).filter(Boolean);
        await Promise.all(
          ids.map((id) => apiRequest(`/questions/${id}/bookmark`, "POST").catch(() => null))
        );
        allBookmarks = [];
        renderBookmarks([]);
      });
    }
  } else if (clearBookmarks && bookmarkList) {
    clearBookmarks.addEventListener("click", () => {
      bookmarkList.innerHTML = `<p style="color:#64748b;font-weight:600;">No bookmarks saved yet.</p>`;
    });
  }

  // 5. Subject search filter
  const subjectSearch = document.getElementById("subject-search");
  if (subjectSearch) {
    subjectSearch.addEventListener("input", () => {
      const q = subjectSearch.value.toLowerCase();
      document.querySelectorAll(".subject-tile").forEach((tile) => {
        tile.style.display = tile.textContent.toLowerCase().includes(q) ? "" : "none";
      });
    });
  }

  // 6. Static Practice quiz option fallback & timer pause
  const quizOpts = document.querySelectorAll(".quiz-opt");
  const feedbackPanel = document.getElementById("feedback-panel");
  const feedbackTitle = document.getElementById("feedback-title");

  if (!token) {
    quizOpts.forEach((btn) => {
      btn.addEventListener("click", () => {
        quizOpts.forEach((b) => (b.style.background = "#fff"));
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
    pauseBtn.addEventListener("click", () => {
      const paused = pauseBtn.textContent === "Resume";
      pauseBtn.textContent = paused ? "Pause" : "Resume";
    });
  }

  // 7. Analytics trend range pills
  const chartPresets = {
    week: "20,82 68,66 116,72 164,56 212,64 260,44 305,48",
    months: "20,95 68,80 116,68 164,52 212,42 260,32 305,24",
    overall: "20,100 68,85 116,70 164,54 212,38 260,26 305,18"
  };

  document.querySelectorAll(".trend-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".trend-pill").forEach((p) => {
        p.style.background = "transparent";
        p.style.color = "#03154b";
      });
      pill.style.background = "#0066eb";
      pill.style.color = "#fff";

      const line = document.getElementById("analytics-line");
      if (line && chartPresets[pill.dataset.range]) {
        line.setAttribute("points", chartPresets[pill.dataset.range]);
      }
    });
  });

  // 9. Focus mode 25:00 countdown + PATCH /users/me/settings
  const startFocusBtn = document.getElementById("start-focus-btn");
  const focusClock = document.getElementById("focus-clock");
  if (startFocusBtn && focusClock) {
    let seconds = 25 * 60;
    let timerId = null;
    startFocusBtn.addEventListener("click", () => {
      if (token) {
        apiRequest("/users/me/settings", "PATCH", { focus_mode_enabled: true })
          .then((res) => {
            if (res.data?.user) {
              localStorage.setItem("examprep_user_data", JSON.stringify(res.data.user));
            }
          })
          .catch(() => {});
      }

      if (timerId) {
        clearInterval(timerId);
        timerId = null;
        startFocusBtn.textContent = "▶ Start Focus";
        return;
      }
      startFocusBtn.textContent = "⏸ Pause Focus";
      timerId = setInterval(() => {
        if (seconds <= 0) return clearInterval(timerId);
        seconds--;
        const m = String(Math.floor(seconds / 60)).padStart(2, "0");
        const s = String(seconds % 60).padStart(2, "0");
        focusClock.textContent = `${m}:${s}`;
      }, 1000);
    });
  }

  // 10. Auto-advance Payment Processing -> Payment Successful & Cancel Sub prompt
  if (window.location.pathname.endsWith("payment-processing.html")) {
    setTimeout(() => {
      window.location.href = "./payment-success.html";
    }, 2500);
  }

  const cancelSubBtn = document.getElementById("cancel-sub-btn");
  if (cancelSubBtn) {
    cancelSubBtn.addEventListener("click", () => {
      if (confirm("Are you sure you want to cancel your Premium subscription?")) {
        alert("Your subscription has been scheduled for cancellation.");
      }
    });
  }

  // 11. Clear stored session on Logout click
  document.querySelectorAll('a[href="./login.html"]').forEach((link) => {
    link.addEventListener("click", () => {
      localStorage.removeItem("examprep_token");
      localStorage.removeItem("examprep_user_data");
      localStorage.removeItem("examprep_user");
    });
  });
});