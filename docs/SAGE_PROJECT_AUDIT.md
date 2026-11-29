# SAGE

*Project Completion Audit*

**Prepared by:** Eryza Mae C. Imatong

**Documentation date:** 29 November 2026

---

## 1. Summary and Verdict

### 1.1 Verdict

**MOSTLY COMPLETE.**

The core functions of Sage work end to end for all three roles. In a real browser, against a real Supabase project, an instructor created modules and uploaded a 61-slide PDF deck, published an assignment and a ten-question timed quiz, and posted an announcement. Students joined with a class code and passcode, read the slides, took the quiz, turned in work and received grades. The instructor graded with a rubric and exported the gradebook, and an administrator invited and re-assigned accounts. The production build, type check and lint pass. The database has row-level security on every table.

The verdict is not COMPLETE for three reasons. Several functions that a general LMS offers are not implemented, most visibly attendance. One security issue, a demo passcode in the repository (finding F-02), was found and fixed before the repository was made public. And the application has medium-severity issues in performance, data handling and dependencies that do not stop use but should be resolved (section 5).

### 1.2 Main Findings

| ID | Severity | Finding |
| --- | --- | --- |
| F-02 | High | A demo class passcode was committed in a migration and in Git history, and it opened seven seeded classes whose class codes are public. Fixed on 29 November 2026 |
| F-01 | High | The free-tier database pauses after inactivity and takes the whole application down until it is restored |
| F-03 | Medium | The server code runs in the US East region while the database is in Singapore, which makes form actions take 4 to 8 seconds |
| F-04 | Medium | A form can stay on its pending label on a local production server (Node.js 24) |
| F-05 | Medium | Production dependencies carry five known vulnerabilities (two high), none critical |

The complete list is in section 5.

### 1.3 What Was Changed During the Audit

The audit made small changes to the application and added the browser tests. No feature was redesigned.

- The module label on the course page shows the module's own number (Module 4 shows M4) instead of its position in the list, which matches the upload and activity forms (F-14).
- The side panel of the slide viewer no longer overflows when a file name is long (F-21).
- The migration that seeds class passcodes no longer contains a known passcode. It now generates a random one. This changes only new installations. On 29 November 2026 the passcodes of the seven live sample classes were replaced with random values, so the old passcode opens nothing (F-02).
- Next.js was updated from 15.5.28 to 15.5.29 while investigating finding F-04.
- Playwright was added as a development dependency, with an `npm run test:e2e` script and the tests in `tests/e2e`.
- ESLint now ignores the generated `playwright-report` and `test-results` folders, which otherwise produced thousands of unrelated warnings.

## 2. Scope and Method

The audit covered the source code in the repository, the SQL migrations, the hosted Supabase project and the deployed Vercel site. It was carried out on 28 and 29 November 2026 on Windows 11 with Node.js 24.18.1 and Chromium installed by Playwright 1.65.1.

The method had five parts. The code was read to list the pages, actions and database objects. The project was type-checked, linted and built. The signed-out pages and a full three-role workflow were run in a browser with Playwright. The database was inspected through its catalog tables and the Supabase advisors. Finally, the repository and its Git history were scanned for secrets and personal data.

The browser workflow ran against the real class INTE 301, section BSIT 3-3, with fictional demonstration accounts: one administrator, one instructor and three students. For that run the section was temporarily taught by the demonstration instructor, its class code and passcode were set to demonstration values, and its sample modules were replaced by the single module Module 4: System Architecture Modeling. The original values were backed up first. Nothing in this document was marked as tested unless it was run.

## 3. Verification Evidence

### 3.1 Build, Type Check and Lint

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npx tsc --noEmit` | Passed with no errors |
| Lint | `npm run lint` | Passed with no warnings |
| Production build | `npm run build` | Passed. 28 route entries. The largest page loads 151 kB of JavaScript, and the shared bundle is 103 kB |
| Source size | | About 7,000 lines of TypeScript and CSS in `src`, and 1,400 lines of SQL in eight migrations |
| Unfinished markers | Search for TODO, FIXME and similar | None found in the source or migrations |

### 3.2 Browser Tests

The signed-out tests use no accounts and create nothing. The workflow tests sign in as the demonstration accounts and change data, so they run only against test data.

**Signed-out tests** (project `public`, no accounts, nothing created)

| Test | What it checks | Result |
| --- | --- | --- |
| Home page | A signed-out visitor is sent to the sign-in page | Passed |
| Protected page | A protected address redirects to sign-in and remembers the destination | Passed |
| Wrong credentials | The error message appears, the email is kept and the password is cleared | Passed |
| Show password | The option reveals the typed password | Passed |
| Student sign-up | Student number pattern, a weak password rejected by the server, typed values kept | Passed |
| Instructor sign-up | An address that is not on the invite list is refused | Passed |
| Public pages | Forgot password and privacy pages load, and an unknown address asks for sign-in | Passed |
| Security headers | Frame, content type, referrer, HSTS and no `X-Powered-By` | Passed |
| Phone width | The sign-in page does not scroll sideways at 390 pixels | Passed |

**Role workflow** (project `workflow`, class INTE 301 section BSIT 3-3, fictional accounts, 11 tests, 6.6 minutes)

| Test | What it checks | Result |
| --- | --- | --- |
| Instructor opens the class | Class list, create-class form, course page with one module, class code read from the People tab, passcode changed | Passed |
| Instructor creates content | Upload of a 61-slide, 11.8 MB PDF, an assignment with a rubric, a 10-question timed quiz, an announcement | Passed |
| Students join | A wrong passcode is refused with one generic message, the right code and passcode enroll three students | Passed |
| Student work | Slide viewer opens at slide 17, the quiz is taken once (8 of 10) and cannot be started again, a file is turned in, unsubmitted and turned in again, a second student turns in text | Passed |
| Grading | Dashboard shows work waiting, rubric grading with feedback for two students, CSV download contains both | Passed |
| Student results | Dashboard, activities, feedback, Grades with GWA, Calendar, notifications, search and settings | Passed |
| Access by role | A student cannot open administration, grading, upload, activity creation or class creation, and cannot download the gradebook. An instructor cannot open administration or the Grades page | Passed |
| Administration | An invite is added and removed, a role is changed and changed back, the account list is filtered | Passed |
| Phone layout | Dashboard, menu, course page and Grades without sideways page scroll | Passed |
| Dark theme | The dashboard renders in the dark theme | Passed |
| Create a class | A throwaway class is created and its page opens. It was removed afterwards | Passed |

The workflow tests include a recovery step for finding F-04: when a form stays on its pending label, the test reloads the page once and checks that the data was saved. During the audit, several earlier runs failed for reasons that were mistakes in the tests, not in Sage, and were corrected: a wrong element type for the Start quiz control, selectors that matched the access controls of two sections, and time limits that were too short for a remote database. A run was also interrupted when the computer went to sleep.


### 3.3 Database and Security Checks

| Check | Result |
| --- | --- |
| Row-level security on public tables | 16 of 16 tables enabled, with 33 policies |
| Row-level security on private tables | 4 of 4 enabled with no policies, so the API cannot read them |
| Storage policies | 6 policies. Both buckets are private, with limits of 50 MB (slides) and 25 MB (submissions) |
| Service-role key in the code | Not used anywhere in `src` |
| Supabase advisors, security | Three kinds of warning. Fourteen functions run with elevated rights and are callable by signed-in users, and one of them, `instructor_invited`, by anyone. All check the caller inside. Leaked password protection is disabled (F-09) |

### 3.4 Dependency Audit

`npm audit --omit=dev` reports five vulnerabilities in packages that ship with the application: two low, one moderate and two high, none critical.

| Package | Severity | Path | Fix |
| --- | --- | --- | --- |
| next | Moderate | Direct dependency | Next.js 16.4.6, a major upgrade |
| postcss | High | Nested inside next | Same as above |
| sharp | High | Optional dependency of next | `npm audit fix` |
| @supabase/supabase-js and @supabase/auth-js | Low | Direct and nested | `npm audit fix`, within the allowed version range |

The application does not import `next/image` and does not process untrusted CSS, so the code gives no direct path to the postcss and sharp issues. The built-in `/_next/image` endpoint of Next.js is still present by default.

## 4. Feature Coverage

The brief for this audit listed twelve areas of an LMS. The table states what exists in the implementation and how it was verified.

| Area | Status | Evidence |
| --- | --- | --- |
| Student management | Partial | Accounts, rosters per section and removal of a student exist and were tested. There is no student records module beyond the account and the roster |
| Teacher management | Partial | An administrator invites instructors and changes roles, tested in the browser. There is no separate teacher record |
| Class and section management | Complete | Creating a class, copying the class code, changing the passcode and code, closing joining and removing students. The create form was exercised in a browser, and the passcode change was exercised in the workflow |
| Subject and course management | Partial | Courses are created with a class. No page edits a course's title, units or description afterwards, although the database permits it |
| Learning materials | Partial | PDF slides were uploaded and viewed. PowerPoint upload is implemented but was not run. Reading, video and link materials have no upload form |
| Assignments and activities | Complete | Assignment, lab and discussion types. Publishing, file and text submission, resubmission before grading, editing and deletion. Creation, submission and resubmission were tested. Edit and delete were not run in the browser |
| Quizzes and assessments | Complete | Ten-question quiz with a timer, one attempt, server-side grading and review, tested. Multiple choice only |
| Grade management | Complete | Rubric scoring, feedback, late penalty, Grades page with GWA and the CSV export, tested |
| Attendance management | Not implemented | No table, page or function |
| Announcements and notifications | Complete | Posting to all sections or one, and the notification list, tested. There are no email notifications |
| Student progress tracking | Partial | The Grades page shows standing per course for the student. Instructors see per-activity status. There is no cross-activity progress view for instructors |
| Dashboards and reports | Partial | Dashboards for all roles were tested. Reports are limited to the per-activity CSV export |

## 5. Findings

Severity follows the definitions: Critical means data exposure or a blocked core function, High means a core task fails or a serious exposure exists, Medium means friction or risk with a workaround, and Low means polish. No Critical finding was identified.

### 5.1 High

**F-02. Demo passcode in the repository and in Git history.** Location: `supabase/migrations/20261104000000_enrollment_and_activities.sql`, in the statement that seeds a passcode for every section, and the commit that added it. The seeded passcode still opens all seven BSIT 3-1 sections of the sample course load. Their enrollment is open, and their class codes appear in the README and in the migrations. Impact: once the repository is public, any person who creates a student account could join those classes and read their content. Resolution: set a new passcode on each of the seven sections, replace the literal in the migration with a generated value, and keep the new passcodes out of the repository. Because rotating the passcode makes the old value useless, rewriting Git history is not necessary. Status: resolved on 29 November 2026. The seven passcodes were replaced with random values that nobody knows, and a check against the stored hashes showed that none of the eight classes still accepts the old passcode. The old value remains in the Git history but opens nothing. An instructor who takes over a sample class sets a known passcode on its People tab.

**F-01. Free-tier database pauses after inactivity.** Location: the Supabase project settings, not the code. On 19 November 2026 the site was down because the project had been paused; the pages loaded but sign-in and every data request failed. The project was restored from the Supabase tools and no data was lost. Impact: the application is unavailable until someone restores the project. Resolution: use the site at least weekly, add a scheduled request, or move to a paid plan. The documentation explains how to restore the project.

### 5.2 Medium

| ID | Finding | Location | Impact | Resolution |
| --- | --- | --- | --- | --- |
| F-03 | The function region is the US East default (`iad1`) while the database is in Singapore. The response header shows `sin1::iad1`. Form actions on the live site took 4 to 8 seconds in a repeated test, against 1.5 seconds locally | Vercel project settings. No `vercel.json` | Every page and action crosses the Pacific several times. Pages feel slow for users in the Philippines | Set the function region to Singapore (`sin1`) in the Vercel project or in `vercel.json`, then redeploy |
| F-04 | On a local production server running Node.js 24.18.1, a form that calls a server action often stays on its pending label although the action succeeded. In a repeated test it occurred in 5 of 6 attempts locally and 0 of 6 on the live site. Seen with the join, add module and passcode forms | Forms that use `useActionState`, for example `courses/forms.tsx` | A local user must reload to see the result. The live site was not affected in the test | Develop on a Node.js LTS release, add an `engines` field, and retest. The cause was not isolated. The browser tests reload and record the state when it occurs |
| F-05 | Five known vulnerabilities in production dependencies (section 3.4) | `package.json`, `package-lock.json` | No direct path was found in the code, but the packages are bundled | Run `npm audit fix` for the Supabase packages and plan an upgrade to Next.js 16 |
| F-06 | Deleting an activity does not delete the students' uploaded files. The delete action asks storage to remove them, but the storage policy lets only the file's owner delete it | `teach/activities/actions.ts` (`deleteActivity`), storage policy in `20261101000000_init.sql` | Orphaned files stay in storage and count against the quota. Found by code review and not run in the browser | Remove the files from a database function with elevated rights, or add a policy that lets the course's instructors delete them |
| F-07 | The late penalty is calculated when a grade is shown, from the activity's current late policy and due date. The stored score is the raw score | `lib/activities.ts`, `grades/page.tsx`, `updateActivity` | Editing the late policy or due date after grading changes the grades that students see | Store the penalised score at grading time, or lock those fields once work is graded |
| F-08 | Instructor rights are per course. The People tab of one section showed the access controls of the other section of the same course, and the database allows the change | `private.teaches_course`, `courses/[id]/page.tsx` | In a course shared by several instructors, any of them can change the code, passcode and roster of all sections | Check the section's own instructor in the access functions |
| F-09 | Leaked password protection is disabled, as the Supabase advisor reports. The Site URL, redirect URLs and email settings cannot be read with the tools used and were not verified | Supabase Authentication settings | Compromised passwords are accepted. Misconfigured links break confirmation and reset emails | Enable the protection if the plan allows it, and verify the other settings in the dashboard |

### 5.3 Low

| ID | Finding | Location | Resolution |
| --- | --- | --- | --- |
| F-10 | Activity creation uses several separate writes and removes the activity if a later write fails | `teach/activities/actions.ts` (`createActivity`) | Move it into one database function |
| F-11 | Which notifications were seen is stored in the browser, so it differs per device | `components/notification-bell.tsx` | Store it in the database |
| F-12 | `.env.example` mentions `CLOUDCONVERT_API_KEY`, which no code reads, and the `materials.pdf_path` column is read but never written | `.env.example`, `courses/[id]/materials/[materialId]/page.tsx` | Remove the variable and the column, or finish the conversion feature |
| F-13 | There are no unit tests and no continuous integration workflow. `package.json` has no `engines` field | Repository root | Add a CI job that runs lint, build and the public browser tests |
| F-14 | The module label on the course page used the list position instead of the module number | `courses/[id]/page.tsx` | Fixed during the audit |
| F-15 | The GitHub repository is not connected to Vercel, so deployments are manual | Vercel project settings | Connect the repository |
| F-16 | Every commit in the history carries the author's personal email address, which becomes public with the repository | Git history | The author chose to keep the history as it is. Setting a GitHub no-reply address protects future commits only |
| F-17 | No course page edits a course's title, units or description after creation | `courses/` | Add an edit form |
| F-18 | Accessibility was checked only through the color contrast review that preceded this audit and through visible labels in the browser tests. No screen reader test, keyboard-only test, automated accessibility scan or tablet-width test was run | | Run an automated scan and a keyboard test |
| F-19 | Quiz labels read "1 points" and "1 pts" for a single point | `quiz-runner.tsx`, `activities/[id]/page.tsx` | Use the singular for one point |
| F-20 | After a wrong passcode the join form clears the class code that the student typed | `courses/forms.tsx` (`JoinClassForm`) | Keep the entered code, as the sign-in and sign-up forms do |
| F-21 | The side panel of the slide viewer overflowed the screen when the file name was long, which cut off the speaker notes and the download card | `components/slide-viewer.tsx` | Fixed during the audit |

## 6. Technical Review

**Architecture.** The application follows a clear split: server components read data, server actions write it, and all access control is expressed once, in the database. The code is organized by feature under `src/app`, with shared logic in `src/lib` and shared interface elements in `src/components`. Files are small, the largest being about 350 lines. Types are strict and the code type-checks without errors.

**Security.** Passcodes are hashed with bcrypt and are not reachable through the API. Quiz answer keys are hidden from students until they submit. The application never uses the service-role key. The responses carry security headers: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, a referrer policy, a permissions policy and HSTS, and the `X-Powered-By` header is removed. The signed-out tests confirm these headers. The `redirect after sign-in` value accepts only paths on the same site. The CSV export escapes values that begin with formula characters.

**Error handling.** Forms return readable messages and keep what the user typed. The application has designed not-found, error and loading pages.

**Performance.** The first-load JavaScript is between 103 kB and 151 kB per page. The main cost is the distance between the server and the database (F-03).

**Responsiveness.** Sign-in, the student dashboard, the course page and the Grades page were checked at 390 pixels wide, with no horizontal page scroll. Tablet width was not tested.

## 7. User Experience Review

A first-time user meets a sign-in page with a clear path to create an account. The Student and Instructor choice explains what each needs, and failed forms keep their values. The dashboards state what needs attention: assignments due in seven days for students, and submissions waiting for grading for instructors. Empty states say what to do next, for example the join prompt for a student with no class.

Navigation is consistent. The same sidebar, top bar and breadcrumbs appear on every page, and the menu differs only by role. Deleting a module, a post, a student, slides or an activity asks for confirmation first. The quiz runner states the time limit before the quiz starts and shows a countdown.

Weaker points are the missing edit form for a course (F-17), the notification state that differs per browser (F-11), and the slow response times in production (F-03).

## 8. Deployment Readiness

| Item | Status |
| --- | --- |
| Production build | Passes |
| Environment variables | Two public variables, documented in `.env.example`. Secrets are not required |
| Database connection | Works. Verified through the signed-in workflow and the live site |
| External services | Supabase and the Microsoft Office web viewer. Email depends on the Supabase sender, which is limited |
| Deployment instructions | Present in the README and in the documentation |
| Dependence on local configuration | None found. The application builds from the repository and the two variables |
| Operational risk | The free database pauses after inactivity (F-01). The function region mismatch (F-03) |
| Deployed site | https://sage-lms-cyan.vercel.app answered the sign-in page and redirected signed-out visitors, checked on 29 November 2026 |

## 9. Repository Review

The repository https://github.com/eryzaimatong/sage-lms had two branches, main and setup/foundation, and eleven commits when it was reviewed, and it was private.

| Check | Result |
| --- | --- |
| Environment files in the history | Only `.env.example`, which holds placeholders. `.env.local` was never committed and is ignored |
| Keys and tokens in the history | No service-role key, access token, private key or cloud token. The one match for a JSON web token pattern was a package integrity hash |
| Passwords in the history | One: the seeded demo passcode (F-02). It was rotated and no longer works |
| Personal data in the files | No student records or email addresses. The author's name is intended |
| Personal data in commit metadata | The author's personal email address on every commit (F-16) |
| Uploaded files and exports | None in the repository. `.vercelignore` keeps `.env` files out of deployments |
| Large or private assets | None. The only binary assets are fonts, one demonstration PDF, the screenshots and the test fixtures |
| `.gitignore` | Covers dependencies, build output, environment files, test output and private test inputs |

F-02 was resolved before publication. Two older Word files in `docs`, dated 1 November and marked as version 0.1 before testing, are not tracked and were left untouched.

## 10. Limitations of This Audit

- The workflow ran against one class with fictional accounts. Real students, real class sizes and concurrent use were not tested.
- PowerPoint (.pptx) upload and the Office web viewer were not run. Only PDF slides were uploaded.
- Editing and deleting an activity, closing a class to new students, removing a student, scheduling a module opening and the forgot-password email were not run in the browser.
- Sending email was not tested, so confirmation and reset messages were not observed.
- Supabase Authentication settings other than leaked password protection could not be read.
- A first installation of the database from the migrations on an empty project was not run.
- Only Chromium was used. Other browsers, tablet widths and assistive technology were not tested.
- Performance was measured only through the timing of a few requests, not through a load test.

## 11. Recommendations

1. Set known passcodes on the sample classes when an instructor takes each one over (People tab), because they now have random passcodes.
2. Set the Vercel function region to Singapore (F-03), then redeploy and measure again.
3. Prevent the free-plan pause (F-01) by regular use or a paid plan, and enable leaked password protection (F-09).
4. Run `npm audit fix` and plan the upgrade to Next.js 16 (F-05).
5. Decide how late penalties are stored (F-07), and fix the storage cleanup on activity deletion (F-06).
6. Add attendance and the edit form for courses, then run the browser tests in continuous integration (F-13).
