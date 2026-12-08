document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("invite-form");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const alertBox = document.getElementById("page-alert");
    const btn = form.querySelector("button[type='submit']");
    hideAlert(alertBox);

    const email = form.email.value.trim();
    const ok = await askConfirm(email + " will be able to manage users, approve teachers and edit questions once they accept.", {
      title: "Send an admin invite?",
      okText: "Send invite"
    });
    if (!ok) return;

    try {
      setLoading(btn, true, "Sending...");
      const res = await apiRequest("/admin/invites", "POST", { email: email });
      const invite = res.data.invite;
      showAlert(alertBox, "Invite sent to " + invite.email + ". The link works until " + formatDateTime(invite.expires_at) + ".", "success");
      form.reset();
    } catch (err) {
      showPageError(err);
    } finally {
      setLoading(btn, false);
    }
  });
});
