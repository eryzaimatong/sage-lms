import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests for Sage.
 *
 *   npm run test:e2e                 public pages only (no accounts needed)
 *   npm run test:e2e -- --project=workflow   full role workflow, needs SAGE_E2E_* variables (see tests/e2e/README.md)
 *
 * The tests start the production build with `npm run start` unless SAGE_BASE_URL points at a running site.
 */
const baseURL = process.env.SAGE_BASE_URL ?? "http://localhost:3000";
const local = baseURL.startsWith("http://localhost");

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results",
  use: {
    baseURL,
    colorScheme: "light",
    locale: "en-PH",
    timezoneId: "Asia/Manila",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "public", testMatch: /public\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "workflow", testMatch: /workflow\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: local
    ? { command: "npm run start", url: baseURL, reuseExistingServer: true, timeout: 120_000 }
    : undefined,
});
