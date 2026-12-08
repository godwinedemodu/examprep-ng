// Search users, turn accounts on or off, change a student plan

let page = 1;
let role = "";
let search = "";
let searchTimer = null;

async function updateUser(id, change, button) {
  const alertBox = document.getElementById("page-alert");
  hideAlert(alertBox);
  try {
    setLoading(button, true, "Saving...");
    const res = await apiRequest("/admin/users/" + id, "PATCH", change);
    showAlert(alertBox, res.message + ": " + res.data.user.full_name, "success");
    loadUsers();
  } catch (err) {
    showPageError(err);
    setLoading(button, false);
  }
}

function actionButtons(u, myId) {
  let html = "";
  if (u._id !== myId) {
    html += u.is_active
      ? `<button type="button" class="btn btn-outline btn-small act-btn" data-active="false" style="color: #dc2626;">Turn off</button>`
      : `<button type="button" class="btn btn-blue btn-small act-btn" data-active="true">Turn on</button>`;
  }
  if (u.role === "student") {
    html += u.plan_tier === "pro"
      ? `<button type="button" class="btn btn-outline btn-small plan-btn" data-plan="free">Make Free</button>`
      : `<button type="button" class="btn btn-outline btn-small plan-btn" data-plan="pro">Make Pro</button>`;
  }
  return html || '<span class="muted">You</span>';
}

async function loadUsers() {
  const list = document.getElementById("user-list");
  const me = getUser();
  let url = "/admin/users?limit=20&page=" + page;
  if (role) url += "&role=" + role;
  if (search) url += "&search=" + encodeURIComponent(search);

  try {
    const res = await apiRequest(url);
    document.getElementById("user-total").textContent = plural(res.pagination.total, "user");

    list.innerHTML = "";
    if (!res.data.length) {
      list.innerHTML = '<p class="card empty-box">No users match this search.</p>';
    }

    res.data.forEach(function (u) {
      const row = document.createElement("article");
      row.className = "card table-row";
      row.style.gridTemplateColumns = "1.3fr 1.8fr 0.8fr 0.7fr 0.9fr 1.6fr";
      row.innerHTML = `
        <strong>${escapeHtml(u.full_name)}</strong>
        <span style="word-break: break-all;">${escapeHtml(u.email)}</span>
        <span>${roleBadge(u.role)}</span>
        <span>${u.role === "student" ? (u.plan_tier === "pro" ? '<span class="badge badge-green">Pro</span>' : '<span class="badge badge-grey">Free</span>') : "-"}</span>
        <span>${activeBadge(u.is_active)}</span>
        <span style="display: flex; gap: 8px; flex-wrap: wrap;">${actionButtons(u, me ? me._id : null)}</span>`;

      const actBtn = row.querySelector(".act-btn");
      if (actBtn) {
        actBtn.addEventListener("click", async function () {
          const turnOn = actBtn.dataset.active === "true";
          const ok = turnOn
            ? await askConfirm(u.full_name + " will be able to log in again.", { title: "Turn this account on?", okText: "Turn on" })
            : await askConfirm(u.full_name + " won't be able to log in until you turn the account back on.", { title: "Turn this account off?", okText: "Turn off", danger: true });
          if (ok) updateUser(u._id, { is_active: turnOn }, actBtn);
        });
      }
      const planBtn = row.querySelector(".plan-btn");
      if (planBtn) {
        planBtn.addEventListener("click", async function () {
          const toPro = planBtn.dataset.plan === "pro";
          const ok = await askConfirm(
            toPro ? u.full_name + " will get Pro with no daily limits." : u.full_name + " will go back to the Free plan and its daily limits.",
            { title: toPro ? "Move to Pro?" : "Move to Free?", okText: toPro ? "Make Pro" : "Make Free", danger: !toPro }
          );
          if (ok) updateUser(u._id, { plan_tier: planBtn.dataset.plan }, planBtn);
        });
      }
      list.appendChild(row);
    });

    updatePager(page, res.pagination.pages || 1);
  } catch (err) {
    showPageError(err);
  }
}

document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll("#role-pills .pill").forEach(function (pill) {
    pill.addEventListener("click", function () {
      document.querySelectorAll("#role-pills .pill").forEach(function (p) { p.classList.remove("active"); });
      pill.classList.add("active");
      role = pill.dataset.role;
      page = 1;
      loadUsers();
    });
  });

  // wait until they stop typing
  document.getElementById("user-search").addEventListener("input", function (e) {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      search = e.target.value.trim();
      page = 1;
      loadUsers();
    }, 400);
  });

  document.getElementById("prev-page").addEventListener("click", function () { page--; loadUsers(); });
  document.getElementById("next-page").addEventListener("click", function () { page++; loadUsers(); });

  loadUsers();
});
