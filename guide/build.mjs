// Renders public/install.html into the printable guide: one PDF (iPhone + Android pages) and one PNG per phone.
// Usage: node guide/build.mjs   (serves public/ on port 8797 itself)
import { chromium } from "/Users/truey_xl/Downloads/CDM-GALLERY/node_modules/playwright/index.mjs";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
const root = new URL("..", import.meta.url).pathname;
const out = root + "guide/out/"; mkdirSync(out, { recursive: true });
const srv = spawn("python3", ["-m", "http.server", "8797", "-d", root + "public"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 900));
const b = await chromium.launch({ channel: "chrome" });
try {
  const page = await b.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2.5 });
  await page.goto("http://localhost:8797/install.html");
  await page.evaluate(() => document.fonts.ready);
  for (const p of ["iphone", "android"]) {
    await page.evaluate((p) => { document.body.className = "print"; document.body.dataset.p = p; }, p);
    await page.waitForTimeout(300);
    await page.locator("#" + p).screenshot({ path: `${out}HBDYWI-Companion-${p === "iphone" ? "iPhone" : "Android"}.png`, animations: "disabled" });
  }
  await page.evaluate(() => { document.body.className = "print both"; });
  await page.emulateMedia({ media: "print" });
  await page.pdf({ path: out + "HBDYWI-Companion-Add-to-Phone.pdf", width: "8.5in", height: "11in", printBackground: true, preferCSSPageSize: true });
  console.log("built", out);
} finally { await b.close(); srv.kill(); }
