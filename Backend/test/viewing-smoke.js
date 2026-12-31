// Local tests use an isolated in-memory store. Hosted account checks require an explicit flag.
import { randomUUID } from "node:crypto";
import { memoryStore } from "./viewer-store.js";
import { libraryHandler } from "../viewer/library.js";
import { viewerJourney } from "./viewer-journey.js";
import { publicSearch } from "../api/search.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import express from "express";

const target = process.argv[2];
let site, origin;
if (target) {
  const url = new URL(target);
  assert.equal(url.origin, target);
  assert.equal(url.protocol, "https:");
  assert(/^streamsphere-watch[-a-z0-9]*\.vercel\.app$/.test(url.hostname));
  origin = url.origin;
} else {
  const root = new URL("../../Frontend/Video%20Watching%20Platform/dist-viewing/release/public/", import.meta.url);
  const config = JSON.parse(await readFile(new URL("../vercel.json", root)));
  assert.equal(config.outputDirectory, "public");
  const app = express();
  app.get("/api/search", publicSearch(async ({query,id}) => {
    const found = { _id:"vTest123456", source:"youtube", title:"A movie outside the catalog",
      channelTitle:"Film studio", thumbnail:"https://i.ytimg.com/vi/vTest123456/mqdefault.jpg" };
    return {items:query === "फिल्म & trailer" || id === found._id ? [found] : []};
  }));
  app.get("/api/discover", (req,res) => res.json({ items: Array.from({ length: 20 }, (_, i) => ({
    _id: String(i).padStart(11, "0"), source: "youtube", category: ["Music","Action","Entertainment","Sports","Gaming"][i % 5],
    title: "Fixture " + i, channelTitle: "Guest channel", thumbnail: "https://i.ytimg.com/vi/sample/mqdefault.jpg",
  })) }));
  app.use((req, res, next) => {
    for (const h of config.headers[0].headers) res.set(h.key,h.value);
    if (config.rewrites.some(rule => rule.source === req.path) || /^\/youtube\/[\w-]{11}$/.test(req.path) ||
      /^\/channel\/[a-z0-9][a-z0-9_.-]{2,31}$/.test(req.path)) req.url = "/index.html";
    next();
  });
  app.use(express.static(fileURLToPath(root)));
  site = app.listen(0, "127.0.0.1");
  await once(site, "listening");
  origin = "http://127.0.0.1:" + site.address().port;
  app.all("/api/library", express.json({ limit: "1250000" }), libraryHandler(memoryStore(), origin));
}
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true, args: [
    "--disable-gpu", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
  ] });
  if (!target && process.env.VIEWER_ACCOUNT_ONLY === "1") {
    await viewerJourney(browser, origin, { username: "qa" + randomUUID().slice(0, 12), password: randomUUID() }, true);
    await browser.close();
    site.close();
    process.exit(0);
  }
  const tab = await browser.newPage({ baseURL: origin, viewport: { width: 360, height: 800 } });
  tab.setDefaultTimeout(target ? 60000 : 30000);
  const problems = [];
  await tab.route("https://www.youtube-nocookie.com/**", route => route.fulfill({ contentType: "text/html", body: "Player fixture" }));
  if (!target) await tab.route("https://i.ytimg.com/**", route => route.fulfill({
    contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"/>',
  }));
  tab.on("pageerror", error => {
    console.error("Viewer page error", error.name);
    problems.push("uncaught exception");
  });
  tab.on("requestfailed", request => {
    if (new URL(request.url()).origin === origin && ["document","script","stylesheet"].includes(request.resourceType())) {
      console.error("Viewer resource failed", request.resourceType(), request.failure()?.errorText);
    }
  });
  tab.on("request", request => {
    const url = new URL(request.url());
    if (url.origin === "https://i.ytimg.com" || url.origin === "https://www.youtube-nocookie.com") return;
    if (url.protocol !== "data:" && (url.origin !== origin || (url.pathname.startsWith("/api/") && !["/api/discover","/api/library","/api/search"].includes(url.pathname)))) problems.push("unexpected network access");
  });
  tab.on("response", r => { if (r.status() >= 400) problems.push("HTTP " + r.status()); });
  const visit = async path => {
    const response = await tab.goto(path, { waitUntil: "domcontentloaded" });
    assert.equal(tab.url(),origin + path);
    assert.equal(response.status(),200);
    assert.match(response.headers()["content-security-policy"] || "", /frame-ancestors 'none'/);
    assert.equal(response.headers()["x-content-type-options"], "nosniff");
    await tab.getByRole("heading",{level:1}).waitFor();
  };
  await visit("/");
  await tab.locator("header").getByRole("link", { name: "Login" }).waitFor();
  await tab.locator("header").getByRole("link", { name: "Register" }).waitFor();
  assert.equal(await tab.locator('aside a[href="/login"],dialog a[href="/register"],aside a[href="/register"],dialog a[href="/login"]').count(),0);
  await tab.getByRole("button",{name:"Toggle navigation"}).click();
  assert.equal(await tab.locator('aside a[href="/motion-lab"],dialog a[href="/motion-lab"]').count(), 0);
  for (const name of ["Home","Explore","Subscriptions","Watch Later","Watch History","Liked Videos","Playlists","Creator Studio","Membership Compare plans"]) {
    await tab.getByRole("dialog").getByRole("link",{name,exact:true}).waitFor();
  }
  const capture = async name => {
    if (!target && process.env.PLAN_SHOTS === "1") await tab.screenshot({path:"node_modules/.cache/plan-"+name+".jpg",animations:"disabled",fullPage:name!=="drawer",quality:85});
  };
  await capture("drawer");
  await tab.getByRole("dialog").getByRole("link",{name:"Membership Compare plans"}).click();
  await tab.waitForURL(origin+"/plans");
  await tab.getByText("Creator access").waitFor();
  assert.equal(await tab.locator(".plan-card button:disabled").count(),2);
  assert.deepEqual(await tab.locator(".plan-price strong").allTextContents(),["₹0","₹39","₹79"]);
  for (const width of [320,768,1024,1440]) {
    await tab.setViewportSize({width,height:900});
    assert(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (width >= 1024) assert(await tab.evaluate(() =>
      document.querySelector(".rail").getBoundingClientRect().right <= document.querySelector(".membership").getBoundingClientRect().left));
    if (width===320 || width===1440) await capture(String(width));
  }
  await tab.getByRole("button",{name:"Toggle navigation"}).click();
  await tab.locator(".compact .rail .plan-shortcut").waitFor();
  await tab.getByRole("button",{name:"Toggle navigation"}).click();
  await tab.getByRole("button",{name:"Light theme"}).click();
  await capture("light");
  await tab.getByRole("link",{name:"Log in for Free"}).click();
  await tab.waitForURL(origin+"/login");
  await tab.setViewportSize({width:360,height:800});
  await visit("/");
  console.log("Guest plan prices, mobile drawer, desktop sidebar and login handoff passed");
  const external = tab.locator('.video-card a[href^="/youtube/"]');
  await external.nth(17).waitFor();
  const button = name => tab.getByRole("button", { name, exact: true });
  assert.equal(await external.count(),18);
  for (const category of ["Music","Action","Entertainment","Sports","Gaming"]) {
    await button(category).click();
    await tab.getByRole("button", { name: category, exact: true, pressed: true }).waitFor();
    assert(await external.count() > 0);
    assert((await external.first().locator("..").innerText()).includes(category));
  }
  await button("All").click();
  await button("More from YouTube").click();
  await external.nth(18).waitFor();
  await external.first().locator("img").evaluate(el => el.decode());
  const watch = await external.first().getAttribute("href");
  await external.first().click();
  await tab.waitForURL(origin + watch);
  await tab.locator("iframe").waitFor();
  await visit(watch);
  assert.equal(await tab.locator("iframe").getAttribute("src"), "https://www.youtube-nocookie.com/embed/" + watch.split("/").pop() + "?playsinline=1");
  assert.equal(await tab.evaluate(() => localStorage.length + sessionStorage.length),0);
  await visit("/");
  await external.nth(17).waitFor();
  console.log("Guest discovery, five categories, more results, direct embed route and no local history passed");
  if (!target) {
    const queries = [];
    tab.on("request", request => {
      const url = new URL(request.url());
      if (url.pathname === "/api/search") queries.push(url.searchParams.get("q") || url.searchParams.get("id"));
    });
    const box = tab.getByRole("searchbox");
    await button("Gaming").click();
    await box.fill("फिल्म & trailer");
    assert.equal(queries.length,0);
    await box.press("Enter");
    await tab.waitForURL(url => url.pathname === "/explore" && url.searchParams.get("q") === "फिल्म & trailer");
    await external.first().waitFor();
    assert.deepEqual(queries,["फिल्म & trailer"]);
    assert.equal(await external.first().getAttribute("href"),"/youtube/vTest123456");
    await external.first().click();
    await tab.locator("iframe").waitFor();
    await tab.reload();
    await tab.getByRole("heading",{name:"A movie outside the catalog"}).waitFor();
    assert((await tab.locator("iframe").getAttribute("src")).includes("/embed/vTest123456?"));
    await tab.goBack();
    await external.first().waitFor();
    assert.equal(await box.inputValue(),"फिल्म & trailer");
    await box.fill("nothing here");
    await button("Submit search").click();
    await tab.getByText(/No playable matches/).waitFor();
    await button("Clear search").click();
    await external.nth(17).waitFor();
    assert.equal(await box.inputValue(),"");
    await visit("/");
    console.log("Title submit, button, Unicode, category reset, empty state, watch reload, Back and clear passed");
  }
  const lessons = tab.locator('.video-card a[href^="/watch/original-"]');
  await lessons.first().waitFor();
  const links = await lessons.evaluateAll(items => items.map(item => item.getAttribute("href")));
  assert.equal(new Set(links).size,12);
  for (const image of await lessons.locator("img").all()) {
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(el => el.decode());
    assert(await image.evaluate(el => el.naturalWidth >= 640));
  }
  for (const width of [360, 768, 1440]) {
    await tab.setViewportSize({width,height:820});
    assert(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.RC_AXE === "1") {
      const source = await readFile("node_modules/.cache/qa-tools/node_modules/axe-core/axe.min.js","utf8");
      await tab.evaluate(source);
      const errors = await tab.evaluate(async () => (await window.axe.run(document,{
        runOnly:{ type:"tag", values:["wcag2a","wcag2aa","wcag21a","wcag21aa"] },
      })).violations.map(issue => [issue.id,issue.nodes.map(node => [node.target,node.failureSummary])]));
      assert.deepEqual(errors, []);
    }
  }
  await button("Light theme").click();
  await button("Dark theme").click();
  await button("Education").click();
  await tab.waitForURL(url => url.searchParams.get("category") === "Education");
  const search = tab.getByRole("searchbox");
  await search.fill("pendulum");
  await tab.getByRole("heading",{ name:"A pendulum clock" }).waitFor();
  assert.equal(await lessons.count(), 1);
  await search.fill("nonmatchingquery");
  await button("Show all videos").click();
  await tab.waitForURL(origin + "/");
  // Router history can update before React commits the unfiltered grid.
  await tab.getByRole("button", { name: "All", exact: true, pressed: true }).waitFor();
  await lessons.nth(11).waitFor();
  assert.equal(await lessons.count(), 12);
  console.log("Guest catalog, thumbnails, widths, search, reset, themes and category filtering passed");
  await tab.locator("aside").getByRole("link", {name:"Explore",exact:true}).click();
  await tab.waitForURL(origin + "/explore");
  await button("Motion Lab").click();
  await tab.getByRole("button", {name:"Motion Lab",exact:true,pressed:true}).waitFor();
  assert.equal(await external.count(),0);
  assert.deepEqual(await lessons.evaluateAll(items => items.map(item => item.getAttribute("href"))), links);
  await visit("/motion-lab");
  await lessons.nth(11).waitFor();
  assert.equal(await lessons.count(),12);
  console.log("Motion Lab absent from both menus and all 12 originals available via Explore and direct link");
  let count = 0;
  for (const path of links) {
    if (count === 6) await tab.setViewportSize({width:360,height:800});
    await visit(path);
    if (count === 0) await tab.reload();
    const video = tab.locator("video");
    await video.evaluate(async el => { el.muted=true; await el.play(); });
    await tab.waitForFunction(() => document.querySelector("video")?.currentTime >= 0.35);
    const metrics = await video.evaluate(el => {
      el.pause();
      el.currentTime=4;
      return [el.videoWidth,el.duration,el.error?.code];
    });
    assert(metrics[0] === 960 && metrics[1] > 9 && !metrics[2]);
    await tab.waitForFunction(() => {
      const v = document.querySelector("video");
      return v && !v.seeking && Math.abs(v.currentTime-4)<0.3 && !v.error;
    });
    if (count === 0) {
      const url = await video.evaluate(el => el.currentSrc);
      const range = await tab.request.get(url, { headers: {Range:"bytes=10-109"} });
      assert.equal(range.status(),206);
      assert.equal((await range.body()).length,100);
    }
    count++;
  }
  console.log(count,"public clips played and sought, including a direct reload and byte range");
  for (const path of ["about","privacy","terms","contact","copyright"]) {
    await visit("/"+path);
    assert.equal(await tab.locator('a[href^="mailto:"]').count(),1);
  }
  for (const path of ["/api/v1/videos","/api/v1/users/current-user","/api/v1/users/watch-history","/api/v1/payments/status","/library.js","/channel.js","/plans.js","/upload","/dashboard","/.env","/vercel.json","/src/services/youtube.js"]) {
    const r=await tab.request.get(path,{maxRedirects:0});
    assert.equal(r.status(),404,path + " must not be exposed");
  }
  assert.deepEqual(problems,[]);
  console.log("Five information pages, twelve excluded paths, no unexpected API or third-party requests");
  if (!target || process.env.VIEWER_NEW_TEST_ACCOUNT === "1") {
    await viewerJourney(browser, origin, { username: "qa" + randomUUID().slice(0, 12), password: randomUUID() }, !target);
  }
} finally {
  await browser?.close();
  site?.close();
}
