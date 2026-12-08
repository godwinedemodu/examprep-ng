document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("invite-form");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const alertBox = document.getElementById("page-alert");
    const btn = form.querySelector("button[type='submit']");
    hideAlert(alertBox);

    try {
      setLoading(btn, true, "Sending...");
      const res = await apiRequest("/admin/invites", "POST", { email: form.email.value.trim() });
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
