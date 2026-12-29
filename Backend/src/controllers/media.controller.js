import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { v2 as cloudinary } from "cloudinary";
import { Video } from "../models/video.model.js";
import { objectId } from "../utils/validation.js";
import { ApiError } from "../utils/ApiError.js";

// Signed provider URLs never leave the server. Recheck publication on every range.
export async function deliverMedia(req, res) {
  const video = await Video.findOne({ _id: objectId(req.params.videoId), guardedMedia: true })
    .select("isPublished owner takenDown videoFilePublicId thumbnailPublicId videoFormat posterFormat");
  const movie = req.params.kind === "video";
  if (!video || video.takenDown || (!video.isPublished && !video.owner.equals(req.user?._id)) ||
      (!movie && req.params.kind !== "thumbnail")) throw new ApiError(404, "Media not available");
  const range = req.get("Range");
  if (range && !/^bytes=(?:\d{1,12}-\d{0,12}|-\d{1,12})$/.test(range)) throw new ApiError(416, "Invalid byte range");
  const url = cloudinary.url(movie ? video.videoFilePublicId : video.thumbnailPublicId, {
    secure: true, sign_url: true, type: "authenticated", resource_type: movie ? "video" : "image",
    format: movie ? video.videoFormat : video.posterFormat,
  });
  const controller = new AbortController();
  res.on("close", () => controller.abort());
  try {
    const response = await fetch(url, { method: req.method, redirect: "error",
      headers: range ? { Range: range } : {}, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(120000)]) });
    if (!response.ok || !response.headers.get("content-type")?.startsWith(movie ? "video/" : "image/")) {
      await response.body?.cancel();
      if (response.status === 416) return res.sendStatus(416);
      throw new Error();
    }
    for (const key of ["content-type","content-length","accept-ranges","content-range"]) {
      const value = response.headers.get(key);
      if (value) res.set(key, value);
    }
    res.status(response.status);
    if (!response.body) return res.end();
    await pipeline(Readable.fromWeb(response.body), res);
  } catch {
    if (!res.headersSent && !res.destroyed) throw new ApiError(502, "Provider unavailable");
    res.destroy();
  }
}
