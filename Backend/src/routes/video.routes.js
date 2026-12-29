import { deliverMedia } from "../controllers/media.controller.js";
import { rateLimit } from "../middlewares/security.middleware.js";
import { text } from "express";
import { captions } from "../controllers/video.controller.js";
import { uploadLimit } from "../middlewares/security.middleware.js";
import { Router } from "express";
import { verifyJWT, optionalVerifyJWT } from "../middlewares/auth.middleware.js";
import { uploadVideoFiles } from "../middlewares/multer.middleware.js";
import { publishAVideo, getAllVideos, getVideoById, replaceMedia, updateVideo, deleteVideo, recordView } from "../controllers/video.controller.js";

const router = Router();

router.route("/")
    .get(optionalVerifyJWT, getAllVideos)
    .post(
        verifyJWT, uploadLimit,
        uploadVideoFiles.fields([
            { name: "videoFile", maxCount: 1 },
            { name: "thumbnail", maxCount: 1 },
        ]),
        publishAVideo
    );

router.route("/:videoId")
    .get(optionalVerifyJWT, getVideoById)
    .patch(verifyJWT, updateVideo)
    .delete(verifyJWT, deleteVideo);
router.post("/:videoId/views", optionalVerifyJWT, recordView);

router.route("/:videoId/captions").put(verifyJWT, text({ type: "text/vtt", limit: "256kb" }), captions)
  .delete(verifyJWT, captions);
router.get("/:videoId/media/:kind", rateLimit(300), optionalVerifyJWT, deliverMedia);
router.patch("/:videoId/media", verifyJWT, uploadLimit, uploadVideoFiles.fields([
    { name: "videoFile", maxCount: 1 }, { name: "thumbnail", maxCount: 1 },
]), replaceMedia);
export default router;
