import { devices } from "playwright-core";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const poster = name => fileURLToPath(new URL("../../Frontend/Video%20Watching%20Platform/catalog/" + name + ".jpg", import.meta.url));

async function checkCover(page) {
  const cover = page.getByRole("img", { name: "Motion Studio channel cover" });
  await cover.waitFor();
  const result = await cover.evaluate(async img => {
    await img.decode();
    return { width: img.naturalWidth, height: img.naturalHeight, webp:img.src.startsWith("data:image/webp;") };
  });
  assert(result.webp && result.width > 0 && result.width === 4 * result.height);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  return cover;
}

export async function viewerJourney(browser, origin, credentials, local) {
  const { username, password } = credentials;
  const mobile = await browser.newPage({ ...devices["Pixel 7"], baseURL: origin });
  const desktop = await browser.newPage({ baseURL: origin, viewport: {width: 1440, height: 900} });
  for (const page of [mobile,desktop]) {
    page.setDefaultTimeout(local ? 30000 : 60000);
    if (local) {
      await page.route("https://i.ytimg.com/**", route => route.fulfill({ contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"/>' }));
      await page.route("https://www.youtube-nocookie.com/**", route => route.fulfill({ contentType: "text/html", body: "Mock player" }));
    }
  }
  const profile = page => page.getByRole("button", { name: "Account for " + username });
  async function myChannel(page) {
    await profile(page).click();
    await page.keyboard.press("Escape");
    assert.equal(await profile(page).getAttribute("aria-expanded"),"false");
    await profile(page).click();
    await page.getByRole("navigation",{name:"Profile"}).getByRole("link",{name:"My Channel"}).click();
  }
  async function login(page, register = false) {
    await page.getByLabel("Username", { exact: true }).fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);
    if (register) await page.getByLabel("Confirm password").fill(password);
    const response = page.waitForResponse(r => r.request().method() === "POST" && r.url() === origin + "/api/library");
    await page.locator("form").getByRole("button", { name: register ? "Register" : "Login" }).click();
    assert.equal((await response).status(), register ? 201 : 200);
    if (!register) await profile(page).waitFor();
  }
  const library = async page => (await page.request.get(origin + "/api/library", {
    headers:{"x-streamsphere":"1"}, maxRetries: local ? 0 : 2,
  })).json();
  await mobile.goto("/watch-later");
  await mobile.waitForURL(origin + "/login");
  await mobile.locator("header").getByRole("link", {name:"Register"}).click();
  const picker = mobile.locator("#coverImage");
  await picker.setInputFiles({ name:"bad.jpg", mimeType:"image/jpeg", buffer:Buffer.from("invalid") });
  await mobile.getByText(/Could not load this image/).waitFor();
  await picker.setInputFiles(poster("wave"));
  await mobile.getByRole("img",{name:"Cover preview"}).waitFor();
  await mobile.getByRole("button",{name:"Remove cover"}).click();
  await mobile.getByRole("button",{name:"Upload cover image"}).waitFor();
  await picker.setInputFiles(poster("spiral"));
  await mobile.getByRole("slider").press("ArrowRight");
  await mobile.locator("#avatar").setInputFiles(poster("wave"));
  await mobile.getByRole("img",{name:"Avatar preview"}).waitFor();
  await mobile.getByLabel("Channel name", {exact:false}).fill("Motion Studio");
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.COVER_SCREENSHOTS === "1") await mobile.screenshot({path:"node_modules/.cache/cover-registration.jpg",scale:"css",fullPage:true});
  await login(mobile, true);
  await mobile.getByText("Account created.", {exact:false}).waitFor();
  assert.equal((await library(mobile)).user,null);
  await login(mobile);
  await mobile.waitForURL(origin + "/watch-later");
  await myChannel(mobile);
  await mobile.getByRole("img",{name:"Channel avatar"}).waitFor();
  await checkCover(mobile);
  await mobile.reload();
  await checkCover(mobile);
  if (process.env.COVER_SCREENSHOTS === "1") await mobile.screenshot({path:"node_modules/.cache/cover-channel.jpg",scale:"css"});
  const publicPath = "/channel/" + username;
  await desktop.goto(publicPath);
  await desktop.getByRole("heading",{name:"Channel unavailable"}).waitFor();
  console.log("Registration cover preview, invalid image, removal, crop, mobile reload and private channel passed");
  await mobile.getByRole("button",{name:"Toggle navigation"}).click();
  await mobile.getByRole("dialog").getByRole("link",{name:"Watch History"}).click();
  await mobile.getByRole("heading",{name:"Watch History"}).waitFor();
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.goto("/watch/original-spiral");
  await mobile.getByRole("button", { name:"Watch Later", exact:true }).click();
  await mobile.getByRole("button", { name:"Remove from Watch Later" }).waitFor();
  assert.deepEqual((await library(mobile)).history,[]);
  const played = mobile.waitForResponse(r => r.url() === origin + "/api/library" && r.request().method() === "POST");
  await mobile.locator("video").evaluate(v => {v.muted=true;return v.play();});
  assert.equal((await played).status(),200);
  if (local) {
    await mobile.getByRole("button",{name:"Like",exact:true}).click();
    await mobile.getByRole("button",{name:"Liked",exact:true}).waitFor();
    await mobile.getByRole("button",{name:"Subscribe",exact:true}).click();
    await mobile.getByRole("button",{name:"Unsubscribe",exact:true}).waitFor();
    await mobile.locator("summary").filter({hasText:"Save to playlist"}).click();
    await mobile.getByLabel("Playlist name").fill("Ideas");
    await mobile.getByRole("button",{name:"Create playlist"}).click();
    await mobile.getByRole("checkbox",{name:"Ideas"}).click();
    await mobile.getByRole("checkbox",{name:"Ideas",checked:true}).waitFor();
    for (const path of ["/subscriptions","/liked-videos","/playlists"]) {
      await mobile.goto(path);
      if (path === "/playlists") await mobile.locator("summary").filter({hasText:"Ideas"}).click();
      await mobile.getByRole("heading", {name:"Seeds and the golden angle"}).waitFor();
    }
  }
  await mobile.reload();
  await profile(mobile).waitFor();
  if (local) {
    await mobile.goto("/plans");
    await mobile.getByRole("button",{name:"Preview Plus"}).click();
    await mobile.getByText("Plus preview enabled.",{exact:false}).waitFor();
    await mobile.reload();
    await mobile.getByRole("button",{name:"Switch to Pro"}).click();
    await mobile.getByText("Pro preview enabled.",{exact:false}).waitFor();
  }
  assert.equal(await mobile.evaluate(()=>localStorage.length+sessionStorage.length),0);
  await desktop.goto("/login");
  await login(desktop);
  if (local) {
    await desktop.locator("aside").getByRole("link",{name:"Membership Pro preview"}).click();
    await desktop.locator(".tier-pro").getByRole("button",{name:"Current plan"}).waitFor();
    await desktop.getByRole("button",{name:"Return to Free"}).click();
    await desktop.getByText("Back on Free.",{exact:false}).waitFor();
    assert.equal((await library(desktop)).playlists.length,1);
    console.log("Plus, Pro, cross-device membership and return to Free passed");
  }
  await myChannel(desktop);
  const banner = await checkCover(desktop);
  const original = await banner.getAttribute("src");
  await desktop.getByRole("button",{name:"Edit channel"}).click();
  await desktop.locator("#coverImage").setInputFiles(poster("orbit"));
  await desktop.getByRole("slider").waitFor();
  await desktop.locator("#avatar").setInputFiles(poster("spiral"));
  await desktop.getByRole("slider").nth(1).waitFor();
  if (local) await desktop.getByLabel(/Make my channel public/).check();
  const save = desktop.waitForResponse(r => r.request().method() === "POST" && r.url() === origin + "/api/library");
  await desktop.getByRole("button",{name:"Save channel"}).click();
  assert.equal((await save).status(),200);
  await checkCover(desktop);
  assert((await banner.getAttribute("src")) !== original);
  await desktop.reload();
  await checkCover(desktop);
  assert((await banner.getAttribute("src")) !== original);
  if (local) {
    const visitor = await browser.newPage({ baseURL:origin });
    await visitor.goto(publicPath);
    await checkCover(visitor);
    assert.equal(await visitor.getByRole("button",{name:"Edit channel"}).count(),0);
    await desktop.getByRole("button",{name:"Edit channel"}).click();
    await desktop.getByRole("button",{name:"Remove cover"}).click();
    await desktop.getByRole("button",{name:"Remove avatar"}).click();
    await desktop.getByLabel(/Make my channel public/).uncheck();
    await desktop.getByRole("button",{name:"Save channel"}).click();
    await desktop.getByText("Channel saved privately.").waitFor();
    await visitor.reload();
    await visitor.getByRole("heading",{name:"Channel unavailable"}).waitFor();
    await visitor.close();
    console.log("Opt-in public channel, signed-out banner, edit restrictions, removal and unpublish passed");
  }
  if (!local) {
    const refreshed = await library(desktop);
    assert(refreshed.user.channel.avatar.startsWith("data:image/webp;base64,"));
    assert(!refreshed.user.media);
    await desktop.getByRole("button",{name:"Edit channel"}).click();
    await desktop.getByRole("button",{name:"Remove cover"}).click();
    await desktop.getByRole("button",{name:"Remove avatar"}).click();
    await desktop.getByRole("button",{name:"Save channel"}).click();
    await desktop.getByText("Channel saved privately.").waitFor();
    await desktop.reload();
    await desktop.locator(".channel-placeholder").waitFor();
    await desktop.locator(".channel-heading .profile-photo svg").waitFor();
    const cleared = (await library(desktop)).user.channel;
    assert.equal(cleared.avatar + cleared.coverImage,"");
  }
  console.log("Cross-device avatar and cover, replacement, removal and reload passed");
  for (const name of ["Watch Later","Watch History"]) {
    await desktop.locator("aside").getByRole("link",{ name }).click();
    await desktop.getByRole("heading", { name:"Seeds and the golden angle" }).waitFor();
  }
  if (local) {
    // Start playback from a signed-in result. Wait for the mock document on the
    // authenticated URL, not the empty frame during initial navigation.
    await desktop.locator("aside").getByRole("link",{name:"Home",exact:true}).click();
    const ready = desktop.waitForEvent("framenavigated", frame =>
      frame.url().startsWith("https://www.youtube-nocookie.com/embed/00000000000?") &&
      new URL(frame.url()).searchParams.get("enablejsapi") === "1");
    await desktop.locator('.video-card a[href="/youtube/00000000000"]').click();
    const frame = (await ready).getByText("Mock player",{exact:true});
    await frame.waitFor();
    await frame.evaluate(() => parent.postMessage(JSON.stringify({event:"onStateChange",info:2}),"*"));
    assert.deepEqual((await library(desktop)).history, ["original-spiral"]);
    const record = desktop.waitForResponse(r => r.url() === origin + "/api/library" && r.request().method() === "POST");
    await frame.evaluate(() => parent.postMessage(JSON.stringify({event:"onStateChange",info:1}),"*"));
    assert.equal((await record).status(),200);
    assert.deepEqual((await library(desktop)).history, ["yt:00000000000","original-spiral"]);
    await desktop.locator("aside").getByRole("link",{ name:"Watch Later" }).click();
    await desktop.getByRole("button",{ name:"Remove from Watch Later" }).click();
    await desktop.getByText(/Choose Watch Later/).waitFor();
  }
  for (const page of [mobile, desktop]) {
    await profile(page).click();
    await page.getByRole("button",{ name:"Logout" }).click();
    await page.locator("header").getByRole("link",{ name:"Login" }).waitFor();
    assert.equal((await library(page)).user,null);
    await page.goto("/history");
    await page.waitForURL(origin + "/login");
    assert.equal(await page.locator('aside a[href="/login"],aside a[href="/register"]').count(),0);
  }
  console.log("Pixel 7 emulation and desktop passed registration, login, sidebar, play-only history, Watch Later, cross-device sync, reload, logout and guest redirects");
}
