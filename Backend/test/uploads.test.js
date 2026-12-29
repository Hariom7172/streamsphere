import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { existsSync } from "node:fs";
import { v2 as cloudinary } from "cloudinary";
import { upload, uploadVideoFiles } from "../src/middlewares/multer.middleware.js";
import { withUploads } from "../src/utils/cloudinary.js";
import { cleanupLocalFiles } from "../src/utils/cleanupLocalFiles.js";

// Only serialize the multipart body. No HTTP server, database or Cloudinary credentials.
async function parse(form, middleware) {
  const body = new Request("http://localhost", { method: "POST", body: form });
  const stream = Readable.fromWeb(body.body);
  stream.headers = {
    "content-type": body.headers.get("content-type"),
    "transfer-encoding": "chunked",
  };
  const error = await new Promise(done => middleware(stream, {}, done));
  if (error) throw error;
  return stream;
}

const maxImage = 5 * 1024 * 1024;
const image = size => new Blob([new Uint8Array(size)], { type: "image/png" });
test("avatar limit accepts 5 MiB and rejects the next byte", async () => {
  const form = new FormData();
  form.append("avatar", image(maxImage), "avatar.png");
  const { file } = await parse(form, upload.single("avatar"));
  try {
    assert.equal(file.size, maxImage);
  } finally {
    await cleanupLocalFiles([file]);
  }
  form.set("avatar", image(maxImage + 1), "avatar.png");
  await assert.rejects(parse(form, upload.single("avatar")), { code: "LIMIT_FILE_SIZE" });
});

for (const [size, statusCode] of [[0, 400], [maxImage + 1, 413]]) {
  test("reject thumbnail of " + size + " bytes before video upload and clean both files", async t => {
    const send = t.mock.method(cloudinary.uploader, "upload", async () => null);
    const save = t.mock.fn();
    const form = new FormData();
    form.append("videoFile", new Blob(["mock"], { type: "video/mp4" }), "clip.mp4");
    form.append("thumbnail", image(size), "cover.png");
    const { files } = await parse(form, uploadVideoFiles.fields([
      { name: "videoFile", maxCount: 1 }, { name: "thumbnail", maxCount: 1 },
    ]));
    await assert.rejects(withUploads(files, save), { statusCode });
    assert.equal(send.mock.callCount(), 0);
    assert.equal(save.mock.callCount(), 0);
    for (const file of Object.values(files).flat()) assert.equal(existsSync(file.path), false);
  });
}
