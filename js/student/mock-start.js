// Mock exam start page

let student = null;

async function startMock() {
  const btn = document.getElementById("start-mock-btn");
  hideAlert(document.getElementById("page-alert"));

  try {
    setLoading(btn, true, "Starting...");
    const res = await apiRequest("/sessions", "POST", {
      mode: "cbt",
      exam_id: student.target_exam._id,
      subject_id: document.getElementById("mock-subject").value
    });
    window.location.href = "/student/mock.html?session=" + res.data.session._id;
  } catch (err) {
    showPageError(err);
    setLoading(btn, false);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  document.getElementById("start-mock-btn").addEventListener("click", startMock);

  try {
    student = await loadStudent();
    if (!student) return;

    const results = await Promise.all([
      apiRequest("/exams"),
      apiRequest("/users/me/usage"),
      apiRequest("/sessions/history?mode=cbt&limit=5")
    ]);
    const exam = results[0].data.find(function (e) { return e._id === student.target_exam._id; });
    const mocks = results[1].data.mocks;
    const running = results[2].data.find(function (s) { return s.status === "in_progress"; });

    document.getElementById("mock-title").textContent = exam.name + " Mock Exam";
    document.getElementById("mock-count").textContent = "Total Questions: " + exam.cbt_question_count;
    document.getElementById("mock-time").textContent = "Duration: " + exam.cbt_duration_minutes + " Minutes";

    const select = document.getElementById("mock-subject");
    student.selected_subjects.forEach(function (s) {
      select.innerHTML += `<option value="${s._id}">${escapeHtml(s.name)}</option>`;
    });

    const left = document.getElementById("mocks-left");
    if (mocks.limit === null) {
      left.textContent = "Mocks today: unlimited (Pro)";
    } else {
      left.textContent = "Mocks left today: " + mocks.remaining + " of " + mocks.limit;
    }

    // a mock is still running
    if (running) {
      document.getElementById("start-box").style.display = "none";
      const resume = document.getElementById("resume-box");
      resume.style.display = "block";
      document.getElementById("resume-text").textContent =
        "Your " + running.subject.name + " mock is still running. The timer kept going while you were away.";
      document.getElementById("resume-link").href = "/student/mock.html?session=" + running._id;
    } else if (mocks.remaining === 0) {
      document.getElementById("start-mock-btn").disabled = true;
      showAlert(document.getElementById("page-alert"),
        "You've used today's free mock. Come back tomorrow or go Premium for unlimited mocks.", "info");
    }
  } catch (err) {
    showPageError(err);
  }
});
