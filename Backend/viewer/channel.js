import { randomUUID } from "node:crypto";
import sharp from "sharp";

const prefix = "data:image/jpeg;base64,";

// The browser crops the selection. Only a decoded, freshly encoded banner enters storage.
async function encodeImage(image, avatar = false) {
  if (typeof image !== "string" || !image.startsWith(prefix) || image.length > 900000) return null;
  const bytes = Buffer.from(image.slice(prefix.length), "base64");
  if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255 ||
    prefix + bytes.toString("base64") !== image) return null;
  try {
    const input = sharp(bytes, { limitInputPixels: 1600 * 400, failOn: "warning" });
    const info = await input.metadata();
    if (info.format !== "jpeg" || info.width !== (avatar ? 400 : 1600) || info.height !== 400) return null;
    for (const [width, quality] of (avatar ? [[400, 85], [320, 72], [240, 60]] : [[1600, 83], [1280, 72], [960, 62]])) {
      const encoded = await input.clone().resize(width).webp({ quality }).toBuffer();
      if (encoded.length <= (avatar ? 32 : 96) * 1024) return "data:image/webp;base64," + encoded.toString("base64");
    }
  } catch { return null; }
  return null;
}

export async function prepareChannel(data, username, previous) {
  const name = typeof data.channelName === "string" ? data.channelName.trim() : "";
  if (name.length > 60 || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name)) {
    return { error: "Enter a channel name up to 60 characters." };
  }
  let coverImage = previous?.coverImage || "";
  if (data.coverImage === null) coverImage = "";
  else if (data.coverImage !== undefined) {
    coverImage = await encodeImage(data.coverImage);
    if (!coverImage) return { error: "Invalid cover. Choose a different image and try again." };
  }
  let avatar = previous?.avatar || "";
  if (data.avatar === null) avatar = "";
  else if (data.avatar !== undefined) {
    avatar = await encodeImage(data.avatar, true);
    if (!avatar) return { error: "Invalid avatar. Choose a different image and try again." };
  }
  return { name: name || username, coverImage, avatar, version: randomUUID(),
    published: data.action === "channel" && data.published === true };
}
