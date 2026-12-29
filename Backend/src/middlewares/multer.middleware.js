import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import multer from "multer";
import { ApiError } from "../utils/ApiError.js";

const storage = multer.diskStorage({
  destination: tmpdir(),
  filename: (_req, _file, done) => done(null, "streamsphere-" + randomUUID()),
});

function uploader(maxMB) {
  return multer({
    storage,
    limits: { fileSize: maxMB * 1024 * 1024, files: 2, fields: 12, fieldSize: 16384 },
    fileFilter(_req, file, done) {
      const video = file.fieldname === "videoFile";
      const allowed = video ? ["video/mp4", "video/webm"] : ["image/jpeg", "image/png", "image/webp"];
      if (!allowed.includes(file.mimetype)) {
        return done(new ApiError(400, video ? "Choose MP4 or WebM" : "Choose JPEG, PNG or WebP"));
      }
      done(null, true);
    },
  });
}

export const upload = uploader(5);
export const uploadVideoFiles = uploader(100);
