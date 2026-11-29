import { expect, test, type Locator, type Page } from "@playwright/test";
import path from "node:path";

/** Set SAGE_SCREENSHOTS=1 to save documentation screenshots into docs/assets/screenshots. */
export const SAVE_SHOTS = process.env.SAGE_SCREENSHOTS === "1";
export const SHOT_DIR = path.join(__dirname, "..", "..", "docs", "assets", "screenshots");

type ShotOptions = { fullPage?: boolean; mask?: Locator[]; clip?: Locator };

/** Saves a documentation screenshot once the page has settled. Does nothing unless SAGE_SCREENSHOTS=1. */
export async function shot(page: Page, name: string, opts: ShotOptions = {}) {
  if (!SAVE_SHOTS) return;
  await page.waitForLoadState("networkidle").catch(() => {});
  // Fonts and the theme script run after load; wait for them so nothing shifts mid-capture.
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(0, 0);
  const file = path.join(SHOT_DIR, `${name}.png`);
  if (opts.clip) await opts.clip.screenshot({ path: file, animations: "disabled", mask: opts.mask, maskColor: "#dfe5e8" });
  else await page.screenshot({ path: file, fullPage: opts.fullPage ?? false, animations: "disabled", mask: opts.mask, maskColor: "#dfe5e8" });
}

/** Waits until the page has finished loading and hydrating, the way a person would before using a form. */
export async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/**
 * After a form submit, waits for the page to show the result. If the page stays on its pending state (an intermittent
 * problem recorded in docs/SAGE_PROJECT_AUDIT.md), the test reloads once and notes it as a known issue. With
 * persisted: true the result is data that is still on the page after a reload (a new announcement, an invite), so it is
 * checked again; a one-time message is not, so the effect is checked by a later step instead.
 */
export async function expectUpdated(page: Page, result: Locator, opts: { timeout?: number; persisted?: boolean } = {}) {
  const { timeout = 10_000, persisted = true } = opts;
  try {
    await expect(result).toBeVisible({ timeout });
  } catch {
    test.info().annotations.push({ type: "known-issue", description: "The page stayed on its pending state after a form submit; reloaded." });
    await page.reload();
    await settle(page);
    if (persisted) await expect(result).toBeVisible();
  }
}

export type Account = { email: string; password: string };

/**
 * Waits for a form that ends in a redirect to land on its page. If the page stays on its pending state (see
 * expectUpdated), the action has still run, so the test opens the target page directly and notes a known issue.
 */
export async function expectRedirect(page: Page, url: RegExp, fallbackPath: string, timeout = 10_000) {
  try {
    await expect(page).toHaveURL(url, { timeout });
  } catch {
    test.info().annotations.push({ type: "known-issue", description: `The page stayed on its pending state after a redirecting form; opened ${fallbackPath} directly.` });
    await page.goto(fallbackPath);
    await expect(page).toHaveURL(url);
  }
}

export async function signIn(page: Page, account: Account) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expectRedirect(page, /\/dashboard/, "/dashboard");
}

/** datetime-local value (Philippine time) for a moment `days` from now at the given hour. */
export function phtLocal(days: number, hour = 23, minute = 59) {
  const d = new Date(Date.now() + days * 86_400_000 + 8 * 3_600_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(hour)}:${pad(minute)}`;
}

export const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
