import mongoose, { isValidObjectId } from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { withUploads, protectedDelivery } from "../utils/cloudinary.js";
import { field, objectId, pagination } from "../utils/validation.js";
import { Like } from "../models/like.model.js";
import { Cleanup } from "../models/cleanup.model.js";
import { runCleanup } from "../utils/cleanupQueue.js";
import { Bookmark } from "../models/library.model.js";
import { Subscription } from "../models/subscription.model.js";
import { randomUUID } from "node:crypto";
import { User } from "../models/user.model.js";
import { Video } from "../models/video.model.js";

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function videoFields(body, creating = false) {
    const update = {};
    if (creating || "title" in body) update.title = field(body.title, "title", 150);
    if ("description" in body) update.description = field(body.description, "description", 5000, true);
    if ("category" in body) update.category = field(body.category, "category", 50, true) || "General";
    if ("tags" in body) {
        const list = Array.isArray(body.tags) ? body.tags : field(body.tags, "tags", 500, true).split(",");
        update.tags = list.map(t => field(t, "tag", 40, true).toLowerCase()).filter(Boolean);
        if (update.tags.length > 10) throw new ApiError(400, "Use at most 10 tags");
    }
    if ("isPublished" in body) {
        if (![true, false, "true", "false"].includes(body.isPublished)) throw new ApiError(400, "Invalid visibility");
        update.isPublished = String(body.isPublished) === "true";
    }
    if (!Object.keys(update).length) throw new ApiError(400, "No video fields supplied");
    return update;
}

function mediaFields(id, { videoFile, thumbnail }) {
    const guardedMedia = videoFile.type === "authenticated" && thumbnail.type === "authenticated";
    const path = "/api/v1/videos/" + id + "/media/";
    return {
        guardedMedia,
        videoFile: guardedMedia ? path + "video" : videoFile.secure_url,
        thumbnail: guardedMedia ? path + "thumbnail" : thumbnail.secure_url,
        videoFilePublicId: videoFile.public_id, thumbnailPublicId: thumbnail.public_id,
        videoFormat: videoFile.format, posterFormat: thumbnail.format, duration: Math.round(videoFile.duration || 0),
    };
}
function mediaAssets(video) {
    const delivery = video.guardedMedia ? "authenticated" : "upload";
    return [{ id: video.videoFilePublicId, type: "video", delivery }, { id: video.thumbnailPublicId, type: "image", delivery }];
}

export const replaceMedia = asyncHandler(async (req, res) => {
    const id = objectId(req.params.videoId);
    const filter = { _id: id, owner: req.user._id, source: "upload", takenDown: { $ne: true } };
    const current = await Video.findOne(filter);
    if (!current) throw new ApiError(404, "Video unavailable");
    if (!req.files?.videoFile?.length || !req.files?.thumbnail?.length) throw new ApiError(400, "Choose video and thumbnail");
    if (current.guardedMedia && !protectedDelivery()) throw new ApiError(409, "Protected delivery required");
    await withUploads(req.files, async assets => {
        const result = await Video.updateOne({ ...filter, videoFilePublicId: current.videoFilePublicId },
          { $set: mediaFields(id, assets), $unset: { captions: 1 } });
        if (!result.matchedCount) throw new ApiError(409, "Video changed, please reload");
    }, mediaAssets(current));
    await Bookmark.updateMany({ video: id }, { $set: { position: 0 } });
    res.json(new ApiResponse(200, { replaced: true }));
});

const publishAVideo = asyncHandler(async (req, res) => {
    const details = videoFields(req.body || {}, true);
    if (!req.files?.videoFile?.length || !req.files?.thumbnail?.length) {
        throw new ApiError(400, "Both videoFile and thumbnail are required");
    }
    const _id = new mongoose.Types.ObjectId();
    const video = await withUploads(req.files, assets => Video.create({
        ...details, _id, owner: req.user._id, ...mediaFields(_id, assets),
    }));
    res.status(201).json(new ApiResponse(201, video, "Video uploaded successfully"));
});

const getAllVideos = asyncHandler(async (req, res) => {
    const { page, limit } = pagination({ limit: 10, ...req.query });
    const query = field(req.query.query, "search", 100, true);
    const category = field(req.query.category, "category", 50, true);
    const { userId } = req.query;

    const allowedSort = ["createdAt", "views", "duration", "title"];
    const sortBy = allowedSort.includes(req.query.sortBy) ? req.query.sortBy : "createdAt";
    const sortDirection = req.query.sortType === "asc" ? 1 : -1;

    const match = {};
    if (req.query.feed === "subscriptions") {
        if (!req.user) throw new ApiError(401, "Please log in");
        if (userId) throw new ApiError(400, "Choose one feed");
        match.owner = { $in: await Subscription.distinct("channel", { subscriber: req.user._id }) };
    }

    if (userId) {
        if (!isValidObjectId(userId)) {
            throw new ApiError(400, "Invalid userId");
        }
        match.owner = new mongoose.Types.ObjectId(userId);
    }

    // Unpublished videos are visible only to their owner
    const isViewingOwnVideos = userId && req.user && String(req.user._id) === userId;
    if (!isViewingOwnVideos) {
        match.isPublished = true;
    }

    if (category?.trim() && category.trim().toLowerCase() !== "all") {
        match.category = { $regex: `^${escapeRegex(category.trim())}$`, $options: "i" };
    }

    if (query?.trim()) {
        const regex = { $regex: escapeRegex(query.trim()), $options: "i" };
        match.$or = [{ title: regex }, { description: regex }, { tags: regex }];
    }

    const [result] = await Video.aggregate([
        { $match: match },
        { $sort: { [sortBy]: sortDirection, _id: -1 } },
        { $project: { videoFilePublicId: 0, thumbnailPublicId: 0, videoFile: 0, playIds: 0, moderationReport: 0, captions: 0 } },
        {
            $facet: {
                videos: [
                    { $skip: (page - 1) * limit },
                    { $limit: limit },
                    {
                        $lookup: {
                            from: "users",
                            localField: "owner",
                            foreignField: "_id",
                            as: "owner",
                            pipeline: [{ $project: { fullname: 1, username: 1, avatar: 1 } }],
                        },
                    },
                    { $addFields: { owner: { $first: "$owner" } } },
                ],
                total: [{ $count: "count" }],
            },
        },
    ]);

    const totalVideos = result.total[0]?.count || 0;

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                videos: result.videos,
                page,
                limit,
                totalVideos,
                totalPages: Math.ceil(totalVideos / limit),
                hasNextPage: page * limit < totalVideos,
            },
            "Videos fetched successfully"
        )
    );
});

const getVideoById = asyncHandler(async (req, res) => {
    const { videoId } = req.params;

    if (!isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid video ID");
    }

    const video = await Video.findById(videoId)
        .select("+captions -moderationReport -videoFilePublicId -thumbnailPublicId -playIds")
        .populate("owner", "fullname username avatar");

    const isOwner = video?.owner && req.user && String(video.owner._id) === String(req.user._id);

    if (!video || (video.takenDown && !isOwner) || (!video.isPublished && !isOwner)) {
        throw new ApiError(404, "Video not found");
    }

    const [liked, bookmark] = req.user ? await Promise.all([
        Like.exists({ likedBy: req.user._id, videoId }),
        Bookmark.findOne({ user: req.user._id, video: videoId }).lean(),
    ]) : [];
    res.json(new ApiResponse(200, { ...video.toObject(), liked: Boolean(liked),
        later: Boolean(bookmark?.later), position: bookmark?.position || 0 }));
});

// Keep metadata reads side-effect free, including React StrictMode remounts.
export const recordView = asyncHandler(async (req, res) => {
    const id = objectId(req.params.videoId);
    const playId = req.body?.eventId ?? randomUUID();
    if (typeof playId !== "string" || !/^[a-zA-Z0-9_-]{8,80}$/.test(playId)) throw new ApiError(400, "Invalid view event");
    const video = await Video.findOne({ _id: id, isPublished: true }).select("owner views");
    if (!video) throw new ApiError(404, "Video not found");
    if (!req.user || !video.owner?.equals(req.user._id)) {
        await Video.updateOne({ _id: id, isPublished: true, playIds: { $ne: playId } }, {
            $inc: { views: 1 }, $push: { playIds: { $each: [playId], $slice: -1024 } },
        });
    }
    if (req.user) {
        await User.updateOne({ _id: req.user._id }, [{ $set: { watchHistory: {
            $slice: [{ $concatArrays: [[id], { $filter: {
                input: { $ifNull: ["$watchHistory", []] }, as: "old", cond: { $ne: ["$$old", id] },
            } }] }, 100],
        } } }], { updatePipeline: true });
    }
    const current = await Video.findOne({ _id: id, isPublished: true }).select("views").lean();
    if (!current) throw new ApiError(404, "Video not found");
    res.json(new ApiResponse(200, { views: current.views }));
});

export const updateVideo = asyncHandler(async (req, res) => {
    const fields = videoFields(req.body || {});
    const video = await Video.findOneAndUpdate({ _id: objectId(req.params.videoId), owner: req.user._id, takenDown: { $ne: true } },
        { $set: fields }, { returnDocument: "after", runValidators: true });
    if (!video) throw new ApiError(404, "Video not found");
    res.json(new ApiResponse(200, video));
});

export const deleteVideo = asyncHandler(async (req, res) => {
    const videoId = objectId(req.params.videoId);
    const video = await Video.findOne({ _id: videoId, owner: req.user._id });
    if (!video) throw new ApiError(404, "Video not found");
    const job = await Cleanup.create({ videoId, owner: req.user._id, assets: mediaAssets(video) });
    const complete = await runCleanup(job._id);
    const status = complete ? 200 : 202;
    res.status(status).json(new ApiResponse(status, { pending: !complete }, complete ? "Video deleted" : "Deletion queued"));
});

export { publishAVideo, getAllVideos, getVideoById };

export const captions = asyncHandler(async (req, res) => {
    const text = req.method === "DELETE" ? "" : req.body;
    if (req.method !== "DELETE" && (typeof text !== "string" ||
        !/^WEBVTT[ \t]*\r?\n\r?\n/.test(text) || !/^(?:\d{2,}:)?[0-5]\d:[0-5]\d\.\d{3} --> (?:\d{2,}:)?[0-5]\d:[0-5]\d\.\d{3}/m.test(text) ||
        /[\0\uFFFD]/.test(text))) throw new ApiError(400, "Choose a WebVTT file with timed captions");
    const result = await Video.updateOne({ _id: objectId(req.params.videoId), owner: req.user._id, takenDown: { $ne: true } },
        { $set: { captions: text } });
    if (!result.matchedCount) throw new ApiError(404, "Video not found");
    res.json(new ApiResponse(200, { available: Boolean(text) }));
});
