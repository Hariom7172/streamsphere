import { devices } from "playwright-core";
import assert from "node:assert/strict";

export async function viewerJourney(browser, origin, credentials, local) {
  const { username, password } = credentials;
  const mobile = await browser.newPage({ ...devices["Pixel 7"], baseURL: origin });
  const desktop = await browser.newPage({ baseURL: origin, viewport: {width: 1440, height: 900} });
  for (const page of [mobile,desktop]) {
    page.setDefaultTimeout(25000);
    if (local) {
      await page.route("https://i.ytimg.com/**", route => route.fulfill({ contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"/>' }));
      await page.route("https://www.youtube-nocookie.com/**", route => route.fulfill({ contentType: "text/html", body: "Mock player" }));
    }
  }
  async function login(page, register = false) {
    await page.getByLabel("Username", { exact: true }).fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);
    if (register) await page.getByLabel("Confirm password").fill(password);
    const response = page.waitForResponse(r => r.request().method() === "POST" && r.url() === origin + "/api/library");
    await page.locator("form").getByRole("button", { name: register ? "Register" : "Login" }).click();
    assert.equal((await response).status(), register ? 201 : 200);
    if (!register) await page.getByRole("button", { name: "Logout" }).waitFor();
  }
  const library = async page => (await page.request.get(origin + "/api/library", {headers:{"x-streamsphere":"1"}})).json();
  await mobile.goto("/watch-later");
  await mobile.waitForURL(origin + "/login");
  await mobile.locator("main").getByRole("link", {name:"Register"}).click();
  await login(mobile, true);
  await mobile.getByText("Account created.", {exact:false}).waitFor();
  assert.equal((await library(mobile)).user,null);
  await login(mobile);
  await mobile.waitForURL(origin + "/watch-later");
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
  await mobile.reload();
  await mobile.getByRole("button",{name:"Logout"}).waitFor();
  assert.equal(await mobile.evaluate(()=>localStorage.length+sessionStorage.length),0);
  await desktop.goto("/login");
  await login(desktop);
  for (const name of ["Watch Later","Watch History"]) {
    await desktop.locator("aside").getByRole("link",{ name }).click();
    await desktop.getByRole("heading", { name:"Seeds and the golden angle" }).waitFor();
  }
  if (local) {
    await desktop.goto("/youtube/00000000000");
    await desktop.locator('iframe[src*="enablejsapi"]').waitFor();
    const frame = desktop.frameLocator("iframe").locator("body");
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
    await page.getByRole("button",{ name:"Logout" }).click();
    await page.locator("header").getByRole("link",{ name:"Login" }).waitFor();
    assert.equal((await library(page)).user,null);
    await page.goto("/history");
    await page.waitForURL(origin + "/login");
    assert.equal(await page.locator('a[href="/history"],a[href="/watch-later"]').count(),0);
  }
  console.log("Pixel 7 emulation and desktop passed registration, login, sidebar, play-only history, Watch Later, cross-device sync, reload, logout and guest redirects");
}
