// Payment pages. Screens only for now, no real payment yet.

document.addEventListener("DOMContentLoaded", function () {
  if (window.location.pathname.includes("payment-processing")) {
    setTimeout(function () {
      window.location.href = "/student/payment-success.html";
    }, 2500);
  }

  const cancelSubBtn = document.getElementById("cancel-sub-btn");
  if (cancelSubBtn) {
    cancelSubBtn.addEventListener("click", function () {
      if (confirm("Are you sure you want to cancel your Premium subscription?")) {
        alert("Your subscription has been scheduled for cancellation.");
      }
    });
  }
});
