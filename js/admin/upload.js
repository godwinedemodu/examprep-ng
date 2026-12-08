// Upload many questions from a CSV. Good rows become drafts.

function showResult(data) {
  const box = document.getElementById("upload-result");
  box.style.display = "block";
  document.getElementById("imported-count").textContent = data.imported;
  document.getElementById("failed-count").textContent = data.failed;
  document.getElementById("drafts-link").style.display = data.imported ? "inline-flex" : "none";

  const list = document.getElementById("error-list");
  if (!data.errors.length) {
    list.innerHTML = '<p class="muted">Every row was imported.</p>';
    return;
  }
  list.innerHTML = data.errors.map(function (e) {
    return `<div class="card table-row" style="grid-template-columns: 90px 1fr; padding: 12px 18px;">
      <strong>Row ${e.row}</strong><span>${escapeHtml(e.message)}</span></div>`;
  }).join("");
}

document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("upload-form");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const alertBox = document.getElementById("page-alert");
    const btn = form.querySelector("button[type='submit']");
    hideAlert(alertBox);

    const file = form.file.files[0];
    if (!file) {
      showAlert(alertBox, "Choose a CSV file first.");
      return;
    }

    const data = new FormData();
    data.append("file", file);

    try {
      setLoading(btn, true, "Uploading...");
      const res = await apiRequest("/admin/questions/bulk-csv", "POST", data);
      showAlert(alertBox, res.message, res.data.imported ? "success" : "info");
      showResult(res.data);
      form.reset();
    } catch (err) {
      showPageError(err);
    } finally {
      setLoading(btn, false);
    }
  });
});
