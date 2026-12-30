import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";

const folder = "streamsphere-watch/profiles/";
const delivery = { resource_type: "image", type: "authenticated" };
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

// The private account keeps a bounded, sanitized display copy. Never expose provider IDs or signed URLs.
export async function saveImages(value, changes, commit, uploader = cloudinary.uploader) {
  const created = [], replaced = [];
  async function release(ids) {
    for (const id of ids) {
      if (!id.startsWith(folder) || !/^[a-f0-9-]{36}$/.test(id.slice(folder.length))) continue;
      try {
        const result = await uploader.destroy(id, { ...delivery, invalidate: true });
        if (!["ok","not found"].includes(result.result)) throw new Error();
      } catch { console.warn("Viewer profile image cleanup pending", id); }
    }
  }
  try {
    for (const field of ["avatar","coverImage"]) {
      if (changes[field] === undefined) continue;
      value.media ||= {};
      if (value.media[field]) replaced.push(value.media[field]);
      delete value.media[field];
      const image = value.channel[field];
      if (!image) continue;
      const id = folder + randomUUID();
      created.push(id);
      const asset = await uploader.upload(image, { ...delivery, public_id: id,
        overwrite: false, allowed_formats: ["webp"], timeout: 12000 });
      if (asset.public_id !== id || asset.type !== delivery.type || asset.format !== "webp") {
        throw new Error("Unexpected media response");
      }
      value.media[field] = id;
    }
  } catch {
    await release(created);
    throw new Error("Profile upload failed");
  }
  // If the outcome of a network write is unknown, never delete a potentially live asset.
  let saved;
  try { saved = await commit(); }
  catch (error) {
    console.warn("Check viewer profile image references", created, replaced);
    throw error;
  }
  await release(saved ? replaced : created);
  return saved;
}
