// Builds the small PDF files the workflow test uploads: a 4-slide lesson deck and a one-page student submission.
// Run with: node tests/e2e/fixtures/make-fixtures.mjs
import { chromium } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

const slide = (title, body) => `
  <section>
    <p class="kicker">DEMO 101 · Introduction to Computing</p>
    <h1>${title}</h1>
    ${body}
  </section>`;

const deck = `<!doctype html><html><head><meta charset="utf-8"><style>
  @page { size: 1280px 720px; margin: 0; }
  body { margin: 0; font-family: Arial, sans-serif; color: #10202a; }
  section { width: 1280px; height: 720px; box-sizing: border-box; padding: 90px 110px; page-break-after: always;
            background: linear-gradient(135deg, #f4fbf9, #e3f3ef); }
  section:first-child { background: linear-gradient(135deg, #0f3d38, #101924); color: #fff; }
  .kicker { font-size: 22px; letter-spacing: .08em; text-transform: uppercase; color: #14a88d; margin: 0 0 24px; }
  h1 { font-size: 64px; margin: 0 0 36px; }
  li { font-size: 32px; margin: 0 0 18px; }
  p { font-size: 30px; line-height: 1.4; }
</style></head><body>
  ${slide("Lesson 1: What is a computer system?", "<p>Hardware, software, data and people working together.</p>")}
  ${slide("The four parts of a computer system", "<ul><li>Hardware: the physical parts</li><li>Software: programs and the operating system</li><li>Data: facts the system processes</li><li>People: users and IT staff</li></ul>")}
  ${slide("The information processing cycle", "<ul><li>Input</li><li>Processing</li><li>Output</li><li>Storage</li></ul>")}
  ${slide("Before next meeting", "<p>Read Chapter 1 and answer Activity 1 on Sage.</p>")}
</body></html>`;

const work = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { font-family: Arial, sans-serif; margin: 60px; color: #111; }
  h1 { font-size: 22px; } p, li { font-size: 14px; line-height: 1.5; }
</style></head><body>
  <h1>Activity 1: Parts of a computer</h1>
  <p>Demo submission for testing.</p>
  <ol><li>Input devices: keyboard, mouse, scanner.</li><li>Processing: the CPU runs instructions.</li>
  <li>Output devices: monitor, printer, speakers.</li><li>Storage: SSD, hard disk, flash drive.</li></ol>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(deck);
await page.pdf({ path: path.join(here, "demo-lesson-1.pdf"), width: "1280px", height: "720px", printBackground: true });
await page.setContent(work);
await page.pdf({ path: path.join(here, "demo-submission.pdf"), format: "A4", printBackground: true });
await browser.close();
console.log("Wrote demo-lesson-1.pdf and demo-submission.pdf");
