// Admin pages

document.addEventListener("DOMContentLoaded", function () {
  const token = localStorage.getItem("examprep_token");
  const page = (window.location.pathname.split("/").pop() || "index").replace(".html", "");

  // =========================================================
  // 13. ADMIN DASHBOARD & MANAGE USERS (admin-dashboard.html & manage-users.html)
  // =========================================================
  if (token && page === "index") {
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

  if (token && page === "users") {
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
            "<strong>" + escapeHtml(u.full_name) + "</strong>" +
            "<span>" + escapeHtml(u.email) + "</span>" +
            '<span><span style="background: #fef9c3; color: #854d0e; padding: 4px 12px; border-radius: 99px; font-size: 12px; font-weight: 700;">' + escapeHtml(u.role) + "</span></span>" +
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
});
