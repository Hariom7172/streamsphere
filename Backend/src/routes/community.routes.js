import { Router } from "express";
import { verifyJWT, optionalVerifyJWT } from "../middlewares/auth.middleware.js";
import {
  notifications, studio, savePlayback, bookmarks,
  comments, tweets, playlists, createPlaylist, updatePlaylist, removePlaylist, getPlaylist,
  playlistVideo, subscriptions, subscribe, likedVideos, likeVideo,
} from "../controllers/community.controller.js";

const router = Router();

for (const [name, handlers] of [["comments", comments], ["tweets", tweets]]) {
  router.route("/" + name).get(optionalVerifyJWT, handlers.list).post(verifyJWT, handlers.create);
  router.route("/likes/" + name + "/:id").put(verifyJWT, handlers.like).delete(verifyJWT, handlers.like);
  router.route("/" + name + "/:id").patch(verifyJWT, handlers.update).delete(verifyJWT, handlers.remove);
}
router.route("/playlists").get(verifyJWT, playlists).post(verifyJWT, createPlaylist);
router.route("/playlists/:id").get(verifyJWT, getPlaylist)
  .patch(verifyJWT, updatePlaylist).delete(verifyJWT, removePlaylist);
router.route("/playlists/:id/videos/:videoId").put(verifyJWT, playlistVideo).delete(verifyJWT, playlistVideo);
router.get("/subscriptions", verifyJWT, subscriptions);
router.route("/subscriptions/:channelId").put(verifyJWT, subscribe).delete(verifyJWT, subscribe);
router.get("/likes/videos", verifyJWT, likedVideos);
router.route("/likes/videos/:videoId").put(verifyJWT, likeVideo).delete(verifyJWT, likeVideo);

router.route("/notifications").get(verifyJWT, notifications).patch(verifyJWT, notifications);
router.get("/studio", verifyJWT, studio);
router.get(["/watch-later", "/continue-watching"], verifyJWT, bookmarks);
router.route("/watch-later/:id").put(verifyJWT, savePlayback).delete(verifyJWT, savePlayback);
router.put("/videos/:id/progress", verifyJWT, savePlayback);

export default router;
