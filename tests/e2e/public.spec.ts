import { expect, test } from "@playwright/test";
import { shot } from "./helpers";

// These tests use only signed-out pages. Nothing here creates an account or sends an email.

test("the home page sends signed-out visitors to sign in", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page).toHaveTitle("Sign in · Sage");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await shot(page, "sage-login");
});

test("a protected page remembers where the visitor was going", async ({ page }) => {
  await page.goto("/grades");
  await expect(page).toHaveURL(/\/login\?next=%2Fgrades$/);
});

test("a wrong email and password are refused with a clear message", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("nobody@example.edu");
  await page.getByLabel("Password", { exact: true }).fill("not-the-password-1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That email and password don't match an account.")).toBeVisible();
  // The email stays in the form after the error; the password does not.
  await expect(page.getByLabel("Email")).toHaveValue("nobody@example.edu");
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
});

test("show password reveals what was typed", async ({ page }) => {
  await page.goto("/login");
  const pw = page.getByLabel("Password", { exact: true });
  await expect(pw).toHaveAttribute("type", "password");
  await page.getByLabel("Show password").check();
  await expect(pw).toHaveAttribute("type", "text");
});

test("student sign-up checks the student number, password and consent", async ({ page }) => {
  await page.goto("/signup");
  await shot(page, "sage-signup");
  await page.getByLabel("Full name").fill("Test Student");
  const number = page.getByRole("textbox", { name: "Student number" });
  await number.fill("12345");
  expect(await number.evaluate((el: HTMLInputElement) => el.validity.patternMismatch)).toBe(true);
  await number.fill("2024-99999-MN-0");
  expect(await number.evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(true);

  await page.getByLabel("Campus email").fill("weak.password@example.edu");
  await page.getByLabel("Password", { exact: true }).fill("onlyletters");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create student account" }).click();
  // Refused by the server before any account is created.
  await expect(page.getByText("Use a password with at least 8 characters, including a letter and a number.")).toBeVisible();
  // What the person typed is kept, so they only fix the password.
  await expect(page.getByLabel("Full name")).toHaveValue("Test Student");
  await expect(page.getByRole("textbox", { name: "Student number" })).toHaveValue("2024-99999-MN-0");
});

test("instructor sign-up only works for invited emails", async ({ page }) => {
  await page.goto("/signup");
  await page.getByRole("radio", { name: "instructor" }).click();
  await expect(page.getByRole("textbox", { name: "Student number" })).toHaveCount(0);
  await expect(page.getByLabel("Faculty email")).toBeVisible();
  await shot(page, "sage-signup-instructor");
  await page.getByLabel("Full name").fill("Not Invited");
  await page.getByLabel("Faculty email").fill("not.invited@example.edu");
  await page.getByLabel("Password", { exact: true }).fill("Password123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create instructor account" }).click();
  await expect(page.getByText("This email isn't on the instructor list yet.")).toBeVisible();
});

test("forgot password and privacy pages load; unknown pages ask for sign-in", async ({ page }) => {
  await page.goto("/forgot-password");
  await expect(page.getByRole("button", { name: /send/i })).toBeVisible();
  await shot(page, "sage-forgot-password");

  await page.goto("/privacy");
  await expect(page.getByText(/Data Privacy Act/i).first()).toBeVisible();
  await shot(page, "sage-privacy", { fullPage: true });

  // Signed-out visitors are sent to sign in for any page that isn't public, including unknown ones.
  await page.goto("/this-page-does-not-exist");
  await expect(page).toHaveURL(/\/login\?next=%2Fthis-page-does-not-exist$/);
});

test("security headers are sent", async ({ request }) => {
  const res = await request.get("/login");
  const h = res.headers();
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("sign-in works at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await shot(page, "sage-login-mobile");
});
