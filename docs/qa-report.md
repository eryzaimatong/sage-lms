# Sage LMS — QA review (pre-UAT)

Date: November 1, 2026 · Build: `main` after the QA hardening release · Scope: database, security, accounts, student and instructor
flows, administration, UI/UX and accessibility.

Severity: **Critical** (data exposure or blocks core use) · **High** (core task fails or misleads) · **Medium** (friction, workaround
exists) · **Low** (polish).

## Fixed in this release

| # | Area | Severity | Finding | Fix |
| --- | --- | --- | --- | --- |
| 1 | Data access | Critical | Students could see activities assigned only to other sections of the same course, and submit to them. | Activities and submissions now require the student's section to be assigned (`private.assigned_to_me`). |
| 2 | Data access | Critical | Announcements sent to one section were visible to every section. | Announcements are filtered by section in row-level security. |
| 3 | Privacy | Critical | Any instructor could read every account's profile (name, student number). | Instructors see only students in sections they teach and co-instructors; admins see all. |
| 4 | Accounts | High | Confirmation emails linked to `localhost`, so new users on the live site hit a dead page. | Sign-up sends `emailRedirectTo` for the current site; `/auth/callback` signs the user in. |
| 5 | Accounts | High | No way to recover a forgotten password. | "Forgot password?" → emailed link → set a new password. Same message whether or not the email exists. |
| 6 | Accounts | High | Users couldn't fix their name or student number or change their password. | New Settings page (profile, password with current-password check, privacy). |
| 7 | Administration | High | No admin interface; inviting instructors and changing roles needed SQL. | Administration page: invite instructors/admins, account list with search, role changes, last-admin protection. |
| 8 | Instructors | High | Activities couldn't be edited or deleted after creation (typos, wrong due dates). | Edit page for details and due dates; delete with typed confirmation that warns about student work. |
| 9 | Quizzes | High | A quiz could be started after its due time. | `start_quiz` refuses new attempts after the due time; started attempts still finish within their time limit. |
| 10 | Storage | High | No size or type limits on uploads. | Slides: 50 MB, PDF/PowerPoint only. Submissions: 25 MB. Enforced by storage, not just the browser. |
| 11 | Sign-up | Medium | Duplicate student numbers or emails showed raw database errors; numbers weren't validated. | Format check (`2024-01494-MN-0`), friendly duplicate messages, stronger password rule (letter + number). |
| 12 | Compliance | Medium | No privacy notice or consent (Data Privacy Act of 2012, RA 10173). | Privacy notice page and a consent checkbox at sign-up. |
| 13 | Instructors | Medium | Modules couldn't be renamed or removed; announcements couldn't be deleted. | Rename/delete (empty) modules; delete announcements. |
| 14 | Instructors | Medium | No way to take grades out of Sage. | Gradebook "Download CSV" per activity (Excel-safe UTF-8, formula-injection safe). |
| 15 | Navigation | Medium | Signing in always went to the dashboard, losing the page the user opened. | Sign-in returns to the requested page (`?next=`, same-site paths only). |
| 16 | Accessibility | Medium | Several light-theme colors failed WCAG AA contrast (white on jade buttons ~3.3:1; gray meta text ~3.7:1; gold/red/blue chips ~3–3.7:1). | Darkened `--jade`, `--ink-3`, `--gold`, `--red`, `--blue` to ≥ 4.5:1; lifted dark-mode `--ink-3`. |
| 17 | Resilience | Medium | No error, not-found or loading screens. | Designed 404, error page with retry and support code, loading skeleton. |
| 18 | Security | Medium | No security headers. | `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS; removed `X-Powered-By`. |
| 19 | Sign-in | Low | No "show password"; unconfirmed-email and rate-limit errors looked like wrong passwords. | Show-password toggle and specific messages. |
| 20 | Branding | Low | Default Next.js favicon and template images. | Sage icon; unused template files removed. |

## Needs the project owner (settings outside the code)

| Severity | Item | Where |
| --- | --- | --- |
| High | Set **Site URL** to `https://sage-lms-cyan.vercel.app` and add it (and `http://localhost:3000/**`) to **Redirect URLs**, or confirmation and reset links are rejected. | Supabase → Authentication → URL Configuration |
| High | Supabase's built-in email sender is for testing: a few emails per hour, and only to team members on some plans. For a class, either turn off **Confirm email** or add custom SMTP (e.g. Resend, Brevo). | Supabase → Authentication → Sign In / Providers → Email; → Emails → SMTP |
| High | Make at least one **administrator** account (see README), so instructor invites and roles can be managed in the app. | SQL editor, once |
| Medium | Turn on **leaked password protection** (may need a paid plan). | Supabase → Authentication → Passwords |
| Medium | Connect the GitHub repo in Vercel so every push deploys automatically. | Vercel → sage-lms → Settings → Git |
| Low | Change the shared demo class passcode on each seeded class before real students join. | Course → People tab |

## Known limitations (by design for this version)

- Grades are running averages of graded work; missing work counts only after the instructor records a grade.
- Quiz answers in progress are kept in the browser until submitted; switching devices mid-quiz loses unsent answers (the timer and attempt are kept on the server).
- Points, rubrics and quiz questions are locked after an activity is created so existing grades stay valid.
- Demo due dates were set relative to when the demo data was loaded and will drift into "missing" over time.
- Notification "seen" state is stored per browser.
- PowerPoint files are shown with Microsoft's Office web viewer through one-hour links; PDFs use Sage's own viewer.

## UAT checklist

- [ ] Student signs up, confirms email, signs in, and lands on the dashboard.
- [ ] Wrong passcode is refused; five wrong tries lock joining for 15 minutes.
- [ ] Student joins a class, opens slides, takes the timed quiz, sees the review, turns in an assignment, unsubmits, turns in again.
- [ ] Instructor (invited) signs up, claims a course, uploads a `.pptx`, creates an assignment and a quiz, edits a due date, posts and deletes an announcement.
- [ ] Instructor grades with the rubric, sees the late penalty, downloads the CSV.
- [ ] Student sees score, feedback, Grades (GWA) and Calendar; notifications show the new grade.
- [ ] Administrator invites an instructor, changes a role, and can't remove the last administrator.
- [ ] Forgot password → email link → new password → sign in.
- [ ] Phone width: sidebar menu, tables scroll sideways, quiz and slide viewer usable.
