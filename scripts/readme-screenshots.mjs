// Regenerate the screenshots used in README.md (they show the built-in demo project, not real footage).
//
//   npm run build && npx vite preview --port 4173 &      # serve the production build
//   node scripts/readme-screenshots.mjs                   # writes docs/screenshots/*.png
//
// Environment: BASE_URL (default http://localhost:4173), FREECUT_CHROMIUM (path to a Chromium/Chrome binary, optional).
import { mkdirSync } from "node:fs";
import { chromium, devices } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:4173";
const OUT = new URL("../docs/screenshots/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.FREECUT_CHROMIUM || undefined,
  args: ["--no-sandbox"],
});
const shot = (page, name) => page.screenshot({ path: `${OUT}${name}.png` });
const addButtons = (page) => page.getByRole("button", { name: /^Add .* to timeline$/ });

// ───────── desktop ─────────
{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole("button", { name: "New project" }).first().click();
  await page.getByRole("button", { name: "Back to home" }).waitFor();
  // a few clips end to end on the main track, then select the second one
  for (let i = 0; i < 3; i += 1) await addButtons(page).nth(i).click();
  await page.waitForTimeout(600);
  await page.locator(".ve-vclip").first().click(); // select one: its trim grips show
  for (let i = 0; i < 5; i += 1) await page.getByRole("button", { name: "Zoom out" }).click(); // see them all
  await page.locator(".ve-tl-scroll").evaluate((el) => (el.scrollLeft = 0)); // back to the start
  await page.waitForTimeout(900); // filmstrips / art settle
  await shot(page, "desktop-editor");
  await ctx.close();
}

// ───────── phone ─────────
{
  const { defaultBrowserType, ...phone } = devices["iPhone 13"];
  void defaultBrowserType;
  const ctx = await browser.newContext({ ...phone, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole("button", { name: "New video" }).first().waitFor();
  await page.waitForTimeout(1200); // the hero scene animates in
  await shot(page, "phone-home");

  await page.getByRole("button", { name: "New video" }).first().click();
  await page.getByRole("button", { name: "Back to home" }).waitFor();
  await page.locator(".ve-mob-tool", { hasText: "Media" }).click();
  for (let i = 0; i < 3; i += 1) await addButtons(page).nth(i).click();
  await page.getByRole("button", { name: "Done" }).click();
  await page.waitForTimeout(600);
  await page.locator(".ve-vclip").first().click(); // select the first clip: its trim grips show
  for (let i = 0; i < 8; i += 1) await page.getByRole("button", { name: "Zoom out" }).click(); // see several clips
  await page.locator(".ve-mob-scroll").evaluate((el) => (el.scrollLeft = 0)); // the playhead is the scroll position
  await page.waitForTimeout(900);
  await shot(page, "phone-editor");
  await ctx.close();
}

await browser.close();
console.log(`screenshots written to ${OUT}`);
