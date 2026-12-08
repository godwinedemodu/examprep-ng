// Onboarding: pick an exam and subjects

let exams = [];
let subjects = [];
let pickedExam = null;
let pickedSubjects = [];

const EXAM_LOGOS = {
  JAMB: "/Asset/JAMB_logo.png",
  WAEC: "/Asset/Waec_logo.png"
};

function subjectRule() {
  if (pickedExam && pickedExam.code === "JAMB") {
    return { min: 4, max: 4, needsEnglish: true, text: "JAMB: English Language plus 3 other subjects." };
  }
  return { min: 4, max: 6, needsEnglish: false, text: "WAEC: choose 4 to 6 subjects." };
}

function englishSubject() {
  return subjects.find(function (s) { return s.code === "english"; });
}

function subjectsForExam() {
  return subjects.filter(function (s) {
    return s.exams.some(function (e) { return e._id === pickedExam._id; });
  });
}

function showExams() {
  const list = document.getElementById("exam-list");
  list.innerHTML = "";

  exams.forEach(function (exam) {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "card pick-tile" + (pickedExam && pickedExam._id === exam._id ? " picked" : "");
    tile.innerHTML = `
      <img src="${EXAM_LOGOS[exam.code] || "/Asset/examprep-logo.png"}" alt="" style="height: 56px; margin-bottom: 10px;" />
      <h3 style="font-size: 16px;">${escapeHtml(exam.name)}</h3>
      <p class="muted">${exam.cbt_question_count} question mock, ${exam.cbt_duration_minutes} minutes</p>`;

    tile.addEventListener("click", function () {
      pickedExam = exam;
      const offered = subjectsForExam().map(function (s) { return s._id; });
      pickedSubjects = pickedSubjects.filter(function (id) { return offered.includes(id); });

      // JAMB always has English
      const english = englishSubject();
      if (subjectRule().needsEnglish && english && !pickedSubjects.includes(english._id)) {
        pickedSubjects.unshift(english._id);
      }
      showExams();
      showSubjects();
    });

    list.appendChild(tile);
  });
}

function showSubjects() {
  const list = document.getElementById("subject-list");
  const ruleText = document.getElementById("subject-rule");

  if (!pickedExam) {
    ruleText.textContent = "Choose an exam first.";
    list.innerHTML = "";
    updateCount();
    return;
  }

  const rule = subjectRule();
  ruleText.textContent = rule.text;
  list.innerHTML = "";

  subjectsForExam().forEach(function (subject) {
    const picked = pickedSubjects.includes(subject._id);
    const locked = rule.needsEnglish && subject.code === "english";

    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "card pick-tile" + (picked ? " picked" : "");
    tile.innerHTML = `
      <div style="font-size: 28px; margin-bottom: 6px;">${subjectIcon(subject)}</div>
      <strong>${escapeHtml(subject.name)}</strong>
      ${locked ? '<p class="muted">Required</p>' : ""}`;

    tile.addEventListener("click", function () {
      if (locked) return;
      if (picked) {
        pickedSubjects = pickedSubjects.filter(function (id) { return id !== subject._id; });
      } else if (pickedSubjects.length < rule.max) {
        pickedSubjects.push(subject._id);
      } else {
        showAlert(document.getElementById("page-alert"), "You can only pick " + rule.max + " subjects. Remove one first.");
        return;
      }
      hideAlert(document.getElementById("page-alert"));
      showSubjects();
    });

    list.appendChild(tile);
  });

  updateCount();
}

function updateCount() {
  const count = document.getElementById("pick-count");
  if (!pickedExam) {
    count.textContent = "0 chosen";
    return;
  }
  const rule = subjectRule();
  count.textContent = pickedSubjects.length + " of " + rule.max + " chosen";
}

async function saveChoices() {
  const alertBox = document.getElementById("page-alert");
  const btn = document.getElementById("save-btn");
  hideAlert(alertBox);

  if (!pickedExam) {
    showAlert(alertBox, "Please choose your exam.");
    return;
  }
  const rule = subjectRule();
  if (pickedSubjects.length < rule.min || pickedSubjects.length > rule.max) {
    showAlert(alertBox, rule.text);
    return;
  }

  try {
    setLoading(btn, true, "Saving...");
    const res = await apiRequest("/users/me/onboarding", "PATCH", {
      exam_id: pickedExam._id,
      subject_ids: pickedSubjects
    });
    saveUser(res.data.user);
    window.location.href = "/student/";
  } catch (err) {
    showPageError(err);
    setLoading(btn, false);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  document.getElementById("save-btn").addEventListener("click", saveChoices);

  try {
    const user = await loadStudent();
    const results = await Promise.all([apiRequest("/exams"), apiRequest("/subjects")]);
    exams = results[0].data;
    subjects = results[1].data;

    // already set up, so show what they picked
    if (user.target_exam) {
      pickedExam = exams.find(function (e) { return e._id === user.target_exam._id; }) || null;
      pickedSubjects = user.selected_subjects.map(function (s) { return s._id; });
      document.getElementById("onboard-title").textContent = "Change your exam or subjects";
      document.getElementById("onboard-crumb").textContent = "Home / Exam and subjects";
    }

    showExams();
    showSubjects();
  } catch (err) {
    showPageError(err);
  }
});
