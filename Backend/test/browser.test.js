import { createHmac, randomUUID } from "node:crypto";
import { User } from "../src/models/user.model.js";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { fixture, png } from "./fixture.js";
import { Playlist } from "../src/models/playlist.model.js";
import { Video } from "../src/models/video.model.js";

const frontend = new URL("../../Frontend/Video%20Watching%20Platform/", import.meta.url);

async function productionBundle() {
  if (process.env.RC_DIST === "1") {
    const directory = new URL("dist/", frontend);
    const files = await readdir(new URL("assets/", directory));
    return Promise.all(["mark.svg", "theme.js", "index.html", ...files.map(file => "assets/" + file)]
      .map(async fileName => ({ fileName, source: await readFile(new URL(fileName, directory)) })));
  }
  const resolve = createRequire(new URL("package.json", frontend)).resolve;
  const { build } = await import(pathToFileURL(resolve("vite")));
  process.env.VITE_API_URL = "/api/v1";
  const result = await build({
    root: fileURLToPath(frontend), envDir: false, logLevel: "error",
    build: { write: false },
  });
  const bundle = (Array.isArray(result) ? result[0] : result).output;
  for (const fileName of ["mark.svg", "theme.js"]) bundle.push({ fileName, source: await readFile(new URL("public/" + fileName, frontend)) });
  return bundle;
}

test("production React app, cookie sessions and Express in Chrome", { timeout: 240000 }, async t => {
  const bundle = await productionBundle();
  console.log("Production build ready");
  const { origin, request } = await fixture(t, bundle);
  console.log("Local API ready");
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome", headless: true, args: ["--disable-gpu", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"] });
  t.after(() => browser.close());
  console.log("Headless Chrome ready");
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("console", entry => {
    if (entry.type() === "error" && !entry.text().startsWith("Failed to load resource:")) errors.push("console error");
  });
  page.on("response", r => {
    const path = new URL(r.url()).pathname;
    if (r.status() >= 400 && r.status() !== 401) console.log("Unexpected HTTP status", r.status(), path);
  });
  page.on("pageerror", error => errors.push(error.name));
  const button = name => page.getByRole("button", { name, exact: true });
  const heading = name => page.getByRole("heading", { name, exact: true });
  const image = { name: "mock.png", mimeType: "image/png", buffer: png };
  const creator = new FormData();
  creator.append("fullname", "Second Creator");
  creator.append("username", "second");
  creator.append("email", "second@example.test");
  creator.append("password", "test-account");
  creator.append("avatar", new Blob([png], { type: "image/png" }), "mock.png");
  await request("POST", "users/register", 201, creator);
  const account = button("Account for tester");
  const go = path => page.goto(origin + path);
  // An independent account exercises the optional registration cover. The
  // original journey below still signs up without one and adds it in Studio.
  const signup = await browser.newPage({ viewport: { width: 360, height: 800 } });
  signup.setDefaultTimeout(15000);
  await signup.goto(origin + "/register");
  await signup.getByLabel("Full name").fill("Cover Tester");
  await signup.getByLabel("Username").fill("cover-tester");
  await signup.getByLabel("Email", { exact: true }).fill("cover@example.test");
  await signup.getByLabel("Password").fill("example-test");
  await signup.locator("#avatar").setInputFiles(image);
  const picker = signup.locator("#coverImage");
  await picker.setInputFiles({ ...image, buffer: Buffer.alloc(0) });
  assert(await signup.getByRole("button", { name: "Register" }).isDisabled());
  await signup.getByRole("button", { name: "Remove cover" }).click();
  await picker.setInputFiles(image);
  await signup.getByAltText("Channel cover preview").evaluate(img => img.decode());
  assert(await signup.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await signup.getByRole("button", { name: "Remove cover" }).click();
  assert.equal(await picker.evaluate(input => input.files.length), 0);
  await picker.setInputFiles(image);
  const created = signup.waitForResponse(r => r.url().endsWith("/users/register") && r.status() === 201);
  await signup.getByRole("button", { name: "Register" }).click();
  const registered = (await (await created).json()).data;
  assert(registered.coverImage.startsWith("/mock/image"));
  assert.notEqual(registered.coverImage, registered.avatar);
  await signup.getByLabel("Email address").fill("cover@example.test");
  await signup.getByLabel("Password").fill("example-test");
  await signup.getByRole("button", { name: "Login" }).click();
  const checkCover = async (tab, alt = "Cover Tester channel cover") => {
    const cover = tab.getByAltText(alt, { exact: true });
    await cover.waitFor();
    assert.equal(await cover.getAttribute("src"), registered.coverImage);
    await cover.evaluate(img => img.decode());
    assert(await cover.evaluate(img => img.clientHeight > 0 && img.clientWidth > 0));
    assert(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  await checkCover(signup);
  await signup.reload();
  await checkCover(signup);
  await signup.goto(origin + "/dashboard");
  await checkCover(signup, "Cover image preview");
  await signup.goto(origin + "/videos");
  await checkCover(signup);
  await signup.close();
  await go("/channel/cover-tester");
  await checkCover(page);
  assert.equal(await page.getByText(/Change cover image/).count(), 0);
  console.log("Registration cover verified on mobile Home, reload, dashboard, My videos and signed-out channel");
  console.log("Verifying signed-out catalog");
  await go("/");
  const originals = page.locator('a[href^="/watch/original-"]');
  await originals.first().waitFor();
  assert.equal(await originals.count(), 12);
  const paths = await originals.evaluateAll(items => items.map(item => item.getAttribute("href")));
  for (const thumb of await originals.locator("img").all()) {
    await thumb.scrollIntoViewIfNeeded();
    await thumb.evaluate(img => img.decode());
    assert(await thumb.evaluate(img => img.naturalWidth >= 640));
  }
  if (process.env.RC_AXE === "1") {
    for (const width of [360, 1440]) {
      await page.setViewportSize({width, height: 820});
      await page.addScriptTag({ path: "node_modules/.cache/qa-tools/node_modules/axe-core/axe.min.js" });
      const issues = await page.evaluate(async () => (await window.axe.run(document,{
        runOnly: {type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]},
      })).violations.map(issue=>[issue.id, issue.nodes.map(node=>node.target.join(" ")).slice(0,4)]));
      console.log("axe",width,JSON.stringify(issues));
      assert.deepEqual(issues,[]);
      if (process.env.RC_SCREENSHOTS === "1") {
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:"node_modules/.cache/rc-screens/guest-"+width+".png"});
      }
    }
  }
  for (const path of paths) {
    await go(path);
    const player = page.locator("video");
    await player.evaluate(async el=>{el.muted=true;await el.play();});
    await page.waitForFunction(()=>document.querySelector("video").currentTime>0.1);
    assert(await player.evaluate(el=>el.videoWidth===960 && !el.error));
  }
  console.log("12 originals decoded and played without login");
  const clips = ["Music","Action","Entertainment"].map((category,index)=>({
    _id:"QA_YT00000"+index,category,title:"Fixture "+category,thumbnail:"/mark.svg",
    channelTitle:"Fixture channel",source:"youtube",definition:index===1?"hd":"sd",
  }));
  const youtubePattern="**/api/v1/discovery/youtube?*";
  const embedPattern="https://www.youtube-nocookie.com/embed/**";
  const requests=[];
  await page.route(youtubePattern,route=>{
    const params=new URL(route.request().url()).searchParams;
    requests.push(params);
    const items=clips.filter(clip=>params.has("id") ? params.get("id")===clip._id :
      params.get("category")==="All" || params.get("category")===clip.category);
    return route.fulfill({json:{success:true,statusCode:200,data:{items,next:null}}});
  });
  await page.route(embedPattern,route=>route.fulfill({contentType:"text/html",body:"<title>Mock embed</title>"}));
  await go("/");
  await heading("Fixture Entertainment").waitFor();
  assert(requests.some(query=>query.get("mix")==="1"));
  for(const item of clips){
    // The mixed shelf already contains this title. Wait for the selected
    // category's requests before checking that its results replaced the mix.
    const forCategory = path => page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname === path && url.searchParams.get("category") === item.category;
    });
    const external = forCategory("/api/v1/discovery/youtube");
    const uploads = forCategory("/api/v1/videos");
    await button(item.category).click();
    assert.equal((await external).status(), 200);
    assert.equal((await uploads).status(), 200);
    await page.waitForFunction(() => document.querySelectorAll('a[href^="/youtube/"]').length === 1);
    await heading(item.title).waitFor();
    assert.equal(await page.locator('a[href^="/youtube/"]').count(),1);
  }
  await button("Action").click();
  await heading("Fixture Action").click();
  const embed=page.locator("iframe");
  assert.equal(await embed.getAttribute("src"),"https://www.youtube-nocookie.com/embed/QA_YT000001?playsinline=1");
  assert.equal(await embed.getAttribute("referrerpolicy"),"strict-origin-when-cross-origin");
  const previous=await embed.elementHandle();
  await button("Reload player").click();
  await page.waitForFunction(frame=>!frame.isConnected,previous);
  await page.unroute(youtubePattern);
  await page.unroute(embedPattern);
  await go("/");
  await originals.first().waitFor();
  console.log("Mock YouTube mix, category changes, official embed URL and reload verified");
  await go("/explore?query=pendulum");
  await heading("A pendulum clock").waitFor();
  await go("/contact");
  await heading("Contact Us").waitFor();
  assert.equal(await page.locator('a[href^="mailto:"]').count(),1);
  await go("/playlists");
  await page.waitForURL(origin + "/login");
  await page.getByRole("link", { name: "Register" }).press("Enter");
  await page.getByLabel("Full name").fill("Test User");
  await page.getByLabel("Username").fill("tester");
  await page.getByLabel("Email").fill("tester@example.test");
  await page.getByLabel("Password").fill("example-test");
  await page.getByLabel(/Avatar image/).setInputFiles(image);
  await button("Register").press("Enter");
  await heading("Welcome Back").waitFor();
  // Login must recover the original destination without navigating to it again.
  await page.getByLabel("Email address").fill("tester@example.test");
  await page.getByLabel("Password").fill("example-test");
  await button("Login").press("Enter");
  await heading("Private playlists").waitFor();
  await account.waitFor();
  await page.getByText("Create a playlist to save videos.").waitFor();
  await page.route("**/api/v1/users/current-user", route => route.abort("failed"), { times: 1 });
  await page.reload();
  await page.getByText(/Session unavailable/).waitFor();
  await button("Retry").press("Enter");
  await account.waitFor();
  await page.context().clearCookies({ name: "accessToken" });
  const renewed = page.waitForResponse(r => r.url().endsWith("/refresh-token") && r.status() === 200);
  await page.reload();
  await renewed;
  await heading("Private playlists").waitFor();
  await page.getByLabel("Playlist title").fill("Later");
  const createdList = page.waitForResponse(response =>
    response.request().method() === "POST" && new URL(response.url()).pathname === "/api/v1/playlists");
  await button("Create playlist").press("Enter");
  // The sidebar's "Watch later" link is already visible while the POST is pending.
  const playlistCreated = await createdList;
  assert.equal(playlistCreated.status(), 201);
  const playlistLink = page.getByRole("link", { name: "Later", exact: true });
  await playlistLink.waitFor();
  assert.equal(await playlistLink.getAttribute("href"), "/playlists/" + (await playlistCreated.json()).data._id);

  await go("/channel/second");
  await button("Subscribe").press("Enter");
  await button("Unsubscribe").waitFor();
  await go("/subscriptions");
  await page.getByRole("link", { name: "@second" }).waitFor();
  const bounds = await button("Unsubscribe").boundingBox();
  assert(bounds);
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.getByText(/Subscribe from a video/).waitFor();

  // A short synthetic WebM exercises the actual HTML video element without a network provider.
  console.log("Testing playback");
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 90;
    const context = canvas.getContext("2d");
    const stream = canvas.captureStream(10);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const result = new Promise((resolve, reject) => {
      recorder.ondataavailable = e => resolve(e.data);
      setTimeout(() => reject(new Error("WebM fixture timeout")), 5000);
    });
    recorder.start();
    for (let frame = 0; frame < 16; frame++) {
      context.fillStyle = "rgb(0,0," + (140 + frame * 5) + ")";
      context.fillRect(0, 0, 160, 90);
      await new Promise(resolve => setTimeout(resolve, 110));
    }
    recorder.stop();
    const blob = await result;
    stream.getTracks().forEach(track => track.stop());
    return [...new Uint8Array(await blob.arrayBuffer())];
  });
  const clip = Buffer.from(bytes);
  assert(clip.length > 0);
  // Emulate byte-range delivery so Chrome can seek without fetching the whole recording again.
  await page.route("**/mock/video", route => {
    const range = route.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/);
    const headers = { "Accept-Ranges": "bytes" };
    if (!range) return route.fulfill({ headers, contentType: "video/webm", body: clip });
    const start = Number(range[1]), end = Math.min(Number(range[2] || clip.length - 1), clip.length - 1);
    if (start > end) return route.fulfill({ status: 416, headers: { "Content-Range": "bytes */" + clip.length } });
    headers["Content-Range"] = "bytes " + start + "-" + end + "/" + clip.length;
    return route.fulfill({ status: 206, headers, contentType: "video/webm", body: clip.subarray(start, end + 1) });
  });
  await go("/upload");
  await page.locator('[name="videoFile"]').setInputFiles({ name: "clip.webm", mimeType: "video/webm", buffer: clip });
  await page.locator('[name="thumbnail"]').setInputFiles(image);
  await page.getByLabel("Title", { exact: true }).fill("Browser demo");
  const tags = page.getByLabel(/Tags \(comma/);
  await tags.fill("1,2,3,4,5,6,7,8,9,10,11");
  assert(await button("Upload video").isDisabled());
  await page.getByText(/11\/10 tags/).waitFor();
  await tags.fill("tech, browser");
  await button("Upload video").press("Enter");
  await heading("My videos").waitFor();
  await page.getByRole("link", { name: "Edit", exact: true }).press("Enter");
  await page.locator('[name="captions"]').setInputFiles({ name: "subtitles.vtt", mimeType: "text/vtt",
    buffer: Buffer.from("WEBVTT\n\n00:00:00.000 --> 00:00:01.500\nSynthetic captions\n") });
  await button("Add captions").press("Enter");
  await button("Replace captions").waitFor();
  await page.getByLabel("Title", { exact: true }).fill("Browser demo");
  await button("Save changes").press("Enter");
  await page.getByRole("link", { name: /Browser demo/ }).press("Enter");
  await page.locator("video").waitFor();
  await page.waitForFunction(() => document.querySelector("video").textTracks[0]?.cues?.length === 1);
  await page.route("**/views", route => route.abort("failed"), { times: 1 });
  const view = page.waitForResponse(r => r.url().endsWith("/views") && r.ok());
  await page.locator("video").evaluate(element => element.play());
  await page.waitForFunction(() => document.querySelector("video").currentTime > 0, undefined, { polling: 100 });
  await button("Retry view").press("Enter");
  await view;
  await button("Watch later").press("Enter");
  await button("Remove from Watch later").waitFor();
  await button("Like").press("Enter");
  await button("Unlike").waitFor();
  const playlistResponse = page.waitForResponse(response =>
    response.request().method() === "GET" && new URL(response.url()).pathname === "/api/v1/playlists");
  await button("Save").click();
  await heading("Save to playlist").waitFor();
  const lists = await playlistResponse;
  assert.equal(lists.status(), 200);
  assert((await lists.json()).data.items.some(list => list.title === "Later"));
  await button("Save here").click();
  await page.getByText("Saved to Later").waitFor();
  await page.getByLabel("comment", { exact: true }).fill("Useful");
  await button("Post comment").press("Enter");
  await page.getByText("Useful", { exact: true }).waitFor();
  await button("Like comment · 0").press("Enter");
  await button("Unlike comment · 1").waitFor();
  await go("/watch-later");
  await heading("Browser demo").waitFor();
  await go("/liked-videos");
  await heading("Browser demo").waitFor();
  await go("/history");
  await heading("Browser demo").waitFor();
  await page.getByLabel("Search videos", { exact: true }).fill("Browser");
  await button("Submit search").press("Enter");
  await heading("Explore").waitFor();
  await heading("Browser demo").waitFor();
  for (const value of ["duration", "createdAt", "views"]) {
    const sorted = page.waitForResponse(r => r.url().includes("sortBy=" + value) && r.ok());
    await page.getByLabel("Sort videos").selectOption(value);
    await sorted;
    await heading("Browser demo").waitFor();
  }
  for (const category of ["Music","Gaming","Technology","Education","Podcasts","Live"]) {
    const filtered = page.waitForResponse(r => r.url().includes("category=" + category) && r.ok());
    await button(category).press("Enter");
    await filtered;
    await page.getByText(/No matches/).waitFor();
  }
  await button("General").press("Enter");
  await heading("Browser demo").waitFor();
  // Seed only the isolated fixture to exercise the second page and its last removal.
  const list = await Playlist.findOne({ title: "Later" });
  const extra = await Video.insertMany(Array.from({ length: 20 }, (_, index) => ({
    owner: list.owner, title: "Library example " + (index + 1),
    videoFile: "/mock/video", thumbnail: "/mock/image",
  })));
  list.videos.push(...extra.map(video => video._id));
  await list.save();
  await go("/playlists/" + list.id);
  await heading("Browser demo").waitFor();
  await button("Next").press("Enter");
  await heading("Library example 20").waitFor();
  assert.equal(new URL(page.url()).searchParams.get("page"), "2");
  await button("Remove").press("Enter");
  await heading("Browser demo").waitFor();
  assert.equal(new URL(page.url()).searchParams.get("page"), "1");
  assert.equal(await button("Next").count(), 0);
  assert.equal((await Playlist.findById(list._id)).videos.length, 20);
  await page.setViewportSize({ width: 375, height: 800 });
  await button("Toggle navigation").press("Enter");
  await page.getByRole("link", { name: "Tweets" }).press("Enter");
  await page.getByLabel("tweet", { exact: true }).fill("Mobile update");
  await button("Post tweet").press("Enter");
  await page.getByText("Mobile update").waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button("Like tweet · 0").press("Enter");
  await button("Unlike tweet · 1").waitFor();
  await account.press("Enter");
  await button("Logout").press("Enter");
  await heading("Welcome Back").waitFor();
  await go("/videos");
  await heading("Welcome Back").waitFor();
  await page.getByLabel("Email address").fill("tester@example.test");
  await page.getByLabel("Password").fill("example-test");
  await button("Login").press("Enter");
  await heading("My videos").waitFor();
  console.log("Testing settings and Studio");
  await go("/dashboard");
  await heading("Cover image").waitFor();
  await button("Add cover image").waitFor();
  const coverFile = page.locator('[name="coverImage"]');
  await coverFile.setInputFiles(image);
  await page.locator('img.cover-photo[src^="blob:"]').waitFor();
  await button("Discard preview").click();
  assert.equal(await page.locator(".cover-photo").count(), 0);
  await coverFile.setInputFiles(image);
  await button("Update cover image").click();
  await button("Change cover image").waitFor();
  const initialCover = await page.locator(".cover-photo").getAttribute("src");
  assert(initialCover.startsWith("/mock/image"));
  await page.reload();
  await heading("Cover image").waitFor();
  assert.equal(await page.locator(".cover-photo").getAttribute("src"), initialCover);
  await go("/settings");
  await page.getByLabel("Full name").fill("New name");
  await button("Save profile").press("Enter");
  await page.getByText("Profile saved", { exact: true }).waitFor();
  for (const field of ["avatar", "coverImage"]) {
    const label = field === "avatar" ? "avatar" : "cover image";
    await page.locator('[name="' + field + '"]').setInputFiles(image);
    await page.locator('img[src^="blob:"]').waitFor();
    const updated = page.waitForResponse(r => r.url().includes("/users/update-") && r.ok());
    await button("Update " + label).press("Enter");
    await updated;
    await page.locator('img[src^="blob:"]').waitFor({ state: "detached" });
  }
  await go("/channel");
  await heading("New name").waitFor();
  await go("/studio");
  await heading("Popular videos").waitFor();
  await button("Change cover image").waitFor();
  const savedCover = await page.locator(".cover-photo").getAttribute("src");
  assert.notEqual(savedCover, initialCover);
  await page.setViewportSize({width:360,height:800});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  await page.locator('[name="coverImage"]').setInputFiles(image);
  await button("Update cover image").click();
  await page.locator('img.cover-photo[src^="/mock/image"]').waitFor();
  const replacement = await page.locator(".cover-photo").getAttribute("src");
  assert.notEqual(replacement, savedCover);
  await page.reload();
  assert.equal(await page.locator(".cover-photo").getAttribute("src"), replacement);
  await go("/channel");
  assert.equal(await page.getByAltText("New name channel cover").getAttribute("src"), replacement);
  await page.setViewportSize({width:1280,height:850});
  console.log("Dashboard cover add, discard, replace, reload and channel verified");
  await go("/plans");
  await page.locator(".tier-free").getByText("Current plan").first().waitFor();
  assert.equal(await page.locator(".plan-card button:disabled").count(),3);
  const tester = await User.findOne({username:"tester"});
  const secret = randomUUID();
  Object.assign(process.env, { APP_ENV:"test", RAZORPAY_TEST_ENABLED:"true", RAZORPAY_KEY_ID:"rzp_test_browser",
    RAZORPAY_KEY_SECRET:secret, RAZORPAY_WEBHOOK_SECRET:randomUUID(), RAZORPAY_TEST_AMOUNT_PAISE:"3900",
    RAZORPAY_TEST_USERS:String(tester._id) });
  const originalFetch = globalThis.fetch;
  let orderCount = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (!String(url).startsWith("https://api.razorpay.com/")) return originalFetch(url, options);
    if (String(url).endsWith("/orders")) {
      orderCount++;
      return Response.json({...JSON.parse(options.body), id:"order_browser"});
    }
    if (String(url).endsWith("/payments")) return Response.json({items:[]});
    return Response.json({order_id:"order_browser",id:"pay_browser",status:"captured",amount:3900,
      currency:"INR",captured:true,created_at:Math.floor(Date.now()/1000)});
  });
  const signature = createHmac("sha256", secret).update("order_browser|pay_browser").digest("hex");
  await page.route("https://checkout.razorpay.com/v1/checkout.js", route => route.fulfill({
    contentType:"text/javascript", body:`window.Razorpay = class {
      constructor(options) { this.options = options; }
      on() {}
      open() {
        const o = this.options;
        if (o.amount !== 3900 || o.order_id !== "order_browser" || o.currency !== "INR") throw Error("Wrong checkout");
        if (!window.dismissed) { window.dismissed = true; o.modal.ondismiss(); return; }
        o.handler({razorpay_order_id:o.order_id,razorpay_payment_id:"pay_browser",razorpay_signature:"${signature}"});
      }
    }`,
  }));
  await page.setViewportSize({width:360,height:800});
  await page.reload();
  await button("Upgrade to Plus").click();
  await page.getByText(/Test order · cancelled\. Access/).waitFor();
  await button("Resume Plus").click();
  await page.getByText(/Plus active until/).waitFor();
  assert.equal(orderCount,1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  await go("/dashboard");
  await button("Export top 25 views (CSV)").waitFor();
  await go("/channel");
  await page.locator("main").getByRole("link",{name:"Plus plan"}).waitFor();
  await go("/settings");
  await page.getByText("Plus plan · Compare plans").waitFor();
  process.env.RAZORPAY_TEST_ENABLED="false";
  await page.setViewportSize({width:1280,height:850});
  console.log("Free, direct checkout, dismissal, resume, capture and creator access verified with simulator");
  await go("/admin/reports");
  await page.getByText("Administrator access required.").waitFor();
  await go("/not-a-page");
  await heading("Page not found").waitFor();
  assert.equal((await page.request.get(origin + "/assets/absent.js")).status(), 404);
  await go("/");
  await heading("Browser demo").waitFor({ state: "detached" });
  await page.locator(".video-card").first().waitFor();
  for (const width of [360,390,768,1024,1440]) {
    await page.setViewportSize({ width, height: 860 });
    await button("Toggle navigation").press("Enter");
    if (width < 1024) {
      await page.getByRole("dialog", { name: "Navigation" }).waitFor();
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      assert(await button("Toggle navigation").evaluate(node => document.activeElement === node));
    } else {
      await page.locator(".compact").waitFor();
      await button("Toggle navigation").press("Enter");
      await page.locator(".compact").waitFor({ state: "detached" });
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "overflow at " + width);
    if (process.env.RC_SCREENSHOTS === "1") await page.screenshot({ path: "node_modules/.cache/rc-screens/home-" + width + ".png" });
    console.log("Layout and keyboard", width);
  }
  await button("Light theme").press("Enter");
  await page.reload();
  await button("Dark theme").waitFor();
  await button("Dark theme").press("Enter");
  await page.getByLabel("Search videos", { exact: true }).fill("Browser");
  await page.getByRole("search").getByRole("link", { name: "Browser demo" }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("search").getByRole("link").waitFor({ state: "detached" });
  console.log("Testing network recovery");
  await page.route("**/api/v1/videos?*", route => route.abort("internetdisconnected"), { times: 1 });
  await go("/explore");
  await page.getByText(/Could not reach/).waitFor();
  let resume;
  const delayed = new Promise(resolve => { resume = resolve; });
  await page.route("**/api/v1/videos?*", async route => { await delayed; await route.continue(); }, { times: 1 });
  await button("Retry").press("Enter");
  await page.locator("main .skeleton").waitFor();
  resume();
  await page.locator(".video-card").first().waitFor();
  console.log("Testing shared cookies across tabs");
  const peer = await page.context().newPage();
  peer.setDefaultTimeout(15000);
  peer.on("pageerror", error => errors.push(error.name));
  const peerButton = name => peer.getByRole("button", { name, exact: true });
  await peer.goto(origin + "/settings");
  await peerButton("Account for tester").waitFor();
  await page.context().clearCookies({ name: "accessToken" });
  let rotations = 0;
  const count = resp => { if (resp.url().endsWith("/refresh-token") && resp.ok()) rotations++; };
  page.context().on("response", count);
  await Promise.all([page.reload(), peer.reload()]);
  await peerButton("Account for tester").waitFor();
  await account.waitFor();
  page.context().off("response", count);
  assert.equal(rotations, 1);
  await go("/login");
  await page.getByLabel("Email address").fill("second@example.test");
  await page.getByLabel("Password").fill("test-account");
  await button("Login").press("Enter");
  await peerButton("Account for second").waitFor();
  await peer.getByRole("heading", { name: "Profile · @second" }).waitFor();
  await go("/notifications");
  await button("Mark all as read (1)").press("Enter");
  await button("Mark all as read (1)").waitFor({ state: "detached" });
  const demo = await Video.findOne({ title: "Browser demo" });
  await go("/watch/" + demo.id);
  const savedPosition = page.waitForResponse(r => r.url().endsWith("/progress") && r.ok());
  await page.locator("video").evaluate(async element => {
    function pause() {
      if (element.currentTime >= 1) { element.removeEventListener("timeupdate", pause); element.pause(); }
    }
    element.addEventListener("timeupdate", pause);
    await element.play();
  });
  assert((await (await savedPosition).json()).data.position > 0);
  await go("/continue-watching");
  await heading("Browser demo").waitFor();
  await page.getByRole("link", { name: /Browser demo/ }).press("Enter");
  await page.waitForFunction(() => document.querySelector("video")?.readyState >= 1);
  console.log("Resume media", await page.locator("video").evaluate(video => ({
    seekEnd: video.seekable.length && video.seekable.end(0), duration: video.duration, time: video.currentTime,
  })));
  await page.waitForFunction(() => document.querySelector("video")?.currentTime >= 1);
  await page.waitForFunction(() => !document.querySelector("video").seeking);
  assert(await page.locator("video").evaluate(video => video.currentTime >= 1));
  await button("Report video").press("Enter");
  await page.getByRole("dialog", { name: "Report video" }).getByLabel("Additional details").fill("Synthetic report");
  await button("Submit report").press("Enter");
  await page.getByText(/Report received/).waitFor();
  await go("/reports");
  await heading("Reported video").waitFor();
  await button("Account for second").press("Enter");
  await button("Logout").press("Enter");
  await peer.waitForURL(origin + "/login");
  await heading("Welcome Back").waitFor();
  await page.getByLabel("Email address").fill("tester@example.test");
  await page.getByLabel("Password").fill("example-test");
  await button("Login").press("Enter");
  await peer.waitForURL(origin + "/settings");
  await peerButton("Account for tester").waitFor();
  // Keep the observing tab on a public route to inspect the signed-out navbar.
  // A protected report page instead redirects directly to the login form.
  await go("/");
  await account.waitFor();
  await peer.getByLabel("Current password").fill("example-test");
  await peer.getByLabel("New password", { exact: true }).fill("changed-test");
  await peer.getByLabel("Confirm new password").fill("changed-test");
  await peerButton("Change password").press("Enter");
  await peer.waitForURL(origin + "/login");
  await button("Login").waitFor({ state: "hidden" });
  await page.getByRole("link", { name: "Login", exact: true }).waitFor();
  assert.equal(await account.count(), 0);
  assert(await page.evaluate(() => [localStorage, sessionStorage].every(storage =>
    Object.keys(storage).every(key => ["streamsphere:theme", "streamsphere:session"].includes(key)))));
  await peer.close();
  await page.getByRole("link", { name: "Login", exact: true }).press("Enter");
  await page.getByLabel("Email address").fill("tester@example.test");
  await page.getByLabel("Password").fill("changed-test");
  await button("Login").press("Enter");
  await account.waitFor();
  await page.context().clearCookies();
  await go("/subscriptions");
  await heading("Welcome Back").waitFor();
  console.log("Testing synthetic staff decision");
  creator.set("username", "reviewer");
  creator.set("email", "reviewer@example.test");
  const reviewer = (await request("POST", "users/register", 201, creator)).data;
  await User.updateOne({ _id: reviewer._id }, { $set: { role: "admin" } });
  await go("/admin/reports");
  await page.getByLabel("Email address").fill("reviewer@example.test");
  await page.getByLabel("Password").fill("test-account");
  await button("Login").press("Enter");
  await heading("Review queue").waitFor();
  await page.getByText(/Synthetic report/).waitFor();
  await page.getByRole("combobox", { name: "Decision", exact: true }).selectOption("dismiss");
  await page.getByLabel("Decision note").fill("Reviewed fixture");
  await button("Confirm decision").press("Enter");
  await page.getByText(/dismissed · spam/).waitFor();
  assert.deepEqual(errors, []);
  console.log("Browser flow complete");
});
