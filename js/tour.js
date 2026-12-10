// A short tour of the menu for new users.
// It shows once per account. The server remembers it (user.tour_seen.web) so it doesn't
// come back on another computer. "Take the tour" in the menu plays it again.

// link is the sidebar link to point at. Steps without a link show in the middle of the page.
const TOUR_STEPS = {
  student: [
    { title: "Welcome to ExamPrep NG 👋", text: "Here's a quick look around so you know where everything is. It takes less than a minute." },
    { link: "dashboard", title: "Your dashboard", text: "Your average score, your streak and how much you've practised today. The \"Your next step\" card tells you what to work on next." },
    { link: "practice", title: "Practice", text: "Pick a subject and answer questions at your own pace. You see if you got each one right straight away." },
    { link: "mock", title: "Mock Exam", text: "A timed CBT exam like the real one. When time runs out your answers are submitted for you. The free plan gets one mock a day in each subject." },
    { link: "questions", title: "Question Bank", text: "Browse past questions by subject. The answers show when you practise them." },
    { link: "history", title: "History", text: "Every practice and mock you've taken, so you can go back and see what you got wrong." },
    { link: "analytics", title: "Analytics", text: "See how your scores are moving and which topics need more work." },
    { link: "bookmarks", title: "Bookmarks", text: "Questions you saved to look at again." },
    { link: "classes", title: "Classes", text: "Join your teacher's class with the code they give you, then do the assignments they set." },
    { link: "focus", title: "Focus Mode", text: "A study timer that keeps distractions away while you read or practise." },
    { link: "settings", title: "Settings", text: "Change your exam and subjects, and how the app works for you." },
    { link: "premium", title: "Go Premium", text: "The free plan has daily limits. Premium takes them away." },
    { link: "tour", title: "You're all set 🎉", text: "Start with a practice, or follow your next step card. You can play this tour again from here any time." }
  ],
  teacher: [
    { title: "Welcome to ExamPrep NG 👋", text: "Here's a quick look at how to set work for your students. It takes less than a minute." },
    { link: "dashboard", title: "Your dashboard", text: "Your classes, students, assignments and average score, plus the deadlines coming up." },
    { link: "classes", title: "Classes", text: "Start here. Create a class, then give your students its join code so they can join it." },
    { link: "assign", title: "Set Assignment", text: "Pick a class, a subject and the questions, choose practice or a timed test, and set a deadline. Everyone in the class gets an email about it." },
    { link: "results", title: "Results", text: "See how each student did on every assignment, and download the results as a CSV file." },
    { link: "tour", title: "You're all set 🎉", text: "Create your first class to get started. You can play this tour again from here any time." }
  ],
  admin: [
    { title: "Welcome, admin 👋", text: "Here's a quick look at the admin area. It takes less than a minute." },
    { link: "dashboard", title: "Your dashboard", text: "Numbers for the whole app at a glance, plus anything that needs your attention." },
    { link: "questions", title: "Questions", text: "Add, edit and publish questions, or upload a lot at once with a CSV file." },
    { link: "reports", title: "Reports", text: "Questions students reported as wrong. A reported question is hidden from students until you close its reports." },
    { link: "users", title: "Users", text: "Find any user, turn an account off or on, and move students between the Free and Pro plans." },
    { link: "teachers", title: "Teachers", text: "Approve or reject teachers who signed up. They can't create classes until you approve them." },
    { link: "invite", title: "Invite Admin", text: "Send an email invite to add another admin. Only invite people you trust." },
    { link: "tour", title: "You're all set 🎉", text: "You can play this tour again from here any time." }
  ]
};

let tourSteps = [];
let tourIndex = 0;
let tourLayer = null;

// A copy in this browser too, in case saving to the server fails
function tourKey() {
  const user = getUser();
  return "examprep_tour_done_" + (user ? user._id || user.email : "");
}

function seenOnServer(user) {
  return Boolean(user && user.tour_seen && user.tour_seen.web);
}

// Tells the server the tour was taken, and keeps the updated user
async function saveTourSeen() {
  try {
    const res = await apiRequest("/users/me/settings", "PATCH", { tour_seen: "web" });
    saveUser(res.data.user);
  } catch (e) {
    // the copy in this browser stops it showing again here, we try the server next time
  }
}

// Call this on the dashboard once the page has loaded
async function maybeStartTour(role) {
  const asked = getQueryParam("tour") === "1";
  if (asked) {
    // take ?tour=1 off the address so a refresh doesn't play it again
    history.replaceState(null, "", window.location.pathname);
    startTour(role);
    return;
  }

  let user = getUser();
  if (seenOnServer(user)) return;

  // the saved user may be old, so ask the server before showing it
  try {
    const res = await apiRequest("/users/me");
    user = res.data.user;
    saveUser(user);
  } catch (e) {
    // offline, go with what this browser knows
  }
  if (seenOnServer(user)) return;

  if (localStorage.getItem(tourKey())) {
    // taken here but the server missed it, so send it again
    saveTourSeen();
    return;
  }
  startTour(role);
}

function startTour(role) {
  if (tourLayer) return;

  // skip links that are hidden on this page
  tourSteps = TOUR_STEPS[role].filter(function (step) {
    return !step.link || tourLink(step.link);
  });
  tourIndex = 0;

  tourLayer = document.createElement("div");
  tourLayer.className = "tour-layer";
  tourLayer.innerHTML = `
    <div class="tour-spot"></div>
    <div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <p class="tour-count"></p>
      <h2 id="tour-title" class="tour-title"></h2>
      <p class="tour-text"></p>
      <div class="tour-actions">
        <button type="button" class="link-btn tour-skip">Skip tour</button>
        <span style="flex: 1;"></span>
        <button type="button" class="btn btn-outline tour-back">Back</button>
        <button type="button" class="btn btn-blue tour-next">Next</button>
      </div>
    </div>`;
  document.body.appendChild(tourLayer);

  tourLayer.querySelector(".tour-skip").addEventListener("click", endTour);
  tourLayer.querySelector(".tour-back").addEventListener("click", function () { showTourStep(tourIndex - 1); });
  tourLayer.querySelector(".tour-next").addEventListener("click", function () {
    if (tourIndex === tourSteps.length - 1) endTour();
    else showTourStep(tourIndex + 1);
  });
  document.addEventListener("keydown", onTourKey);
  window.addEventListener("resize", placeTourCard);
  window.addEventListener("scroll", placeTourCard, true);

  showTourStep(0);
}

function tourLink(key) {
  const link = document.querySelector('#sidebar [data-key="' + key + '"]');
  if (!link || link.style.display === "none") return null;
  return link;
}

function showTourStep(index) {
  if (index < 0 || index >= tourSteps.length) return;
  tourIndex = index;
  const step = tourSteps[index];
  const last = index === tourSteps.length - 1;

  tourLayer.querySelector(".tour-count").textContent = (index + 1) + " of " + tourSteps.length;
  tourLayer.querySelector(".tour-title").textContent = step.title;
  tourLayer.querySelector(".tour-text").textContent = step.text;
  // no Back on the first step, so it doesn't take up room
  tourLayer.querySelector(".tour-back").style.display = index === 0 ? "none" : "";
  tourLayer.querySelector(".tour-next").textContent = last ? "Finish" : index === 0 ? "Show me around" : "Next";

  // on phones the menu scrolls sideways, so bring the link into view first
  const link = step.link ? tourLink(step.link) : null;
  if (link) link.scrollIntoView({ block: "nearest", inline: "center" });

  placeTourCard();
  tourLayer.querySelector(".tour-next").focus();
}

// puts the highlight on the link and the card next to it
function placeTourCard() {
  if (!tourLayer) return;
  const step = tourSteps[tourIndex];
  const spot = tourLayer.querySelector(".tour-spot");
  const card = tourLayer.querySelector(".tour-card");
  const link = step.link ? tourLink(step.link) : null;
  const gap = 14;

  if (!link) {
    // no link, so dim the whole page and put the card in the middle
    spot.style.display = "none";
    tourLayer.classList.add("tour-dim");
    card.style.left = Math.max(16, (window.innerWidth - card.offsetWidth) / 2) + "px";
    card.style.top = Math.max(16, (window.innerHeight - card.offsetHeight) / 2) + "px";
    return;
  }

  tourLayer.classList.remove("tour-dim");
  const box = link.getBoundingClientRect();
  spot.style.display = "block";
  spot.style.left = box.left - 4 + "px";
  spot.style.top = box.top - 4 + "px";
  spot.style.width = box.width + 8 + "px";
  spot.style.height = box.height + 8 + "px";

  let left;
  let top;
  if (window.innerWidth - box.right > card.offsetWidth + gap * 2) {
    // room on the right, like the sidebar on a computer
    left = box.right + gap;
    top = box.top + box.height / 2 - card.offsetHeight / 2;
  } else {
    // phones: under the link, or above it if there's no room
    left = box.left + box.width / 2 - card.offsetWidth / 2;
    top = box.bottom + gap;
    if (top + card.offsetHeight > window.innerHeight - 16) {
      top = box.top - gap - card.offsetHeight;
    }
  }
  card.style.left = Math.min(Math.max(16, left), window.innerWidth - card.offsetWidth - 16) + "px";
  card.style.top = Math.min(Math.max(16, top), window.innerHeight - card.offsetHeight - 16) + "px";
}

function onTourKey(e) {
  if (e.key === "Escape") endTour();
  if (e.key === "ArrowRight") tourLayer.querySelector(".tour-next").click();
  if (e.key === "ArrowLeft") showTourStep(tourIndex - 1);
}

function endTour() {
  localStorage.setItem(tourKey(), "yes");
  if (!seenOnServer(getUser())) saveTourSeen();
  document.removeEventListener("keydown", onTourKey);
  window.removeEventListener("resize", placeTourCard);
  window.removeEventListener("scroll", placeTourCard, true);
  if (tourLayer) tourLayer.remove();
  tourLayer = null;
}
