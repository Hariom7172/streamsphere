import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { randomUUID } from "node:crypto";
process.env.ACCESS_TOKEN_SECRET = randomUUID();
process.env.ACCESS_TOKEN_EXPIRES_IN = "15m";
import { User } from "./src/models/user.model.js";
import { Video } from "./src/models/video.model.js";
import { Comment } from "./src/models/comment.model.js";
import { Like } from "./src/models/like.model.js";
import { Playlist } from "./src/models/playlist.model.js";
import { Subscription } from "./src/models/subscription.model.js";
import { Tweet } from "./src/models/tweet.model.js";

const oid = () => new mongoose.Types.ObjectId();
let passed = 0;
let failed = 0;

const check = (name, ok) => {
  ok ? passed++ : failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
};

// true if validation fails (and, when `field` is given, mentions that field)
const invalid = async (doc, field) => {
  try {
    await doc.validate();
    return false;
  } catch (e) {
    return field ? Boolean(e.errors?.[field]) || e.message.includes(field) : true;
  }
};
const valid = async (doc) => {
  try {
    await doc.validate();
    return true;
  } catch {
    return false;
  }
};

console.log("--- Validation tests (no DB writes) ---");

check("Video(upload): missing videoFile is rejected",
  await invalid(new Video({ title: "t", thumbnail: "x", owner: oid() }), "videoFile"));
check("Video(upload): complete document is valid",
  await valid(new Video({ title: "t", thumbnail: "x", videoFile: "y", owner: oid() })));
check("Video(youtube): valid without owner/videoFile/description",
  await valid(new Video({ source: "youtube", youtubeVideoId: "abc123XYZ_-", title: "t", thumbnail: "x" })));
check("Video(youtube): missing youtubeVideoId is rejected",
  await invalid(new Video({ source: "youtube", title: "t", thumbnail: "x" }), "youtubeVideoId"));

check("Comment: missing videoId is rejected",
  await invalid(new Comment({ content: "hi", owner: oid() }), "videoId"));
check("Comment: complete document is valid",
  await valid(new Comment({ content: "hi", owner: oid(), videoId: oid() })));

check("Like: no target is rejected", await invalid(new Like({ likedBy: oid() })));
check("Like: two targets are rejected",
  await invalid(new Like({ likedBy: oid(), videoId: oid(), tweetId: oid() })));
check("Like: missing likedBy is rejected", await invalid(new Like({ videoId: oid() }), "likedBy"));
check("Like: one target + likedBy is valid", await valid(new Like({ likedBy: oid(), videoId: oid() })));

check("Playlist: missing owner is rejected", await invalid(new Playlist({ title: "p" }), "owner"));
check("Playlist: valid without description", await valid(new Playlist({ title: "p", owner: oid() })));

const same = oid();
check("Subscription: self-subscribe is rejected",
  await invalid(new Subscription({ subscriber: same, channel: same })));
check("Subscription: different users is valid",
  await valid(new Subscription({ subscriber: oid(), channel: oid() })));

check("Tweet: missing owner is rejected", await invalid(new Tweet({ content: "x" }), "owner"));
check("Tweet: complete document is valid", await valid(new Tweet({ content: "x", owner: oid() })));

const u = new User({ username: "a", email: "a@b.com", fullname: "Test User", avatar: "u", avatarPublicId: "p", password: "secret1" });
check("User token payload contains fullname", jwt.decode(u.generateAccessToken())?.fullname === "Test User");

console.log("\n--- Database tests (creates collections + indexes, cleans up its own test docs) ---");
const isolated = await MongoMemoryServer.create({ instance: { ip: "127.0.0.1", launchTimeout: 60000 } });
await mongoose.connect(isolated.getUri("streamsphere_models_test"));

for (const M of [Video, Comment, Like, Playlist, Subscription, Tweet]) {
  await M.init();
  const names = (await M.collection.indexes()).map((i) => i.name);
  console.log(`${M.collection.collectionName}:`, names.join(", "));
}

const userId = oid();
const videoId = oid();
const subA = oid();
const subB = oid();
const MARK = "__model_test__";

try {
  await Like.create({ likedBy: userId, videoId });
  let blocked = false;
  try { await Like.create({ likedBy: userId, videoId }); } catch (e) { blocked = e.code === 11000; }
  check("Like: same user cannot like same video twice", blocked);

  const okOther = await Like.create({ likedBy: userId, commentId: oid() }).then(() => true).catch(() => false);
  check("Like: same user can still like a video AND a comment", okOther);

  await Subscription.create({ subscriber: subA, channel: subB });
  blocked = false;
  try { await Subscription.create({ subscriber: subA, channel: subB }); } catch (e) { blocked = e.code === 11000; }
  check("Subscription: cannot subscribe twice", blocked);

  await Video.create({ source: "youtube", youtubeVideoId: "TEST_YT_001", title: MARK, thumbnail: "x" });
  blocked = false;
  try { await Video.create({ source: "youtube", youtubeVideoId: "TEST_YT_001", title: MARK, thumbnail: "x" }); } catch (e) { blocked = e.code === 11000; }
  check("Video(youtube): same YouTube video cached only once", blocked);

  const two = await Promise.all([
    Video.create({ title: MARK, thumbnail: "x", videoFile: "y", owner: oid() }),
    Video.create({ title: MARK, thumbnail: "x", videoFile: "y", owner: oid() }),
  ]).then(() => true).catch(() => false);
  check("Video(upload): many upload videos can coexist (no youtubeVideoId)", two);
} finally {
  await Like.deleteMany({ likedBy: userId });
  await Subscription.deleteMany({ subscriber: subA });
  await Video.deleteMany({ title: MARK });
}

await mongoose.disconnect();
await isolated.stop();
console.log(`\nPassed: ${passed}  Failed: ${failed}`);
process.exit(failed ? 1 : 0);
