import { validateConfig } from "../src/utils/config.js";
import { randomUUID } from "node:crypto";
import { Playlist } from "../src/models/playlist.model.js";
import { Comment } from "../src/models/comment.model.js";
import { Like } from "../src/models/like.model.js";
import test from "node:test";
import assert from "node:assert/strict";
import { fixture, png, mp4 } from "./fixture.js";
import { User } from "../src/models/user.model.js";
import { Video } from "../src/models/video.model.js";
import { Cleanup } from "../src/models/cleanup.model.js";
import { drainCleanup, runCleanup } from "../src/utils/cleanupQueue.js";
import { rateLimit } from "../src/middlewares/security.middleware.js";

function image(key, bytes = png) {
  const data = new FormData();
  data.append(key, new Blob([bytes], { type: "image/png" }), "cover.png");
  return data;
}
function upload(tags) {
  const data = image("thumbnail");
  data.append("videoFile", new Blob([mp4], { type: "video/mp4" }), "clip.mp4");
  data.append("title", "First");
  data.append("tags", tags);
  return data;
}

test("startup validation rejects insecure configuration and returns names only", () => {
  const env = { NODE_ENV: "production", APP_ENV: "production", DB_NAME: "disposable",
    CLOUDINARY_AUTHENTICATED_MEDIA: "true", STREAMSPHERE_MEDIA_FOLDER: "disposable", CORS_ORIGIN: "https://example.test",
    MONGODB_URI: "mongodb://localhost", ACCESS_TOKEN_SECRET: randomUUID(), REFRESH_TOKEN_SECRET: randomUUID(),
    ACCESS_TOKEN_EXPIRES_IN: "15m", REFRESH_TOKEN_EXPIRES_IN: "1d", CLOUDINARY_CLOUD_NAME: "mock",
    CLOUDINARY_API_KEY: randomUUID(), CLOUDINARY_API_SECRET: randomUUID() };
  assert.deepEqual(validateConfig(env), []);
  const staging = { ...env, APP_ENV: "staging", DB_NAME: "streamsphere_staging" };
  for (const mode of [undefined, "development", "stagng"]) {
    assert.deepEqual(validateConfig({ ...staging, APP_ENV: mode }), ["APP_ENV"]);
  }
  assert.deepEqual(validateConfig({ ...staging, NODE_ENV: "development" }), ["NODE_ENV"]);
  assert.deepEqual(validateConfig({ ...env, DB_NAME: "streamsphere_staging",
    STAGING_PROXY_SECRET: randomUUID(), STREAMSPHERE_MEDIA_FOLDER: "streamsphere_dev",
    CLOUDINARY_AUTHENTICATED_MEDIA: "false" }).sort(),
    ["CLOUDINARY_AUTHENTICATED_MEDIA", "DB_NAME", "STAGING_PROXY_SECRET", "STREAMSPHERE_MEDIA_FOLDER"]);
  assert.deepEqual(validateConfig(staging), ["STAGING_PROXY_SECRET"]);
  assert.deepEqual(validateConfig({ ...staging, STAGING_PROXY_SECRET: randomUUID() }), []);
  for (const [name, value] of Object.entries({ DB_NAME: "", CORS_ORIGIN: "http://example.test", TRUST_PROXY_HOPS: "all",
    ACCESS_TOKEN_SECRET: "short", REFRESH_TOKEN_EXPIRES_IN: "bad", PORT: "65536", MONGODB_URI: "invalid" })) {
    assert.deepEqual(validateConfig({ ...env, [name]: value }), [name]);
  }
});

test("rate budget rejects excess attempts and isolates clients", () => {
  const limit = rateLimit(1);
  const call = ip => {
    let result;
    limit({ ip }, { set() {} }, error => { result = error?.statusCode || 200; });
    return result;
  };
  assert.deepEqual([call("a"), call("a"), call("b")], [200, 429, 200]);
});

test("Release candidate HTTP scenarios", async t => {
  const { request, media, origin } = await fixture(t);
  const credentials = name => ({ email: name + "@example.test", password: "synthetic-only" });
  async function signup(name) {
    const data = image("avatar");
    for (const [key, value] of Object.entries({ fullname: name, username: name, role: "admin", ...credentials(name) })) data.set(key, value);
    const created = await request("POST", "users/register", 201, data);
    assert.equal(created.data.role, "member");
    return request("POST", "users/login", 200, credentials(name));
  }
  const { data: owner, cookie: creator } = await signup("artist");
  const { data: viewer, cookie: member } = await signup("reader");
  const { data: staff, cookie: admin } = await signup("moderator");
  await User.updateOne({ _id: staff._id }, { $set: { role: "admin" } });
  const api = async (method, path, cookie, body, status = 200) => (await request(method, path, status, body, cookie)).data;
  const get = (path, cookie, status) => api("GET", path, cookie, null, status);
  const put = (path, cookie = member, body, status) => api("PUT", path, cookie, body, status);
  const post = (path, cookie, body, status = 201) => api("POST", path, cookie, body, status);
  const patch = (path, cookie, body, status) => api("PATCH", path, cookie, body, status);
  const del = (path, cookie = member, status) => api("DELETE", path, cookie, null, status);
  await t.test("protected staging requires the proxy and matches the preview origin", async sub => {
    const secret = randomUUID();
    const before = { ...process.env };
    Object.assign(process.env, { NODE_ENV: "production", APP_ENV: "staging", STAGING_PROXY_SECRET: secret });
    sub.after(() => {
      for (const key of ["NODE_ENV","APP_ENV","STAGING_PROXY_SECRET"]) {
        if (before[key] === undefined) delete process.env[key];
        else process.env[key] = before[key];
      }
    });
    assert.equal((await fetch(origin + "/healthz")).status, 200);
    await request("GET","videos",403);
    await request("GET","videos",403,null,"",{"X-StreamSphere-Preview": randomUUID()});
    const host = "streamsphere-test.vercel.app";
    const headers = {"X-StreamSphere-Preview":secret,"X-StreamSphere-Preview-Host":host};
    await request("GET","videos",200,null,"",headers);
    await request("POST","users/logout",403,null,"",{...headers,Origin:"https://other.example"});
    await request("POST","users/logout",200,null,"",{...headers,Origin:"https://" + host});
  });

  await t.test("CSRF, request IDs, stale accounts and digest-only session persistence", async () => {
    const response = await fetch(origin + "/api/v1/users/logout", { method: "POST", headers: { cookie: member } });
    assert.equal(response.status, 403);
    assert.equal(response.headers.get("x-request-id"), (await response.json()).requestId);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    await request("GET", "users/current-user", 409, null, member, { "X-Account": owner._id });
    const record = await User.findById(viewer._id).select("+refreshToken");
    assert(record.refreshToken.startsWith("sha256:") && !member.includes(record.refreshToken));
    const profile = await patch("users/update-account-details", member, { fullname: "Reader Two", email: viewer.email, role: "admin" });
    assert.equal(profile.role, "member");
    assert.equal(profile.fullname, "Reader Two");
  });

  await t.test("image replacement, signature rejection and provider failure preserve references", async () => {
    const old = (await User.findById(viewer._id)).avatarPublicId;
    await patch("users/update-avatar", member, image("avatar", "invalid"), 400);
    media.fail = "image";
    await patch("users/update-avatar", member, image("avatar"), 502);
    assert.equal((await User.findById(viewer._id)).avatarPublicId, old);
    media.fail = null;
    await patch("users/update-avatar", member, image("avatar"));
    assert(media.removed.includes(old));
    await User.updateOne({ _id: viewer._id }, { $unset: { coverImagePublicId: "" } });
    await patch("users/update-cover-image", member, image("coverImage"));
    const cover = (await User.findById(viewer._id)).coverImagePublicId;
    assert(cover);
    await patch("users/update-cover-image", member, image("coverImage"));
    assert(media.removed.includes(cover));
    const current = await User.findById(viewer._id);
    await del("users/update-cover-image");
    await del("users/update-avatar");
    const cleared = await User.findById(viewer._id);
    assert.equal(cleared.avatar + cleared.coverImage + cleared.avatarPublicId + cleared.coverImagePublicId, "");
    assert(media.removed.includes(current.avatarPublicId));
    assert(media.removed.includes(current.coverImagePublicId));
  });
  const tags = Array.from({ length: 10 }, (_, i) => "tag" + i);
  await post("videos", creator, upload([...tags, "excess"].join(",")), 400);
  const video = await post("videos", creator, upload(tags.join(",")));
  const id = video._id, path = "videos/" + id;
  await t.test("tag validation and owner-scoped timed text", async () => {
    assert.deepEqual(video.tags, tags);
    await patch(path, creator, { tags: [...tags, "excess"] }, 400);
    const vtt = "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHello";
    const send = async (cookie, body) => (await fetch(origin + "/api/v1/" + path + "/captions", {
      method: "PUT", body, headers: { cookie, "Content-Type": "text/vtt", "X-StreamSphere": "1" },
    })).status;
    assert.equal(await send(member, vtt), 404);
    assert.equal(await send(creator, "broken"), 400);
    assert.equal(await send(creator, vtt), 200);
    assert.equal((await get(path, member)).captions, vtt);
    assert.equal((await get("videos")).videos[0].captions, undefined);
    await del(path + "/captions", creator);
  });
  await t.test("atomic view retries, owner exclusion, resume, later and history", async () => {
    const play = cookie => post(path + "/views", cookie, { eventId: "retry-0001" }, 200);
    assert.equal((await play(creator)).views, 0);
    await Promise.all([play(member), play(member)]);
    assert.equal((await play(member)).views, 1);
    await put(path + "/progress", member, { position: -1 }, 400);
    await put(path + "/progress", member, { position: 6.25 });
    await Promise.all([put("watch-later/" + id), put("watch-later/" + id)]);
    assert.equal((await get(path, member)).position, 6);
    assert.equal((await get("watch-later", member)).items.length, 1);
    assert.equal((await get("watch-later", creator)).items.length, 0);
    assert.equal((await get("users/watch-history", member)).length, 1);
    await del("watch-later/" + id);
    assert.equal((await get("continue-watching", member)).items.length, 1);
    await put(path + "/progress", member, { position: 0 });
    assert.equal((await get("continue-watching", member)).items.length, 0);
  });
  let comment;
  await t.test("feed, message likes, per-account activity and owner aggregates", async () => {
    await get("studio", "", 401);
    await get("videos?feed=subscriptions", "", 401);
    await put("subscriptions/" + owner._id);
    assert.equal((await get("videos?feed=subscriptions", member)).totalVideos, 1);
    await put("likes/videos/" + id);
    for (const name of ["comments", "tweets"]) {
      const row = await post(name, member, { content: "Message", videoId: id });
      if (name === "comments") comment = row;
      const like = "likes/" + name + "/" + row._id;
      await Promise.all([put(like, creator), put(like, creator)]);
      const first = (await get(name + "?videoId=" + id, creator)).items[0];
      assert.equal(first.likes, 1);
      assert(first.liked);
      assert.equal((await del(like, creator)).likes, 0);
    }
    const { stats, popular } = await get("studio", creator);
    assert.equal(stats.views, 1);
    assert.equal(stats.likes, 1);
    assert.equal(stats.comments, 1);
    assert.equal(stats.subscribers, 1);
    assert.equal(popular[0]._id, id);
    assert.equal((await get("studio?userId=" + owner._id, member)).popular.length, 0);
    assert.equal((await get("notifications", creator)).unread, 3);
    await patch("notifications", creator);
    assert.equal((await get("notifications", creator)).unread, 0);
    assert.equal((await get("notifications", member)).unread, 2);
  });
  const report = (targetType, targetId, cookie, status) => post("reports", cookie, { targetType, targetId, category: "abuse" }, status);
  const review = (row, action, status, cookie = admin) => patch("admin/reports/" + row._id, cookie, { action, note: "Test decision" }, status);
  await t.test("admin enforcement, scoped reports, takedown, appeal, restoration to hidden", async () => {
    await get("admin/reports", member, 403);
    const row = await report("video", id, member);
    await report("video", id, member, 409);
    await review(row, "restrict", 403, member);
    assert.equal((await get("admin/reports?status=open", admin)).items.length, 1);
    await review(row, "restrict");
    await get(path, member, 404);
    assert.equal((await get("likes/videos", member)).items.length, 0);
    await patch(path, creator, { isPublished: true }, 404);
    const mine = (await get("reports", creator)).items[0];
    assert(mine.mine && !mine.reporter && !mine.history);
    await post("reports/" + row._id + "/appeal", member, { appeal: "why" }, 404);
    await post("reports/" + row._id + "/appeal", creator, { appeal: "review" }, 200);
    await review(row, "restore");
    assert.equal((await get(path, creator)).isPublished, false);
    await patch(path, creator, { isPublished: true });
    assert((await get("admin/reports", admin)).items[0].history.length >= 3);
    const note = await report("comment", comment._id, creator);
    await review(note, "restrict");
    assert.equal((await get("comments?videoId=" + id)).items.length, 0);
    await review(note, "restore");
    assert.equal((await get("comments?videoId=" + id)).items.length, 1);
  });
  await t.test("suspension revokes login and rotation, one appeal, restoration requires fresh login", async () => {
    const row = await report("user", viewer._id, creator);
    await review(row, "restrict");
    await get("users/current-user", member, 401);
    await post("users/refresh-token", member, {}, 401);
    await post("users/login", "", credentials("reader"), 403);
    const appeal = { ...credentials("reader"), appeal: "Please reconsider" };
    await post("appeals/suspension", "", appeal, 200);
    await post("appeals/suspension", "", appeal, 404);
    await review(row, "restore");
    await get("users/current-user", member, 401);
    await post("users/login", "", credentials("reader"), 200);
  });
  await t.test("interrupted cascade resumes after comments and removes remaining references", async sub => {
    const row = await Video.create({ owner: owner._id, title: "Partial", thumbnail: "/mock/image", videoFile: "/mock/video" });
    const message = await Comment.create({ videoId: row._id, owner: viewer._id, content: "Test" });
    await Like.create({ commentId: message._id, likedBy: owner._id });
    const list = await Playlist.create({ owner: viewer._id, title: "Test", videos: [row._id] });
    const outage = sub.mock.method(Playlist, "updateMany", async () => { throw new Error("Transient outage"); });
    await del("videos/" + row.id, creator, 202);
    outage.mock.restore();
    assert.equal(await Comment.countDocuments({ videoId: row._id }), 0);
    assert.equal(await Like.countDocuments({ commentId: message._id }), 0);
    assert.equal((await Playlist.findById(list._id)).videos.length, 1);
    const task = await Cleanup.findOneAndUpdate({ videoId: row._id }, { $set: { due: new Date(0) } });
    assert.equal(await runCleanup(task._id), true);
    assert.equal((await Playlist.findById(list._id)).videos.length, 0);
  });
  await t.test("durable deletion after provider outage, lease and repeated cleanup", async () => {
    media.destroyFail = true;
    await del(path, creator, 202);
    await get(path, creator, 404);
    const job = await Cleanup.findOne({ videoId: id });
    assert.equal(job.attempts, 1);
    assert.equal(await runCleanup(job._id), false);
    media.destroyFail = false;
    await Cleanup.updateMany({}, { $set: { due: new Date(0) } });
    await Promise.all([drainCleanup(), drainCleanup()]);
    assert.equal(await Cleanup.countDocuments(), 0);
    assert.equal(await runCleanup(job._id), false);
    assert.equal(media.removed.filter(asset => asset === video.videoFilePublicId).length, 1);
  });
  await t.test("synthetic query plans, category search and ordered page boundaries", async () => {
    await Video.collection.insertMany(Array.from({ length: 400 }, (_, n) => ({
      title: "Match " + n, category: n % 2 ? "Art" : "Music", isPublished: true,
      createdAt: new Date(n * 1000), views: n, owner: new User()._id,
    })));
    const results = await get("videos?category=art&query=match&limit=4&page=2&sortBy=views");
    assert.deepEqual(results.videos.map(video => video.views), [391, 389, 387, 385]);
    assert.equal(results.totalVideos, 200);
    for (const sort of ["createdAt", "views"]) {
      const plan = await Video.find({ isPublished: true }).sort({ [sort]: -1, _id: -1 }).limit(12).explain("executionStats");
      const { totalDocsExamined, totalKeysExamined, nReturned } = plan.executionStats;
      console.log("Synthetic plan", sort, { totalDocsExamined, totalKeysExamined, nReturned });
      assert.equal(nReturned, 12);
      assert(totalDocsExamined <= 12);
    }
  });
});
