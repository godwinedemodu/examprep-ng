// Create or edit a question. With ?id= it edits, without it makes a draft.

const questionId = getQueryParam("id");
let question = null;
let topics = [];

// where each status can move to, same rules as the API
const NEXT_STATUS = {
  draft: ["reviewed"],
  reviewed: ["published", "draft"],
  published: ["draft"],
  flagged: ["published", "draft"]
};
const STATUS_BUTTONS = {
  reviewed: { text: "Mark as reviewed", cls: "btn-blue" },
  published: { text: "Publish", cls: "btn-blue" },
  draft: { text: "Back to draft", cls: "btn-outline" }
};
const STATUS_CONFIRM = {
  reviewed: { title: "Mark as reviewed?", text: "This says the question has been checked and is ready to publish." },
  published: { title: "Publish this question?", text: "Students will start seeing it in practice and mock exams." },
  draft: { title: "Move back to draft?", text: "Students will stop seeing this question until it's published again." }
};

async function loadSubjects(examId, chosen) {
  const select = document.getElementById("subject-select");
  if (!examId) {
    fillSelect(select, [], "Choose an exam first");
    return;
  }
  const res = await apiRequest("/subjects?exam_id=" + examId);
  fillSelect(select, res.data, "Choose a subject");
  select.value = chosen || "";
}

async function loadTopics(subjectId, chosen) {
  const select = document.getElementById("topic-select");
  topics = [];
  if (subjectId) {
    const res = await apiRequest("/topics?subject_id=" + subjectId);
    topics = res.data;
  }
  fillSelect(select, topics, "No topic yet");
  select.value = chosen || "";
}

function topicName(id) {
  const found = topics.find(function (t) { return t._id === String(id); });
  return found ? found.name : "No topic";
}

function fillForm(q) {
  const form = document.getElementById("question-form");
  form.year.value = q.year || "";
  form.stem_text.value = q.stem_text;
  ["A", "B", "C", "D"].forEach(function (label) {
    const option = q.options.find(function (o) { return o.label === label; });
    form["option_" + label].value = option ? option.text : "";
  });
  form.correct_option.value = q.correct_option;
  form.explanation_text.value = q.explanation_text || "";

  // a question students have seen keeps its exam and subject
  const published = !!q.first_published_at;
  form.exam_id.disabled = published;
  form.subject_id.disabled = published;
  document.getElementById("reason-box").style.display = published ? "block" : "none";
}

function showStatus(q) {
  document.getElementById("status-badge").innerHTML = QUESTION_BADGES[q.status] || "";
  document.getElementById("version-text").textContent = "Version " + q.version;
  document.getElementById("created-text").textContent = "Added " + formatDate(q.created_at);
  document.getElementById("flag-note").style.display = q.status === "flagged" ? "block" : "none";

  const box = document.getElementById("status-buttons");
  box.innerHTML = "";
  NEXT_STATUS[q.status].forEach(function (next) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn " + STATUS_BUTTONS[next].cls;
    btn.textContent = STATUS_BUTTONS[next].text;
    btn.addEventListener("click", function () { changeStatus(next, btn); });
    box.appendChild(btn);
  });
}

function showVersions(versions) {
  const list = document.getElementById("version-list");
  if (!versions.length) {
    list.innerHTML = '<p class="muted">No earlier versions. Edits after the first publish are saved here.</p>';
    return;
  }

  list.innerHTML = "";
  versions.forEach(function (v) {
    const s = v.snapshot;
    const editor = v.edited_by ? v.edited_by.full_name : "An admin";
    const options = s.options.map(function (o) {
      const right = o.label === s.correct_option;
      return `<li style="${right ? "color: #16a34a; font-weight: 700;" : ""}">${o.label}. ${escapeHtml(o.text)}${right ? " " + icon("checkmark") : ""}</li>`;
    }).join("");

    list.innerHTML += `
      <details class="card" style="padding: 14px 18px;">
        <summary style="cursor: pointer; font-weight: 700;">Version ${v.version}
          <span class="muted" style="font-weight: 400;"> changed by ${escapeHtml(editor)} on ${formatDateTime(v.created_at)}</span>
        </summary>
        ${v.reason ? `<p style="margin-top: 10px;"><strong>Reason:</strong> ${escapeHtml(v.reason)}</p>` : ""}
        <p style="margin-top: 10px;">${escapeHtml(s.stem_text)}</p>
        <ul style="list-style: none; margin: 8px 0; display: flex; flex-direction: column; gap: 4px;">${options}</ul>
        <p class="muted">Topic: ${escapeHtml(topicName(s.topic))}${s.year ? " · Year " + s.year : ""}</p>
        ${s.explanation_text ? `<p class="muted" style="margin-top: 6px;">${escapeHtml(s.explanation_text)}</p>` : ""}
      </details>`;
  });
}

async function loadQuestion() {
  const res = await apiRequest("/admin/questions/" + questionId);
  question = res.data.question;

  const form = document.getElementById("question-form");
  form.exam_id.value = question.exam._id;
  await loadSubjects(question.exam._id, question.subject._id);
  await loadTopics(question.subject._id, question.topic ? question.topic._id : "");

  document.getElementById("page-heading").textContent = "Edit question";
  fillForm(question);
  showStatus(question);
  showVersions(res.data.versions);
}

// only sends what the API accepts, empty topic and year clear them
function formData(form) {
  const options = [];
  ["A", "B", "C", "D"].forEach(function (label) {
    const text = form["option_" + label].value.trim();
    if (text) options.push({ label: label, text: text });
  });

  const data = {
    topic_id: form.topic_id.value || null,
    year: form.year.value ? Number(form.year.value) : null,
    stem_text: form.stem_text.value.trim(),
    options: options,
    correct_option: form.correct_option.value,
    explanation_text: form.explanation_text.value.trim()
  };
  if (!form.exam_id.disabled) {
    data.exam_id = form.exam_id.value;
    data.subject_id = form.subject_id.value;
  }
  if (document.getElementById("reason-box").style.display === "block" && form.reason.value.trim()) {
    data.reason = form.reason.value.trim();
  }
  return data;
}

async function saveQuestion(e) {
  e.preventDefault();
  const form = e.target;
  const alertBox = document.getElementById("page-alert");
  const btn = document.getElementById("save-btn");
  hideAlert(alertBox);

  try {
    setLoading(btn, true, "Saving...");
    const data = formData(form);

    if (!questionId) {
      const res = await apiRequest("/admin/questions", "POST", data);
      window.location.href = "/admin/question.html?id=" + res.data.question._id + "&saved=1";
      return;
    }

    const res = await apiRequest("/admin/questions/" + questionId, "PATCH", data);
    form.reason.value = "";
    await loadQuestion();
    showAlert(alertBox, res.message, "success");
  } catch (err) {
    showPageError(err);
  }
  setLoading(btn, false);
}

async function changeStatus(next, btn) {
  const alertBox = document.getElementById("page-alert");
  hideAlert(alertBox);
  const ok = await askConfirm(STATUS_CONFIRM[next].text, {
    title: STATUS_CONFIRM[next].title,
    okText: STATUS_BUTTONS[next].text,
    danger: next === "draft"
  });
  if (!ok) return;
  try {
    setLoading(btn, true, "Saving...");
    const res = await apiRequest("/admin/questions/" + questionId + "/status", "PATCH", { status: next });
    question = res.data.question;
    showStatus(question);
    showAlert(alertBox, res.message, "success");
  } catch (err) {
    showPageError(err);
    setLoading(btn, false);
  }
}

async function draftWithAi() {
  const alertBox = document.getElementById("page-alert");
  const btn = document.getElementById("ai-btn");
  const form = document.getElementById("question-form");
  hideAlert(alertBox);

  try {
    setLoading(btn, true, "Thinking...");
    const res = await apiRequest("/admin/questions/" + questionId + "/draft-explanation", "POST");
    const draft = res.data;
    form.explanation_text.value = draft.explanation;
    if (draft.suggested_topic && !form.topic_id.value) {
      form.topic_id.value = draft.suggested_topic._id;
    }
    // the AI picked another answer, so the admin should check before saving
    if (draft.warning) {
      showAlert(alertBox, draft.warning);
    } else {
      showAlert(alertBox, res.message, "info");
    }
  } catch (err) {
    showPageError(err);
  }
  setLoading(btn, false);
}

document.addEventListener("DOMContentLoaded", async function () {
  const form = document.getElementById("question-form");
  document.getElementById("year-input").max = new Date().getFullYear();

  form.exam_id.addEventListener("change", async function () {
    await loadSubjects(form.exam_id.value, "");
    await loadTopics("", "");
  });
  form.subject_id.addEventListener("change", function () {
    loadTopics(form.subject_id.value, "");
  });
  form.addEventListener("submit", saveQuestion);

  try {
    const res = await apiRequest("/exams");
    fillSelect(form.exam_id, res.data, "Choose an exam");

    if (questionId) {
      document.getElementById("ai-btn").addEventListener("click", draftWithAi);
      await loadQuestion();
      if (getQueryParam("saved")) {
        showAlert(document.getElementById("page-alert"), "Question saved as a draft. Mark it as reviewed when it's checked.", "success");
      }
    } else {
      await loadSubjects("", "");
      await loadTopics("", "");
      document.getElementById("side-panel").style.display = "none";
      document.getElementById("ai-btn").style.display = "none";
    }
  } catch (err) {
    showPageError(err);
  }
});
