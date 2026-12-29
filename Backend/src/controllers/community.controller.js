import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { field, objectId, pagination } from "../utils/validation.js";
import { Comment } from "../models/comment.model.js";
import { Tweet } from "../models/tweet.model.js";
import { Video } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { Playlist } from "../models/playlist.model.js";
import { Like } from "../models/like.model.js";
import { Subscription } from "../models/subscription.model.js";

import { Bookmark, Notification } from "../models/library.model.js";

async function notify(recipient, actor, kind, subject, video) {
  if (!recipient || recipient.equals(actor)) return;
  const key = { recipient, actor, kind, subject };
  try {
    await Notification.updateOne(key, { $setOnInsert: { ...key, video } }, { upsert: true });
  } catch (err) {
    if (err.code !== 11000) console.warn("Notification could not be stored");
  }
}

const creator = "username fullname avatar";
// Remove missing references before applying a page boundary. A populated null
// after limit would otherwise consume a slot and could leave a whole page empty.
function visibleReference(path, model, pipeline) {
  return [
    { $lookup: { from: model.collection.name, localField: path, foreignField: "_id", as: path, pipeline } },
    { $unwind: "$" + path },
  ];
}

function publishedVideos(path) {
  return visibleReference(path, Video, [
    { $match: { isPublished: true } },
    { $project: { title: 1, thumbnail: 1, owner: 1, views: 1, duration: 1, channelTitle: 1 } },
  ]);
}

async function populateCreators(videos) {
  await Video.populate(videos, { path: "owner", select: creator, options: { lean: true } });
}

function send(res, data, status = 200) {
  if (!data) throw new ApiError(404, "Item not found");
  res.status(status).json(new ApiResponse(status, data));
}

async function list(req, res, query) {
  const { page, limit, skip } = pagination(req.query);
  const items = await query.sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit + 1).lean();
  send(res, { page, hasNextPage: items.length > limit, items: items.slice(0, limit) });
}

async function published(id) {
  const videoId = objectId(id);
  if (!await Video.exists({ _id: videoId, isPublished: true })) throw new ApiError(404, "Video not found");
  return videoId;
}

async function setMembership(Model, filter, enabled) {
  if (!enabled) return Model.deleteOne(filter);
  try {
    await Model.updateOne(filter, { $setOnInsert: filter }, { upsert: true });
  } catch (error) {
    // Concurrent upserts can hit the unique index after another request won.
    if (error.code !== 11000 || !await Model.exists(filter)) throw error;
  }
}

export const subscribe = asyncHandler(async (req, res) => {
  const subscriber = req.user._id;
  const channel = objectId(req.params.channelId);
  const isSubscribed = req.method === "PUT";
  if (channel.equals(subscriber)) throw new ApiError(400, "You cannot subscribe to yourself");
  if (isSubscribed && !await User.exists({ _id: channel, suspended: { $ne: true } })) throw new ApiError(404, "Channel not found");
  await setMembership(Subscription, { subscriber, channel }, isSubscribed);
  if (isSubscribed) await notify(channel, subscriber, "subscription", channel);
  send(res, { isSubscribed, subscribersCount: await Subscription.countDocuments({ channel }) });
});

export const subscriptions = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const items = await Subscription.aggregate([
    { $match: { subscriber: req.user._id } },
    { $sort: { createdAt: -1, _id: -1 } },
    ...visibleReference("channel", User, [{ $match: { suspended: { $ne: true } } }, { $project: { username: 1, fullname: 1, avatar: 1 } }]),
    { $skip: skip }, { $limit: limit + 1 },
  ]);
  send(res, { page, hasNextPage: items.length > limit, items: items.slice(0, limit) });
});

export const likeVideo = asyncHandler(async (req, res) => {
  const liked = req.method === "PUT";
  const videoId = liked ? await published(req.params.videoId) : objectId(req.params.videoId);
  await setMembership(Like, { likedBy: req.user._id, videoId }, liked);
  if (liked) await notify((await Video.findById(videoId).select("owner"))?.owner, req.user._id, "like", videoId, videoId);
  send(res, { liked });
});

export const likedVideos = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const rows = await Like.aggregate([
    { $match: { likedBy: req.user._id, videoId: { $type: "objectId" } } },
    { $sort: { createdAt: -1, _id: -1 } },
    ...publishedVideos("videoId"),
    { $skip: skip }, { $limit: limit + 1 },
  ]);
  const items = rows.slice(0, limit);
  await populateCreators(items.map(item => item.videoId));
  send(res, { page, hasNextPage: rows.length > limit, items });
});

function messages(Model, key, max) {
  const content = req => field(req.body?.content, "content", max);
  const target = async req => {
    const filter = { _id: objectId(req.params.id), owner: req.user._id };
    if (Model === Comment) {
      filter.takenDown = { $ne: true };
      const row = await Comment.findOne(filter).select("videoId");
      if (!row) throw new ApiError(404, "Comment unavailable");
      await published(row.videoId);
    }
    return filter;
  };
  return {
    list: asyncHandler(async (req, res) => {
      const filter = Model === Comment ? { takenDown: { $ne: true } } : {};
      if (Model === Comment) filter.videoId = await published(req.query.videoId);
      else if (req.query.userId) filter.owner = objectId(req.query.userId);
      const { page, limit, skip } = pagination(req.query);
      const rows = await Model.find(filter).select("-moderationReport").sort({ createdAt: -1, _id: -1 }).skip(skip)
        .limit(limit + 1).populate("owner", creator).lean();
      const items = rows.slice(0, limit);
      const likes = await Like.aggregate([
        { $match: { [key]: { $in: items.map(item => item._id) } } },
        { $group: { _id: "$" + key, count: { $sum: 1 }, liked: { $max: { $eq: ["$likedBy", req.user?._id || null] } } } },
      ]);
      const totals = new Map(likes.map(row => [String(row._id), row]));
      for (const item of items) {
        const stat = totals.get(String(item._id));
        item.likes = stat?.count || 0;
        item.liked = Boolean(stat?.liked);
      }
      send(res, { page, hasNextPage: rows.length > limit, items });
    }),
    like: asyncHandler(async (req, res) => {
      const id = objectId(req.params.id);
      const liked = req.method === "PUT";
      const row = await Model.findById(id).lean();
      if (!row || row.takenDown) throw new ApiError(404, "Post unavailable");
      if (row.videoId) await published(row.videoId);
      await setMembership(Like, { likedBy: req.user._id, [key]: id }, liked);
      if (liked) await notify(row.owner, req.user._id, "like", id, row.videoId);
      send(res, { liked, likes: await Like.countDocuments({ [key]: id }) });
    }),
    create: asyncHandler(async (req, res) => {
      const data = { owner: req.user._id, content: content(req) };
      if (Model === Comment) data.videoId = await published(req.body.videoId);
      const doc = await Model.create(data);
      if (data.videoId) await notify((await Video.findById(data.videoId).select("owner"))?.owner,
        req.user._id, "comment", doc._id, data.videoId);
      send(res, await doc.populate("owner", creator), 201);
    }),
    update: asyncHandler(async (req, res) => {
      const doc = await Model.findOneAndUpdate(await target(req), { $set: { content: content(req) } },
        { returnDocument: "after", runValidators: true }).populate("owner", creator);
      send(res, doc);
    }),
    remove: asyncHandler(async (req, res) => {
      const doc = await Model.findOneAndDelete(await target(req));
      if (doc) await Promise.all([Like.deleteMany({ [key]: doc._id }), Notification.deleteMany({ subject: doc._id })]);
      send(res, doc);
    }),
  };
}
export const comments = messages(Comment, "commentId", 2000);
export const tweets = messages(Tweet, "tweetId", 500);

const ownedPlaylist = req => ({ _id: objectId(req.params.id), owner: req.user._id });
const playlistFields = req => ({
  title: field(req.body?.title, "title", 100),
  description: field(req.body?.description, "description", 500, true),
});

export const playlists = asyncHandler(async (req, res) => {
  await list(req, res, Playlist.find({ owner: req.user._id }).select("-videos"));
});
export const getPlaylist = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const [result] = await Playlist.aggregate([
    { $match: ownedPlaylist(req) },
    { $facet: {
      details: [{ $project: { videos: 0 } }],
      entries: [
        { $unwind: "$videos" },
        ...publishedVideos("videos"),
        { $skip: skip }, { $limit: limit + 1 },
        { $replaceWith: "$videos" },
      ],
    } },
  ]);
  if (!result?.details.length) throw new ApiError(404, "Playlist not found");
  const videos = result.entries.slice(0, limit);
  await populateCreators(videos);
  send(res, { ...result.details[0], page, hasNextPage: result.entries.length > limit, videos });
});
export const createPlaylist = asyncHandler(async (req, res) => {
  send(res, await Playlist.create({ ...playlistFields(req), owner: req.user._id }), 201);
});
export const updatePlaylist = asyncHandler(async (req, res) => {
  send(res, await Playlist.findOneAndUpdate(ownedPlaylist(req), { $set: playlistFields(req) },
    { returnDocument: "after", runValidators: true }).select("-videos"));
});
export const removePlaylist = asyncHandler(async (req, res) => {
  send(res, await Playlist.findOneAndDelete(ownedPlaylist(req)).select("-videos"));
});
export const playlistVideo = asyncHandler(async (req, res) => {
  const add = req.method === "PUT";
  const videoId = add ? await published(req.params.videoId) : objectId(req.params.videoId);
  const update = add ? { $addToSet: { videos: videoId } } : { $pull: { videos: videoId } };
  send(res, await Playlist.findOneAndUpdate(ownedPlaylist(req), update, { returnDocument: "after" }).select("-videos"));
});

export const savePlayback = asyncHandler(async (req, res) => {
  const progress = req.path.endsWith("/progress");
  const video = req.method === "DELETE" ? objectId(req.params.id) : await published(req.params.id);
  const position = req.body?.position;
  if (progress && (!Number.isFinite(position) || position < 0 || position > 604800)) {
    throw new ApiError(400, "Invalid playback position");
  }
  const updates = progress ? { position: Math.floor(position), playedAt: new Date() }
    : { later: req.method === "PUT", savedAt: new Date() };
  const key = { user: req.user._id, video };
  try {
    await Bookmark.updateOne(key, { $set: updates }, { upsert: req.method !== "DELETE" });
  } catch (err) {
    if (err.code !== 11000) throw err;
    await Bookmark.updateOne(key, { $set: updates });
  }
  send(res, updates);
});

export const bookmarks = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const later = req.path === "/watch-later";
  const rows = await Bookmark.aggregate([
    { $match: { user: req.user._id, ...(later ? { later: true } : { position: { $gt: 0 } }) } },
    { $sort: { [later ? "savedAt" : "playedAt"]: -1, _id: -1 } },
    ...publishedVideos("video"), { $skip: skip }, { $limit: limit + 1 },
  ]);
  const items = rows.slice(0, limit).map(row => ({ ...row.video, position: row.position }));
  await populateCreators(items);
  send(res, { items, page, hasNextPage: rows.length > limit });
});

function activity(owner) {
  return Notification.find({ recipient: owner }).select("-recipient")
    .populate("actor", creator)
    .populate({ path: "video", select: "title", match: { isPublished: true } })
    .sort({ createdAt: -1, _id: -1 });
}

export const notifications = asyncHandler(async (req, res) => {
  const recipient = req.user._id;
  if (req.method === "PATCH") {
    await Notification.updateMany({ recipient, read: false }, { $set: { read: true } });
    return send(res, { unread: 0 });
  }
  const { page, limit, skip } = pagination(req.query);
  const [items, unread] = await Promise.all([
    activity(recipient).skip(skip).limit(limit + 1).lean(),
    Notification.countDocuments({ recipient, read: false }),
  ]);
  send(res, { page, items: items.slice(0, limit), unread, hasNextPage: items.length > limit });
});

export const studio = asyncHandler(async (req, res) => {
  const owner = req.user._id;
  const published = { owner, isPublished: true };
  const count = (model, as, filter = {}) => ({ $lookup: {
    from: model.collection.name, localField: "_id", foreignField: "videoId",
    pipeline: [{ $match: filter }, { $count: "n" }], as,
  } });
  const [metrics, popular, subscribers, recent] = await Promise.all([
    Video.aggregate([
      { $match: published }, { $project: { views: 1 } },
      count(Like, "likes"), count(Comment, "comments", { takenDown: { $ne: true } }),
      { $group: { _id: null, videos: { $sum: 1 }, views: { $sum: "$views" },
        likes: { $sum: { $first: "$likes.n" } }, comments: { $sum: { $first: "$comments.n" } } } },
    ]),
    Video.find(published).sort({ views: -1, _id: -1 }).limit(8).select("title views thumbnail").lean(),
    Subscription.countDocuments({ channel: owner }), activity(owner).limit(6).lean(),
  ]);
  send(res, { stats: { videos: 0, views: 0, likes: 0, comments: 0, ...metrics[0], subscribers }, popular, recent });
});
