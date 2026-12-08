// Set assignment page

let exams = [];
let subjects = [];
let classes = [];

function pickedExam() {
  const id = document.getElementById("exam-select").value;
  return exams.find(function (e) { return e._id === id; });
}

function fillSubjects() {
  const exam = pickedExam();
  const select = document.getElementById("subject-select");
  const keep = select.value;

  select.innerHTML = "";
  subjects
    .filter(function (s) { return s.exams.some(function (e) { return e._id === exam._id; }); })
    .forEach(function (s) {
      select.innerHTML += `<option value="${s._id}">${escapeHtml(s.name)}</option>`;
    });
  if (keep) select.value = keep;
  if (!select.value && select.options.length) select.selectedIndex = 0;
}

async function fillTopics() {
  const select = document.getElementById("topic-select");
  select.innerHTML = '<option value="">All topics</option>';
  const subjectId = document.getElementById("subject-select").value;
  if (!subjectId) return;

  const res = await apiRequest("/topics?subject_id=" + subjectId);
  res.data.forEach(function (t) {
    select.innerHTML += `<option value="${t._id}">${escapeHtml(t.name)}</option>`;
  });
}

// start with the class's own subject
function useClassSubject() {
  const id = document.getElementById("class-select").value;
  const found = classes.find(function (c) { return c._id === id; });
  if (found && found.subject) {
    document.getElementById("subject-select").value = found.subject._id;
    fillTopics().catch(showPageError);
  }
}

function updateHint() {
  const exam = pickedExam();
  const isTimed = document.querySelector("input[name='mode']:checked").value === "cbt";
  const countBox = document.getElementById("question-count");
  const hint = document.getElementById("count-hint");

  countBox.placeholder = isTimed ? exam.cbt_question_count : 10;
  const count = Number(countBox.value) || (isTimed ? exam.cbt_question_count : 10);

  if (isTimed) {
    // same pace as the real exam
    const minutes = Math.max(1, Math.round((count * exam.cbt_duration_minutes) / exam.cbt_question_count));
    hint.textContent = count + " questions in about " + minutes + " minutes, the same pace as " + exam.name + ".";
  } else {
    hint.textContent = count + " questions, with the answer shown after each one. Leave it empty for 10.";
  }
}

async function setAssignment(e) {
  e.preventDefault();
  const form = e.target;
  const alertBox = document.getElementById("page-alert");
  const btn = form.querySelector("button[type='submit']");
  hideAlert(alertBox);

  if (!form.deadline.value) {
    showAlert(alertBox, "Please choose a deadline.");
    return;
  }

  const classId = form.class_id.value;
  const body = {
    exam_id: form.exam.value,
    subject_id: form.subject.value,
    mode: form.mode.value,
    deadline: new Date(form.deadline.value).toISOString()
  };
  if (form.title.value.trim()) body.title = form.title.value.trim();
  if (form.topic.value) body.topic_id = form.topic.value;
  if (form.question_count.value) body.question_count = Number(form.question_count.value);

  try {
    setLoading(btn, true, "Setting...");
    await apiRequest("/classes/" + classId + "/assignments", "POST", body);
    window.location.href = "/teacher/class.html?id=" + classId + "&created=1";
  } catch (err) {
    showPageError(err);
    setLoading(btn, false);
  }
}

document.addEventListener("DOMContentLoaded", async function () {
  const form = document.getElementById("assign-form");

  try {
    const user = await loadTeacher();
    if (!user) return;

    classes = await fillClassSelect(document.getElementById("class-select"), getQueryParam("class_id"));
    if (!classes.length) {
      showAlert(document.getElementById("page-alert"), "Create a class first, then set its assignments.", "info");
      form.style.display = "none";
      return;
    }

    const results = await Promise.all([apiRequest("/exams"), apiRequest("/subjects")]);
    exams = results[0].data;
    subjects = results[1].data;
    exams.forEach(function (ex) {
      form.exam.innerHTML += `<option value="${ex._id}">${escapeHtml(ex.name)}</option>`;
    });

    fillSubjects();
    useClassSubject();
    await fillTopics();
    updateHint();

    // the deadline can't be in the past
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    form.deadline.min = now.toISOString().slice(0, 16);
  } catch (err) {
    showPageError(err);
  }

  form.class_id.addEventListener("change", useClassSubject);
  form.exam.addEventListener("change", function () {
    fillSubjects();
    fillTopics().catch(showPageError);
    updateHint();
  });
  form.subject.addEventListener("change", function () { fillTopics().catch(showPageError); });
  form.question_count.addEventListener("input", updateHint);
  document.querySelectorAll("input[name='mode']").forEach(function (r) {
    r.addEventListener("change", updateHint);
  });
  form.addEventListener("submit", setAssignment);
});
