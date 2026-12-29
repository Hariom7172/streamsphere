// Read-only checks for an explicitly selected local or HTTPS staging origin.
// Run from Backend. This script never imports dotenv or reads provider credentials.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const url = new URL(process.env.STREAMSPHERE_PREVIEW_ORIGIN);
assert.equal(url.origin, process.env.STREAMSPHERE_PREVIEW_ORIGIN, "Use an origin without credentials, path, query or trailing slash");
const local = ["localhost", "127.0.0.1"].includes(url.hostname);
assert(local || url.protocol === "https:", "Hosted staging requires HTTPS");
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome", headless: true });
try {
  const page = await browser.newPage({ baseURL: url.origin, viewport: { width: 360, height: 800 } });
  page.setDefaultTimeout(30000);
  const failures = [];
  page.on("pageerror", () => failures.push("uncaught browser exception"));
  page.on("request", request => {
    if (!local && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(request.url())) failures.push("loopback reference");
  });
  page.on("response", response => {
    const path = new URL(response.url()).pathname;
    if (response.status() >= 400 && !(response.status() === 401 && path.startsWith("/api/v1/users/"))) {
      failures.push(response.status() + " " + response.request().resourceType());
    }
  });
  const health = await page.request.get("/healthz", {timeout:90000});
  assert.equal(health.status(), 200);
  assert.equal((await health.json()).ready, true);
  for (const path of ["studio","admin/reports","payments/status"]) {
    const reply = await page.request.get("/api/v1/" + path);
    assert.equal(reply.status(), 401);
    assert.equal((await reply.json()).success, false);
  }
  console.log("Readiness and anonymous authorization checked");
  const go = async path => {
    const response = await page.goto(path);
    assert.equal(response.status(), 200);
    assert.equal(new URL(page.url()).origin, url.origin);
  };
  await go("/");
  const lessons = page.locator('a[href^="/watch/original-"]');
  await lessons.first().waitFor();
  const links = await lessons.evaluateAll(items => items.map(item => item.getAttribute("href")));
  assert.equal(new Set(links).size, 12);
  for (const link of links) {
    const img = page.locator('a[href="' + link + '"] img').first();
    await img.scrollIntoViewIfNeeded();
    await img.evaluate(el => el.decode());
    assert(await img.evaluate(el => el.naturalWidth >= 640));
  }
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const button = name => page.getByRole("button", { name, exact: true });
  await button("Toggle navigation").click();
  assert.equal(await button("Toggle navigation").getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  await button("Education").click();
  await page.waitForURL(current => current.searchParams.get("category") === "Education");
  await lessons.first().waitFor();
  await page.getByLabel("Search videos",{exact:true}).fill("pendulum");
  await button("Submit search").click();
  await page.getByRole("heading", {name:"A pendulum clock"}).waitFor();
  console.log("Mobile navigation, category, search and posters checked");
  for (const path of links) {
    await go(path);
    const player = page.locator("video").first();
    await player.evaluate(async el => { el.muted = true; await el.play(); });
    await page.waitForFunction(() => document.querySelector("video")?.currentTime > 0.1);
    await player.evaluate(el => { el.pause(); el.currentTime = 2; });
    await page.waitForFunction(() => {
      const el = document.querySelector("video");
      return el && !el.seeking && el.currentTime >= 1.9 && !el.error;
    });
  }
  console.log("12 original watch links, playback and seeking checked");
  await page.setViewportSize({width:1440,height:900});
  for (const slug of ["about","privacy","terms","guidelines","copyright","contact","refunds"]) {
    await go("/" + slug);
    await page.getByRole("heading", {level:1}).waitFor();
    assert.equal(await page.locator('a[href^="mailto:"]').count(), 1);
    assert(!await page.getByRole("heading", {name:"Page not found"}).count());
  }
  assert.deepEqual(failures, []);
  console.log("Seven information pages and browser errors checked");
} finally {
  await browser.close();
}
