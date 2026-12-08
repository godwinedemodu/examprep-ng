// Teacher pages

document.addEventListener("DOMContentLoaded", function () {
  const token = localStorage.getItem("examprep_token");
  const page = (window.location.pathname.split("/").pop() || "index").replace(".html", "");

  // =========================================================
  // 12. TEACHER DASHBOARD & SUBMISSIONS (teacher-dashboard.html & submissions.html)
  // =========================================================
  if (token && page === "index") {
    const heading = document.querySelector("main h1");
    const statValues = document.querySelectorAll("main .grid-4 article p:first-of-type");
    const createClassBtn = document.querySelector('main a[href="/teacher/submissions.html"]');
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
              '<p style="font-weight: 700;">' + escapeHtml(c.name) + " (" + escapeHtml(subName) + ")</p>" +
              '<p style="font-size: 12px; color: #64748b;">Join Code: <strong>' + escapeHtml(c.join_code || "—") + "</strong> • " + (c.student_count || 0) + " students</p>" +
              "</div>" +
              "</div>" +
              '<a href="/teacher/submissions.html?class_id=' + c._id + '" style="font-size: 13px; color: #0066eb; font-weight: 700; text-decoration: none;">View Results →</a>' +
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

  if (token && page === "submissions") {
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
            "<strong>" + escapeHtml(st.full_name) + "</strong>" +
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
});
