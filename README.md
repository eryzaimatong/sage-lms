<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/banner-dark.svg">
  <img src="assets/readme/banner-light.svg" alt="Sage. Next.js · TypeScript · Supabase · Playwright. one place for the whole class" width="100%">
</picture>

# Sage

Sage is a web-based learning management system for college classes. Instructors publish slides, quizzes and assignments by module. Students join a class with a code and a passcode, read the slides in the browser, take timed quizzes, turn in work and follow their running grades. Administrators control who can sign up as an instructor.

**Developed by Eryza Mae C. Imatong**

Live site: https://sage-lms-cyan.vercel.app

| | |
| --- | --- |
| ![Student view of a course](docs/assets/screenshots/sage-student-course-modules.png) | ![Slide viewer](docs/assets/screenshots/sage-slide-viewer.png) |
| ![Quiz runner](docs/assets/screenshots/sage-student-quiz.png) | ![Grading screen](docs/assets/screenshots/sage-teacher-grading.png) |

The screenshots were captured from the running application with Playwright, using fictional demonstration accounts.

## Purpose and Objectives

Lesson files, announcements, deadlines and submissions are usually spread across chat groups and shared drives. Sage puts the class roster, the content and the grades in one place and protects them with sign-in. Its objectives are to:

- organize each class into modules with scheduled opening;
- show PDF and PowerPoint slides in the browser;
- restrict enrollment to people who hold both the class code and the passcode;
- collect and grade work with rubrics, and grade timed multiple-choice quizzes on the server;
- show students a running percentage, a 1.00 to 5.00 equivalent and a unit-weighted GWA;
- enforce every access rule in the database, not only in the interface.

## Key Features

- **Accounts:** sign up, sign in, password reset by email, profile and password settings, a privacy notice with consent.
- **Roles:** student, instructor and administrator. Instructors and administrators are invited by an administrator.
- **Classes:** create a class, share a class code and passcode, close joining, remove students.
- **Course content:** modules with a scheduled opening, announcements to all sections or one section.
- **Slides:** upload `.pdf` or `.pptx` files of up to 50 MB. PDFs open in the built-in viewer with thumbnails, keyboard control and full-screen mode. PowerPoint files open in the Microsoft Office web viewer with speaker notes.
- **Activities:** assignments, labs, discussions and quizzes, with due dates, late policies and drafts.
- **Quizzes:** one attempt, a server-side timer, automatic grading, and a review with explanations after submitting.
- **Grading:** rubric scoring, feedback, late penalties, a gradebook per activity and CSV export.
- **Grades:** running percentage per course, grade equivalents and GWA.
- **Calendar, notifications and search** for each user's own classes.
- **Administration:** invite instructors, change roles, review all accounts.

Not included in this version: attendance, direct messaging, threaded discussion forums and email notifications. See the complete documentation for the full list.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4, self-hosted Bricolage Grotesque, Manrope and JetBrains Mono |
| Backend | Supabase: Postgres with row-level security, Auth, Storage |
| Viewer and parsing | pdf.js (`pdfjs-dist`), `jszip` for PowerPoint notes |
| Hosting | Vercel |
| Browser tests | Playwright |

## User Roles

| Role | Can do |
| --- | --- |
| Student | Join classes, read slides, take quizzes, turn in work, view grades and the calendar |
| Instructor | Create classes, manage modules, upload slides, create and grade activities, post announcements |
| Administrator | Everything an instructor can do, plus inviting instructors and administrators and changing roles |

## Getting Started

**Prerequisites:** Node.js 18.18 or later (built and tested on Node.js 24.18.1; a current LTS release is recommended), npm, Git and a free [Supabase](https://supabase.com) project.

```bash
git clone https://github.com/eryzaimatong/sage-lms.git
cd sage-lms
npm install
cp .env.example .env.local
```

Open `.env.local` and set the project URL and anon key from Supabase, under Project Settings, API:

```text
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### Database

Run the files in `supabase/migrations` in file-name order, with the Supabase CLI (`supabase db push`) or by pasting each file into the Supabase SQL editor. Two migrations load a sample course load for one block of students. Remove or edit them for your own use. The seeded classes get a random passcode that nobody knows, so each class stays closed until its instructor sets a passcode on the People tab.

Create the first administrator once, in the SQL editor:

```sql
insert into private.instructor_invites (email, role) values ('admin@example.edu', 'admin');
```

Then sign up with that address. In the Supabase dashboard, under Authentication, set the Site URL to your application address and add `http://localhost:3000/**` to the redirect URLs.

### Run

```bash
npm run dev      # http://localhost:3000
npm run build    # production build
npm run start    # serve the production build
npm run lint
```

## Testing

Browser tests use Playwright. Install the browser once with `npx playwright install chromium`, build the project, then run:

```bash
npm run test:e2e -- --project=public     # signed-out pages, no accounts needed
npm run test:e2e -- --project=workflow   # full three-role workflow, changes data
```

The workflow tests need test accounts and a class and create data, so run them only against a test project. The required variables are described in [`tests/e2e/README.md`](tests/e2e/README.md).

## Deployment

Sage is deployed to Vercel. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for the Production, Preview and Development environments (add them with `--no-sensitive` when using the Vercel CLI), then run `vercel deploy --prod`. Set the Vercel function region to the region of your Supabase project to keep database requests fast. Details are in the complete documentation.

## Project Structure

```text
docs/                  Documentation, audit, screenshots and the document build script
public/demo/           Sample PDF for the seeded lesson
supabase/migrations/   SQL schema, row-level security and database functions
src/app/               Routes: (app) for signed-in pages, plus sign-in, sign-up and auth callback
src/components/        Shared interface components
src/lib/               Data helpers, grading rules, parsers and Supabase clients
src/middleware.ts      Session refresh and sign-in gate
tests/e2e/             Playwright tests and fixtures
```

## Documentation

| Document | Contents |
| --- | --- |
| [Complete documentation and user guide](docs/SAGE_COMPLETE_DOCUMENTATION.pdf) ([Markdown](docs/SAGE_COMPLETE_DOCUMENTATION.md), [Word](docs/SAGE_COMPLETE_DOCUMENTATION.docx)) | Features, step-by-step guides for each role, architecture, database, installation, deployment and maintenance |
| [Project audit](docs/SAGE_PROJECT_AUDIT.pdf) ([Markdown](docs/SAGE_PROJECT_AUDIT.md), [Word](docs/SAGE_PROJECT_AUDIT.docx)) | Completion verdict, test evidence, findings with severity and recommendations |
| [QA review](docs/qa-report.md) | The earlier quality review and its checklist |

## Known Limitations

- The free Supabase plan pauses a project after a period of inactivity, which makes the application unavailable until the project is restored.
- Instructor rights apply to a whole course: an instructor of one section can change the access settings of the other sections.
- Editing a late policy or due date after grading changes the grades that students see.
- Deleting an activity leaves the students' uploaded files in storage.
- Notification read state is stored per browser.
- Attendance, messaging, discussion forums and email notifications are not implemented.

The audit lists these and the remaining findings with their locations and recommended fixes.

## Future Development

Planned improvements, none of which exist yet: attendance, upload forms for readings and videos, email notifications, stored late penalties, database-backed notification state, and a continuous integration workflow.

## Author

Developed by Eryza Mae C. Imatong.
