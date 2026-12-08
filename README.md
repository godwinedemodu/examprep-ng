# examprep-ng

A lightweight exam preparation platform for Nigerian students preparing for JAMB and WAEC.

This is the web frontend. It is plain HTML, CSS and JavaScript (no framework and no build step), and it talks to the ExamPrep NG API at `https://examprep-ng-api.onrender.com/api/v1`.

## Folders

```
index.html, login.html, signup.html ...   public pages (no login needed)
student/      pages for students   -> /student
teacher/      pages for teachers   -> /teacher
admin/        pages for admins     -> /admin
css/style.css the one stylesheet
js/common.js  shared code: API requests, login details, page guards, sidebar
js/auth.js    login, sign up, verify email, password reset, admin invite
js/student/   one script per student page, plus student.js with shared bits
js/teacher/   one script per teacher page, plus teacher.js
js/admin/     one script per admin page, plus admin.js
Asset/        images
vercel.json   turns on clean URLs, so /student opens student/index.html
```

## How logging in works

- After login, everyone goes to their own area: students to `/student`, teachers to `/teacher` and admins to `/admin`.
- Every page in an area starts with `requireRole("student")` (or teacher or admin). If you're not logged in it sends you to the login page, and if you're the wrong role it sends you to your own area.
- The real protection is the API: it refuses requests from the wrong role, so a page opened by force still shows no data.
- The token is saved in `localStorage`. Logout calls `POST /auth/logout` so the token stops working, then clears it.

## Running it locally

Links start with `/` (like `/student/practice.html`), so the pages must be served from a small web server instead of opened as files:

```
npx serve .
```

Then open the address it prints. The API only accepts requests from addresses in its `CORS_ORIGINS` setting, so ask the backend team to add your local address if requests are blocked.

## Rules we follow

- Load `js/common.js` first on every page, then the page's own script.
- Always pass text from the API through `escapeHtml()` before putting it into `innerHTML`. Names, emails and question text are typed by users, and without this someone could sneak a script into the page.
