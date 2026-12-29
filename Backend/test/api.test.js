import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import jwt from "jsonwebtoken";
import { fixture, png, mp4 } from "./fixture.js";
import { Video } from "../src/models/video.model.js";
import { Playlist } from "../src/models/playlist.model.js";
import { Like } from "../src/models/like.model.js";
import { Subscription } from "../src/models/subscription.model.js";
import { Types } from "mongoose";

function register(name) {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    fullname: "Test " + name, username: name, email: name + "@example.test", password: "example-test",
  })) form.append(key, value);
  form.append("avatar", new Blob([png], { type: "image/png" }), "avatar.png");
  return form;
}

function video(type = "video/mp4") {
  const form = new FormData();
  form.append("title", "First [video]");
  form.append("videoFile", new Blob([mp4], { type }), "first.mp4");
  form.append("thumbnail", new Blob([png], { type: "image/png" }), "cover.png");
  return form;
}

test("StreamSphere HTTP and MongoDB", async t => {
  const { request, media, origin } = await fixture(t);
  assert.equal((await fetch(origin + "/healthz")).status, 200);
  const login = username => request("POST", "users/login", 200, { username, password: "example-test" });
  const owner = (await request("POST", "users/register", 201, register("author"))).data;
  const viewer = (await request("POST", "users/register", 201, register("viewer"))).data;
  assert(!owner.password && !owner.refreshToken);
  await t.test("bad input, duplicate signup, protected routes and origin checks", async () => {
    await request("POST", "users/register", 409, register("author"));
    await request("POST", "users/login", 400, { email: [], password: "invalid" });
    await request("POST", "users/login", 401, { username: "author", password: "invalid" });
    await request("POST", "users/login", 403, {}, "", { origin: "https://other.invalid" });
    for (const path of ["users/current-user", "playlists", "subscriptions", "likes/videos", "users/watch-history"]) {
      await request("GET", path, 401);
    }
    for (const path of ["videos", "tweets", "comments", "playlists"]) await request("POST", path, 401, {});
    await request("GET", "videos/invalid", 400);
    await request("GET", "videos?query=a&query=b", 400);
  });

  await t.test("cookie auth, expiry, concurrent rotation, replay and logout revocation", async () => {
    const signed = await login("viewer");
    assert(signed.cookies.length === 2 && signed.cookies.every(c => c.includes("HttpOnly") && c.includes("SameSite=Lax")));
    assert(!signed.data.password && !signed.data.accessToken && !signed.data.sessionId);
    const current = await request("GET", "users/current-user", 200, null, signed.cookie);
    assert.equal(current.data.username, "viewer");
    const expired = jwt.sign({ _id: viewer._id }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: -1 });
    await request("GET", "users/current-user", 401, null, "accessToken=" + expired);
    const expiredRefresh = jwt.sign({ _id: viewer._id }, process.env.REFRESH_TOKEN_SECRET, { expiresIn: -1 });
    await request("POST", "users/refresh-token", 401, {}, "refreshToken=" + expiredRefresh);
    const renew = () => request("POST", "users/refresh-token", null, {}, signed.cookie);
    const race = await Promise.all([renew(), renew()]);
    assert.deepEqual(race.map(r => r.status).sort(), [200, 401]);
    const fresh = race.find(r => r.status === 200).cookie;
    assert.equal((await renew()).status, 401);
    await request("GET", "users/current-user", 200, null, fresh);
    const logout = await request("POST", "users/logout", 200, {}, fresh.split("; ")[1]);
    assert(logout.cookies.every(c => c.includes("Expires=")));
    await request("GET", "users/current-user", 401, null, fresh);
    await request("POST", "users/refresh-token", 401, {}, fresh);
  });

  await t.test("profile validation, password change and session expiry", async () => {
    const cookie = (await login("author")).cookie;
    const account = "users/update-account-details";
    await request("PATCH", account, 400, { fullname: "Name", email: "wrong" }, cookie);
    const profile = await request("PATCH", account, 200, { fullname: "Creator", email: "author@example.test" }, cookie);
    assert.equal(profile.data.fullname, "Creator");
    const change = "users/change-password";
    await request("POST", change, 400, { oldPassword: "example-test", newPassword: "tiny" }, cookie);
    await request("POST", change, 200, { oldPassword: "example-test", newPassword: "example-changed" }, cookie);
    await request("GET", "users/current-user", 401, null, cookie);
    await request("POST", "users/refresh-token", 401, {}, cookie);
    await request("POST", "users/login", 401, { username: "author", password: "example-test" });
    await request("POST", "users/login", 200, { email: "author@example.test", password: "example-changed" });
  });

  const a = (await request("POST", "users/login", 200, { username: "author", password: "example-changed" })).cookie;
  const b = (await login("viewer")).cookie;
  await t.test("simultaneous follows, profile counts and repeated unfollow", async () => {
    const path = "subscriptions/" + owner._id;
    await request("PUT", path, 400, {}, a);
    await request("PUT", path, 401, {});
    await Promise.all([1,2,3].map(() => request("PUT", path, 200, {}, b)));
    const profile = (await request("GET", "users/channel-profile/author", 200, null, b)).data;
    assert(profile.isSubscribed && profile.subscribersCount === 1 && !profile.email);
    assert.equal((await request("GET", "subscriptions", 200, null, b)).data.items.length, 1);
    for (let i = 0; i < 2; i++) await request("DELETE", path, 200, null, b);
    assert.equal((await request("GET", "subscriptions", 200, null, b)).data.items.length, 0);
  });

  await t.test("upload validation and rollback on media and persistence failures", async sub => {
    await request("POST", "videos", 400, video("text/plain"), a);
    media.fail = "image";
    await request("POST", "videos", 502, video(), a);
    assert.equal(media.removed.length, 1);
    media.fail = null;
    sub.mock.method(Video, "create", async () => { throw new Error("Simulated write failure"); });
    await request("POST", "videos", 500, video(), a);
    assert.equal(media.removed.length, 3);
    assert(!media.paths.some(path => existsSync(path)));
  });

  const id = (await request("POST", "videos", 201, video(), a)).data._id;
  const path = "videos/" + id;
  await t.test("search, playback events, history and likes", async () => {
    const feed = (await request("GET", "videos?query=%5Bvideo%5D", 200)).data;
    assert.equal(feed.totalVideos, 1);
    assert.equal(feed.videos[0].owner.username, "author");
    await request("PATCH", path, 404, { title: "Changed" }, b);
    await request("DELETE", path, 404, null, b);
    for (const cookie of [a, b, b]) await request("POST", path + "/views", 200, {}, cookie);
    assert.equal((await request("GET", path, 200)).data.views, 2);
    assert.equal((await request("GET", "users/watch-history", 200, null, b)).data.length, 1);
    await request("PUT", "likes/" + path, 200, {}, b);
    assert.equal((await request("GET", "likes/videos", 200, null, b)).data.items[0].videoId._id, id);
    await request("DELETE", "likes/" + path, 200, null, b);
  });

  for (const kind of ["tweets", "comments"]) await t.test(kind + " CRUD and owner checks", async () => {
    await request("POST", kind, 400, { content: " ", videoId: id }, b);
    const item = (await request("POST", kind, 201, { content: "Hello", videoId: id, owner: owner._id }, b)).data;
    assert.equal(item.owner._id, viewer._id);
    const url = kind + "/" + item._id;
    await request("PATCH", url, 404, { content: "Bad" }, a);
    await request("DELETE", url, 404, null, a);
    await request("PATCH", url, 200, { content: "Updated" }, b);
    const feed = (await request("GET", kind + "?videoId=" + id, 200)).data;
    assert.equal(feed.items[0].content, "Updated");
    await request("DELETE", url, 200, null, b);
  });

  await t.test("private playlists, duplicate additions, visibility and deletion cleanup", async () => {
    const list = (await request("POST", "playlists", 201, { title: "Mine" }, b)).data;
    const url = "playlists/" + list._id;
    const entry = url + "/" + path;
    await request("GET", url, 404, null, a);
    await request("PUT", entry, 404, {}, a);
    await request("PATCH", url, 200, { title: "Updated" }, b);
    for (let i = 0; i < 2; i++) await request("PUT", entry, 200, {}, b);
    const read = async () => (await request("GET", url, 200, null, b)).data.videos.length;
    assert.equal(await read(), 1);
    await request("DELETE", entry, 200, null, b);
    assert.equal(await read(), 0);
    await request("PUT", entry, 200, {}, b);
    await request("PATCH", path, 200, { isPublished: false }, a);
    await request("GET", path, 404, null, b);
    assert.equal((await request("GET", "videos?userId=" + owner._id, 200, null, b)).data.totalVideos, 0);
    assert.equal((await request("GET", "videos?userId=" + owner._id, 200, null, a)).data.totalVideos, 1);
    await request("GET", path, 200, null, a);
    await request("GET", "comments?videoId=" + id, 404);
    assert.equal(await read(), 0);
    assert.equal((await request("GET", "users/watch-history", 200, null, b)).data.length, 0);
    await request("PATCH", path, 200, { isPublished: true }, a);
    await request("DELETE", path, 200, null, a);
    assert.equal(await read(), 0);
    await request("DELETE", url, 200, null, b);
    await request("GET", url, 404, null, b);
  });

  await t.test("missing and hidden library entries never consume page slots", async () => {
    const missing = new Types.ObjectId();
    const clips = await Video.insertMany(Array.from({ length: 55 }, (_, index) => ({
      title: "Clip " + index, owner: owner._id, thumbnail: "/mock/image", videoFile: "/mock/video",
      isPublished: index !== 1 && index !== 21,
    })));
    const ids = clips.map(clip => clip._id);
    ids.splice(2, 0, missing);
    const visible = clips.filter(clip => clip.isPublished).map(clip => String(clip._id));
    const list = await Playlist.create({ title: "Full library", owner: viewer._id, videos: ids });
    const url = "playlists/" + list._id;
    await request("GET", url + "?page=2", 404, null, a);
    const pages = [];
    for (const page of [1, 2, 3]) {
      const { data } = await request("GET", url + "?page=" + page, 200, null, b);
      assert.equal(data.page, page);
      assert.equal(data.hasNextPage, page < 3);
      assert.equal(data.videos.length, page === 3 ? 13 : 20);
      assert(data.videos.every(clip => clip.owner.username === "author" && !clip.owner.email && !clip.videoFile));
      pages.push(...data.videos.map(clip => clip._id));
    }
    assert.deepEqual(pages, visible);
    const capped = await request("GET", url + "?limit=999", 200, null, b);
    assert.equal(capped.data.videos.length, 50);
    const beyond = await request("GET", url + "?page=4", 200, null, b);
    assert.deepEqual(beyond.data.videos, []);
    assert.equal(beyond.data.hasNextPage, false);

    const recent = [missing, clips[1]._id, clips[0]._id, clips[2]._id];
    await Like.insertMany(recent.map((videoId, index) => ({
      videoId, likedBy: viewer._id, createdAt: new Date(10000 - index),
    })));
    for (const page of [1, 2]) {
      const { data } = await request("GET", "likes/videos?limit=1&page=" + page, 200, null, b);
      assert.equal(data.items.length, 1);
      assert.equal(data.items[0].videoId._id, visible[page - 1]);
      assert.equal(data.items[0].videoId.owner.username, "author");
      assert.equal(data.hasNextPage, page === 1);
    }

    await Subscription.insertMany([
      { subscriber: viewer._id, channel: missing, createdAt: new Date(2000) },
      { subscriber: viewer._id, channel: owner._id, createdAt: new Date(1000) },
    ]);
    const { data } = await request("GET", "subscriptions?limit=1", 200, null, b);
    assert.equal(data.items[0].channel.username, "author");
    assert(!data.items[0].channel.email && !data.hasNextPage);
  });
});
