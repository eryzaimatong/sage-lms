import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { escapeRegExp, expectRedirect, expectUpdated, phtLocal, SAVE_SHOTS, SHOT_DIR, settle, shot, signIn, type Account } from "./helpers";

/**
 * The full Sage workflow across the three roles, run against a real Supabase project.
 * It changes a class: it sets the passcode, uploads slides, creates an assignment and a quiz, and records submissions and
 * grades. Point it at test data only. The variables it reads are listed in tests/e2e/README.md.
 *
 * The class (course, section and one module) must already exist and be taught by SAGE_E2E_INSTRUCTOR.
 */
const env = process.env;
const password = env.SAGE_E2E_PASSWORD ?? "";
const admin: Account = { email: env.SAGE_E2E_ADMIN ?? "", password };
const instructor: Account = { email: env.SAGE_E2E_INSTRUCTOR ?? "", password };
const students: Account[] = (env.SAGE_E2E_STUDENTS ?? "").split(",").filter(Boolean).map((email) => ({ email: email.trim(), password }));

const COURSE_CODE = env.SAGE_E2E_COURSE ?? "DEMO 101";
const COURSE_TITLE = env.SAGE_E2E_COURSE_TITLE ?? "Introduction to Computing";
const SECTION = env.SAGE_E2E_SECTION ?? "BSIT 1-1";
const MODULE_TITLE = env.SAGE_E2E_MODULE ?? "Computer systems";
const PASSCODE = env.SAGE_E2E_PASSCODE ?? "Demo-Pass-101";
const fixture = (name: string) => path.join(__dirname, "fixtures", name);
const SLIDES = env.SAGE_E2E_SLIDES ?? fixture("demo-lesson-1.pdf");
const SLIDES_TITLE = env.SAGE_E2E_SLIDES_TITLE ?? "Lesson 1 · What is a computer system?";
/** The slide shown in the viewer screenshot (1 is the cover). */
const SLIDE_FOCUS = Number(env.SAGE_E2E_SLIDE_FOCUS ?? 2);
const SUBMISSION = fixture("demo-submission.pdf");

type Quiz = { title: string; timeLimit: number; wrong: number[]; questions: { prompt: string; choices: string[]; answer: number; why: string }[] };
const quiz: Quiz = JSON.parse(fs.readFileSync(env.SAGE_E2E_QUIZ ?? fixture("sample-quiz.json"), "utf8"));
const correctCount = quiz.questions.length - quiz.wrong.length;

test.describe.configure({ mode: "serial" });
test.skip(!password || !admin.email || !instructor.email || students.length < 3, "Set the SAGE_E2E_* variables to run the workflow tests.");

// Real people's email addresses (anything outside example.edu) are masked in documentation screenshots.
const REAL_EMAIL = /@(?!example\.edu)[a-z0-9.-]+\.[a-z]{2,}/i;

let courseId = "";
let joinCode = "";
let assignmentId = "";
let quizId = "";
let materialId = "";

async function as(browser: Browser, account: Account, viewport = { width: 1440, height: 900 }): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext({ viewport, colorScheme: "light", locale: "en-PH", timezoneId: "Asia/Manila" });
  const page = await context.newPage();
  // Every navigation waits for the page to settle before the test types into it.
  const goto = page.goto.bind(page);
  page.goto = async (url, options) => {
    const response = await goto(url, options);
    await settle(page);
    return response;
  };
  await signIn(page, account);
  await settle(page);
  return [context, page];
}

test("the instructor sees the class and sets its passcode", async ({ browser }) => {
  const [ctx, page] = await as(browser, instructor);
  await shot(page, "sage-teacher-dashboard-start");
  await page.goto("/courses");
  await expect(page.getByRole("link", { name: new RegExp(escapeRegExp(COURSE_TITLE)) }).first()).toBeVisible();
  await shot(page, "sage-teacher-classes");

  // The create-class form, filled in but not submitted (the class already exists).
  await page.goto("/teach/classes/new");
  await page.getByLabel("Course code").fill(COURSE_CODE);
  await page.getByLabel("Course title").fill(COURSE_TITLE);
  await page.getByLabel("Section").fill(SECTION);
  await page.getByLabel("Class passcode").fill(PASSCODE);
  await shot(page, "sage-teacher-create-class");

  await page.goto("/courses");
  await page.getByRole("link", { name: new RegExp(escapeRegExp(COURSE_TITLE)) }).first().click();
  await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}$/);
  courseId = page.url().split("/").pop()!;
  await settle(page);

  // One module only.
  await expect(page.locator("details")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: MODULE_TITLE })).toBeVisible();

  await page.goto(`/courses/${courseId}?tab=people`);
  // The People tab has one card per section, each with its own code and passcode controls.
  const card = page.getByRole("heading", { name: new RegExp(escapeRegExp(SECTION)) }).locator("xpath=ancestor::section[1]");
  const copy = card.getByRole("button", { name: /Copy class code/ });
  joinCode = (await copy.getAttribute("aria-label"))!.replace("Copy class code ", "").trim();
  expect(joinCode).toMatch(/^[A-Z0-9]{4,10}$/);

  await card.getByLabel("New passcode").fill(PASSCODE);
  await card.getByRole("button", { name: "Change passcode" }).click();
  await expectUpdated(page, page.getByText("Passcode updated."), { persisted: false });
  await ctx.close();
});

test("the instructor uploads slides, creates an assignment and a quiz, and posts an announcement", async ({ browser }) => {
  test.setTimeout(240_000);
  const [ctx, page] = await as(browser, instructor);

  // Slides (PDF) into the module.
  await page.goto(`/courses/${courseId}`);
  await shot(page, "sage-teacher-course-empty-module");
  await page.getByRole("link", { name: "Upload slides" }).first().click();
  await expect(page).toHaveURL(/\/teach\/materials\?course=/);
  await settle(page);
  await page.locator("#file").setInputFiles(SLIDES);
  await page.getByLabel("Title").fill(SLIDES_TITLE);
  await shot(page, "sage-teacher-upload-slides");
  await page.getByRole("button", { name: "Publish slides" }).click();
  await expect(page).toHaveURL(/\/materials\/[0-9a-f-]{36}$/, { timeout: 150_000 });
  materialId = page.url().split("/").pop()!;
  await expect(page.getByText(/\d+ slides/).first()).toBeVisible();

  // Assignment with the default rubric.
  await page.goto(`/teach/activities/new?course=${courseId}`);
  await page.getByLabel("Title").fill("Activity 4 · Draw a context diagram");
  await page.getByLabel("Instructions").fill("Draw a context diagram for a system of your choice. Show the system as one box, label every external entity and every data flow, and keep it at one zoom level. Upload a PDF or describe your diagram in the response box.");
  await page.getByLabel("Module (optional)").selectOption({ index: 1 });
  await page.getByLabel("Due (Philippine time)").fill(phtLocal(5));
  await shot(page, "sage-teacher-new-assignment");
  await page.getByRole("button", { name: "Publish to students" }).click();
  await expect(page).toHaveURL(/\/activities\/[0-9a-f-]{36}$/);
  assignmentId = page.url().split("/").pop()!;
  await settle(page);
  await shot(page, "sage-teacher-activity-detail");

  // Timed quiz.
  await page.goto(`/teach/activities/new?course=${courseId}`);
  await page.getByRole("radio", { name: /Quiz/ }).click();
  await page.getByLabel("Title").fill(quiz.title);
  await page.getByLabel("Module (optional)").selectOption({ index: 1 });
  await page.getByLabel("Due (Philippine time)").fill(phtLocal(3));
  await page.getByLabel("Time limit (minutes)").fill(String(quiz.timeLimit));
  for (const [i, q] of quiz.questions.entries()) {
    if (i > 0) await page.getByRole("button", { name: "Add question" }).click();
    const box = page.locator("fieldset").nth(i);
    await box.getByLabel("Prompt").fill(q.prompt);
    for (const [k, c] of q.choices.entries()) await box.getByLabel(`Choice ${"ABCD"[k]}`, { exact: true }).fill(c);
    await box.getByLabel(`Choice ${"ABCD"[q.answer]} is correct`).check();
    await box.getByLabel("Explanation shown after submitting").fill(q.why);
  }
  await expect(page.getByText(`Quiz · ${quiz.questions.length} points · ${quiz.timeLimit} min`)).toBeVisible();
  await shot(page, "sage-teacher-new-quiz");
  await page.getByRole("button", { name: "Publish to students" }).click();
  await expect(page).toHaveURL(/\/activities\/[0-9a-f-]{36}$/);
  quizId = page.url().split("/").pop()!;

  // Announcement.
  await page.goto(`/courses/${courseId}?tab=announcements`);
  await page.getByLabel("New announcement").fill(`Module 4 is open. The slides and Quiz 4 are posted in ${COURSE_CODE}. Please read the slides before our next meeting.`);
  await page.getByRole("button", { name: "Post announcement" }).click();
  await expectUpdated(page, page.getByText("Module 4 is open.").first());
  await shot(page, "sage-teacher-announcements");

  await page.goto(`/courses/${courseId}`);
  await expect(page.getByText(SLIDES_TITLE)).toBeVisible();
  await shot(page, "sage-teacher-course");
  await ctx.close();
});

test("students need the right class code and passcode to join", async ({ browser }) => {
  for (const [n, student] of students.entries()) {
    const [ctx, page] = await as(browser, student);
    if (n === 0) await shot(page, "sage-student-dashboard-empty");
    await page.goto("/courses");
    if (n === 0) {
      await page.getByLabel("Class code").fill(joinCode);
      await page.getByLabel("Class passcode").fill("wrong-passcode");
      await page.getByRole("button", { name: "Join class" }).click();
      await expect(page.getByText("That class code and passcode don't match.")).toBeVisible();
      await shot(page, "sage-student-join-error");
    }
    await page.getByLabel("Class code").fill(joinCode.toLowerCase());
    await page.getByLabel("Class passcode").fill(PASSCODE);
    await page.getByRole("button", { name: "Join class" }).click();
    await expectRedirect(page, new RegExp(`/courses/${courseId}$`), `/courses/${courseId}`);
    await expect(page.getByRole("heading", { name: COURSE_TITLE })).toBeVisible();
    await ctx.close();
  }
});

test("a student opens the slides, takes the quiz and turns in the assignment", async ({ browser }) => {
  test.setTimeout(420_000);
  const [ctx, page] = await as(browser, students[0]);
  await page.goto(`/courses/${courseId}`);
  await expect(page.getByText(SLIDES_TITLE)).toBeVisible();
  await shot(page, "sage-student-course-modules");

  await page.getByText(SLIDES_TITLE).click();
  await expect(page).toHaveURL(new RegExp(`/materials/${materialId}$`));
  await page.waitForTimeout(4000); // pdf.js renders the first slide
  for (let i = 1; i < SLIDE_FOCUS; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(2500);
  // The thumbnail strip is masked: slides can contain photos of real people.
  await shot(page, "sage-slide-viewer", { mask: [page.getByRole("list", { name: "Slides" })] });

  // Quiz: some answers are wrong on purpose.
  await page.goto(`/activities/${quizId}`);
  await shot(page, "sage-student-quiz-start");
  await page.getByRole("link", { name: "Start quiz" }).click(); // a link styled as a button
  await expectRedirect(page, new RegExp(`/activities/${quizId}/quiz$`), `/activities/${quizId}/quiz`);
  await settle(page);
  for (const [i, q] of quiz.questions.entries()) {
    const pick = quiz.wrong.includes(i) ? q.choices.findIndex((_, k) => k !== q.answer) : q.answer;
    await page.getByRole("radio", { name: new RegExp(`^[A-D]\\s*${escapeRegExp(q.choices[pick])}$`) }).click();
    if (i === 0) await shot(page, "sage-student-quiz");
    if (i < quiz.questions.length - 1) await page.getByRole("button", { name: /Next/ }).click();
  }
  await page.getByRole("button", { name: "Submit quiz" }).click();
  await expectRedirect(page, new RegExp(`/activities/${quizId}$`), `/activities/${quizId}`, 20_000);
  await expect(page.getByLabel("Answer review")).toBeVisible();
  await expect(page.getByText(new RegExp(`${correctCount}\\s*/\\s*${quiz.questions.length}`)).first()).toBeVisible();
  await shot(page, "sage-student-quiz-review", { fullPage: true });

  // The quiz can't be taken twice.
  await page.goto(`/activities/${quizId}/quiz`);
  await expect(page).toHaveURL(new RegExp(`/activities/${quizId}$`));

  // Assignment with a file and a note.
  await page.goto(`/activities/${assignmentId}`);
  await page.locator("#work-files").setInputFiles(SUBMISSION);
  await page.getByLabel("Note to your instructor (optional)").fill("Here is my context diagram for the library system.");
  await shot(page, "sage-student-assignment");
  await page.getByRole("button", { name: "Turn in" }).click();
  await expectUpdated(page, page.getByRole("button", { name: "Unsubmit" }), { timeout: 30_000 });

  // Unsubmit and turn in again (allowed until graded).
  await page.getByRole("button", { name: "Unsubmit" }).click();
  await expectUpdated(page, page.getByRole("button", { name: "Turn in" }), { timeout: 20_000 });
  await page.getByRole("button", { name: "Turn in" }).click();
  await expectUpdated(page, page.getByRole("button", { name: "Unsubmit" }), { timeout: 30_000 });
  await ctx.close();

  // A second student turns in a typed answer.
  const [ctx2, page2] = await as(browser, students[1]);
  await page2.goto(`/activities/${assignmentId}`);
  await page2.getByLabel("Note to your instructor (optional)").fill("System: Library Loan System. External entities: Student, Librarian, Email Service. Flows: loan request, due-date notice, fine payment.");
  await page2.getByRole("button", { name: "Turn in" }).click();
  await expectUpdated(page2, page2.getByRole("button", { name: "Unsubmit" }), { timeout: 30_000 });
  await ctx2.close();
});

test("the instructor grades with the rubric and exports the gradebook", async ({ browser }) => {
  const [ctx, page] = await as(browser, instructor);
  await page.goto("/dashboard");
  await expect(page.getByText(/waiting to be graded/).first()).toBeVisible();
  await shot(page, "sage-teacher-dashboard");

  await page.goto("/teach/submissions");
  await shot(page, "sage-teacher-gradebook");
  await page.goto(`/teach/submissions?activity=${assignmentId}`);
  await expect(page.getByText("Andrea Cruz")).toBeVisible();
  await shot(page, "sage-teacher-submissions");

  const grades = [
    { name: "Andrea Cruz", scores: ["18", "14", "13"], feedback: "Clear boundary and labeled flows. Add the email service as an external entity." },
    { name: "Joshua Villanueva", scores: ["17", "15", "12"], feedback: "Complete answer. Draw it as a diagram next time and keep one zoom level." },
  ];
  for (const g of grades) {
    await page.goto(`/teach/submissions?activity=${assignmentId}`);
    await page.getByRole("row", { name: new RegExp(g.name) }).getByRole("link", { name: /Grade/ }).click();
    await expect(page).toHaveURL(/\/teach\/submissions\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/);
    await settle(page);
    await page.getByLabel(/Correctness/).fill(g.scores[0]);
    await page.getByLabel(/Completeness/).fill(g.scores[1]);
    await page.getByLabel(/Clarity/).fill(g.scores[2]);
    await page.getByLabel("Feedback to the student").fill(g.feedback);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Grade saved. The student can see it now.")).toBeVisible({ timeout: 30_000 });
    if (g.name === "Andrea Cruz") await shot(page, "sage-teacher-grading");
  }

  await page.goto(`/teach/submissions?activity=${assignmentId}`);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download CSV" }).click()]);
  const chunks: Buffer[] = [];
  for await (const c of await download.createReadStream()) chunks.push(c as Buffer);
  const csv = Buffer.concat(chunks).toString("utf8");
  expect(csv).toContain("Andrea Cruz");
  expect(csv).toContain("Joshua Villanueva");

  // The People tab: only this section's card, so other sections' members are not shown.
  await page.goto(`/courses/${courseId}?tab=people`);
  const card = page.getByRole("heading", { name: new RegExp(escapeRegExp(SECTION)) }).locator("xpath=ancestor::section[1]");
  await shot(page, "sage-teacher-people", { clip: card });
  await page.goto("/teach/materials");
  await shot(page, "sage-teacher-materials");
  await ctx.close();
});

test("the student sees grades, feedback, calendar, notifications and search", async ({ browser }) => {
  const [ctx, page] = await as(browser, students[0]);
  await expect(page.getByText("Module 4 is open.").first()).toBeVisible();
  await shot(page, "sage-student-dashboard");

  await page.goto("/courses");
  await shot(page, "sage-student-courses");
  await page.goto("/activities");
  await shot(page, "sage-student-activities");
  await page.goto(`/activities/${assignmentId}`);
  await expect(page.getByText("Clear boundary and labeled flows.")).toBeVisible();
  await shot(page, "sage-student-feedback", { fullPage: true });

  await page.goto("/grades");
  await expect(page.getByText(COURSE_CODE).first()).toBeVisible();
  await shot(page, "sage-student-grades");
  // The month that holds the assignment deadline.
  await page.goto(`/calendar?m=${phtLocal(5).slice(0, 7)}`);
  await shot(page, "sage-calendar");

  await page.goto("/dashboard");
  await page.getByRole("button", { name: /Notifications/ }).click();
  await expect(page.getByText("Notifications", { exact: true })).toBeVisible();
  await shot(page, "sage-notifications");
  await page.keyboard.press("Escape");

  await page.goto("/search?q=architecture");
  await expect(page.getByText(COURSE_TITLE).first()).toBeVisible();
  await shot(page, "sage-search");
  await page.goto("/settings");
  await shot(page, "sage-settings");
  await ctx.close();
});

test("each role only reaches its own pages", async ({ browser }) => {
  const [sctx, student] = await as(browser, students[2]);
  for (const [from, to] of [
    ["/admin", "/dashboard"],
    ["/teach/submissions", "/activities"],
    ["/teach/materials", "/courses"],
    ["/teach/activities/new", "/activities"],
    ["/teach/classes/new", "/courses"],
  ]) {
    await student.goto(from);
    await expect(student).toHaveURL(new RegExp(`${to}$`));
  }
  // A student can't download the gradebook.
  const res = await student.request.get(`/teach/submissions/export?activity=${assignmentId}`);
  expect(res.status()).not.toBe(200);
  await sctx.close();

  const [ictx, teacher] = await as(browser, instructor);
  await teacher.goto("/admin");
  await expect(teacher).toHaveURL(/\/dashboard$/);
  await teacher.goto("/grades");
  await expect(teacher).toHaveURL(/\/teach\/submissions$/);
  await ictx.close();
});

test("the administrator invites an instructor, changes a role and sees all accounts", async ({ browser }) => {
  const [ctx, page] = await as(browser, admin);
  await shot(page, "sage-admin-dashboard");
  await page.getByRole("link", { name: "Administration" }).first().click();
  await expect(page).toHaveURL(/\/admin/);
  await settle(page);

  await page.getByLabel("Email", { exact: true }).fill("demo.invitee@example.edu");
  await page.getByRole("button", { name: "Send invite" }).click();
  await expectUpdated(page, page.getByText("demo.invitee@example.edu"));

  // Show only the demo accounts, and mask anything that looks like a real address.
  await page.goto("/admin?q=example.edu");
  const bea = page.getByRole("row", { name: /Bea Ramos/ });
  await bea.getByLabel("Role").selectOption("instructor");
  await page.waitForTimeout(2000);
  await page.reload();
  await expect(page.getByRole("row", { name: /Bea Ramos/ }).getByLabel("Role")).toHaveValue("instructor");
  await page.getByRole("row", { name: /Bea Ramos/ }).getByLabel("Role").selectOption("student");
  await page.waitForTimeout(2000);
  await page.reload();
  await expect(page.getByRole("row", { name: /Bea Ramos/ }).getByLabel("Role")).toHaveValue("student");
  await shot(page, "sage-admin-panel", { fullPage: true, mask: [page.getByText(REAL_EMAIL)] });

  await page.getByRole("listitem").filter({ hasText: "demo.invitee@example.edu" }).getByRole("button", { name: "Remove invite" }).click();
  await expect(page.getByText("demo.invitee@example.edu")).toHaveCount(0);
  await ctx.close();
});

test("main pages work at phone width", async ({ browser }) => {
  const [ctx, page] = await as(browser, students[0], { width: 390, height: 844 });
  const noSideScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  expect(await noSideScroll()).toBe(true);
  await shot(page, "sage-mobile-dashboard");
  await page.getByRole("button", { name: "Open menu" }).click();
  await shot(page, "sage-mobile-menu");
  await page.goto(`/courses/${courseId}`);
  expect(await noSideScroll()).toBe(true);
  await shot(page, "sage-mobile-course");
  await page.goto("/grades");
  await shot(page, "sage-mobile-grades");
  await ctx.close();
});

test("dark theme", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark", locale: "en-PH", timezoneId: "Asia/Manila" });
  const page = await context.newPage();
  await signIn(page, students[0]);
  await settle(page);
  await shot(page, "sage-dashboard-dark");
  await context.close();
});

// Optional: creates a throwaway class to check the create-class flow end to end. Remove the class afterwards.
test("the instructor can create a new class", async ({ browser }) => {
  test.skip(env.SAGE_E2E_CREATE !== "1", "Set SAGE_E2E_CREATE=1 to create a throwaway class.");
  const [ctx, page] = await as(browser, instructor);
  await page.goto("/teach/classes/new");
  await page.getByLabel("Course code").fill("ZZ TEST 999");
  await page.getByLabel("Course title").fill("Throwaway test class");
  await page.getByLabel("Section").fill("TEST 1-1");
  await page.getByLabel("Class passcode").fill("Throwaway-123");
  await page.getByRole("button", { name: "Create class" }).click();
  await expect(page).toHaveURL(/\/courses\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Throwaway test class" })).toBeVisible();
  await ctx.close();
});

test.afterAll(() => {
  if (SAVE_SHOTS) console.log(`Screenshots saved in ${SHOT_DIR}`);
});
