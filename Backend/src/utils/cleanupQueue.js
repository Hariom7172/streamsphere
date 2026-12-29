import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { Cleanup } from "../models/cleanup.model.js";
import { Video } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { Playlist } from "../models/playlist.model.js";
import { Like } from "../models/like.model.js";
import { Comment } from "../models/comment.model.js";
import { Bookmark, Notification } from "../models/library.model.js";

export function reserveAssets(assets) {
  // A crashed upload leaves a dated reservation. The sweeper checks live references.
  return Cleanup.create({ assets, due: new Date(Date.now() + 3600000) });
}

async function removeAsset({ id, type, delivery }) {
  if (!id) return;
  if (await Video.exists({ $or: [{ videoFilePublicId: id }, { thumbnailPublicId: id }] })) return;
  if (await User.exists({ $or: [{ avatarPublicId: id }, { coverImagePublicId: id }] })) return;
  const result = await cloudinary.uploader.destroy(id, { resource_type: type, type: delivery || "upload", invalidate: true });
  if (!["ok", "not found"].includes(result?.result)) throw new Error("Provider cleanup pending");
}

async function cascade({ videoId, owner }) {
  await Video.deleteOne({ _id: videoId, owner });
  if (await Video.exists({ _id: videoId })) throw new Error("Owner changed");
  const ids = (await Comment.find({ videoId }).select("_id").limit(250).lean()).map(c => c._id);
  if (ids.length) {
    await Like.deleteMany({ commentId: { $in: ids } });
    await Comment.deleteMany({ _id: { $in: ids }, videoId });
    if (ids.length === 250) return false;
  }
  await Promise.all([
    Like.deleteMany({ videoId }), Bookmark.deleteMany({ video: videoId }),
    Notification.deleteMany({ video: videoId }),
    Playlist.updateMany({ videos: videoId }, { $pull: { videos: videoId } }),
    User.updateMany({ watchHistory: videoId }, { $pull: { watchHistory: videoId } }),
  ]);
  return true;
}

export async function runCleanup(id) {
  const lease = randomUUID();
  const job = await Cleanup.findOneAndUpdate({ _id: id, due: { $lte: new Date() }, failed: false },
    { $set: { lease, due: new Date(Date.now() + 300000) } }, { returnDocument: "after" });
  if (!job) return false;
  const filter = { _id: job._id, lease };
  try {
    if (job.videoId && !await cascade(job)) {
      await Cleanup.updateOne(filter, { $set: { due: new Date() } });
      return false;
    }
    for (const asset of job.assets) await removeAsset(asset);
    await Cleanup.deleteOne(filter);
    return true;
  } catch {
    const attempts = job.attempts + 1;
    await Cleanup.updateOne(filter, { $set: {
      attempts, failed: attempts >= 8, due: new Date(Date.now() + Math.min(3600000, 30000 * 2 ** attempts)),
    } });
    console.warn("Cleanup deferred", String(job._id), attempts);
    return false;
  }
}

export async function drainCleanup() {
  const jobs = await Cleanup.find({ failed: false, due: { $lte: new Date() } }).sort({ due: 1 }).limit(10).select("_id");
  for (const job of jobs) await runCleanup(job._id);
}

export async function releaseAssets(job, assets) {
  if (!job) return;
  try {
    await Cleanup.updateOne({ _id: job._id }, { $set: { assets, due: new Date() } });
    await runCleanup(job._id);
  } catch {
    // The pre-existing reservation survives a DB outage.
    console.warn("Cleanup reservation pending");
  }
}
