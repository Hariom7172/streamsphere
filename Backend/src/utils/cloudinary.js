import { open } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { reserveAssets, releaseAssets } from "./cleanupQueue.js";
import { v2 as cloudinary } from "cloudinary";
import { ApiError } from "./ApiError.js";
import { cleanupLocalFiles } from "./cleanupLocalFiles.js";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});


async function verifySignature(file) {
  const handle = await open(file.path, "r");
  try {
    const bytes = Buffer.alloc(1024);
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    const header = bytes.subarray(0, bytesRead);
    const hex = header.toString("hex");
    const matches = {
      "image/png": hex.startsWith("89504e470d0a1a0a0000000d49484452"),
      "image/jpeg": hex.startsWith("ffd8ff"),
      "image/webp": header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP",
      "video/mp4": header.toString("ascii", 4, 8) === "ftyp" && bytesRead >= 16,
      "video/webm": hex.startsWith("1a45dfa3") && header.includes("webm"),
    };
    if (!matches[file.mimetype]) throw new ApiError(400, "File content does not match its format");
  } finally {
    await handle.close();
  }
}

async function uploadAsset(file, { id, type, delivery }) {
  try {
    const asset = await cloudinary.uploader.upload(file.path, {
      public_id: id, overwrite: false, resource_type: type, type: delivery,
      allowed_formats: type === "video" ? ["mp4", "webm"] : ["jpg", "jpeg", "png", "webp"],
    });
    if (!asset?.secure_url || asset.public_id !== id || (delivery === "authenticated" &&
        (asset.type !== delivery || !/^(jpg|jpeg|png|webp|mp4|webm)$/.test(asset.format)))) throw new Error();
    return asset;
  } catch {
    throw new ApiError(502, "Media upload failed. Please try again.");
  }
}

export function protectedDelivery() {
  return process.env.NODE_ENV !== "test" || process.env.CLOUDINARY_AUTHENTICATED_MEDIA === "true";
}

export async function withUploads(files, save, replacedId) {
  const assets = {};
  const done = [];
  let reservation;
  const folder = process.env.STREAMSPHERE_MEDIA_FOLDER || "streamsphere";
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(folder)) throw new ApiError(500, "Invalid media location");
  const old = Array.isArray(replacedId) ? replacedId : replacedId ? [{ id: replacedId, type: "image" }] : [];
  const batch = Object.entries(files).map(([name, [file]]) => ({
    name, file, asset: { id: folder + "/" + randomUUID(),
      delivery: ["videoFile","thumbnail"].includes(name) && protectedDelivery() ? "authenticated" : "upload",
      type: name === "videoFile" ? "video" : "image" },
  }));
  try {
    for (const { file, asset } of batch) {
      if (!file?.size) throw new ApiError(400, "Uploaded files must not be empty");
      if (asset.type === "image" && file.size > 5 * 1024 * 1024) throw new ApiError(413, "Image exceeds 5 MB");
    }
    for (const { file } of batch) await verifySignature(file);
    reservation = await reserveAssets([...batch.map(row => row.asset), ...old]);
    for (const { name, file, asset } of batch) {
      assets[name] = await uploadAsset(file, asset);
      done.push(asset);
    }
    const saved = await save(assets);
    await releaseAssets(reservation, old);
    return saved;
  } catch (error) {
    if (reservation) {
      // An upload timeout may still have created the remote object.
      if (done.length < batch.length) {
        try {
          await reserveAssets(batch.slice(done.length).map(row => row.asset));
        } catch { throw error; }
      }
      await releaseAssets(reservation, done);
    }
    throw error;
  } finally {
    await cleanupLocalFiles(files);
  }
}
