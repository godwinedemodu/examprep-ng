// Login, sign up, verify email, password reset and admin invite

const EYE_OPEN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_SHUT = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

// Adds an eye button to every password box so people can check what they typed
function addPasswordToggles() {
  document.querySelectorAll('input[type="password"]').forEach(function (input) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "eye-btn";
    button.innerHTML = EYE_SHUT;
    button.setAttribute("aria-label", "Show password");

    button.addEventListener("click", function () {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.innerHTML = show ? EYE_OPEN : EYE_SHUT;
      button.setAttribute("aria-label", show ? "Hide password" : "Show password");
      input.focus();
    });

    input.after(button);
  });
}

document.addEventListener("DOMContentLoaded", function () {
  const alertBox = document.getElementById("form-alert");
  addPasswordToggles();

  // Sign up
  const signupForm = document.getElementById("signup-form");
  if (signupForm) {
    redirectIfLoggedIn();

    signupForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      hideAlert(alertBox);

      const btn = signupForm.querySelector("button[type='submit']");
      const email = signupForm.email.value.trim();
      const payload = {
        full_name: signupForm.full_name.value.trim(),
        email: email,
        password: signupForm.password.value,
        role: signupForm.role.value
      };
      const phone = signupForm.phone.value.trim();
      if (phone) payload.phone = phone;

      try {
        setLoading(btn, true, "Creating account...");
        await apiRequest("/auth/register", "POST", payload);
        localStorage.setItem("examprep_pending_email", email);
        window.location.href = "/verify-email.html";
      } catch (err) {
        showAlert(alertBox, errorText(err));
      } finally {
        setLoading(btn, false);
      }
    });
  }

  // Verify email
  const otpInputs = document.querySelectorAll(".otp-row input");
  const otpRow = document.querySelector(".otp-row");
  const otpError = document.getElementById("otp-error");

  function showOtpError(message) {
    otpRow.classList.add("has-error");
    otpError.textContent = message;
    otpError.classList.add("show");
  }

  function clearOtpError() {
    if (!otpRow) return;
    otpRow.classList.remove("has-error");
    otpError.classList.remove("show");
  }

  // these errors are about the code itself, so they go under the boxes
  function isOtpError(err) {
    return ["OTP_INVALID", "OTP_EXPIRED", "OTP_TOO_MANY_ATTEMPTS"].includes(err.code);
  }

  otpInputs.forEach(function (input, index) {
    input.addEventListener("input", function () {
      clearOtpError();
      input.value = input.value.replace(/\D/g, "");
      if (input.value && otpInputs[index + 1]) {
        otpInputs[index + 1].focus();
      }
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "Backspace" && !input.value && otpInputs[index - 1]) {
        otpInputs[index - 1].focus();
      }
    });

    // pasting the whole code fills all six boxes
    input.addEventListener("paste", function (e) {
      const pasted = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
      if (pasted.length < 2) return;
      e.preventDefault();
      clearOtpError();
      otpInputs.forEach(function (box, i) {
        box.value = pasted[i] || "";
      });
      otpInputs[Math.min(pasted.length, otpInputs.length) - 1].focus();
    });
  });

  function readOtp() {
    let code = "";
    otpInputs.forEach(function (input) {
      code = code + input.value.trim();
    });
    return code;
  }

  const otpForm = document.getElementById("otp-form");
  if (otpForm) {
    const email = localStorage.getItem("examprep_pending_email");
    const emailText = document.getElementById("pending-email");
    if (emailText && email) emailText.textContent = email;

    if (!email) {
      showAlert(alertBox, "We don't know which email to verify. Please sign up or log in again.");
    }

    otpForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      hideAlert(alertBox);

      const code = readOtp();
      if (!email) {
        showAlert(alertBox, "Please sign up or log in again.");
        return;
      }
      if (code.length !== 6) {
        showOtpError("Please enter all 6 digits of your code.");
        return;
      }

      const btn = otpForm.querySelector("button[type='submit']");
      try {
        setLoading(btn, true, "Verifying...");
        const res = await apiRequest("/auth/verify-otp", "POST", { email: email, code: code });
        saveLogin(res.data.token, res.data.user);
        localStorage.removeItem("examprep_pending_email");
        localStorage.setItem("examprep_verify_message", res.message || "");
        window.location.href = "/email-verified.html";
      } catch (err) {
        if (isOtpError(err)) {
          showOtpError(err.message);
        } else {
          showAlert(alertBox, errorText(err));
        }
      } finally {
        setLoading(btn, false);
      }
    });

    // one new code a minute
    const resendBtn = document.getElementById("resend-otp-btn");
    let waitTimer = null;

    function startResendWait(seconds) {
      resendBtn.disabled = true;
      let left = seconds;
      resendBtn.textContent = "Resend (" + left + " sec)";
      clearInterval(waitTimer);
      waitTimer = setInterval(function () {
        left = left - 1;
        if (left <= 0) {
          clearInterval(waitTimer);
          resendBtn.disabled = false;
          resendBtn.textContent = "Resend Code";
        } else {
          resendBtn.textContent = "Resend (" + left + " sec)";
        }
      }, 1000);
    }

    if (resendBtn) {
      startResendWait(60);
      resendBtn.addEventListener("click", async function () {
        if (!email) return;
        hideAlert(alertBox);
        try {
          const res = await apiRequest("/auth/resend-otp", "POST", { email: email });
          clearOtpError();
          showAlert(alertBox, res.message || "A new code has been sent.", "success");
          startResendWait(60);
        } catch (err) {
          showAlert(alertBox, errorText(err));
        }
      });
    }
  }

  // Email verified
  const continueBtn = document.getElementById("continue-btn");
  if (continueBtn) {
    const user = getUser();
    if (user) {
      continueBtn.href = homeFor(user.role);
    } else {
      continueBtn.href = "/login.html";
    }

    const note = document.getElementById("verified-note");
    const message = localStorage.getItem("examprep_verify_message");
    if (note && message) note.textContent = message + ".";
    localStorage.removeItem("examprep_verify_message");
  }

  // Login
  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    redirectIfLoggedIn();

    loginForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      hideAlert(alertBox);

      const btn = loginForm.querySelector("button[type='submit']");
      const email = loginForm.email.value.trim();

      try {
        setLoading(btn, true, "Logging in...");
        const res = await apiRequest("/auth/login", "POST", {
          email: email,
          password: loginForm.password.value
        });
        saveLogin(res.data.token, res.data.user);
        window.location.href = homeFor(res.data.user.role);
      } catch (err) {
        if (err.code === "ACCOUNT_NOT_VERIFIED") {
          localStorage.setItem("examprep_pending_email", email);
          window.location.href = "/verify-email.html";
          return;
        }
        showAlert(alertBox, errorText(err));
      } finally {
        setLoading(btn, false);
      }
    });
  }

  // Forgot password
  const forgotForm = document.getElementById("forgot-form");
  if (forgotForm) {
    forgotForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      hideAlert(alertBox);

      const btn = forgotForm.querySelector("button[type='submit']");
      const email = forgotForm.email.value.trim();

      try {
        setLoading(btn, true, "Sending code...");
        await apiRequest("/auth/forgot-password", "POST", { email: email });
        localStorage.setItem("examprep_reset_email", email);
        window.location.href = "/reset-password.html";
      } catch (err) {
        showAlert(alertBox, errorText(err));
      } finally {
        setLoading(btn, false);
      }
    });
  }

  // Reset password
  const resetForm = document.getElementById("reset-form");
  if (resetForm) {
    const savedEmail = localStorage.getItem("examprep_reset_email");
    if (savedEmail) resetForm.email.value = savedEmail;

    resetForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      hideAlert(alertBox);

      const code = readOtp();
      const newPassword = resetForm.new_password.value;

      if (code.length !== 6) {
        showOtpError("Please enter all 6 digits of the code we emailed you.");
        return;
      }
      if (newPassword !== resetForm.confirm_password.value) {
        showAlert(alertBox, "The two passwords don't match.");
        return;
      }

      const btn = resetForm.querySelector("button[type='submit']");
      try {
        setLoading(btn, true, "Saving...");
        const res = await apiRequest("/auth/reset-password", "POST", {
          email: resetForm.email.value.trim(),
          code: code,
          new_password: newPassword
        });
        localStorage.removeItem("examprep_reset_email");
        showAlert(alertBox, res.message + ". Taking you to login...", "success");
        setTimeout(function () {
          window.location.href = "/login.html";
        }, 2000);
      } catch (err) {
        if (isOtpError(err)) {
          showOtpError(err.message);
        } else {
          showAlert(alertBox, errorText(err));
        }
        setLoading(btn, false);
      }
    });
  }

  // Accept admin invite
  const inviteForm = document.getElementById("invite-form");
  if (inviteForm) {
    const token = getQueryParam("token");
    if (!token) {
      showAlert(alertBox, "This invite link is missing its code. Open the link from your email again.");
      inviteForm.querySelector("button[type='submit']").disabled = true;
    }

    inviteForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      hideAlert(alertBox);

      if (inviteForm.password.value !== inviteForm.confirm_password.value) {
        showAlert(alertBox, "The two passwords don't match.");
        return;
      }

      const btn = inviteForm.querySelector("button[type='submit']");
      try {
        setLoading(btn, true, "Creating account...");
        const res = await apiRequest("/auth/accept-admin-invite", "POST", {
          token: token,
          full_name: inviteForm.full_name.value.trim(),
          password: inviteForm.password.value
        });
        saveLogin(res.data.token, res.data.user);
        window.location.href = homeFor("admin");
      } catch (err) {
        showAlert(alertBox, errorText(err));
        setLoading(btn, false);
      }
    });
  }

  // Landing page
  if (document.getElementById("landing-page")) {
    redirectIfLoggedIn();
  }
});
