# SAGE

*Complete Project Documentation & User Guide*

**Prepared by:** Eryza Mae C. Imatong

**Documentation date:** 29 November 2026

---

## 1. Project Overview

### 1.1 What Sage Is

Sage is a web-based learning management system (LMS) for a college course load. Instructors publish slide decks, quizzes and assignments for their classes. Students join a class with a class code and a passcode, read the slides in the browser, take quizzes, turn in work and follow their running grades. Administrators manage accounts and decide who may sign up as an instructor. The application runs in a desktop or mobile browser and offers a light and a dark theme.

The system was developed as a course project in Systems Integration and Architecture 1 (INTE 301). It covers three areas that the project brief named: the learning management functions (classes, modules, announcements, enrollment), presentations (slides that open in the browser), and activities (assignments, labs, discussions and timed quizzes with grading).

The screenshots in this document were captured from the running application with Playwright. They show one class, INTE 301 Systems Integration and Architecture 1, section BSIT 3-3, which has a single module, Module 4: System Architecture Modeling. All people shown in the screenshots are fictional demonstration accounts.

### 1.2 Purpose and Objectives

The purpose of Sage is to give each class one place for its lessons, announcements, deadlines and grades. The project has the following objectives.

- Give instructors a way to publish lessons and activities by module, and to schedule when a module opens.
- Let students read PDF and PowerPoint slides in the browser without installing software.
- Restrict enrollment to people who hold both the class code and the class passcode.
- Collect student work, grade it with a rubric and return feedback, and grade multiple-choice quizzes automatically on the server.
- Show students a running percentage per course, its 1.00 to 5.00 equivalent and a unit-weighted general weighted average (GWA).
- Enforce access rules in the database, so that each person can read and change only the records that belong to their role and classes.

### 1.3 Problem Addressed

In a typical class, lesson files, announcements, deadlines and submissions are spread across chat groups, shared drives and email. Students must search several places to learn what is due, instructors compute grades by hand, and nothing prevents an outsider from joining a shared group. Sage replaces these channels with a single application in which the class roster, content and grades are tied together and protected by sign-in.

### 1.4 Intended Users

The system supports three roles. The role of an account is decided by the database at sign-up and can be changed only by an administrator.

| Role | How the role is obtained | Main tasks |
| --- | --- | --- |
| Student | Default for every new account | Join classes, read slides, take quizzes, turn in work, view grades and the calendar |
| Instructor | Sign up with an email address that an administrator has invited | Create classes, manage modules, upload slides, create activities, grade work, post announcements |
| Administrator | Invited as administrator, or set once in the database for the first administrator | Invite instructors and administrators, change roles, review all accounts. Administrators also have the instructor menu |

### 1.5 Educational Context

Sage is configured for the Philippine higher education setting. Times are shown in Philippine time (Asia/Manila). Student numbers follow the pattern `2024-01494-MN-0`. Grades use the 1.00 to 5.00 equivalent scale, with 75 percent as the passing mark. A privacy notice that refers to the Data Privacy Act of 2012 (Republic Act 10173) is shown at sign-up, and consent is required before an account is created.

The database migrations also load a sample course load for one block (BSIT 3-1, first semester, academic year 2026 to 2027) so that the application is not empty on first use. A school that adopts Sage would replace these sample courses with its own.

### 1.6 Scope and Current Status

The project audit (SAGE_PROJECT_AUDIT) rates the application MOSTLY COMPLETE. Every workflow described in this document was exercised in a browser, with the exceptions listed in the audit. Functions that a general-purpose LMS may offer but that Sage does not implement are listed in section 2.9, so that they are not mistaken for available features.

## 2. Features and Capabilities

### 2.1 Feature Summary

| Feature | Status | Where to find it |
| --- | --- | --- |
| Sign up, sign in, sign out | Complete | Sign-in and sign-up pages |
| Password reset by email | Complete | Forgot password link on the sign-in page |
| Profile and password settings | Complete | Settings |
| Role assignment by invite | Complete | Administration |
| Create a class with code and passcode | Complete | Classes, New class |
| Join a class | Complete | My courses |
| Class access controls (new code, new passcode, close joining, remove student) | Complete | Course page, People tab |
| Modules with scheduled opening | Complete | Course page, Modules tab |
| Announcements to all sections or one section | Complete | Course page, Announcements tab |
| Slide upload and in-browser viewer | Complete for PDF. PowerPoint opens in the Microsoft Office web viewer | Materials, course page |
| Assignment, lab and discussion activities | Complete | New activity, Activities |
| Timed multiple-choice quizzes with automatic grading | Complete | New activity, Activities |
| Rubric grading with feedback and late penalty | Complete | Submissions |
| Gradebook CSV export | Complete | Submissions |
| Grades, equivalents and GWA | Complete | Grades |
| Calendar of deadlines and module openings | Complete | Calendar |
| Notifications | Partial: the read state is stored per browser | Bell in the top bar |
| Search | Complete | Search box in the top bar |
| Account administration | Complete | Administration |
| Reading, video and link materials | Partial: shown in modules, but there is no upload form for them | Course page |
| Attendance, messaging, discussion threads | Not available | None |

### 2.2 Accounts and Access

A new person creates an account with a full name, an email address, a password of at least eight characters that includes a letter and a number, and consent to the privacy notice. Students also enter a student number. Signing in uses the same email address and password. Supabase Auth issues the session, and the application keeps it in a cookie that is refreshed on each request. A visitor who is not signed in is sent to the sign-in page and, after signing in, returns to the page that was originally requested.

The role is never taken from the sign-up form. A database trigger assigns the role when the account is created: an email address on the invite list becomes an instructor or administrator, and every other address becomes a student. The instructor option on the sign-up page therefore checks the invite list first and refuses addresses that are not on it, so that an uninvited instructor does not silently become a student.

A forgotten password is recovered by an emailed link that opens a page for choosing a new password. The response is the same whether or not the address has an account, so that the page cannot be used to discover which addresses are registered. Account details are changed in Settings, where changing the password requires the current password.

*Limitations:* the email messages are sent by Supabase. The built-in sender is rate-limited and intended for testing, so a deployment for a real class should configure its own mail service (see section 9).

### 2.3 Classes and Enrollment

An instructor creates a class by entering a course code, title, units, section, schedule, room and a class passcode of at least six characters. If the course code already exists and no other instructor runs it, the instructor is assigned to it and keeps its existing content. Each section has a six-character class code. A student joins by entering the class code and the passcode together.

Enrollment is protected in four ways. Passcodes are stored only as bcrypt hashes in a database schema that the application programming interface cannot reach. A wrong class code and a wrong passcode produce the same message, so codes cannot be probed. After five wrong attempts in fifteen minutes a student must wait before trying again. An instructor can close a class to new students, and can remove a student from a section.

*Limitations:* access controls are granted per course. Any instructor assigned to a section of a course can change the code, passcode and roster of every section of that course.

### 2.4 Course Content

A course is organized into modules. An instructor can add a module with a title and an optional opening time, rename it, and delete it when it has no slides or readings. The activities of a deleted module stay in the course, outside any module. Before its opening time a module appears as locked to students. A module contains materials (slides) and activities. Announcements are posted from the Announcements tab to all sections or to one section, and the author can delete them.

### 2.5 Slides

Instructors upload a `.pptx` or `.pdf` file of up to 50 MB from the browser directly to a private storage bucket. The instructor chooses the course and module, and whether the slides are visible right away, on a given date, or saved as a draft. The instructor also decides whether students may download the original file.

PDF decks are drawn by Sage's own viewer, which uses the pdf.js library. The viewer shows thumbnails, previous and next buttons, arrow-key navigation, a full-screen mode and a link to download the original. PowerPoint decks open in the Microsoft Office web viewer through a link that expires after one hour. For PowerPoint files, Sage reads the slide count and the speaker notes from the file on upload and shows the notes beside the slides.

*Dependencies:* the Office web viewer requires that Microsoft's service can reach the signed link. *Limitations:* speaker notes are shown for PowerPoint files only, and the PowerPoint rendering is controlled by Microsoft.

### 2.6 Activities

Four activity types are available. Assignments, labs and discussions accept files and written text from students and are graded by the instructor. Quizzes consist of multiple-choice questions with two to four choices each, a correct answer, an explanation and a point value.

An instructor sets the title, instructions, module, due date, sections that receive the activity, and, for non-quiz activities, a late policy of 10 percent per day, 5 percent per day, none, or no late work accepted. A quiz has a time limit in minutes instead. An activity can be published at once or saved as a draft, and later unpublished.

Students start a quiz once and have one attempt. The timer runs on the server from the moment the quiz is started, so leaving the page does not stop it. Answers left blank count as wrong, and the quiz is submitted automatically when time runs out. The server grades the answers, and the student sees the correct answers and explanations only after submitting. A quiz cannot be started after its due time.

After an activity has been created, its points, rubric and questions are locked so that existing grades stay valid. Its title, instructions, module, due date, late policy and time limit can be edited, and an activity can be deleted after typing a confirmation.

*Limitations:* quiz answers that are not yet submitted are kept in the browser, so switching devices during a quiz loses them. The timer and the attempt are kept on the server.

### 2.7 Grading, Grades and Export

The Submissions page lists the activities of the instructor's classes with the number of students who are waiting to be graded. For each activity it lists every student with the section, the time of submission, the status and the score. The grading screen shows the student's work, one score field per rubric criterion, a feedback box, and a notice when a late penalty applies. "Save and next" grades the student and opens the next one. Quiz scores are set automatically and can be adjusted. A gradebook for each activity can be downloaded as a CSV file.

Students see their running grade for each course on the Grades page. The percentage is the sum of graded points, with late penalties applied, divided by the possible points of graded work. The percentage is converted to the 1.00 to 5.00 scale, and the GWA is the average of the course equivalents weighted by units. Courses with no graded work are not counted. Work that has not been graded yet does not lower the percentage.

*Limitations:* the late penalty is calculated when a grade is displayed, from the activity's current late policy and due date. Editing those fields after grading therefore changes the grade that students see.

### 2.8 Calendar, Notifications, Search and Administration

The Calendar page shows a month view of due dates and module openings in Philippine time, with a list of what is coming up in the month. The bell in the top bar lists recent announcements and, for students, newly graded work and work due within two days. For instructors it lists work that was turned in during the last seven days. Which items have been seen is remembered in the browser. The search box finds courses, slides and activities within the user's own classes.

The Administration page, which only administrators can open, shows the number of students, instructors, administrators, courses and classes. It lets an administrator invite an email address as instructor or administrator, remove an invite, search and filter all accounts, and change a role. The database refuses to remove the last administrator.

### 2.9 Functions That Are Not Implemented

The following functions are not part of the current version. They are listed because an LMS often offers them.

| Function | Current state |
| --- | --- |
| Attendance management | Not implemented |
| Direct messages or chat | Not implemented. Announcements are one-way |
| Threaded discussion forums | Not implemented. A discussion activity is a written response graded by the instructor |
| Uploading reading, video and link materials | The database and course page support them, but the upload form accepts slides only |
| Student and teacher records management beyond accounts | Not implemented. The Administration page manages accounts and roles |
| Reports and analytics | Not implemented beyond the Grades page and the per-activity CSV export |
| Email notifications for grades and deadlines | Not implemented. Notifications appear in the application only |

## 3. User Guide

### 3.1 Getting Started

#### Opening Sage

Open the address of the deployed site in a current version of Chrome, Edge, Firefox or Safari. The production site for this project is https://sage-lms-cyan.vercel.app. If the page shows a database connection error, the free-tier database may have paused after a period of inactivity (see section 10).

![The sign-in page](assets/screenshots/sage-login.png)

*Figure 1. The sign-in page with the email and password fields, the show-password option and the forgot-password link.*

#### Creating an Account

1. On the sign-in page, choose Create an account.
2. Choose Student or Instructor at the top of the form. Choose Instructor only if an administrator has invited your faculty email address.
3. Enter your full name. Students also enter their student number in the format 2024-01494-MN-0.
4. Enter your email address and a password of at least eight characters that includes a letter and a number.
5. Select the consent box, after reading the privacy notice, and choose Create student account or Create instructor account.
6. If the site asks for email confirmation, open the link that was sent to your address, then sign in.

If a field is wrong, the form keeps what you typed and explains the problem. The password is the only field that must be typed again.

![The sign-up form for students](assets/screenshots/sage-signup.png)

*Figure 2. The student sign-up form. The student number field has a format hint.*

![The sign-up form for instructors](assets/screenshots/sage-signup-instructor.png)

*Figure 3. The instructor sign-up form. The student number is not requested, and the email must be on the invite list.*

#### Signing In, Signing Out and Resetting a Password

To sign in, enter the email address and password and choose Sign in. Select Show password to check what was typed. To sign out, choose Log out at the bottom of the sidebar.

To reset a forgotten password, choose Forgot password on the sign-in page, enter the email address, and open the link in the message. The link works once and expires after an hour. On the page that opens, type the new password twice.

![The forgot password page](assets/screenshots/sage-forgot-password.png)

*Figure 4. The forgot password page.*

#### Settings and Theme

Choose your name in the top bar, or Settings in the sidebar, to change your full name, student number or program, or to change your password. Changing the password requires the current password. Choose Dark mode in the sidebar to switch themes. The choice is remembered by the browser.

![Settings](assets/screenshots/sage-settings.png)

*Figure 5. The Settings page with the profile and password forms.*

#### Notifications and Search

The bell in the top bar opens the list of recent items. A dot on the bell shows that something new has arrived since the list was last opened in this browser. The search box searches courses, slides and activities in your classes.

### 3.2 Student Guide

#### Joining a Class

1. Choose My courses in the sidebar.
2. In the Join a class box, type the class code and the class passcode that your instructor gave you.
3. Choose Join class. The class code is not case-sensitive. The passcode is.
4. The course page opens when the join succeeds. A wrong combination shows a message that does not say which of the two is wrong.

After five wrong attempts within fifteen minutes, joining is blocked for a while. Ask the instructor to confirm the code and passcode.

![A student's dashboard before joining a class](assets/screenshots/sage-student-dashboard-empty.png)

*Figure 6. The dashboard of a student who has not joined a class. The Join a class button leads to My courses.*

![A wrong passcode](assets/screenshots/sage-student-join-error.png)

*Figure 7. The message shown for a wrong passcode.*

#### The Dashboard and My Courses

The dashboard greets the student and reports how many activities are due in the next seven days. It lists the student's courses, the latest announcements and a Due soon panel. My courses lists the joined classes as cards, with the course code, title, section, instructor and schedule.

![The student dashboard](assets/screenshots/sage-student-dashboard.png)

*Figure 8. The student dashboard with courses, announcements and the Due soon panel.*

![My courses](assets/screenshots/sage-student-courses.png)

*Figure 9. My courses, with the Join a class box and the class card.*

#### Reading Course Content

Open a class from My courses. The course page has four tabs. Modules lists the lessons. Announcements shows posts from the instructor. People lists the instructor and classmates. About shows the description, units and schedule. A module that has not opened yet is marked Locked.

![The course page as a student sees it](assets/screenshots/sage-student-course-modules.png)

*Figure 10. The course page with Module 4, its slides and its activities.*

To read slides, choose the slides in a module. In the viewer, use the arrow buttons or the left and right arrow keys, choose a thumbnail to jump to a slide, and choose the full-screen button to present. For PowerPoint files, the speaker notes appear beside the slides. If the instructor allowed it, Download the original file saves the deck.

![The slide viewer](assets/screenshots/sage-slide-viewer.png)

*Figure 11. The slide viewer showing slide 17 of 61 of the lecture deck. The thumbnail strip on the left is masked in this screenshot because the deck contains photographs of people.*

#### Doing Activities

Choose Activities in the sidebar to see all published activities. The filters All, To do, Submitted, Graded and Missing narrow the list. Open an activity to read its instructions, due date, points, late policy and rubric.

To turn in an assignment, lab or discussion:

1. Open the activity.
2. Choose Drop files or browse and select your files (PDF, Word, PowerPoint, images or a ZIP archive, up to 25 MB each), or type your answer in the response box, or both.
3. Choose Save draft to keep your work without submitting, or Turn in to submit it.
4. Until the instructor grades the work, choose Unsubmit to take it back, change it and turn it in again.

![An assignment ready to turn in](assets/screenshots/sage-student-assignment.png)

*Figure 12. An assignment with an attached file and a note, before choosing Turn in.*

#### Taking a Quiz

1. Open the quiz and read the number of questions, the time limit and the due date.
2. Choose Start quiz. You have one attempt, and the timer starts at once and keeps running if you leave the page.
3. Choose an answer for each question. Use Next and Previous, or the numbered buttons, to move between questions.
4. Choose Submit quiz. If some answers are blank, the button shows how many, and you confirm before submitting. When time runs out the quiz submits itself.
5. After submitting, the activity page shows the score and a review of every question with the correct answer and the explanation.

![A quiz that has not been started](assets/screenshots/sage-student-quiz-start.png)

*Figure 13. The quiz page before starting. It states the number of questions and the time limit.*

![A quiz question](assets/screenshots/sage-student-quiz.png)

*Figure 14. The quiz runner with the question, the choices, the timer and the question navigator.*

![The quiz review](assets/screenshots/sage-student-quiz-review.png)

*Figure 15. The review shown after submitting, cropped after the third question. The score is 8 of 10. Each question shows the chosen answer, the correct answer and the explanation.*

#### Grades, Feedback and the Calendar

After the instructor grades work, the activity page shows the score, the rubric breakdown and the feedback. The Grades page lists each course with the graded work, the current percentage, the equivalent and a remark of On track or At risk, where 75 percent is the passing mark. The GWA is shown at the top of the page. The Calendar page shows due dates and module openings by month.

![Feedback on a graded assignment](assets/screenshots/sage-student-feedback.png)

*Figure 16. A graded assignment with the rubric scores and the instructor's feedback.*

![The Grades page](assets/screenshots/sage-student-grades.png)

*Figure 17. The Grades page with the standing of each course and the GWA.*

![The Calendar page](assets/screenshots/sage-calendar.png)

*Figure 18. The Calendar page for the month that holds the quiz and assignment deadlines.*

### 3.3 Instructor Guide

#### Signing In and Finding Your Classes

An instructor signs in with the invited faculty email address. The dashboard reports how many submissions wait to be graded and offers Review submissions and Upload slides. Choose Classes in the sidebar to list the sections that you teach.

![The instructor dashboard](assets/screenshots/sage-teacher-dashboard.png)

*Figure 19. The instructor dashboard with submissions waiting to be graded.*

![Classes](assets/screenshots/sage-teacher-classes.png)

*Figure 20. The Classes page with the class card for INTE 301, section BSIT 3-3.*

#### Creating a Class

1. On the Classes page, choose New class.
2. Enter the course code, title, units, section, schedule and room.
3. Enter a class passcode of at least six characters. Share it only with your class.
4. Choose Create class. The course page opens and shows the class code.

If the course code already exists and no other instructor runs it, you are assigned to it and its existing content is kept.

![The create class form](assets/screenshots/sage-teacher-create-class.png)

*Figure 21. The Create a class form, filled in with the details of the demonstration class.*

#### Managing Modules and Announcements

On the course page, the Modules tab shows each module with Upload slides, New activity, Rename and Delete. A module can be deleted only when it has no slides or readings. Use Add a module to create a module and, optionally, set when it opens. On the Announcements tab, write the message, choose All sections or one section, and choose Post announcement. Use Delete next to a post to remove it.

![The course page as the instructor sees it](assets/screenshots/sage-teacher-course.png)

*Figure 22. The instructor's course page, showing the class code and the module tools.*

![Announcements](assets/screenshots/sage-teacher-announcements.png)

*Figure 23. The Announcements tab with the posting form and a posted announcement.*

#### Class Access and People

The People tab shows, for each section, the class code with a copy button, a Get a new code link, an Accepting new students checkbox, a field for a new passcode, and the list of students. Changing the passcode or the code does not remove students who are already enrolled. The cross next to a student asks for confirmation before it removes the student from the section.

![People and class access](assets/screenshots/sage-teacher-people.png)

*Figure 24. Class access controls and the student list of one section.*

#### Uploading Slides

1. Choose Materials in the sidebar, or Upload slides on a module.
2. Drop a `.pptx` or `.pdf` file on the upload area, or choose it. The limit is 50 MB.
3. Check the title, the course and the module.
4. Choose when the slides become visible: Right away, On a date, or Not yet (save as draft). Use Allow download to decide whether students may save the file.
5. Choose Publish slides. When the upload finishes, the viewer opens.

Slides that you uploaded are listed under Your recent uploads, where Remove deletes them for everyone.

![The slide upload form](assets/screenshots/sage-teacher-upload-slides.png)

*Figure 25. The upload form with a selected file and the visibility options.*

#### Creating Activities and Quizzes

1. Choose New activity in the sidebar, or New activity on a module.
2. Choose the type: Assignment, Quiz, Lab or Discussion.
3. Enter the title and instructions, choose the module and the due date, and choose the late policy. For a quiz, enter the time limit instead.
4. For a non-quiz activity, edit the rubric criteria and points, or remove all criteria and enter the total points.
5. For a quiz, enter each question with two to four choices, mark the correct choice, add an explanation and set the points. Choose Add question for more.
6. Under Assign to, select the sections that receive it.
7. Choose Publish to students, or Save as draft.

![A new assignment](assets/screenshots/sage-teacher-new-assignment.png)

*Figure 26. The activity builder for an assignment with the default rubric.*

![A new quiz](assets/screenshots/sage-teacher-new-quiz.png)

*Figure 27. The quiz builder with questions, choices, correct answers and explanations.*

An activity can be changed later from its page: choose Edit to change the details and due date, or choose Delete this activity and confirm. Points, rubric and questions cannot be changed after creation.

![The activity page as the instructor sees it](assets/screenshots/sage-teacher-activity-detail.png)

*Figure 28. The instructor's view of an activity, with the publish control and the edit options.*

#### Grading and Exporting

1. Choose Submissions in the sidebar. Activities with work to grade appear first.
2. Choose an activity to see every student, the section, the submission time, the status and the score.
3. Choose Grade next to a student. Read the work, enter a score for each rubric criterion, and write feedback.
4. Choose Save and next to grade the student and open the next one, or Save to stay on the page.
5. Choose Download CSV to export the activity's gradebook.

If the student turned in late, the page states the penalty and the score that the student will see.

![The gradebook](assets/screenshots/sage-teacher-gradebook.png)

*Figure 29. The Submissions page listing activities with the number of students to grade.*

![Submissions for one activity](assets/screenshots/sage-teacher-submissions.png)

*Figure 30. The students of one activity, with status, score and the Grade button.*

![The grading screen](assets/screenshots/sage-teacher-grading.png)

*Figure 31. The grading screen with the rubric scores, the feedback box and the Save and next button.*

### 3.4 Administrator Guide

#### Becoming an Administrator

The first administrator is set once in the database, either by inviting an email address as administrator before that person signs up, or by changing the role of an existing account. The commands are given in section 8.4. After that, administrators manage roles in the application.

#### The Administration Page

Choose Administration in the sidebar. The tiles at the top count students, instructors, administrators, courses and classes. In the invite form, enter an email address, choose Instructor or Administrator, and choose Send invite. Sage does not send an email, so give the invited person the sign-up address. The person signs up normally and receives the role automatically. An invite shows Signed up or Not signed up yet, and Remove invite cancels it.

The Accounts table lists the name, email address, student number, last sign-in and role of every account. Search by name, email address or student number, and filter by role. Changing a role in the list takes effect at once. The database refuses a change that would leave no administrator.

![The administrator dashboard](assets/screenshots/sage-admin-dashboard.png)

*Figure 32. The administrator's dashboard, with the Open Administration button.*

![The Administration page](assets/screenshots/sage-admin-panel.png)

*Figure 33. The Administration page with invites and the account list. Addresses outside the demonstration domain are masked.*

## 4. Interface and Navigation

### 4.1 Layout

Every signed-in page has the same frame. A dark sidebar on the left holds the Sage name, the role label, the navigation for the role, and at the bottom the Settings link, the theme switch and Log out. The top bar holds the search box, the notification bell and a profile chip with the name and student number or role. The chip opens Settings. On phones, the sidebar is replaced by a menu button.

The sidebar differs by role. Students see Dashboard, My courses, Activities, Calendar and Grades. Instructors see Dashboard, Classes, Materials, New activity, Submissions and Calendar. Administrators see the instructor menu with Administration added.

![The notification list](assets/screenshots/sage-notifications.png)

*Figure 34. The notification list opened from the bell.*

![Search](assets/screenshots/sage-search.png)

*Figure 35. Search results for courses, slides and activities.*

### 4.2 Pages and Routes

| Route | Page | Roles |
| --- | --- | --- |
| /login, /signup, /forgot-password, /reset-password | Sign-in, sign-up and password recovery | Signed-out visitors |
| /privacy | Privacy notice | Everyone |
| /auth/callback | Completes email confirmation and password reset links | Everyone |
| /dashboard | Dashboard | All signed-in roles |
| /courses | My courses (students), Classes (instructors) | All signed-in roles |
| /courses/[id] | Course page with its tabs, selected by ?tab= | Members of the course |
| /courses/[id]/materials/[materialId] | Slide viewer | Members of the course |
| /activities | Activity list | Students |
| /activities/[id] | Activity page | Students, instructors of the course |
| /activities/[id]/quiz | Quiz runner | Students |
| /grades | Grades and GWA | Students |
| /calendar | Calendar | All signed-in roles |
| /search | Search results | All signed-in roles |
| /settings | Profile and password | All signed-in roles |
| /teach/classes/new | New class | Instructors, administrators |
| /teach/materials | Upload slides | Instructors, administrators |
| /teach/activities/new | Activity builder | Instructors, administrators |
| /teach/activities/[id]/edit | Edit an activity | Instructors, administrators |
| /teach/submissions | Gradebook | Instructors, administrators |
| /teach/submissions/[activityId]/[studentId] | Grading screen | Instructors, administrators |
| /teach/submissions/export | CSV download of one activity | Instructors, administrators |
| /admin | Administration | Administrators |

A person who opens a page that belongs to another role is redirected to a page of their own role: students to their activity list or course list, instructors to the submissions page, and non-administrators to the dashboard.

### 4.3 Responsive Layout and Themes

The layout adapts to narrow screens. At phone width the sidebar becomes a menu, tables scroll sideways inside their frame, and the page does not scroll sideways. Both themes use the same palette of greens, with contrast ratios of at least 4.5 to 1 for body text in the light theme.

![Four phone-width views](assets/screenshots/sage-mobile-views.png)

*Figure 36. Left to right at a width of 390 pixels: the student dashboard, the menu that replaces the sidebar, the course page and the Grades page. The four screenshots are shown side by side.*

![The dashboard in the dark theme](assets/screenshots/sage-dashboard-dark.png)

*Figure 37. The student dashboard in the dark theme.*

## 5. Technical Architecture

### 5.1 Technology Stack

| Layer | Technology | Version in this project |
| --- | --- | --- |
| Framework | Next.js, App Router | 15.5.29 |
| UI library | React | 19.1.10 |
| Language | TypeScript | 5.x |
| Styling | Tailwind CSS with design tokens in `globals.css` | 4.x |
| Fonts | Bricolage Grotesque, Manrope, JetBrains Mono, self-hosted | Files in `src/fonts` |
| Backend services | Supabase: Postgres, Auth, Storage | Hosted project, Postgres 17 |
| Supabase client | `@supabase/supabase-js` and `@supabase/ssr` | 2.x and 0.6.x |
| PDF viewer | pdfjs-dist | 4.10.x |
| PowerPoint parsing | jszip | 3.10.x |
| Hosting | Vercel | Production deployment through the CLI |
| Browser tests | Playwright | 1.65.1 |

### 5.2 Architecture and Data Flow

![System architecture](assets/diagrams/sage-architecture.png)

*Figure 38. System architecture. The browser talks to the Next.js application, which talks to Supabase with the visitor's own session. Files travel between the browser and Supabase Storage directly.*

A request begins in the browser. Next.js middleware refreshes the Supabase session cookie and redirects visitors who are not signed in. Pages are server components that read data with the visitor's session, so Postgres applies row-level security to every query. Forms call server actions, which validate the input, write through the same session, and refresh the affected pages. Two route handlers exist: one completes email links and one produces the CSV export.

Large files do not pass through the application server. The browser uploads slides and submission files directly to private Supabase Storage buckets, and the server then records the upload. Files are read through signed links that expire after one hour. The application does not use a service-role key.

### 5.3 Authentication and Authorization

Authentication is handled by Supabase Auth with email and password and a PKCE flow for email links. The server reads the session from cookies on each request.

Authorization is enforced in Postgres. All 16 tables in the public schema have row-level security enabled, with 33 policies, and the storage buckets have 6 further policies. Helper functions in a private schema, which the API cannot call, answer questions such as whether the current person teaches a course or is enrolled in it. Operations that must bypass row-level security, such as joining a class with a passcode or submitting a quiz against a hidden answer key, are written as database functions with elevated rights that check the caller inside the function. The application checks the role again before it shows a page, so that a person is redirected rather than shown an empty or confusing page.

### 5.4 Server Interfaces

The application exposes no custom REST API. Its interfaces are server actions, called by forms, and database functions, called through the Supabase client.

| Database function | Purpose |
| --- | --- |
| `join_section(code, passcode)` | Enroll the caller after checking the code, the passcode and the attempt limit |
| `create_class(...)` | Create or claim a course and section and set the passcode |
| `set_section_passcode`, `regenerate_join_code`, `section_has_passcode` | Class access controls |
| `start_quiz(activity)`, `submit_quiz(activity, answers)`, `quiz_review(activity, student)` | Quiz attempt, server-side grading and review |
| `instructor_invited(email)` | Check the invite list at sign-up |
| `admin_list_users`, `admin_list_invites`, `admin_invite`, `admin_revoke_invite`, `admin_set_role` | Administration, each checking that the caller is an administrator |

### 5.5 State Management and Third-Party Services

The application keeps no global client-side store. Data is read on the server for each request, and form state is local to each form. The browser stores the chosen theme and the time at which notifications were last seen. Supabase provides authentication, the database and file storage. Microsoft's Office web viewer displays PowerPoint files. No other external service is called.

## 6. Project Structure

### 6.1 Directory Tree

```text
sage-lms/
  docs/                     Documentation, audit, screenshots and the build script
  public/demo/              Sample PDF used by the seeded INTE 301 lesson
  supabase/migrations/      SQL migrations, applied in file-name order
  src/
    app/                    Routes (Next.js App Router)
      (app)/                Signed-in pages and their server actions
      login/ signup/ ...    Authentication pages
      auth/callback/        Email link handler
    components/             Shared interface components
    fonts/                  Self-hosted font files
    lib/                    Data helpers, auth guard, grading rules, parsers
      supabase/             Supabase client factories
    middleware.ts           Session refresh and sign-in gate
  tests/e2e/                Playwright tests and fixtures
  next.config.ts            Security headers and build settings
  playwright.config.ts      Test configuration
```

### 6.2 Where to Look When Changing a Feature

| To change | Look in |
| --- | --- |
| Colors, spacing and themes | `src/app/globals.css` |
| Sidebar items per role | `src/lib/nav.ts` |
| Sign-up rules, error messages, password rules | `src/app/login/actions.ts` |
| Class creation, joining, modules, announcements | `src/app/(app)/courses/actions.ts`, `forms.tsx` |
| Course page | `src/app/(app)/courses/[id]/page.tsx` |
| Slide upload | `src/app/(app)/teach/materials/` and `src/lib/pptx.ts` |
| Slide viewer | `src/components/slide-viewer.tsx` |
| Activity builder and edits | `src/app/(app)/teach/activities/` |
| Student work, quizzes | `src/app/(app)/activities/` |
| Grading and CSV export | `src/app/(app)/teach/submissions/` |
| Late penalty, status chips, grade equivalents | `src/lib/activities.ts` |
| GWA and the Grades page | `src/app/(app)/grades/page.tsx` |
| Notifications | `src/lib/notifications.ts`, `src/components/notification-bell.tsx` |
| Administration | `src/app/(app)/admin/` |
| Access rules and database functions | `supabase/migrations/` |

## 7. Database and Data Management

### 7.1 Technology and Entity Relationship Diagram

Sage stores its data in Postgres 17 hosted by Supabase. The schema is defined by eight migrations in `supabase/migrations`.

![Entity relationship diagram](assets/diagrams/sage-erd.png)

*Figure 39. Entity relationship diagram. Key columns are shown. The private schema also holds instructor_invites and join_attempts.*

### 7.2 Tables

| Table | Purpose | Notable columns and rules |
| --- | --- | --- |
| `profiles` | One row per account, extending `auth.users` | `role` is student, instructor or admin. `student_number` is unique |
| `courses` | A subject | `code` is unique. `units` is a decimal |
| `sections` | A class group taught in a term | Unique on course, name and term. Holds `instructor_id`, `schedule`, `room`, `join_code` and `enrollment_open` |
| `enrollments` | Students in sections | Primary key is the section and student |
| `modules` | Ordered lessons of a course | `position` and optional `opens_at` |
| `materials` | Slides, readings, videos and links in a module | `kind`, `storage_path`, `slide_count`, `speaker_notes`, `published_at`, `allow_download` |
| `announcements` | Posts for a course | Optional `section_id`. Empty means all sections |
| `activities` | Assignments, quizzes, labs and discussions | `points`, `due_at`, `late_penalty_per_day`, `time_limit_minutes`, `published_at` |
| `activity_sections` | Sections that receive an activity | Primary key is the activity and section |
| `rubric_criteria`, `rubric_scores` | Rubric lines and the points given | Scores are unique per submission and criterion |
| `quiz_questions`, `quiz_answer_keys`, `quiz_responses` | Quiz content, hidden answers and student answers | The answer key table is readable only by instructors of the course |
| `submissions` | A student's work on an activity | Unique on activity and student. `status` is draft, submitted, graded or returned |
| `submission_files` | Files attached to a submission | `storage_path` is in the submissions bucket |
| `private.section_passcodes` | Bcrypt hash of each section passcode | Not reachable through the API |
| `private.join_attempts` | Join attempts for the lockout rule | Not reachable through the API |
| `private.instructor_invites` | Invited emails and roles | Not reachable through the API |

### 7.3 Operations and Validation

Reading and writing follow the role. Students create and edit only their own submissions until they are graded. Instructors manage the content and grades of the courses they teach. Administrators manage accounts through the administration functions. Deleting a course, section, activity or account removes its dependent rows through cascading foreign keys.

Validation happens at three levels. Forms use browser constraints such as required fields, patterns and lengths. Server actions validate again and return a message. The database enforces what must never be violated, through primary and unique keys, foreign keys, enumerated types and check rules. Storage enforces the file size limits: 50 MB for slides and 25 MB for submissions.

### 7.4 Security Configuration

Row-level security is enabled on every table, including the private tables, which have no policies and are therefore closed to the API. Both storage buckets are private. A slide file can be read by members of its course, and a submission file only by its owner and the instructors of the course. Sign-in attempts and sign-up rate limits are handled by Supabase Auth.

## 8. Installation and Local Development

### 8.1 Prerequisites

| Requirement | Notes |
| --- | --- |
| Node.js | Next.js 15 requires version 18.18 or later. This project was built and tested on Node.js 24.18.1 on Windows 11. See section 10.2 for an issue observed with the local production server on that version |
| npm | Installed with Node.js |
| Git | To clone the repository |
| A Supabase project | The free plan is enough. Two free projects are allowed per account |
| Vercel account | Only needed for deployment |

### 8.2 Clone and Install

```powershell
git clone https://github.com/eryzaimatong/sage-lms.git
cd sage-lms
npm install
```

### 8.3 Configure the Environment

Copy `.env.example` to `.env.local` and fill in the project URL and the anon key from Supabase, under Project Settings, API.

```text
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

`NEXT_PUBLIC_SITE_URL` can be set to force the address that is placed in confirmation and reset emails. When it is not set, the address is taken from the request. The file `.env.example` also mentions `CLOUDCONVERT_API_KEY`, which no code reads. Never commit `.env.local`.

### 8.4 Set Up the Database

The migrations were applied to the hosted project in file-name order. To set up a new project, run each file in `supabase/migrations` in that order, either with the Supabase CLI (`supabase db push`) or by pasting each file into the SQL editor. These commands were not run from an empty project during this documentation work, so a first installation should be checked.

Two migrations contain sample data for the author's course load: `20261103000000_block_courses.sql` and the seeding statements in `20261104000000_enrollment_and_activities.sql`. Remove or edit them before using Sage for a different class. The seeded classes receive a random passcode that nobody knows, so each stays closed until its instructor sets a passcode on the People tab.

Create the first administrator once, in the SQL editor:

```sql
-- before the person signs up
insert into private.instructor_invites (email, role) values ('admin@example.edu', 'admin');

-- or for an account that already exists
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'admin@example.edu');
```

In the Supabase dashboard, under Authentication, set the Site URL to the address of the application and add `http://localhost:3000/**` to the redirect URLs.

### 8.5 Run, Build and Test

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server at http://localhost:3000 |
| `npm run build` | Create the production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npx playwright install chromium` | Download the test browser, once |
| `npm run test:e2e -- --project=public` | Run the tests for signed-out pages. No accounts are needed |
| `npm run test:e2e -- --project=workflow` | Run the role workflow. Needs the variables described in `tests/e2e/README.md` |

The workflow test creates data in the project that it is pointed at, so it must be run against a test project or test accounts only.

## 9. Deployment and Production

### 9.1 Hosting

The production application runs on Vercel and uses one Supabase project. The deployed address is https://sage-lms-cyan.vercel.app. The repository is https://github.com/eryzaimatong/sage-lms.

### 9.2 Environment Variables

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the Vercel project for the Production, Preview and Development environments. The anon key is designed to be public, and the data is protected by row-level security. The Vercel command line marks new variables as sensitive by default, and public variables must be added with the `--no-sensitive` option so that the build can read them.

### 9.3 Deploying and Updating

The project is deployed from the command line.

```powershell
vercel deploy --prod
```

Connecting the GitHub repository to the Vercel project makes every push to the main branch deploy automatically. That connection is not set up. A new version should be checked after deployment by opening the sign-in page, signing in and opening a course.

### 9.4 Settings Outside the Code

The following settings are made in Supabase and Vercel and are not stored in the repository.

| Setting | Where | Why |
| --- | --- | --- |
| Site URL and redirect URLs | Supabase, Authentication, URL Configuration | Confirmation and reset links are rejected otherwise |
| Confirm email, or a custom mail service | Supabase, Authentication | The built-in sender is limited to a few messages per hour |
| Leaked password protection | Supabase, Authentication, Passwords | Rejects passwords found in known leaks. Currently disabled |
| Class passcodes | The course People tab | The seeded classes start with a random passcode. Set a known one before students join |

### 9.5 Backups

The free Supabase plan does not include scheduled backups that can be restored by the project owner. Before a change that deletes data, export the affected tables with the SQL editor or the command line. Files in storage are not included in a database export.

## 10. Maintenance and Troubleshooting

### 10.1 The Site Does Not Work After a Quiet Period

The free Supabase plan pauses a project after a period without activity. While the project is paused, signing in and every data request fail, although the pages of the site still load. Open the Supabase dashboard, open the project and choose Restore project. The site works again when the project reports that it is healthy. Data is kept. Using the site regularly, or a paid plan, prevents the pause.

### 10.2 Known Behavior: A Form Stays on Its Pending Label

When the production build is served locally with `npm run start` on Node.js 24.18.1, a form that calls a server action sometimes stays on its pending label (for example Joining or Adding) even though the action succeeded. In a repeated test the problem occurred in 5 of 6 attempts locally and in 0 of 6 attempts on the deployed Vercel site. Reloading the page shows the saved result. The cause was not isolated. When working locally, prefer a current Node.js LTS release. The browser tests reload the page when they meet this state and record it as a known issue.

### 10.3 Common Problems

| Problem | Likely cause and remedy |
| --- | --- |
| The sign-in page says Sage isn't connected to its database | The Supabase keys are missing. Check `.env.local` or the Vercel variables |
| A new user receives no confirmation email | The built-in mail sender is limited. Turn off email confirmation for a demonstration, or configure a mail service |
| Confirmation or reset links lead to an error page | The Site URL or redirect URLs are missing in Supabase |
| An instructor cannot sign up | The email address is not on the invite list. An administrator must invite it first |
| A student cannot join a class | Wrong code or passcode, joining is closed, or five wrong attempts were made in the last fifteen minutes |
| Slides do not appear | The slide file may be a draft, scheduled for later, or the module may not have opened |
| PowerPoint slides stay blank | The Office web viewer could not read the signed link. Reopen the slides to create a new link, or upload a PDF |
| A file upload fails | The file is over the limit (50 MB for slides, 25 MB for submissions) or has an unsupported type |

### 10.4 Debugging

Run `npm run dev` and read the terminal and the browser console. Server actions return readable messages, which appear in the form that called them. For database behavior, use the Supabase dashboard, Logs and the Advisors page, which lists security and performance warnings. The Supabase advisors report several warnings that are intentional: functions that run with elevated rights and check the caller themselves, and one function, `instructor_invited`, that is callable before sign-in so that the sign-up page can check the invite list.

### 10.5 Maintenance Routine

| Task | Suggested frequency |
| --- | --- |
| Open the site and confirm that sign-in works | Weekly, to prevent the free-plan pause |
| Run `npm audit` and update Next.js and other dependencies | Monthly, or when a security advisory is published |
| Run the browser tests against a test project | Before each release |
| Review the Supabase advisors | After each migration |
| Rotate the class passcodes of finished classes | At the end of each term |
| Export the database | Before destructive changes and at the end of each term |

## 11. Future Development

The items below are proposals. None of them exists in the current version.

| Proposal | Reason |
| --- | --- |
| Attendance recording and reports | A common instructor task that is missing |
| Upload forms for reading, video and link materials | The data model already supports them |
| Email notifications for grades and deadlines | Students must now open the site to see them |
| Store the late penalty with the grade | Editing a late policy after grading changes displayed grades |
| Store notification read state in the database | The read state is now local to one browser |
| Remove students' files when an activity is deleted | Storage rules allow only the owner to delete a file, so the files of a deleted activity can remain |
| Finish atomic activity creation in one database function | Creation now uses several separate writes with a compensating delete |
| Automated unit tests and a continuous integration workflow | Only browser tests exist |
| Per-section instructor permissions | An instructor can now change every section of a course |
| Custom mail service and a paid database plan | Reliable email and no inactivity pause |

## 12. Quick Reference

### 12.1 Addresses and Roles

| Item | Value |
| --- | --- |
| Production site | https://sage-lms-cyan.vercel.app |
| Repository | https://github.com/eryzaimatong/sage-lms |
| Roles | Student, instructor, administrator |
| Time zone | Asia/Manila |
| Passing mark | 75 percent, equal to 3.00 |

### 12.2 Commands

| Command | Purpose |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Development server |
| `npm run build` and `npm run start` | Production build and server |
| `npm run lint` | Lint |
| `npm run test:e2e` | Browser tests |
| `vercel deploy --prod` | Deploy to production |
| `python docs/build/build_docs.py` | Rebuild the PDF and Word documents from the Markdown sources |

### 12.3 Configuration Files

| File | Purpose |
| --- | --- |
| `.env.local` | Local environment variables. Not committed |
| `.env.example` | Template for the variables |
| `next.config.ts` | Security headers and build settings |
| `src/middleware.ts` | Session refresh and public paths |
| `src/app/globals.css` | Design tokens and themes |
| `playwright.config.ts` | Test settings |
| `supabase/migrations/` | Database schema and functions |

### 12.4 Common Workflows

| Workflow | Steps |
| --- | --- |
| Join a class | My courses, enter class code and passcode, Join class |
| Turn in work | Activities, open the activity, attach files or write, Turn in |
| Take a quiz | Activities, open the quiz, Start quiz, answer, Submit quiz |
| Publish slides | Materials, choose file, set module and visibility, Publish slides |
| Create an activity | New activity, choose type, fill in details, Publish to students |
| Grade work | Submissions, choose activity, Grade, enter scores, Save and next |
| Invite an instructor | Administration, enter email, Send invite |
