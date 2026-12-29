// Explicitly opt-in. Only use the isolated generated prefix and throwaway MongoDB.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import dotenv from "dotenv";
import { chromium } from "playwright-core";
import { v2 as cloud } from "cloudinary";
import { fixture } from "./fixture.js";

test("real media in an isolated staging folder", { skip: process.env.RUN_STAGING_MEDIA !== "approved", timeout: 240000 }, async t => {
  const prefix = "streamsphere-qa-" + randomUUID();
  const settings = dotenv.parse(await readFile(".env"));
  for (const key of ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]) {
    if (!settings[key]) throw new Error("Missing staging configuration");
    process.env[key] = settings[key];
  }
  process.env.CLOUDINARY_AUTHENTICATED_MEDIA = "true";
  process.env.STREAMSPHERE_MEDIA_FOLDER = prefix;
  const { request, origin } = await fixture(t);
  t.mock.restoreAll();
  const usage = await cloud.api.usage().catch(() => null);
  if (usage?.plan !== "Free" || !(usage.credits.limit - usage.credits.usage > 1)) throw new Error("No verified free headroom");
  const originalUpload = cloud.uploader.upload.bind(cloud.uploader);
  const originalDestroy = cloud.uploader.destroy.bind(cloud.uploader);
  const created = new Map();
  t.mock.method(cloud.uploader, "upload", async (path, options) => {
    const { public_id: id, type, resource_type } = options;
    assert(id.startsWith(prefix + "/"));
    created.set(id, { type, resource_type });
    try { return await originalUpload(path, options); }
    catch (error) { console.log("Upload failed", Number(error.http_code) || "network"); throw new Error("Upload failed"); }
  });
  t.mock.method(cloud.uploader, "destroy", async (id, options) => {
    if (!id.startsWith(prefix + "/") || !created.has(id)) throw new Error("Refusing unrelated media");
    const result = await originalDestroy(id, options);
    if (result.result === "ok" || result.result === "not found") created.delete(id);
    return result;
  });
  const sample = name => readFile(new URL("../../Frontend/Video%20Watching%20Platform/catalog/" + name, import.meta.url));
  const poster = new Blob([await sample("curve.jpg")], { type:"image/jpeg" });
  const media = async name => {
    const body = new FormData();
    body.set("title","Disposable QA");
    body.set("thumbnail", poster,"test.jpg");
    body.set("videoFile", new Blob([await sample(name + ".webm")],{ type:"video/webm" }),"test.webm");
    return body;
  };
  try {
    const form = new FormData(), password = randomUUID();
    for (const [key,val] of Object.entries({ username:"check",fullname:"QA",email:"check@example.test",password })) form.set(key,val);
    form.set("avatar",poster,"avatar.jpg");
    form.set("coverImage",poster,"cover.jpg");
    const profile = await request("POST","users/register",201,form);
    for (const key of ["avatar","coverImage"]) assert((await fetch(profile.data[key],{method:"HEAD"})).ok);
    console.log("Avatar and cover accessible");
    const { cookie } = await request("POST","users/login",200,{ username:"check",password });
    const invalid = await media("curve");
    invalid.set("thumbnail",new Blob(["no"],{type:"image/jpeg"}),"test.jpg");
    await request("POST","videos",400,invalid,cookie);
    const { data: item } = await request("POST","videos",201,await media("curve"),cookie);
    const path = "videos/" + item._id;
    assert(item.guardedMedia);
    console.log("Rejected invalid file, recovered with authenticated upload");
    const raw = cloud.url(item.videoFilePublicId, { type:"authenticated", resource_type:"video", secure:true, format:item.videoFormat });
    const checkUnsigned = async () => {
      const status = (await fetch(raw,{method:"HEAD"})).status;
      console.log("Unsigned original",status);
      assert([401,403,404].includes(status));
    };
    await checkUnsigned();
    const thumb = await fetch(origin + item.thumbnail);
    assert(thumb.ok && (await thumb.arrayBuffer()).byteLength > 500);
    const range = await fetch(origin + item.videoFile,{headers:{Range:"bytes=10-109"}});
    console.log("Range result",range.status);
    assert.equal(range.status,206);
    assert.equal((await range.arrayBuffer()).byteLength,100);
    const browser = await chromium.launch({channel:"chrome", headless:true});
    try {
      const page = await browser.newPage();
      await page.setContent('<video controls muted></video>');
      await page.locator("video").evaluate(async (el,url) => { el.src=url; await el.play(); el.currentTime=3; }, origin + item.videoFile);
      await page.waitForFunction(()=>document.querySelector("video").currentTime>3.2,undefined,{timeout:20000});
      console.log("Chrome decoded and sought past three seconds");
    } finally { await browser.close(); }
    await request("PATCH",path,200,{isPublished:false},cookie);
    for(const url of [item.thumbnail,item.videoFile]) assert.equal((await fetch(origin+url)).status,404);
    assert.equal((await fetch(origin+item.videoFile,{headers:{cookie,Range:"bytes=0-9"}})).status,206);
    await checkUnsigned();
    console.log("Hidden media blocked for guest, playable by owner");
    await request("PATCH",path+"/media",200,await media("orbit"),cookie);
    assert(!created.has(item.videoFilePublicId) && !created.has(item.thumbnailPublicId));
    await request("DELETE",path,200,null,cookie);
    assert.equal(created.size,2);
    console.log("Replacement and deletion retired both video and poster pairs");
  } finally {
    for(const [id,options] of created) {
      if (!id.startsWith(prefix + "/")) throw new Error("Invalid scope");
      const removed=await originalDestroy(id,{ ...options,invalidate:true }).catch(()=>null);
      if(["ok","not found"].includes(removed?.result)) created.delete(id);
    }
    console.log("Outstanding created assets",created.size);
    if(created.size) console.log("Review isolated folder",prefix);
    assert.equal(created.size,0);
  }
});
