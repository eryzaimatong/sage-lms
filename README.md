# Sage LMS

A web-based learning management system for courses, in-browser slide decks and activities.
Built with Next.js (App Router, TypeScript, Tailwind CSS) and Supabase (Postgres, Auth, Storage).

- **Design:** Figma file "Project (2) SIA" — the *Foundations & Components* page holds the tokens and components, and *Screens* holds the click-through prototype. `design/sage-prototype.html` is the original HTML prototype.
- **Tokens:** `src/app/globals.css` mirrors the Figma "Sage Color" and "Sage Layout" variables.

**Live:** https://sage-lms-cyan.vercel.app (Vercel project `sage-lms`, Supabase project `sage`, region ap-southeast-1)

## Deploy

```bash
vercel deploy --prod
```

The Supabase URL and anon key are set as Vercel environment variables for Production, Preview and Development.
Once the Vercel GitHub app has access to this repo, every push to `main` deploys automatically.

## Run it locally

```bash
npm install
cp .env.example .env.local   # then add your Supabase URL and anon key
npm run dev
```

Open http://localhost:3000. Without Supabase keys the sign-in page loads and explains what's missing.

## Database

The schema is in `supabase/migrations/`. Apply it to your Supabase project with the Supabase CLI
(`supabase db push`) or by pasting the file into the SQL editor.

## Roles and administration

New sign-ups become **students** unless their email is on the invite list. Administrators manage invites and roles
from **Administration** in the app. The first administrator has to be set once in the SQL editor:

```sql
-- before they sign up
insert into private.instructor_invites (email, role) values ('admin@example.edu', 'admin');
-- or for an existing account
update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'admin@example.edu');
```

## Supabase settings checklist

- Authentication → URL Configuration: **Site URL** = the live URL; add it and `http://localhost:3000/**` to **Redirect URLs**.
- Authentication → Email: built-in email is rate-limited; turn off **Confirm email** for demos or add custom SMTP.
- Authentication → Passwords: turn on leaked password protection if your plan allows.

See [`docs/qa-report.md`](docs/qa-report.md) for the full QA review.

## Classes, codes and passcodes

Students join a section with its **class code and passcode** (My courses → Join a class). Instructors set the passcode
when they create a class (Classes → New class) and manage access from the course's **People** tab:

- change the passcode, get a new class code, or close the class to new students
- remove a student from a section

Passcodes are stored only as bcrypt hashes in a schema the API can't reach. A wrong code and a wrong passcode get the
same message, so codes can't be probed, and after 5 wrong tries in 15 minutes an account must wait before trying again.

The database ships with the BSIT 3-1 load for A.Y. 2026–2027, 1st semester, with no instructor yet:

| Course | Code |
| --- | --- |
| COMP 015 Fundamentals of Research | `RES015` |
| COMP 016 Web Development | `WEB016` |
| COMP 017 Multimedia | `MUL017` |
| COMP 018 Database Administration | `DBA018` |
| COMP 034 Introduction to Data Science | `DSC034` |
| GEED 006 Art Appreciation/Pagpapahalaga sa Sining | `ART006` |
| INTE 301 Systems Integration and Architecture 1 | `SIA301` |

The seeded classes share one demo passcode (ask the project owner). An instructor takes over a course by creating a
class with the same course code and section name (e.g. `INTE 301`, `BSIT 3-1`), which also sets its new passcode.

## Activities and grades

- **Types:** assignment, lab and discussion (file and/or text submission, rubric grading) and quiz (multiple choice,
  timed, graded on the server — students never receive the answer key until they've submitted).
- **Students:** Activities list with status filters, turn in / unsubmit until graded, quiz with timer and answer review.
- **Instructors:** New activity (rubric or quiz questions, sections, due date, late policy, draft or publish),
  Submissions gradebook, and a grading screen with rubric scores, feedback and "save and next".
- **Grades:** running percentage per course from graded work, late penalties applied, 1.00–5.00 equivalent and GWA.
- **Calendar:** month view of due dates and module openings. **Notifications:** announcements, new grades, work due
  within two days, and (for instructors) newly turned-in work. **Search** covers courses, slides and activities.

## Slides

Instructors upload `.pptx` or `.pdf` decks from **Materials** (or "Upload slides to this module" on a course page).
Files go straight from the browser to the private `materials` storage bucket; the viewer gets one-hour signed links.

- **PDF** decks render in Sage's own viewer (pdf.js): thumbnails, ← → keys, full screen, speaker notes, download.
- **PowerPoint** decks open in Microsoft's Office web viewer, so animations, fonts and layout match PowerPoint.
  Speaker notes and the slide count are read from the `.pptx` on upload.
- INTE 301 Lesson 1 uses the demo deck in `public/demo/`.

## Build phases

1. **Foundation** — project setup, design tokens, sign in / sign up, roles, app shell, schema with row-level security. ✅
2. **Courses** — course page with modules, announcements, people and join codes; create and join classes. ✅
3. **Slides** — upload `.pptx`/`.pdf`, in-browser slide viewer with speaker notes and downloads. ✅
4. **Activities** — assignments with file submission, auto-graded quizzes, rubric grading. ✅
5. **Grades & calendar** — 1.00–5.00 equivalents, GWA, month calendar of deadlines, notifications, search. ✅
6. **Launch** — demo data, deploy to Vercel, end-to-end check.
