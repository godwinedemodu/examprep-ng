// Payment pages. Screens only for now, no real payment yet.

document.addEventListener("DOMContentLoaded", function () {
  if (window.location.pathname.includes("payment-processing")) {
    setTimeout(function () {
      window.location.href = "/student/payment-success.html";
    }, 2500);
  }

  const cancelSubBtn = document.getElementById("cancel-sub-btn");
  if (cancelSubBtn) {
    cancelSubBtn.addEventListener("click", async function () {
      const ok = await askConfirm("You'll lose Premium features at the end of this billing period.", {
        title: "Cancel your Premium subscription?",
        okText: "Cancel subscription",
        cancelText: "Keep Premium",
        danger: true
      });
      if (ok) {
        alert("Your subscription has been scheduled for cancellation.");
      }
    });
  }
});
