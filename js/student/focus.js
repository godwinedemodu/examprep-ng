// Focus mode page

let minutes = 25;
let secondsLeft = 25 * 60;
let endTime = 0;
let timerId = null;

function showClock() {
  document.getElementById("focus-clock").textContent = formatClock(secondsLeft);
}

function tick() {
  secondsLeft = Math.max(0, Math.round((endTime - Date.now()) / 1000));
  showClock();
  if (secondsLeft === 0) {
    stopTimer();
    document.getElementById("focus-label").textContent = "Done! Take a short break";
    alert("Focus time is up. Take a short break, then go again.");
    secondsLeft = minutes * 60;
  }
}

function startTimer() {
  endTime = Date.now() + secondsLeft * 1000;
  timerId = setInterval(tick, 1000);
  document.getElementById("start-focus-btn").innerHTML = icon("pause") + " Pause";
  document.getElementById("focus-label").textContent = "Focus Time";
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
  document.getElementById("start-focus-btn").innerHTML = icon("play") + " Start Focus";
}

document.addEventListener("DOMContentLoaded", async function () {
  showClock();

  document.getElementById("start-focus-btn").addEventListener("click", function () {
    if (timerId) stopTimer();
    else startTimer();
  });

  document.getElementById("reset-focus-btn").addEventListener("click", function () {
    stopTimer();
    secondsLeft = minutes * 60;
    showClock();
  });

  document.querySelectorAll(".length-pill").forEach(function (pill) {
    pill.addEventListener("click", function () {
      document.querySelectorAll(".length-pill").forEach(function (p) { p.classList.remove("active"); });
      pill.classList.add("active");
      stopTimer();
      minutes = Number(pill.dataset.minutes);
      secondsLeft = minutes * 60;
      showClock();
    });
  });

  const toggle = document.getElementById("focus-toggle");
  toggle.addEventListener("change", async function () {
    try {
      const res = await apiRequest("/users/me/settings", "PATCH", { focus_mode_enabled: toggle.checked });
      saveUser(res.data.user);
    } catch (err) {
      toggle.checked = !toggle.checked;
      alert(errorText(err));
    }
  });

  try {
    const user = await loadStudent();
    if (user) toggle.checked = user.focus_mode_enabled;
  } catch (err) {
    // the timer still works without this
  }
});
