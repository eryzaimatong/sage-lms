# Browser tests

End-to-end tests for Sage, written with Playwright. They drive a real browser against the running application.

## Setup

```powershell
npm install
npx playwright install chromium
```

The tests start the production build with `npm run start`, so build first with `npm run build`. To test a site that is already running, set `SAGE_BASE_URL` to its address and the tests will not start a server.

## Signed-out tests

```powershell
npm run test:e2e -- --project=public
```

These tests open only public pages: sign-in, sign-up, password reset, the privacy notice, redirects for signed-out visitors, the security headers and the phone layout. They need no accounts and create nothing.

## Role workflow

```powershell
npm run test:e2e -- --project=workflow
```

The workflow signs in as an administrator, an instructor and three students, and runs a class from start to finish: set the passcode, upload slides, create an assignment and a quiz, post an announcement, join with the code and passcode, read the slides, take the quiz, turn in work, grade it, export the CSV, check the grades, calendar, notifications and search, check that each role reaches only its own pages, and administer accounts. It also checks the phone layout and the dark theme.

The workflow **changes data**. Run it only against a test Supabase project or against accounts and a class that you can reset. The class must already exist, be taught by the instructor account, and have one module.

| Variable | Meaning | Default |
| --- | --- | --- |
| `SAGE_E2E_PASSWORD` | Password shared by all test accounts | Required |
| `SAGE_E2E_ADMIN` | Email of an administrator account | Required |
| `SAGE_E2E_INSTRUCTOR` | Email of the instructor who teaches the class | Required |
| `SAGE_E2E_STUDENTS` | Three student emails, separated by commas | Required |
| `SAGE_E2E_COURSE` | Course code | `DEMO 101` |
| `SAGE_E2E_COURSE_TITLE` | Course title | `Introduction to Computing` |
| `SAGE_E2E_SECTION` | Section name | `BSIT 1-1` |
| `SAGE_E2E_MODULE` | Title of the module that holds the content | `Computer systems` |
| `SAGE_E2E_PASSCODE` | Passcode that the test sets and the students use | `Demo-Pass-101` |
| `SAGE_E2E_SLIDES` | Path of the PDF to upload | `fixtures/demo-lesson-1.pdf` |
| `SAGE_E2E_SLIDES_TITLE` | Title for the uploaded slides | `Lesson 1 · What is a computer system?` |
| `SAGE_E2E_SLIDE_FOCUS` | Slide shown in the viewer screenshot | `2` |
| `SAGE_E2E_QUIZ` | Path of a quiz JSON file | `fixtures/sample-quiz.json` |
| `SAGE_E2E_CREATE` | Set to `1` to also create a throwaway class named ZZ TEST 999 | Off |
| `SAGE_SCREENSHOTS` | Set to `1` to save documentation screenshots to `docs/assets/screenshots` | Off |

A quiz file has a `title`, a `timeLimit` in minutes, a list of `wrong` question numbers that the test student answers incorrectly on purpose, and `questions`, each with `prompt`, `choices` (two to four), `answer` (the index of the correct choice) and `why`.

The class code is read from the People tab, so the test works with any class code. Passcodes are never read, because they are stored as hashes. The test sets the passcode itself.

## Notes

- The tests wait for each page to settle before typing. If a form stays on its pending label after a successful action, the test reloads once and records a `known-issue` annotation. This behavior is described in `docs/SAGE_PROJECT_AUDIT.md`.
- Screenshots mask any email address outside `example.edu`.
- Put private inputs, such as a real class's slides or quiz, in `tests/e2e/private/`. That folder is ignored by Git.
- `fixtures/make-fixtures.mjs` regenerates the sample PDFs.
